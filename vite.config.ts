import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Serve the static /learn library during dev. In production Cloudflare Pages
 * serves public/learn/... as real files (they win over the SPA fallback), but
 * the dev server doesn't resolve directory indexes, so /learn and
 * /learn/some-article would 404 locally and the seam between the two surfaces
 * could never be checked in dev. Requires public/learn to exist — run
 * `npm run build:content` once (the root build always regenerates it).
 */
const learnStatic = (): Plugin => ({
  name: 'serve-learn-static',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url ?? '').split('?')[0];
      if (!url.startsWith('/learn')) return next();
      const learnRoot = path.resolve(__dirname, 'public');
      const file = path.join(learnRoot, decodeURIComponent(url));
      // Files with extensions (css, xml, images) are served by Vite's own
      // public-dir handling; only directory-style URLs need help.
      if (path.extname(file)) return next();
      const index = path.join(file, 'index.html');
      if (fs.existsSync(index)) {
        res.setHeader('Content-Type', 'text/html');
        res.end(fs.readFileSync(index));
        return;
      }
      if (!fs.existsSync(path.join(learnRoot, 'learn'))) {
        res.statusCode = 503;
        res.end('The /learn library is not built yet — run: npm run build:content');
        return;
      }
      next();
    });
  },
});

/**
 * `vite preview` parity for the prerendered card pages (Track C2). In
 * production, public/_routes.json sends /universal-language/:number to
 * functions/universal-language/[number].js, which explicitly serves
 * dist/universal-language/{number}/index.html — so the trailing slash never
 * matters there. `vite preview`'s static file server has no such function:
 * given the exact route path with no trailing slash it falls through to the
 * SPA's dist/index.html instead of resolving the directory index, which
 * would make a local `npm run preview` lie about what a card page serves.
 * This rewrites the request before the static handler sees it so preview
 * matches the deployed behaviour for a plain card number.
 */
const previewPrerenderedCards = (): Plugin => ({
  name: 'preview-prerendered-cards',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url ?? '').split('?')[0];
      // functions/index.js serves the home page's own file at /.
      if (url === '/' && fs.existsSync(path.join(__dirname, 'dist/home.html'))) {
        req.url = `/home.html${req.url?.slice(url.length) ?? ''}`;
        return next();
      }
      // Preview's static server does not resolve bare directory URLs the way
      // Pages does. Exercise the real Astro document for both /learn and slugs.
      if (/^\/learn(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(url)) {
        const relative = `${url.replace(/\/$/, '')}/index.html`;
        if (fs.existsSync(path.join(__dirname, 'dist', relative))) {
          req.url = `${relative}${req.url?.slice(url.length) ?? ''}`;
        }
        return next();
      }
      const match = url.match(/^\/universal-language\/(\d+)$/);
      if (/^\/(?:about|artists(?:\/[a-z0-9-]+)?|light-codes(?:\/[a-z0-9-]+)?)\/?$/.test(url)) {
        const relative = `${url.replace(/\/$/, '')}/index.html`;
        if (fs.existsSync(path.join(__dirname, 'dist', relative))) {
          req.url = `${relative}${req.url?.slice(url.length) ?? ''}`;
        }
        return next();
      }
      if (!match) return next();
      const number = Number(match[1]);
      if (!Number.isInteger(number) || number < 1 || number > 64) return next();
      req.url = `/universal-language/${number}/index.html${req.url?.slice(url.length) ?? ''}`;
      next();
    });
  },
});

