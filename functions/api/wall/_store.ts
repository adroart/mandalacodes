/**
 * Storage for the intention wall (utils/visitorIntentions.ts holds the rules).
 *
 * Every word is kept for good (Adrian, 2026-12-24: "Keep every word for good
 * ... make sure if it becomes a massive project, people don't get dropped").
 * So each word is its own object, and nothing here trims or deletes:
 *
 *   intention-wall/all/<newest-first stamp>-<id>.json
 *   intention-wall/pieces/<pieceId>/<newest-first stamp>-<id>.json
 *
 * Two people posting at the same second write two different objects, so
 * neither waits for or overwrites the other (R2 allows one write a second to
 * any single object, which a shared file would hit at a busy opening). The
 * stamp counts down, so R2's own listing order is newest first, and a page
 * costs the same however large the wall grows. The words travel in each
 * object's metadata too, so one listing call returns a whole page.
 *
 * In the private ORACLE_PRIVATE bucket, under its own prefix. Not the Atlas
 * bucket: that one is frozen evidence and must never be written again
 * (wrangler.toml). Not the media bucket: it is served publicly, which would
 * expose hidden posts and emails. The public only ever sees the wall through
 * GET /api/wall, which drops hidden entries.
 *
 * Before 2026-12-24 the wall was one array, intention-wall/intentions.json,
 * that dropped its oldest past 5,000. carryOldWall copies it across; the old
 * file is left where it is.
 */
import type { VisitorIntention } from '../../../utils/visitorIntentions';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { readCanonicalAtlasState, type CanonicalAtlasEnv } from '../atlas/_canonical';
import type { AuthEnv } from '../_lib/auth';

export const WALL_PREFIX = 'intention-wall/';
export const OLD_WALL_KEY = `${WALL_PREFIX}intentions.json`;
export const OLD_WALL_CARRIED_KEY = `${WALL_PREFIX}carried`;

interface R2ObjectLike {
  etag: string;
  text(): Promise<string>;
}
interface R2ListedLike {
  key: string;
  customMetadata?: Record<string, string>;
}
export interface WallBucket {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: string,
    options?: {
      httpMetadata?: { contentType?: string };
      customMetadata?: Record<string, string>;
      onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
    },
  ): Promise<unknown | null>;
  list(options: {
    prefix: string;
    limit?: number;
    startAfter?: string;
    include?: Array<'customMetadata'>;
  }): Promise<{ objects: R2ListedLike[]; truncated: boolean }>;
}

export interface WallEnv extends CanonicalAtlasEnv, AuthEnv {
  ORACLE_PRIVATE?: WallBucket;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  WALL_NOTIFY_EMAIL?: string;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

// ── Names ──────────────────────────────────────────────────────────────────

const ID = /^vin-([0-9a-z]{1,10})-[0-9a-f]{16}$/;
const LAST_MS = 9_999_999_999_999;

/** The part of a word's name that orders it, newest first. It is made from
 *  the id alone, so a word is found by its id without searching the wall.
 *  Null when the id is not one this wall gives out. */
export function wallPosition(id: string): string | null {
  const made = ID.exec(id);
  if (!made) return null;
  const ms = parseInt(made[1], 36);
  if (!(ms >= 0 && ms <= LAST_MS)) return null;
  return `${String(LAST_MS - ms).padStart(13, '0')}-${id}`;
}

/** Whether a "carry on from here" value from a caller is a real position. */
export function isWallPosition(value: string): boolean {
  return wallPosition(value.slice(14)) === value;
}

const allPrefix = `${WALL_PREFIX}all/`;
const piecePrefix = (pieceId: string) => `${WALL_PREFIX}pieces/${pieceId}/`;

// ── One word ───────────────────────────────────────────────────────────────

/** Metadata travels as headers, so the words go in as base64 of UTF-8. The
 *  longest word, name and email together stay well under R2's 8 KB. */
function pack(entry: VisitorIntention): string {
  let bytes = '';
  for (const b of new TextEncoder().encode(JSON.stringify(entry))) bytes += String.fromCharCode(b);
  return btoa(bytes);
}
function unpack(packed: string): VisitorIntention {
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0))));
}

/** A brief storage hiccup should not cost anyone their words. */
async function steady<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((wait) => setTimeout(wait, 100 * 2 ** attempt * (0.5 + Math.random())));
    }
  }
}

/** Write one word to the whole wall and to its piece's wall. Throws when
 *  either copy could not be kept, so nobody is told their words are safe when
 *  they are not. `onlyNew` leaves a copy that is already there untouched. */
