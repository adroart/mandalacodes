import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet, onRequestPost } from '../../functions/api/wall/index';
import {
  carryOldWall,
  findWord,
  isWallPosition,
  keepWord,
  OLD_WALL_KEY,
  readWallPage,
  wallPosition,
} from '../../functions/api/wall/_store';
import {
  VISITOR_EMAIL_MAX,
  VISITOR_INTENTION_MAX,
  VISITOR_NAME_MAX,
  withHidden,
  type VisitorIntention,
} from '../../utils/visitorIntentions';
import { memoryWallBucket } from './helpers/wallBucket';

const T0 = Date.UTC(2026, 11, 2);
function word(n: number, pieceId = 'UL-104', extra: Partial<VisitorIntention> = {}): VisitorIntention {
  const ms = T0 + n * 1000;
  const id = `vin-${ms.toString(36)}-${n.toString(16).padStart(16, '0')}`;
  return { id, pieceId, text: `word ${n}`, createdAt: new Date(ms).toISOString(), ...extra };
}

type Shown = { id: string; text: string };
async function readAll(bucket: ReturnType<typeof memoryWallBucket>, pieceId?: string) {
  const seen: Shown[] = [];
  let next: string | null = null;
  let pages = 0;
  do {
    const url = new URL('https://mandalacodes.com/api/wall');
    if (pieceId) url.searchParams.set('pieceId', pieceId);
    if (next) url.searchParams.set('after', next);
    const res = await onRequestGet({ request: new Request(url), env: { ORACLE_PRIVATE: bucket } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { intentions: Shown[]; next: string | null };
    seen.push(...body.intentions);
    next = body.next;
    pages += 1;
  } while (next);
  return { seen, pages };
}

const post = (bucket: ReturnType<typeof memoryWallBucket>, text: string, pieceId = 'UL-104') =>
  onRequestPost({
    request: new Request('https://mandalacodes.com/api/wall', { method: 'POST', body: JSON.stringify({ pieceId, text }) }),
    env: { ORACLE_PRIVATE: bucket },
  });

afterEach(() => vi.restoreAllMocks());

describe('the wall keeps every word for good', () => {
  it('goes well past the old limit of 5,000 and every word can still be reached, newest first', async () => {
    const bucket = memoryWallBucket();
    const total = 6200;
    for (let n = 0; n < total; n++) await keepWord(bucket, word(n, n % 10 ? 'UL-104' : 'UL-103'));

    const everything = await readAll(bucket);
    expect(everything.seen.map((w) => w.text)).toEqual(Array.from({ length: total }, (_, i) => `word ${total - 1 - i}`));
    expect(everything.pages).toBe(31);
    const onePiece = await readAll(bucket, 'UL-103');
    expect(onePiece.seen).toHaveLength(total / 10);
    expect(onePiece.seen.at(-1)?.text).toBe('word 0');
  });

  it('keeps everyone when a crowd posts at the same moment', async () => {
    const bucket = memoryWallBucket();
    const answers = await Promise.all(Array.from({ length: 300 }, (_, i) => post(bucket, `crowd ${i}`)));
    expect(answers.every((r) => r.status === 201)).toBe(true);
    const { seen } = await readAll(bucket);
    expect(new Set(seen.map((w) => w.text)).size).toBe(300);
  });

  it('never writes over a word when a new one arrives', async () => {
    const bucket = memoryWallBucket();
    await keepWord(bucket, word(1));
    const before = new Map(bucket.objects);
    await post(bucket, 'another');
    for (const [key, object] of before) expect(bucket.objects.get(key)).toBe(object);
  });

  it('tries again after a storage hiccup', async () => {
    const bucket = memoryWallBucket();
    const put = bucket.put;
    let failures = 2;
    bucket.put = async (...args) => {
      if (failures-- > 0) throw new Error('hiccup');
      return put(...args);
    };
    expect((await post(bucket, 'held')).status).toBe(201);
    expect((await readAll(bucket)).seen).toHaveLength(1);
    expect((await readAll(bucket, 'UL-104')).seen).toHaveLength(1);
  });

  it('never says a word was kept when it was not', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bucket = memoryWallBucket();
    bucket.put = async () => {
      throw new Error('storage is down');
    };
    expect((await post(bucket, 'lost?')).status).toBe(503);
  });

  it('holds the longest words, name and email there can be', async () => {
    const bucket = memoryWallBucket();
    const full = word(1, 'UL-104', {
      text: '🌕'.repeat(VISITOR_INTENTION_MAX),
      name: '🌕'.repeat(VISITOR_NAME_MAX),
      instagram: 'a'.repeat(30),
      email: '漢'.repeat(VISITOR_EMAIL_MAX),
      hidden: true,
      hiddenAt: new Date().toISOString(),
    });
    await keepWord(bucket, full);
    expect((await readWallPage(bucket, { limit: 5, withHidden: true })).entries).toEqual([full]);
  });
});

describe('pages of the wall', () => {
  it('skips hidden words and carries on when storage answers with short lists', async () => {
    const bucket = memoryWallBucket(3);
    for (let n = 0; n < 20; n++) await keepWord(bucket, word(n, 'UL-104', n % 2 ? { hidden: true } : {}));
    const first = await readWallPage(bucket, { limit: 4 });
    expect(first.entries.map((w) => w.text)).toEqual(['word 18', 'word 16', 'word 14', 'word 12']);
    const second = await readWallPage(bucket, { limit: 100, after: first.next! });
    expect(second.entries.map((w) => w.text)).toEqual(['word 10', 'word 8', 'word 6', 'word 4', 'word 2', 'word 0']);
    expect(second.next).toBeNull();
  });

  it('says there is nothing more when a page ends exactly on the first word', async () => {
    const bucket = memoryWallBucket();
    for (let n = 0; n < 4; n++) await keepWord(bucket, word(n));
    expect((await readWallPage(bucket, { limit: 4 })).next).toBeNull();
  });

  it('finds and hides a word by its id on both walls', async () => {
    const bucket = memoryWallBucket();
    for (let n = 0; n < 3; n++) await keepWord(bucket, word(n));
    await keepWord(bucket, withHidden((await findWord(bucket, word(1).id))!, true, 'now'));
    for (const piece of [undefined, 'UL-104']) {
      expect((await readAll(bucket, piece)).seen.map((w) => w.text)).toEqual(['word 2', 'word 0']);
    }
    expect((await findWord(bucket, word(1).id))?.hidden).toBe(true);
    expect(await findWord(bucket, '../../authoring/x')).toBeNull();
  });

  it('refuses a made-up place on the wall', async () => {
    expect(isWallPosition(wallPosition(word(1).id)!)).toBe(true);
    for (const after of ['x', '../authoring', `0000000000000-${word(1).id}`]) {
      const url = `https://mandalacodes.com/api/wall?after=${encodeURIComponent(after)}`;
      const res = await onRequestGet({ request: new Request(url), env: { ORACLE_PRIVATE: memoryWallBucket() } });
      expect(res.status).toBe(400);
    }
  });
});

describe('the wall from before', () => {
  it('carries the old file across, leaves it in place, and picks up a late addition', async () => {
    const bucket = memoryWallBucket();
    const old = [word(1, 'UL-104', { email: 'a@b.co' }), word(2, 'UL-103'), word(3, 'UL-104', { hidden: true })];
    await bucket.put(OLD_WALL_KEY, JSON.stringify(old));
    expect((await readAll(bucket)).seen.map((w) => w.text)).toEqual(['word 2', 'word 1']);
    expect(await findWord(bucket, old[0].id)).toEqual(old[0]);

    // Hidden here since, then the old site version adds one more to the old file.
    await keepWord(bucket, withHidden(old[1], true, 'now'));
    const later = JSON.stringify([...old, word(4)]);
    await bucket.put(OLD_WALL_KEY, later);
    await carryOldWall(bucket, Date.now() + 61_000);
    expect((await readAll(bucket)).seen.map((w) => w.text)).toEqual(['word 4', 'word 1']);
    expect(bucket.objects.get(OLD_WALL_KEY)?.body).toBe(later);
  });

  it('never treats a damaged old file as an empty wall', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const bucket = memoryWallBucket();
    await bucket.put(OLD_WALL_KEY, '[{"id":');
    expect((await post(bucket, 'new')).status).toBe(201);
    expect((await readAll(bucket)).seen).toHaveLength(1);
    expect(bucket.objects.get(OLD_WALL_KEY)?.body).toBe('[{"id":');
  });
});