// Offline support for the oracle (reading deck + Hologenetic Profile), scoped
// by what gets cached rather than by route — see docs/offline-oracle.md.
// Precache is deliberately narrow (the always-needed shell); everything else — the 64 cards' text/art, and anything from
// Atlas/admin/account a visitor happens to open — is cached at runtime the
// first time it's actually fetched, so a device that never visits those
// surfaces never downloads their (much larger) chunks.
const vitePWA = VitePWA({
  registerType: 'autoUpdate',
  manifest: false, // public/site.webmanifest is hand-maintained and already linked from index.html
  injectRegister: 'script-defer',
  workbox: {
    globDirectory: 'dist',
    globPatterns: [
      '*.html',
      'assets/index-*.{js,css}',
      'assets/*.woff2',
      'favicon.svg',
      'site.webmanifest',
    ],
    /* No precache answer for navigations. With navigateFallback set, every
       document request was served the precached index.html, online or not, so
       the first load after a deploy showed the previous build and only the
       second load showed the new one (measured 2026-09-23 on a branch preview:
       old card text with a controlling worker, new text after one reload).
       Pages now go to the network first; see the 'navigate' rule below. null,
       not undefined: vite-plugin-pwa fills in 'index.html' when it is absent. */
    navigateFallback: null,
    // The precache route runs before runtimeCaching and, by default, answers
    // a request for '/' with the precached index.html. null keeps the home
    // page on the same network-first rule as every other page.
    directoryIndex: null,
    cleanupOutdatedCaches: true,
    /* Without these two the worker installs and then SITS in "waiting" until
       every tab of the site is closed, because the only skipWaiting workbox
       writes by default is one that fires on a SKIP_WAITING message nobody
       sends (injectRegister: 'script-defer' registers the worker and nothing
       else). Measured on the live site: a new worker stayed waiting through a
       full navigation and the browser kept serving the previous build's
       index.html out of the precache, so anyone who leaves a tab open, or has
       the app installed, is frozen on whatever version they first arrived on.
       skipWaiting activates the new worker at once, clientsClaim hands it the
       pages already open, and the next navigation serves the new build. Safe
       here because every chunk filename is content-hashed: a page mid-session
       that asks for an old chunk still finds it in the runtime cache. */
    skipWaiting: true,
    clientsClaim: true,
    runtimeCaching: [
      {
        // Document navigations: the network answers whenever it can, so the
        // first load after a deploy is the new build. Offline, or after 3
        // seconds with no answer, the precached app shell stands in, which is
        // what every navigation got before. No page is stored here on purpose:
        // a stored page from an older build would point at chunk hashes the
        // precache has already cleaned out, so offline the current shell is
        // the only document that is sure to boot.
        //
        // Learn and the LED designer are independently built static
        // applications, and /api and /qr are Functions. Their navigations are
        // left to the browser, so they reach their own HTML even in an
        // already controlled Oracle tab (including bare paths and query
        // strings). The patterns live inside the matcher because workbox
        // copies this function into sw.js as source text, without its scope.
        urlPattern: ({ request, url, sameOrigin }) =>
          sameOrigin &&
          request.mode === 'navigate' &&
          ![/^\/api(?:\/|$)/, /^\/qr(?:\/|$)/, /^\/learn(?:\/|$)/, /^\/design(?:\/|$)/].some((re) => re.test(url.pathname)),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'oracle-pages',
          networkTimeoutSeconds: 3,
          plugins: [
            {
              cacheWillUpdate: async () => null,
              cachedResponseWillBeUsed: async ({ cachedResponse }) =>
                cachedResponse || (await caches.match('/index.html', { ignoreSearch: true })),
            },
          ],
        },
      },
      {
        // Every other same-origin JS/CSS chunk (the 64 card readings, the
        // deck index, Atlas, admin, …) — cached the first time a visit
        // actually loads it. Content-hashed filenames never change under a
        // given URL, so CacheFirst never needs to revalidate.
        urlPattern: ({ url, sameOrigin }) =>
          sameOrigin && url.pathname.startsWith('/assets/') && /\.(?:js|css)$/.test(url.pathname),
        handler: 'CacheFirst',
        options: {
          cacheName: 'oracle-app-chunks',
          expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 180 },
          // A chunk URL the edge is not serving (mid-deploy) used to come
          // back as the SPA's index.html with a 200, and CacheFirst kept that
          // HTML for 180 days, so the card never loaded again on that device.
          // Only store a real script or stylesheet.
          plugins: [
            {
              cacheWillUpdate: async ({ response }) => {
                const type = response.headers.get('content-type') || '';
                return response.status === 200 && /javascript|css/i.test(type) ? response : null;
              },
            },
          ],
        },
      },
      {
        // The birth-place list (~4 MB, ~650 KB compressed). It was precached,
        // so every first visit downloaded it alongside the page being opened.
        // Now it is stored when someone searches for a birth place, or at the
        // end of the quiet warm pass (lib/oracle/offlineWarm.ts). Its name is
        // not hashed, so a stored copy is refreshed behind the answer.
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/data/cities-index.json',
        handler: 'StaleWhileRevalidate',
        options: { cacheName: 'oracle-places', cacheableResponse: { statuses: [200] } },
      },
      // The artwork is deliberately NOT cached by the worker.
      //
      // It was, under CacheFirst, and the rule rested on a premise that is not
      // true: the comment said every <img> rendering a piece sets
      // crossOrigin="anonymous", so every cached response would be a real one.
      // Seven img tags fetch the same host without it (AdminAtlas,
      // AdminPieceContent, PiecePage, ArtworkPlate, StewardClaim), so opaque
      // and CORS responses shared one cache under the same keys, and a return
      // visit replayed an entry the request could not accept.
      //
      // Measured on the live site, twice, before and after the skipWaiting
      // change landed: a first visit loaded the card artwork and lost 37 to 57
      // of the prefetched images, and the return visit rendered 0 of 2, both
      // of them broken. Firefox reported it as the worker rejecting the fetch
      // and then the image failing CORS; Chrome as a bare ERR_FAILED.
      //
      // Nothing is given up by removing it, and that was worth measuring
      // rather than assuming, because the obvious objection is that offline
      // artwork is lost. Warm the worker on the live site and then read its
      // caches: there is no oracle-artwork cache. Not a thin one, none, while
      // the precache holds 31 entries and the chunk cache 82. The rule was
      // storing nothing and breaking the request on the way past, which fits
      // its own original comment: opaque entries cannot be size-checked, so
      // the expiration plugin rejects them and the fetch fails with them.
      // Offline, with the rule live, the deck and the card render 0 of 66.
      //
      // So this removes a rule that cost every visitor their artwork and
      // bought nobody an offline image. The browser's own cache still holds
      // these immutable, far-future media URLs on a repeat visit.
    ],
  },
});

export default defineConfig({
  plugins: [react(), learnStatic(), previewPrerenderedCards(), vitePWA],
  resolve: {
    alias: {
      '@': '/',
    },
  },
  server: {
    port: 2222,
    strictPort: true,
    proxy: { '/media/': { target: 'https://mandalacodes.com', changeOrigin: true } },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
