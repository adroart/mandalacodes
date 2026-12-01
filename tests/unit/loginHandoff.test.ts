/**
 * The cross-site login handoff (identity direction,
 * i64os/substrate/directions/identity.md): a signed-in session on this site
 * mints a Better Auth one-time-token (functions/api/auth/handoff.js) and the
 * other site's accept endpoint (functions/api/auth/handoff/accept.js)
 * verifies it and sets its own session cookie. Both endpoints exist in both
 * repos; this file proves the shape once against a real Better Auth
 * instance running on a real `node:sqlite` in-memory database (Better Auth
 * 1.6 duck-types a `node:sqlite` DatabaseSync the same way it duck-types a
 * D1 binding — no shim needed, see @better-auth/kysely-adapter's dialect
 * detection). A real email-OTP sign-in produces the starting session
 * cookie, exactly as a browser would get one.
 *
 * The schema below mirrors Adrian-Website's migrations/006_better_auth.sql
 * exactly (this repo owns no migrations of its own — see the comment atop
 * wrangler.toml — so it cannot read that file at test time; Adrian-Website
 * is the schema's single source of truth, this is a proving copy only).
 *
 * Adrian-Website carries the mirror image of this test against its own
 * copy of the two endpoints.
 */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';

import { onRequest as authorizeLightweaver } from '../../functions/api/auth/lightweaver/authorize.js';
import { onRequest as exchangeLightweaver } from '../../functions/api/auth/lightweaver/exchange.js';
import { createAuth } from '../../lib/account/auth.server.js';
import { onRequest as mintHandoff } from '../../functions/api/auth/handoff.js';
import { onRequest as acceptHandoff } from '../../functions/api/auth/handoff/accept.js';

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

/** Real email-OTP sign-in against the given env, returning the session cookie header. */
async function signIn(env: ReturnType<typeof baseEnv>, email = 'collector@example.com') {
  const originalFetch = globalThis.fetch;
  let capturedOtp = '';
  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const match = /code is (\d+)/.exec(body.text);
    capturedOtp = match ? match[1] : '';
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const auth = createAuth(env);
    const sendReq = new Request('https://mandalacodes.com/api/auth/email-otp/send-verification-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, type: 'sign-in' }),
    });
    const sendRes = await auth.handler(sendReq);
    expect(sendRes.status).toBe(200);

    const signInReq = new Request('https://mandalacodes.com/api/auth/sign-in/email-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp: capturedOtp }),
    });
    const signInRes = await auth.handler(signInReq);
    expect(signInRes.status).toBe(200);
    const cookies = signInRes.headers.getSetCookie();
    expect(cookies.length).toBeGreaterThan(0);
    return cookies.map((c) => c.split(';')[0]).join('; ');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function mintRequest(cookie: string | null, search = '') {
  return new Request(`https://mandalacodes.com/api/auth/handoff${search}`, {
    method: 'GET',
    headers: cookie ? { cookie } : {},
  });
}

function acceptRequest(query: string) {
  return new Request(`https://adrianrasmussen.test/api/auth/handoff/accept${query}`, { method: 'GET' });
}

