import { describe, expect, it } from 'vitest';
import {
  cleanIntentionText,
  containsLink,
  isPlausiblePieceId,
  publicIntention,
  VISITOR_INTENTION_MAX,
  withHidden,
  type VisitorIntention,
} from '../../utils/visitorIntentions';
import { onRequestGet, onRequestPost } from '../../functions/api/wall/index';
import { memoryWallBucket as memoryBucket } from './helpers/wallBucket';

function entry(id: string, pieceId: string, extra: Partial<VisitorIntention> = {}): VisitorIntention {
  return { id, pieceId, text: `words ${id}`, createdAt: `2026-12-02T00:00:0${id.length}Z`, ...extra };
}

describe('cleanIntentionText', () => {
  it('trims, strips control characters and collapses long breaks', () => {
    const r = cleanIntentionText('  hello\u0000​\r\n\r\n\r\n\r\nworld \n');
    expect(r).toEqual({ ok: true, text: 'hello\n\nworld' });
  });
  it('refuses empty and over-long text rather than cutting it', () => {
    expect(cleanIntentionText('   ').ok).toBe(false);
    expect(cleanIntentionText(42).ok).toBe(false);
    expect(cleanIntentionText('a'.repeat(VISITOR_INTENTION_MAX)).ok).toBe(true);
    expect(cleanIntentionText('a'.repeat(VISITOR_INTENTION_MAX + 1)).ok).toBe(false);
  });
});

describe('isPlausiblePieceId', () => {
  it('accepts slugs and refuses paths or junk', () => {
    expect(isPlausiblePieceId('UL-104')).toBe(true);
    expect(isPlausiblePieceId('../x')).toBe(false);
    expect(isPlausiblePieceId('')).toBe(false);
    expect(isPlausiblePieceId('a'.repeat(65))).toBe(false);
  });
});

describe('wall rules', () => {
  it('shows the public no email and no moderation fields', () => {
    const shown = publicIntention(entry('a', 'UL-1', { email: 'a@b.co', hiddenAt: 'x', name: 'Ana' }));
    expect(Object.keys(shown).sort()).toEqual(['createdAt', 'id', 'name', 'pieceId', 'text']);
  });

  it('hides and shows again without losing anything', () => {
    const word = entry('a', 'UL-1', { email: 'a@b.co' });
    const hid = withHidden(word, true, 'now');
    expect(hid).toEqual({ ...word, hidden: true, hiddenAt: 'now' });
    expect(withHidden(hid, false, 'later')).toEqual(word);
  });
});

describe('/api/wall', () => {
  it('posts to a known piece and shows it at once', async () => {
    const env = { ORACLE_PRIVATE: memoryBucket() };
    const post = await onRequestPost({
      request: new Request('https://mandalacodes.com/api/wall', {
        method: 'POST',
        body: JSON.stringify({ pieceId: 'UL-104', text: 'May this light the room' }),
      }),
      env,
    });
    expect(post.status).toBe(201);
    const get = await onRequestGet({ request: new Request('https://mandalacodes.com/api/wall?pieceId=UL-104'), env });
    const body = (await get.json()) as { intentions: Array<{ text: string }> };
    expect(body.intentions.map((i) => i.text)).toEqual(['May this light the room']);
  });

  it('refuses a malformed piece id and empty words', async () => {
    const env = { ORACLE_PRIVATE: memoryBucket() };
    const bad = await onRequestPost({
      request: new Request('https://mandalacodes.com/api/wall', {
        method: 'POST',
        body: JSON.stringify({ pieceId: '../etc', text: 'hi' }),
      }),
      env,
    });
    expect(bad.status).toBe(400);
    const empty = await onRequestPost({
      request: new Request('https://mandalacodes.com/api/wall', {
        method: 'POST',
        body: JSON.stringify({ pieceId: 'UL-104', text: '   ' }),
      }),
      env,
    });
    expect(empty.status).toBe(400);
  });
});

