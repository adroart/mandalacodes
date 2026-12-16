/**
 * Storage for the intention wall (utils/visitorIntentions.ts holds the rules).
 *
 * One JSON array in the private ORACLE_PRIVATE bucket, under its own prefix.
 * Not the Atlas bucket: that one is frozen evidence and must never be
 * written again (wrangler.toml). Not the media bucket: it is served publicly,
 * which would expose hidden posts. The public only ever sees the wall through
 * GET /api/wall, which drops hidden entries.
 *
 * Writes are read-modify-write with an etag condition, retried on a clash,
 * the same discipline as functions/api/atlas/_helpers.ts mutateJsonArray, so
 * two visitors posting at once never drop each other's words.
 */
import type { VisitorIntention } from '../../../utils/visitorIntentions';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { readCanonicalAtlasState, type CanonicalAtlasEnv } from '../atlas/_canonical';
import type { AuthEnv } from '../_lib/auth';

export const WALL_KEY = 'intention-wall/intentions.json';

interface R2ObjectLike {
  etag: string;
  text(): Promise<string>;
}
export interface WallBucket {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: string,
    options?: {
      httpMetadata?: { contentType?: string };
      onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
    },
  ): Promise<unknown | null>;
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

function parse(text: string): VisitorIntention[] {
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) ? (v as VisitorIntention[]) : [];
  } catch {
    return [];
  }
}

export async function readWall(bucket: WallBucket): Promise<VisitorIntention[]> {
  const obj = await bucket.get(WALL_KEY);
  return obj ? parse(await obj.text()) : [];
}

export async function mutateWall<R>(
  bucket: WallBucket,
  mutate: (current: VisitorIntention[]) => { next: VisitorIntention[]; result: R } | Response,
): Promise<{ ok: true; result: R } | Response> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const obj = await bucket.get(WALL_KEY);
    const current = obj ? parse(await obj.text()) : [];
    const outcome = mutate(current);
    if (outcome instanceof Response) return outcome;
    const put = await bucket.put(WALL_KEY, JSON.stringify(outcome.next), {
      httpMetadata: { contentType: 'application/json' },
      onlyIf: obj ? { etagMatches: obj.etag } : { etagDoesNotMatch: '*' },
    });
    if (put !== null) return { ok: true, result: outcome.result };
  }
  return json({ ok: false, error: 'Busy for a moment. Please send again.' }, 503);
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