describe('cross-site login handoff', () => {
  it('a valid token yields a session for the same user id on the other side', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env);

    const mintRes = await mintHandoff({ request: mintRequest(cookie), env, waitUntil: () => {} } as any);
    expect(mintRes.status).toBe(302);
    const location = new URL(mintRes.headers.get('Location')!);
    expect(location.origin).toBe('https://adrianrasmussen.test');
    expect(location.pathname).toBe('/api/auth/handoff/accept');
    const token = location.searchParams.get('token');
    expect(token).toBeTruthy();

    const auth = createAuth(env);
    const originalSession = await auth.api.getSession({ headers: new Headers({ cookie }) });

    const acceptRes = await acceptHandoff({
      request: acceptRequest(`?token=${encodeURIComponent(token!)}&next=${encodeURIComponent('/account')}`),
      env,
      waitUntil: () => {},
    } as any);
    expect(acceptRes.status).toBe(302);
    expect(acceptRes.headers.get('Location')).toBe('/account');
    const acceptedCookies = acceptRes.headers.getSetCookie();
    expect(acceptedCookies.length).toBeGreaterThan(0);

    const acceptedCookieHeader = acceptedCookies.map((c) => c.split(';')[0]).join('; ');
    const acceptedSession = await auth.api.getSession({ headers: new Headers({ cookie: acceptedCookieHeader }) });
    expect(acceptedSession?.user?.id).toBeTruthy();
    expect(acceptedSession!.user.id).toBe(originalSession!.user.id);
  });

  it('a second use of the same token is rejected', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env);

    const mintRes = await mintHandoff({ request: mintRequest(cookie), env, waitUntil: () => {} } as any);
    const token = new URL(mintRes.headers.get('Location')!).searchParams.get('token')!;

    const first = await acceptHandoff({
      request: acceptRequest(`?token=${encodeURIComponent(token)}`),
      env,
      waitUntil: () => {},
    } as any);
    expect(first.status).toBe(302);

    const second = await acceptHandoff({
      request: acceptRequest(`?token=${encodeURIComponent(token)}`),
      env,
      waitUntil: () => {},
    } as any);
    expect(second.status).toBe(400);
    expect(second.headers.getSetCookie().length).toBe(0);
  });

  it('an expired token is rejected', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env);

    const mintRes = await mintHandoff({ request: mintRequest(cookie), env, waitUntil: () => {} } as any);
    const token = new URL(mintRes.headers.get('Location')!).searchParams.get('token')!;

    // The plugin stores the token hashed (storeToken: 'hashed'), so force
    // every pending verification row into the past rather than trying to
    // recompute the hash ourselves — there is only one at this point.
    db.exec(`UPDATE verification SET expiresAt = ${Date.now() - 60_000} WHERE identifier LIKE 'one-time-token:%'`);

    const res = await acceptHandoff({
      request: acceptRequest(`?token=${encodeURIComponent(token)}`),
      env,
      waitUntil: () => {},
    } as any);
    expect(res.status).toBe(400);
  });

  it('an unauthenticated caller of the mint endpoint gets 401', async () => {
    const db = freshDb();
    const env = baseEnv(db);

    const res = await mintHandoff({ request: mintRequest(null), env, waitUntil: () => {} } as any);
    expect(res.status).toBe(401);
  });

  it('next with an external URL is rejected on both the mint and the accept side', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env);

    const mintRes = await mintHandoff({
      request: mintRequest(cookie, `?next=${encodeURIComponent('https://evil.example/steal')}`),
      env,
      waitUntil: () => {},
    } as any);
    const location = new URL(mintRes.headers.get('Location')!);
    expect(location.searchParams.get('next')).toBe('/account');

    const token = location.searchParams.get('token')!;
    const acceptRes = await acceptHandoff({
      request: acceptRequest(
        `?token=${encodeURIComponent(token)}&next=${encodeURIComponent('//evil.example/steal')}`,
      ),
      env,
      waitUntil: () => {},
    } as any);
    expect(acceptRes.status).toBe(302);
    expect(acceptRes.headers.get('Location')).toBe('/account');
  });

  it('resolves the target origin from BETTER_AUTH_URL when HANDOFF_TARGET_ORIGIN is unset', async () => {
    const db = freshDb();
    const prodEnv = baseEnv(db, { HANDOFF_TARGET_ORIGIN: undefined });
    const cookie = await signIn(prodEnv);
    const prodRes = await mintHandoff({ request: mintRequest(cookie), env: prodEnv, waitUntil: () => {} } as any);
    expect(new URL(prodRes.headers.get('Location')!).origin).toBe('https://adrianrasmussen.com');

    const devDb = freshDb();
    const devEnv = baseEnv(devDb, {
      HANDOFF_TARGET_ORIGIN: undefined,
      BETTER_AUTH_URL: 'http://localhost:2222',
    });
    const devCookie = await signIn(devEnv);
    const devRes = await mintHandoff({ request: mintRequest(devCookie), env: devEnv, waitUntil: () => {} } as any);
    expect(new URL(devRes.headers.get('Location')!).origin).toBe('http://localhost:5555');
  });
});


