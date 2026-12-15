/**
 * The wall is public: anyone may read it and leave an intention, with no
 * sign in and no cookie. The Oracle phone app is bundled onto the phone, so
 * it reaches the wall across origins and the browser asks first. Reading is
 * open to every origin; leaving an intention across origins is answered for
 * the phone app only. The per-visitor limit in index.ts still applies.
 */
const APP_ORIGINS = new Set(['capacitor://localhost', 'ionic://localhost']);

interface WallMiddlewareContext {
  request: Request;
  next(): Promise<Response>;
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const method = request.method.toUpperCase();
  const asked = (request.headers.get('Access-Control-Request-Method') ?? method).toUpperCase();
  const reading = asked === 'GET' || asked === 'HEAD';
  if (reading) return { 'Access-Control-Allow-Origin': '*' };
  if (!APP_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export async function onRequest(context: WallMiddlewareContext): Promise<Response> {
  // Only the public wall itself. The admin view beside it stays same-origin.
  if (new URL(context.request.url).pathname.replace(/\/+$/, '') !== '/api/wall') return context.next();
  const headers = corsHeaders(context.request);
  if (context.request.method.toUpperCase() === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  const response = await context.next();
  const open = new Response(response.body, response);
  for (const [name, value] of Object.entries(headers)) open.headers.set(name, value);
  return open;
}
