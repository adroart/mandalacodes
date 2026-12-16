import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost } from '../../functions/api/wall/index';
import { FULL_ARCHIVE } from '../../data/mockData';

function bucket() {
  let stored: string | null = null;
  return {
    get: async () => (stored === null ? null : { etag: 'e', text: async () => stored as string }),
    put: async (_k: string, v: string) => {
      stored = v;
      return {};
    },
  };
}
const pieceId = FULL_ARCHIVE[0].id;
const baseEnv = () => ({
  ORACLE_PRIVATE: bucket(),
  RESEND_API_KEY: 'key',
  ADMIN_EMAILS: 'owner@example.com, other@example.com',
});
function post(env: any, body: Record<string, unknown>) {
  const waited: Promise<unknown>[] = [];
  const request = new Request('https://mandalacodes.com/api/wall', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return onRequestPost({ request, env, waitUntil: (p) => waited.push(p) } as any).then(async (res) => {
    await Promise.all(waited);
    return res;
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('wall owner notification', () => {
  it('emails the first admin on a stored post, without visitor email', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    const res = await post(baseEnv(), { pieceId, text: 'May the light stay', name: 'Ana', email: 'visitor@example.com' });
    expect(res.status).toBe(201);
    expect(f).toHaveBeenCalledTimes(1);
    const init = (f.mock.calls[0] as any)[1];
    const sent = JSON.parse(init.body);
    expect(sent.to).toEqual(['owner@example.com']);
    expect(sent.subject).toBe('New intention on the wall');
    expect(sent.text).toContain('May the light stay');
    expect(sent.text).toContain('Ana');
    expect(sent.text).toContain('https://mandalacodes.com/admin/atlas');
    expect(sent.text).not.toContain('visitor@example.com');
  });

  it('prefers WALL_NOTIFY_EMAIL', async () => {
    const f = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', f);
    await post({ ...baseEnv(), WALL_NOTIFY_EMAIL: 'wall@example.com' }, { pieceId, text: 'Hello' });
    expect(JSON.parse((f.mock.calls[0] as any)[1].body).to).toEqual(['wall@example.com']);
  });

  it('does not send for honeypot, rejected posts, or missing env', async () => {
    const f = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', f);
    await post(baseEnv(), { pieceId, text: 'spam', website: 'x' });
    await post(baseEnv(), { pieceId, text: 'see http://x.com' });
    await post(baseEnv(), { pieceId: 'nope-not-a-piece', text: 'hi' });
    const { RESEND_API_KEY, ...noMail } = baseEnv();
    const res = await post(noMail, { pieceId, text: 'quiet' });
    expect(res.status).toBe(201);
    expect(f.mock.calls.filter((c: any) => String(c[0]).includes('resend'))).toHaveLength(0);
  });

  it('still returns 201 when the mail call fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    const res = await post(baseEnv(), { pieceId, text: 'Still saved' });
    expect(res.status).toBe(201);
  });
});
