/**
 * Cloudflare Pages Function for the home address, /
 *
 * dist/index.html is the shell every page without its own file falls back to,
 * so the home page's words cannot live in it: every other page would carry
 * them too. The build writes them to dist/home.html (scripts/prerender-cards.ts)
 * and this serves that file at /. It boots the same app.
 *
 * led.mandalacodes.com shares this bundle and has a different home page, so it
 * keeps the plain shell. So does any request for which home.html is missing.
 */
export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (url.hostname.startsWith('led.') || !['GET', 'HEAD'].includes(request.method)) return next();
  // Pages serves home.html at /home and redirects the .html address there.
  const home = await env.ASSETS.fetch(new Request(new URL('/home', url).toString(), { method: 'GET' }));
  const html = home.ok ? await home.text() : '';
  // A missing file comes back as the plain shell with a 200, so look for the words.
  if (!html.includes('class="card-words"')) return next();
  return new Response(request.method === 'HEAD' ? null : html, {
    headers: { 'content-type': 'text/html;charset=UTF-8', 'cache-control': 'no-cache' },
  });
}
