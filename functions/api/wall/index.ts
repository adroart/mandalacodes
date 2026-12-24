/**
 * GET  /api/wall[?pieceId=…]  Public. Live intentions, newest first: one
 *                             piece's wall, or every piece's when no id.
 *                             Answers { intentions, next }: ask again with
 *                             &after=<next> for the words before those, until
 *                             next is null at the first word ever left.
 *                             lastingSince: see utils/lastingLine.ts.
 * POST /api/wall              Public, no sign in. Body { pieceId, text, name?, instagram?, email? }.
 *                             The email is stored privately and never returned.
 *                             Live at once (shown first, tended after,
 *                             Adrian 2026-12-02). Limited per visitor.
 */
import {
  cleanIntentionText,
  cleanSignature,
  cleanInstagram,
  cleanEmail,
  containsLink,
  genVisitorIntentionId,
  isPlausiblePieceId,
  publicIntention,
  VISITOR_INTENTION_PAGE,
  type VisitorIntention,
} from '../../../utils/visitorIntentions';
import { lastingSince } from '../../../utils/lastingLine';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { checkRateLimit, clientIp, tooManyRequests } from '../_lib/rate-limit.js';
import { carryOldWall, isKnownPiece, isWallPosition, json, keepWord, readWallPage, type WallEnv } from './_store';

interface WallContext {
  request: Request;
  env: WallEnv;
  waitUntil?: (p: Promise<unknown>) => void;
}

/** Everyone at an exhibition can share one wifi address, so this has room for a
 *  crowd at a piece while still stopping a machine that floods the wall. */
const POSTS_PER_HOUR = 120;

const ADMIN_URL = 'https://mandalacodes.com/admin/atlas';

/** Tell the owner a new intention arrived. Never throws, never needs the
 *  visitor's email or IP. Silent when mail is not configured. */
async function notifyOwner(env: WallEnv, entry: VisitorIntention): Promise<void> {
  try {
    if (!env.RESEND_API_KEY) return;
    const to = (env.WALL_NOTIFY_EMAIL || env.ADMIN_EMAILS || '').split(',')[0]?.trim();
    if (!to) return;
    const piece = FULL_ARCHIVE.find((a) => a.id === entry.pieceId)?.title ?? entry.pieceId;
    const lines = [
      `Piece: ${piece}`,
      `Words: ${entry.text}`,
      ...(entry.name ? [`Name: ${entry.name}`] : []),
      `Date: ${entry.createdAt}`,
      '',
      `Hide it, if needed: ${ADMIN_URL}`,
    ];
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `Mandala Codes <${env.RESEND_FROM_EMAIL || 'noreply@mandalacodes.com'}>`,
        to: [to],
        subject: 'New words on the wall',
        text: lines.join('\n'),
      }),
    });
  } catch {
    /* the post must never fail because of mail */
  }
}

export async function onRequestGet({ request, env }: WallContext): Promise<Response> {
  if (!env.ORACLE_PRIVATE) return json({ ok: true, intentions: [], next: null });
  const params = new URL(request.url).searchParams;
  const pieceId = params.get('pieceId') ?? undefined;
  const after = params.get('after') ?? undefined;
  if (pieceId !== undefined && !isPlausiblePieceId(pieceId)) {
    return json({ ok: false, error: 'Unknown piece' }, 400);
  }
  if (after !== undefined && !isWallPosition(after)) return json({ ok: false, error: 'Unknown place on the wall' }, 400);
  await carryOldWall(env.ORACLE_PRIVATE);
  const page = await readWallPage(env.ORACLE_PRIVATE, { limit: VISITOR_INTENTION_PAGE, pieceId, after });
  return json({ ok: true, intentions: page.entries.map(publicIntention), next: page.next, lastingSince: lastingSince() });
}

export async function onRequestPost({ request, env, waitUntil }: WallContext): Promise<Response> {
  const bucket = env.ORACLE_PRIVATE;
  if (!bucket) return json({ ok: false, error: 'The wall is resting. Please try later.' }, 503);

  const { ok: within, retryAfterSec } = await checkRateLimit(
    env,
    `wall:post:${clientIp(request)}`,
    { limit: POSTS_PER_HOUR, windowMs: 60 * 60 * 1000 },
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

  // Honeypot: a hidden form field real visitors never fill. Answer as if it
  // worked, store nothing.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    const fakeText = typeof body.text === 'string' ? body.text.slice(0, 500) : '';
    return json(
      {
        ok: true,
        intention: {
          id: genVisitorIntentionId(),
          pieceId: typeof pieceId === 'string' ? pieceId : '',
          text: fakeText,
          createdAt: new Date().toISOString(),
        },
      },
      201,
    );
  }

  // No links on the wall: entries go live at once, so a link would be public at once.
  if (containsLink(body.text) || containsLink(body.name)) {
    return json({ ok: false, code: 'links_not_allowed', error: "Links can't be left on the wall." }, 400);
  }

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
  try {
    await keepWord(bucket, entry);
  } catch (error) {
    console.error('wall: a word could not be kept', error);
    return json({ ok: false, error: 'That did not go through. Please send again.' }, 503);
  }
  const mail = notifyOwner(env, entry);
  if (waitUntil) waitUntil(mail);
  else await mail;
  return json({ ok: true, intention: publicIntention(entry) }, 201);
}