describe('optional signature', () => {
  it('keeps a trimmed one-line name, and blank means unsigned', async () => {
    const { cleanSignature, VISITOR_NAME_MAX } = await import('../../utils/visitorIntentions');
    expect(cleanSignature('  Ana \n Lee ')).toEqual({ ok: true, name: 'Ana Lee' });
    expect(cleanSignature('   ')).toEqual({ ok: true });
    expect(cleanSignature(undefined)).toEqual({ ok: true });
    expect(cleanSignature('a'.repeat(VISITOR_NAME_MAX + 1)).ok).toBe(false);
  });

  it('shows the name on the wall only when given', async () => {
    const env = { ORACLE_PRIVATE: memoryBucket() };
    for (const name of ['Ana', undefined]) {
      // Words left in the same millisecond have no order; two visitors never are.
      await new Promise((resolve) => setTimeout(resolve, 2));
      await onRequestPost({
        request: new Request('https://mandalacodes.com/api/wall', {
          method: 'POST',
          body: JSON.stringify({ pieceId: 'UL-104', text: 'here', name }),
        }),
        env,
      });
    }
    const get = await onRequestGet({ request: new Request('https://mandalacodes.com/api/wall'), env });
    const body = (await get.json()) as { intentions: Array<{ name?: string }> };
    expect(body.intentions.map((i) => i.name)).toEqual([undefined, 'Ana']);
  });
});

describe('instagram and private email', () => {
  it('normalises an Instagram handle and refuses junk', async () => {
    const { cleanInstagram, cleanEmail } = await import('../../utils/visitorIntentions');
    expect(cleanInstagram('@ana.lee')).toEqual({ ok: true, value: 'ana.lee' });
    expect(cleanInstagram('https://www.instagram.com/ana_lee/?hl=en')).toEqual({ ok: true, value: 'ana_lee' });
    expect(cleanInstagram('not a handle!').ok).toBe(false);
    expect(cleanEmail('a@b.co')).toEqual({ ok: true, value: 'a@b.co' });
    expect(cleanEmail('nope').ok).toBe(false);
  });

  it('shows the Instagram on the wall and never the email', async () => {
    const env = { ORACLE_PRIVATE: memoryBucket() };
    const post = await onRequestPost({
      request: new Request('https://mandalacodes.com/api/wall', {
        method: 'POST',
        body: JSON.stringify({ pieceId: 'UL-104', text: 'hello', instagram: '@ana', email: 'ana@example.com' }),
      }),
      env,
    });
    expect(JSON.stringify(await post.json())).not.toContain('example.com');
    const get = await onRequestGet({ request: new Request('https://mandalacodes.com/api/wall'), env });
    const text = await get.text();
    expect(text).toContain('"instagram":"ana"');
    expect(text).not.toContain('example.com');
  });
});

describe('links and the honeypot', () => {
  const post = (bucket: ReturnType<typeof memoryBucket>, body: Record<string, unknown>) =>
    onRequestPost({
      request: new Request('https://x.test/api/wall', { method: 'POST', body: JSON.stringify({ pieceId: 'UL-104', ...body }) }),
      env: { ORACLE_PRIVATE: bucket } as never,
    });

  it('spots web addresses but not ordinary sentences', () => {
    for (const bad of ['see https://x.io', 'visit www.example.org', 'buy at shop.example.com/now', 'my site: cheap-pills.xyz', 'go to bit.ly/abc']) {
      expect(containsLink(bad), bad).toBe(true);
    }
    for (const ok of ['May all beings be well. Peace.', 'Thank you.Thank you', 'e.g. love, i.e. light', 'I paid 3.50 for it.', 'Open the door.Come in', '']) {
      expect(containsLink(ok), ok).toBe(false);
    }
  });

  it('refuses a link in the words or the name with links_not_allowed', async () => {
    const bucket = memoryBucket();
    for (const body of [{ text: 'hello www.spam.com' }, { text: 'hello', name: 'http://spam.io' }]) {
      const res = await post(bucket, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ ok: false, code: 'links_not_allowed' });
    }
    expect(await (await onRequestGet({ request: new Request('https://x.test/api/wall?pieceId=UL-104'), env: { ORACLE_PRIVATE: bucket } as never })).json()).toMatchObject({ intentions: [] });
  });

  it('answers success to a filled honeypot without storing', async () => {
    const bucket = memoryBucket();
    const res = await post(bucket, { text: 'buy now', website: 'spam.example' });
    expect(res.status).toBe(201);
    expect((await res.json()).ok).toBe(true);
    const wall = await (await onRequestGet({ request: new Request('https://x.test/api/wall?pieceId=UL-104'), env: { ORACLE_PRIVATE: bucket } as never })).json();
    expect(wall.intentions).toEqual([]);
  });
});