export async function keepWord(bucket: WallBucket, entry: VisitorIntention, onlyNew = false): Promise<void> {
  const position = wallPosition(entry.id);
  if (!position) throw new Error(`wall: unexpected id ${entry.id}`);
  const body = JSON.stringify(entry);
  const options = {
    httpMetadata: { contentType: 'application/json' },
    customMetadata: { entry: pack(entry) },
    ...(onlyNew ? { onlyIf: { etagDoesNotMatch: '*' } } : {}),
  };
  await Promise.all(
    [allPrefix, piecePrefix(entry.pieceId)].map((prefix) =>
      steady(() => bucket.put(`${prefix}${position}.json`, body, options)),
    ),
  );
}

/** One word by its id, hidden or not. */
export async function findWord(bucket: WallBucket, id: string): Promise<VisitorIntention | null> {
  const position = wallPosition(id);
  if (!position) return null;
  const obj = await bucket.get(`${allPrefix}${position}.json`);
  return obj ? (JSON.parse(await obj.text()) as VisitorIntention) : null;
}

// ── A page of the wall ─────────────────────────────────────────────────────

export interface WallPage {
  /** Newest first. */
  entries: VisitorIntention[];
  /** Pass back as `after` for the words before these. Null at the first word ever left. */
  next: string | null;
}

/** How many listing calls one page may take when many words are hidden. */
const LISTS_PER_PAGE = 10;

export async function readWallPage(
  bucket: WallBucket,
  options: { limit: number; pieceId?: string; after?: string; withHidden?: boolean },
): Promise<WallPage> {
  const prefix = options.pieceId ? piecePrefix(options.pieceId) : allPrefix;
  const entries: VisitorIntention[] = [];
  let last = options.after ? `${prefix}${options.after}.json` : undefined;
  for (let call = 0; call < LISTS_PER_PAGE; call++) {
    const startAfter = last;
    // One more than needed, so the page knows whether anything comes before it.
    const page = await steady(() =>
      bucket.list({
        prefix,
        limit: Math.min(1000, options.limit - entries.length + 1),
        include: ['customMetadata'],
        ...(startAfter ? { startAfter } : {}),
      }),
    );
    for (const object of page.objects) {
      if (entries.length === options.limit) return { entries, next: positionOf(last!, prefix) };
      last = object.key;
      const packed = object.customMetadata?.entry;
      const entry = packed ? unpack(packed) : await readBody(bucket, object.key);
      if (entry && (options.withHidden || !entry.hidden)) entries.push(entry);
    }
    if (!page.truncated) return { entries, next: null };
  }
  return { entries, next: last ? positionOf(last, prefix) : null };
}

const positionOf = (key: string, prefix: string) => key.slice(prefix.length, -'.json'.length);

async function readBody(bucket: WallBucket, key: string): Promise<VisitorIntention | null> {
  const obj = await bucket.get(key);
  return obj ? (JSON.parse(await obj.text()) as VisitorIntention) : null;
}

// ── The wall from before ───────────────────────────────────────────────────

/** When this worker last saw the old wall fully carried. Looked at again after
 *  a minute, because a site version from before this change may still be adding
 *  to the old file while the new one goes live. */
const carriedAt = new WeakMap<WallBucket, number>();
const CARRY_CHECK_MS = 60_000;

/**
 * Copy the old single-file wall into the new one, once for each version of
 * the old file. The live wall was empty on 2026-12-24, so this is one small
 * step. Safe to repeat: a word already carried is left alone, unless the old
 * file says it was hidden. Never writes the old file. A problem here is
 * logged and tried again next time; it never stops a visitor.
 */
export async function carryOldWall(bucket: WallBucket, now = Date.now()): Promise<void> {
  const checked = carriedAt.get(bucket);
  if (checked !== undefined && now - checked < CARRY_CHECK_MS) return;
  try {
    const [old, mark] = await Promise.all([bucket.get(OLD_WALL_KEY), bucket.get(OLD_WALL_CARRIED_KEY)]);
    if (old && (await mark?.text()) !== old.etag) {
      for (const word of JSON.parse(await old.text()) as VisitorIntention[]) await keepWord(bucket, word, !word.hidden);
      await bucket.put(OLD_WALL_CARRIED_KEY, old.etag);
    }
    carriedAt.set(bucket, now);
  } catch (error) {
    console.error('wall: the old wall could not be carried over yet', error);
  }
}

const ARCHIVE_IDS = new Set(FULL_ARCHIVE.map((a) => a.id));

/** A wall exists for a piece in the archive, or for any piece the canonical
 *  public Atlas lists. The Atlas lookup only runs for ids outside the archive. */
export async function isKnownPiece(
  pieceId: string,
  request: Request,
  env: WallEnv,
): Promise<boolean> {
  if (ARCHIVE_IDS.has(pieceId)) return true;
  const state = await readCanonicalAtlasState(request, env);
  return !!state?.pieces.some((p) => p.pieceId === pieceId);
}
