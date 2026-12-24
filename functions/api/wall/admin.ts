/**
 * GET  /api/wall/admin   Admin only. Every intention, hidden ones included,
 *                        newest first, for tending after the fact. A page at
 *                        a time: ask again with ?after=<next> for the rest.
 * POST /api/wall/admin   Admin only. Body { id, hidden: boolean }. Hiding
 *                        flips a flag and never deletes, so it can be undone.
 */
import { withHidden } from '../../../utils/visitorIntentions';
import { requireAdmin, isAuthResponse } from '../_lib/auth';
import { carryOldWall, findWord, isWallPosition, json, keepWord, readWallPage, type WallEnv } from './_store';

const ADMIN_PAGE = 200;

interface WallContext {
  request: Request;
  env: WallEnv;
}

export async function onRequestGet({ request, env }: WallContext): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (isAuthResponse(auth)) return auth;
  if (!env.ORACLE_PRIVATE) return json({ ok: true, intentions: [], next: null });
  const after = new URL(request.url).searchParams.get('after') ?? undefined;
  if (after !== undefined && !isWallPosition(after)) return json({ ok: false, error: 'Unknown place on the wall' }, 400);
  await carryOldWall(env.ORACLE_PRIVATE);
  const page = await readWallPage(env.ORACLE_PRIVATE, { limit: ADMIN_PAGE, after, withHidden: true });
  return json({ ok: true, intentions: page.entries, next: page.next });
}

export async function onRequestPost({ request, env }: WallContext): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (isAuthResponse(auth)) return auth;
  const bucket = env.ORACLE_PRIVATE;
  if (!bucket) return json({ ok: false, error: 'Storage unavailable' }, 503);

  let body: { id?: unknown; hidden?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ ok: false, error: 'Invalid JSON' }, 400);
  }
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!id || typeof body.hidden !== 'boolean') {
    return json({ ok: false, error: 'Body must be { id, hidden }' }, 400);
  }
  const found = await findWord(bucket, id);
  if (!found) return json({ ok: false, error: 'No such entry' }, 404);
  const entry = withHidden(found, body.hidden, new Date().toISOString());
  await keepWord(bucket, entry);
  return json({ ok: true, intention: entry });
}
