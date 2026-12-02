/**
 * GET /qr/wall/:pieceId  → /wall/:pieceId?ref=qr
 *
 * The QR beside a publicly displayed piece points here, not straight at the
 * page, so the destination can change without reprinting (same indirection
 * as /qr/piece and /qr/:number). The QR carries only the public piece id.
 */
export function onRequest({ params }) {
  const segments = Array.isArray(params.path) ? params.path : params.path ? [params.path] : [];
  const pieceId = (segments[0] || '').trim();
  if (!pieceId || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(pieceId)) {
    return new Response('Not found', { status: 404 });
  }
  return Response.redirect(`https://mandalacodes.com/wall/${encodeURIComponent(pieceId)}?ref=qr`, 302);
}