// GHSA-qq9h-g4jm-xgf3: proving mailbox ownership must remove access planted
// before that proof, even when password registration does not require email verification.
it('revokes the planted password and session when the mailbox owner signs in with an OTP', async () => {
  const db = freshDb();
  try {
    const env = baseEnv(db);
    const auth = createAuth(env);
    const email = 'otp-security@example.com';
    const password = 'test-only-planted-password-123';
    const request = (path: string, body: unknown) => new Request(`${env.BETTER_AUTH_URL}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const planted = await auth.handler(request('sign-up/email', { name: 'Unverified', email, password }));
    expect(planted.status).toBe(200);
    const oldCookie = planted.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    expect(oldCookie).not.toBe('');
    const ownerCookie = await signIn(env, email);
    expect(ownerCookie).not.toBe('');
    const passwordAttempt = await auth.handler(request('sign-in/email', { email, password }));
    expect(passwordAttempt.status).not.toBe(200);
    const oldSession = await auth.handler(new Request(`${env.BETTER_AUTH_URL}/api/auth/get-session`, {
      headers: { cookie: oldCookie },
    }));
    expect(await oldSession.json()).toBe(null);
  } finally {
    db.close();
  }
});


it('preserves a previously verified owner password across OTP sign-in', async () => {
  const db = freshDb();
  try {
    const env = baseEnv(db);
    const auth = createAuth(env);
    const email = 'verified-owner@example.com';
    const password = 'test-only-existing-owner-password-123';
    const request = (path: string, body: unknown) => new Request(`${env.BETTER_AUTH_URL}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const signup = await auth.handler(request('sign-up/email', { name: 'Verified owner', email, password }));
    expect(signup.status).toBe(200);
    // Model an existing verified owner, rather than the unverified account
    // used by the attack above. Production handlers and options stay unchanged.
    db.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(email);
    const before = await auth.handler(request('sign-in/email', { email, password }));
    expect(before.status).toBe(200);
    await signIn(env, email);
    const after = await auth.handler(request('sign-in/email', { email, password }));
    expect(after.status).toBe(200);
  } finally {
    db.close();
  }
});

describe('Lightweaver project library identity handoff', () => {
  const state = 's'.repeat(43);
  const verifier = 'v'.repeat(43);
  async function start(env: ReturnType<typeof baseEnv>, cookie?: string, extra = '') {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = Buffer.from(digest).toString('base64url');
    const request = new Request(`https://mandalacodes.com/api/auth/lightweaver/authorize?state=${state}&code_challenge=${challenge}${extra}`, {
      headers: cookie ? { Cookie: cookie } : {},
    });
    return authorizeLightweaver({ request, env });
  }
  function exchange(env: ReturnType<typeof baseEnv>, code: string, key = verifier) {
    return exchangeLightweaver({ env, request: new Request('https://mandalacodes.com/api/auth/lightweaver/exchange', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: key }),
    }) });
  }

  it('reuses a verified Mandala session and redeems an identity once for the originating Studio browser', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env);
    const result = await start(env, cookie, '&redirect_uri=https://other.example/');
    const callback = new URL(result.headers.get('Location')!);
    expect(callback.origin + callback.pathname).toBe('https://led.mandalacodes.com/api/account/mandala/callback');
    expect(callback.searchParams.get('state')).toBe(state);
    const code = callback.searchParams.get('code')!;
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect((await exchange(env, code, 'x'.repeat(43))).status).toBe(400);
    const opened = await exchange(env, code);
    expect(opened.status).toBe(200);
    expect(opened.headers.get('Set-Cookie')).toBeNull();
    expect(await opened.json()).toEqual({
      email: 'collector@example.com', subject: expect.any(String), email_verified: true, google_subject: null,
    });
    expect((await exchange(env, code)).status).toBe(400);
    const expiry = new URL((await start(env, cookie)).headers.get('Location')!);
    db.exec("UPDATE verification SET expiresAt = 1 WHERE identifier LIKE 'lightweaver-identity:%'");
    expect((await exchange(env, expiry.searchParams.get('code')!)).status).toBe(400);
    db.close();
  });

  it('keeps Google on the existing Mandala callback and returns an OAuth cookie', async () => {
    const db = freshDb();
    const env = baseEnv(db, { GOOGLE_CLIENT_ID: 'client.test', GOOGLE_CLIENT_SECRET: 'test-only' });
    const result = await start(env);
    const url = new URL(result.headers.get('Location')!);
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('redirect_uri')).toBe('https://mandalacodes.com/api/auth/callback/google');
    expect(result.headers.getSetCookie().length).toBeGreaterThan(0);
    const cancelled = new URL((await start(env, undefined, '&cancelled=1')).headers.get('Location')!);
    expect(cancelled.searchParams.get('error')).toBe('access_denied');
    db.close();
  });

  it('shows Google\'s account chooser instead of reusing a remembered session when Studio asks', async () => {
    const db = freshDb();
    const env = baseEnv(db, { GOOGLE_CLIENT_ID: 'client.test', GOOGLE_CLIENT_SECRET: 'test-only' });
    const cookie = await signIn(env);
    const remembered = new URL((await start(env, cookie)).headers.get('Location')!);
    expect(remembered.origin).toBe('https://led.mandalacodes.com');
    expect(remembered.searchParams.get('prompt')).toBeNull();
    const choosing = await start(env, cookie, '&prompt=select_account');
    const google = new URL(choosing.headers.get('Location')!);
    expect(google.origin).toBe('https://accounts.google.com');
    expect(google.searchParams.get('prompt')).toBe('select_account');
    expect(google.searchParams.get('redirect_uri')).toBe('https://mandalacodes.com/api/auth/callback/google');
    expect(choosing.headers.getSetCookie().length).toBeGreaterThan(0);
    // Better Auth carries the resume address in its signed state; the chooser
    // must not be asked for again when Google sends the browser back here.
    const resumed = await start(env, cookie, '&prompt=select_account&resumed=1');
    const back = new URL(resumed.headers.get('Location')!);
    expect(back.origin).toBe('https://led.mandalacodes.com');
    expect(back.searchParams.get('code')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const other = new URL((await start(env, cookie, '&prompt=consent')).headers.get('Location')!);
    expect(other.origin).toBe('https://led.mandalacodes.com');
    db.close();
  });

  it('attests only a verified mailbox matching its Google account', async () => {
    const db = freshDb();
    const env = baseEnv(db);
    const cookie = await signIn(env, 'editor@example.org');
    const { id } = db.prepare('SELECT id FROM user').get() as { id: string };
    const claims = { iss: 'https://accounts.google.com', sub: 'google-id', email_verified: true, email: 'editor@example.org' };
    const token = (data: object) => 'header.' + Buffer.from(JSON.stringify(data)).toString('base64url') + '.signature';
    db.prepare('INSERT INTO account(id,userId,accountId,providerId,idToken,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?)')
      .run('g1', id, 'google-id', 'google', token(claims), 1, 1);
    const authorize = async () => new URL((await start(env, cookie, '&resumed=1')).headers.get('Location')!);
    expect((await authorize()).searchParams.get('error')).toBe('access_denied');
    const update = db.prepare('UPDATE account SET idToken = ? WHERE id = ?');
    update.run(token({ ...claims, hd: 'example.org', email: 'someone@example.org' }), 'g1');
    expect((await authorize()).searchParams.get('error')).toBe('access_denied');
    update.run(token({ ...claims, hd: 'example.org' }), 'g1');
    const code = (await authorize()).searchParams.get('code');
    expect(code).toBeTruthy();
    expect(await (await exchange(env, code!)).json()).toMatchObject({ email: claims.email, google_subject: claims.sub });
    db.exec('UPDATE user SET emailVerified = 0');
    expect((await authorize()).searchParams.get('error')).toBe('access_denied');
    db.close();
  });
});
