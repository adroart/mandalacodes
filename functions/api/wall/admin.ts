/**
 * GET  /api/wall/admin   Admin only. Every intention, hidden ones included,
 *                        newest first, for tending after the fact.
 * POST /api/wall/admin   Admin only. Body { id, hidden: boolean }. Hiding
 *                        flips a flag and never deletes, so it can be undone.
 */
import { planSetHidden } from '../../../utils/visitorIntentions';
import { requireAdmin, isAuthResponse } from '../_lib/auth';
import { json, mutateWall, readWall, type WallEnv } from './_store';

interface WallContext {
  request: Request;
  env: WallEnv;
}

export async function onRequestGet({ request, env }: WallContext): Promise<Response> {
  const auth = await requireAdmin(request, env);
  if (isAuthResponse(auth)) return auth;
  if (!env.ORACLE_PRIVATE) return json({ ok: true, intentions: [] });
  const all = await readWall(env.ORACLE_PRIVATE);
  return json({ ok: true, intentions: all.slice(-500).reverse() });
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
  const hidden = body.hidden;
  const outcome = await mutateWall(bucket, (current) => {
    const plan = planSetHidden(current, id, hidden, new Date().toISOString());
    if (!plan) return json({ ok: false, error: 'No such entry' }, 404);
    return { next: plan.next, result: plan.entry };
  });
  if (outcome instanceof Response) return outcome;
  return json({ ok: true, intention: outcome.result });
}
