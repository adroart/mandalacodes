/**
 * GET  /api/wall[?pieceId=…]  Public. Live intentions, newest first: one
 *                             piece's wall, or every piece's when no id.
 * POST /api/wall              Public, no sign in. Body { pieceId, text, name?, instagram?, email? }.
 *                             The email is stored privately and never returned.
 *                             Live at once (shown first, tended after,
 *                             Adrian 2026-12-02). Limited per visitor.
 */
import {
  appendVisitorIntention,
  cleanIntentionText,
  cleanSignature,
  cleanInstagram,
  cleanEmail,
  genVisitorIntentionId,
  isPlausiblePieceId,
  publicWall,
  type VisitorIntention,
} from '../../../utils/visitorIntentions';
import { checkRateLimit, clientIp, tooManyRequests } from '../_lib/rate-limit.js';
import { isKnownPiece, json, mutateWall, readWall, type WallEnv } from './_store';

interface WallContext {
  request: Request;
  env: WallEnv;
}

export async function onRequestGet({ request, env }: WallContext): Promise<Response> {
  if (!env.ORACLE_PRIVATE) return json({ ok: true, intentions: [] });
  const pieceId = new URL(request.url).searchParams.get('pieceId') ?? undefined;
  if (pieceId !== undefined && !isPlausiblePieceId(pieceId)) {
    return json({ ok: false, error: 'Unknown piece' }, 400);
  }
  const all = await readWall(env.ORACLE_PRIVATE);
  return json({ ok: true, intentions: publicWall(all, pieceId) });
}

export async function onRequestPost({ request, env }: WallContext): Promise<Response> {
  const bucket = env.ORACLE_PRIVATE;
  if (!bucket) return json({ ok: false, error: 'The wall is resting. Please try later.' }, 503);

  const { ok: within, retryAfterSec } = await checkRateLimit(
    env,
    `wall:post:${clientIp(request)}`,
    { limit: 6, windowMs: 60 * 60 * 1000 },
  );
  if (!within) return tooManyRequests(retryAfterSec);

  let body: Record<string, unknown>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Invalid request' }, 400);
  }

  const pieceId = body.pieceId;
  if (!isPlausiblePieceId(pieceId) || !(await isKnownPiece(pieceId, request, env))) {
    return json({ ok: false, error: 'Unknown piece' }, 400);
  }
  const cleaned = cleanIntentionText(body.text);
  if ('error' in cleaned) return json({ ok: false, error: cleaned.error }, 400);
  const signed = cleanSignature(body.name);
  if ('error' in signed) return json({ ok: false, error: signed.error }, 400);
  const insta = cleanInstagram(body.instagram);
  if ('error' in insta) return json({ ok: false, error: insta.error }, 400);
  const email = cleanEmail(body.email);
  if ('error' in email) return json({ ok: false, error: email.error }, 400);

  const entry: VisitorIntention = {
    id: genVisitorIntentionId(),
    pieceId,
    text: cleaned.text,
    createdAt: new Date().toISOString(),
  };
  if (signed.name) entry.name = signed.name;
  if (insta.value) entry.instagram = insta.value;
  if (email.value) entry.email = email.value;
  const outcome = await mutateWall(bucket, (current) => ({
    next: appendVisitorIntention(current, entry),
    result: entry,
  }));
  if (outcome instanceof Response) return outcome;
  const { id, createdAt, text, name, instagram } = outcome.result;
  return json(
    {
      ok: true,
      intention: { id, pieceId, text, createdAt, ...(name ? { name } : {}), ...(instagram ? { instagram } : {}) },
    },
    201,
  );
}
