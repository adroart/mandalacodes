/**
 * A password set before an address was proven must not outlive the proof.
 *
 * Password sign-up needs no email proof here, so anyone can create an account
 * for an address they do not own. If a later email-code sign-in simply marked
 * that account verified, the stranger's password and session would keep
 * working and the stranger would share the account (pieces, orders, the hop
 * to Lightweaver). Better Auth 1.6.22 removes the password and the earlier
 * sessions at that moment (revokeUnprovenAccountAccess); 1.6.18 did not.
 *
 * This file pins that behaviour, so a library downgrade, an upgrade that
 * changes it, or a config change cannot reopen the hole unnoticed. It runs a
 * real Better Auth instance on an in-memory node:sqlite database, the same way
 * loginHandoff.test.ts does. The art site shares the user table and carries
 * the same test.
 */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

import { createAuth } from '../../lib/account/auth.server.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS user (
  id            TEXT PRIMARY KEY,
  name          TEXT,
  email         TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0,
  image         TEXT,
  createdAt     INTEGER NOT NULL,
  updatedAt     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
  id        TEXT PRIMARY KEY,
  userId    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  token     TEXT NOT NULL UNIQUE,
  expiresAt INTEGER NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_session_userId ON session(userId);
CREATE INDEX IF NOT EXISTS idx_session_token ON session(token);

CREATE TABLE IF NOT EXISTS account (
  id                    TEXT PRIMARY KEY,
  userId                TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  accountId             TEXT NOT NULL,
  providerId            TEXT NOT NULL,
  accessToken           TEXT,
  refreshToken          TEXT,
  accessTokenExpiresAt  INTEGER,
  refreshTokenExpiresAt INTEGER,
  scope                 TEXT,
  idToken               TEXT,
  password              TEXT,
  createdAt             INTEGER NOT NULL,
  updatedAt             INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_userId ON account(userId);

CREATE TABLE IF NOT EXISTS verification (
  id         TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value      TEXT NOT NULL,
  expiresAt  INTEGER NOT NULL,
  createdAt  INTEGER NOT NULL,
  updatedAt  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON verification(identifier);
`;

function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

function baseEnv(db: DatabaseSync, overrides: Record<string, unknown> = {}) {
  return {
    DB: db,
    BETTER_AUTH_SECRET: 'test-only-handoff-secret-not-a-real-value',
    BETTER_AUTH_URL: 'https://mandalacodes.com',
    RESEND_API_KEY: 'test-only-resend-key',
    HANDOFF_TARGET_ORIGIN: 'https://adrianrasmussen.test',
    ...overrides,
  };
}

const ORIGIN = 'https://mandalacodes.com';
const post = (path: string, body: unknown, cookie?: string) => new Request(`${ORIGIN}/api/auth${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});
const cookieOf = (response: Response) => response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

async function passwordSignUp(env: ReturnType<typeof baseEnv>, email: string, password: string) {
  const response = await createAuth(env).handler(post('/sign-up/email', { email, password, name: '' }));
  expect(response.status).toBe(200);
  return cookieOf(response);
}

async function passwordSignIn(env: ReturnType<typeof baseEnv>, email: string, password: string) {
  return createAuth(env).handler(post('/sign-in/email', { email, password }));
}

/** Asks for a sign-in code and returns it, as the mailbox owner would read it. */
async function requestCode(env: ReturnType<typeof baseEnv>, email: string) {
  const originalFetch = globalThis.fetch;
  let code = '';
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    code = /code is (\d+)/.exec(JSON.parse(String(init.body)).text)?.[1] ?? '';
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;
  try {
    const response = await createAuth(env).handler(post('/email-otp/send-verification-otp', { email, type: 'sign-in' }));
    expect(response.status).toBe(200);
  } finally {
    globalThis.fetch = originalFetch;
  }
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

const codeSignIn = (env: ReturnType<typeof baseEnv>, email: string, otp: string) =>
  createAuth(env).handler(post('/sign-in/email-otp', { email, otp }));

const sessionFor = (env: ReturnType<typeof baseEnv>, cookie: string) =>
  createAuth(env).api.getSession({ headers: new Headers({ cookie }) });

const EMAIL = 'collector@example.com';
const STRANGER_PASSWORD = 'chosen-by-a-stranger-1';

describe('a password set before the address was proven', () => {
  it('is removed, with its sessions, when the real owner signs in with a code', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const strangerCookie = await passwordSignUp(env, EMAIL, STRANGER_PASSWORD);
    expect((await sessionFor(env, strangerCookie))?.user?.email).toBe(EMAIL);

    const ownerResponse = await codeSignIn(env, EMAIL, await requestCode(env, EMAIL));
    expect(ownerResponse.status).toBe(200);
    const ownerCookie = cookieOf(ownerResponse);

    // The owner is in, on the same user row, now proven.
    const owner = await sessionFor(env, ownerCookie);
    expect(owner?.user?.email).toBe(EMAIL);
    expect(owner?.user?.emailVerified).toBe(true);
    // The stranger is out: old session gone, password refused.
    expect(await sessionFor(env, strangerCookie)).toBeNull();
    expect((await passwordSignIn(env, EMAIL, STRANGER_PASSWORD)).status).toBe(401);
    expect(db.prepare("SELECT COUNT(*) AS n FROM account WHERE providerId = 'credential'").get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM session').get()).toEqual({ n: 1 });
  });

  it('survives a wrong code untouched', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await passwordSignUp(env, EMAIL, STRANGER_PASSWORD);
    const code = await requestCode(env, EMAIL);
    const wrong = code === '000000' ? '000001' : '000000';
    expect((await codeSignIn(env, EMAIL, wrong)).status).not.toBe(200);
    expect((await sessionFor(env, cookie))?.user?.email).toBe(EMAIL);
    expect((await passwordSignIn(env, EMAIL, STRANGER_PASSWORD)).status).toBe(200);
  });

  it('is kept for an account whose address is already proven', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await passwordSignUp(env, EMAIL, STRANGER_PASSWORD);
    db.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(EMAIL);
    expect((await codeSignIn(env, EMAIL, await requestCode(env, EMAIL))).status).toBe(200);
    expect((await sessionFor(env, cookie))?.user?.email).toBe(EMAIL);
    expect((await passwordSignIn(env, EMAIL, STRANGER_PASSWORD)).status).toBe(200);
  });

  it('lets the owner set a password again afterwards', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    await passwordSignUp(env, EMAIL, STRANGER_PASSWORD);
    expect((await codeSignIn(env, EMAIL, await requestCode(env, EMAIL))).status).toBe(200);

    const originalFetch = globalThis.fetch;
    let resetCode = '';
    globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
      resetCode = /code is (\d+)/.exec(JSON.parse(String(init.body)).text)?.[1] ?? '';
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;
    try {
      const asked = await createAuth(env).handler(post('/email-otp/request-password-reset', { email: EMAIL }));
      expect(asked.status).toBe(200);
    } finally {
      globalThis.fetch = originalFetch;
    }
    const reset = await createAuth(env).handler(post('/email-otp/reset-password', { email: EMAIL, otp: resetCode, password: 'the-owners-own-password-2' }));
    expect(reset.status).toBe(200);
    expect((await passwordSignIn(env, EMAIL, 'the-owners-own-password-2')).status).toBe(200);
    expect((await passwordSignIn(env, EMAIL, STRANGER_PASSWORD)).status).toBe(401);
  });
});
