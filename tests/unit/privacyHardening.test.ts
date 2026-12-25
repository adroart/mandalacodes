import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { capture, signOutCall } = vi.hoisted(() => ({
  capture: vi.fn((options) => options),
  signOutCall: vi.fn(),
}));
vi.mock('better-auth', () => ({ betterAuth: capture }));
vi.mock('better-auth/plugins', () => ({ emailOTP: vi.fn(() => ({})), oneTimeToken: vi.fn(() => ({})) }));
vi.mock('better-auth/react', () => ({ createAuthClient: () => ({ signOut: signOutCall }) }));
vi.mock('better-auth/client/plugins', () => ({ emailOTPClient: () => ({}) }));

import { checkRateLimit } from '../../functions/api/_lib/rate-limit.js';
// @ts-expect-error TypeScript reads auth.ts beside it; the account routes run this auth.js.
import { jsonResponse, safeReturnPath } from '../../functions/api/_lib/auth.js';
import { sameSecret } from '../../functions/api/_lib/sameSecret';
import { onRequest as authGuard } from '../../functions/api/auth/_middleware.js';
import { createAuth } from '../../lib/account/auth.server.js';
import { signOut } from '../../lib/account/authClient';

const DAY = 24 * 60 * 60 * 1000;

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE rate_limit_hits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL)');
  const DB = {
    prepare: (sql: string) => {
      let values: any[] = [];
      const statement = {
        bind: (...next: any[]) => { values = next; return statement; },
        first: async () => sqlite.prepare(sql).get(...values) ?? null,
        run: async () => sqlite.prepare(sql).run(...values),
      };
      return statement;
    },
  };
  const buckets = () => sqlite.prepare('SELECT bucket FROM rate_limit_hits').all().map((row: any) => row.bucket as string);
  return { sqlite, env: { DB, BETTER_AUTH_SECRET: 'x'.repeat(32) }, buckets };
}

describe('rate-limit records', () => {
  it('still counts, but never stores the address or the email', async () => {
    const { env, buckets } = database();
    const rule = { limit: 2, windowMs: 60_000 };
    const hits = [];
    for (let i = 0; i < 3; i += 1) hits.push((await checkRateLimit(env, 'wall:post:203.0.113.9', rule)).ok);
    expect(hits).toEqual([true, true, false]);
    expect(buckets()).toHaveLength(1);
    expect(buckets()[0]).toMatch(/^mandala:[0-9a-f]{32}$/);
  });

  it('clears old counts, raw addresses from before included, and leaves the art site its own', async () => {
    const { sqlite, env, buckets } = database();
    const add = sqlite.prepare('INSERT INTO rate_limit_hits VALUES (?, 1, ?)');
    add.run('wall:post:198.51.100.7', Date.now() - 2 * DAY);
    add.run('site:letter:address:abc', Date.now() - 2 * DAY);
    add.run('auth:otp:198.51.100.8', Date.now() - 1000);
    await checkRateLimit(env, 'wall:post:203.0.113.9', { limit: 5, windowMs: 60_000 });
    expect(buckets()).not.toContain('wall:post:198.51.100.7');
    expect(buckets()).toEqual(expect.arrayContaining(['site:letter:address:abc', 'auth:otp:198.51.100.8']));
  });
});

describe('sign-in limits', () => {
  const ask = (env: any, ip: string, email: string) => authGuard({
    env,
    next: async () => new Response('ok'),
    request: new Request('https://mandalacodes.com/api/auth/email-otp/send-verification-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ email, type: 'sign-in' }),
    }),
  } as any);

  it('stops a flood of codes to one email sent from many addresses', async () => {
    const { env } = database();
    for (let i = 1; i <= 20; i += 1) expect((await ask(env, `203.0.113.${i}`, 'one@example.com')).status).toBe(200);
    expect((await ask(env, '203.0.113.50', 'ONE@example.com')).status).toBe(429);
    expect((await ask(env, '203.0.113.51', 'two@example.com')).status).toBe(200);
  });
});

describe('account answers and redirects', () => {
  it('tells every cache to keep nothing', () => {
    expect(jsonResponse({}).headers.get('Cache-Control')).toBe('no-store');
  });

  it.each(['/.//example.com/x', '/a/..//example.com', '//example.com', 'https://example.com', '/\\example.com'])(
    'never sends a signed-in visitor to another site through %s',
    (path) => expect(safeReturnPath(path, '/account')).toBe('/account'),
  );

  it('keeps ordinary return paths', () => {
    expect(safeReturnPath('/card/12?from=deck#top', '/account')).toBe('/card/12?from=deck#top');
  });

  it('trusts local addresses only in development, and links Google only to a proven email', () => {
    createAuth({ BETTER_AUTH_URL: 'https://mandalacodes.com' });
    createAuth({ BETTER_AUTH_URL: 'http://localhost:2222' });
    const [live, local] = capture.mock.calls.slice(-2).map(([options]: any) => options);
    expect(live.trustedOrigins.filter((origin: string) => origin.startsWith('http:'))).toEqual([]);
    expect(local.trustedOrigins).toContain('http://localhost:2222');
    expect(live.account.accountLinking).toEqual({
      enabled: true, trustedProviders: ['google'], requireLocalEmailVerified: true,
    });
  });

  it('compares secrets correctly', async () => {
    expect(await sameSecret('right', 'right')).toBe(true);
    expect(await sameSecret('wrong', 'right')).toBe(false);
  });
});

describe('signing out', () => {
  let kept: Map<string, string>;
  beforeEach(() => {
    kept = new Map([['ul.profile.v1.user.a', 'chart'], ['ul.profile.v1', 'guest'], ['theme', 'night']]);
    vi.stubGlobal('window', {
      localStorage: {
        get length() { return kept.size; },
        key: (index: number) => [...kept.keys()][index] ?? null,
        removeItem: (key: string) => { kept.delete(key); },
      },
    });
  });

  it("removes the account's birth details from this device and nothing else", async () => {
    signOutCall.mockResolvedValueOnce({ data: { success: true }, error: null });
    await signOut();
    expect([...kept.keys()]).toEqual(['ul.profile.v1', 'theme']);
  });

  it('keeps them when signing out failed', async () => {
    signOutCall.mockResolvedValueOnce({ data: null, error: { status: 500 } });
    await signOut();
    expect(kept.has('ul.profile.v1.user.a')).toBe(true);
  });
});
