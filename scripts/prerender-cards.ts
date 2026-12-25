/**
 * Prerender static SEO pages for the 64 Universal Language card routes
 * (Track C2, todo/plans/overarching-plan.md). The cards are pure client
 * routes (/universal-language/:number) with nothing behind them until React
 * hydrates, so no crawler that doesn't execute JS ever sees a card's title,
 * description, or artwork.
 *
 * This writes dist/universal-language/{N}/index.html for N = 1..64 by
 * templating the already-built dist/index.html: same script/link tags
 * (so the SPA boots identically). Two things differ. The <head> carries the
 * card's title, description, canonical, Open Graph / Twitter tags, and a
 * JSON-LD CreativeWork block. And #root carries the card's whole reading and
 * its links to the artwork as plain HTML (scripts/cardPageBody.ts), under the
 * loading screen, until index.tsx clears #root and mounts the app. No headless
 * browser involved. It also adds the 64 cards to dist/llms.txt.
 *
 * The deck page and the home address get the same treatment, with the words of
 * scripts/deckPageBody.ts: dist/universal-language.html, which Pages serves at
 * /universal-language, and dist/home.html, which functions/index.js serves at /.
 * The Systems page gets its own words too (scripts/systemsPageBody.ts), in
 * dist/the-systems.html.
 * dist/index.html itself stays wordless, because it is every other page's shell.
 *
 * The per-card image reuses the same square media crop
 * (functions/universal-language/[number].js's OG_CROP) that the edge
 * function has served as the card's share preview since it existed —
 * functions/universal-language/[number].js now serves these prerendered
 * files directly instead of rewriting tags at request time, so this script
 * is the single place that generates them.
 *
 * Must run AFTER `vite build` (needs dist/index.html to exist) and BEFORE
 * the postbuild CSP step (scripts/build-csp-headers.mjs), which rewrites
 * dist/_headers from every .html file actually in dist/ — see package.json,
 * where "build" chains vite build -> this script, and "postbuild" (the CSP
 * step) runs after the whole "build" script via npm's lifecycle hook, so it
 * always sees these files.
 *
 *   tsx scripts/prerender-cards.ts
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { artDesignHref } from '../lib/atlas/artSite';
import { ulPieceForCard } from '../utils/universalLanguage';
import { escapeHtml, renderCardBody, renderDeckList, type LibraryArticle } from './cardPageBody';
import { deckSchema, renderDeckBody } from './deckPageBody';
import { renderSystemsBody, systemsSchema } from './systemsPageBody';
import { resolveSeoConfig } from '../useSeoMeta';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://mandalacodes.com';

interface CorpusCard {
  number: number;
  card_name: string;
  keywords: string[];
  essence: string;
  artworks: Array<{ coverImage?: string }>;
}

/* While the app loads, the words sit clipped under the loading screen, so the
   page looks and scrolls exactly as it did when only that screen was there.
   Without JavaScript the screen steps aside and the words are the page. */
const BODY_STYLE = `<style>
      .card-words { position: absolute; inset: 0; height: 100vh; overflow: hidden; }
      /* Not fetched until someone needs it: the live reading loads its own artwork first. */
      .card-words figure { display: none; }
      #root > .initial-loader { position: fixed; inset: 0; z-index: 1; }
    </style>
    <noscript><style>
      html, body { background: var(--loader-bg) !important; }
      #root > .initial-loader { display: none !important; }
      .card-words { position: static; height: auto; overflow: visible; box-sizing: border-box; max-width: 680px; margin: 0 auto; padding: 48px 20px; color: var(--loader-ink); font-family: var(--font-reading); font-size: 18px; line-height: 1.6; }
      .card-words h1, .card-words h2, .card-words h3 { font-family: var(--font-display); font-weight: 400; line-height: 1.2; margin: 1.6em 0 0.5em; }
      .card-words h1 { font-size: 40px; margin-top: 0; }
      .card-words h2 { font-size: 30px; }
      .card-words h3 { font-size: 22px; }
      .card-words p, .card-words ul, .card-words figure { display: block; margin: 0 0 1em; }
      .card-words a { color: var(--loader-accent); text-decoration: underline; }
      .card-words img { max-width: 100%; height: auto; }
    </style></noscript>`;
const ROOT_OPEN = '<div id="root">';
const LOADER_OPEN = '<div class="initial-loader"';

function firstSentence(essence: string, keywords: string[]): string {
  const sentence = essence.split(/(?<=[.!?])\s+/)[0]?.trim();
  const base = sentence || keywords.join(', ') || essence.trim();
  if (base.length <= 160) return base;
  const cut = base.slice(0, 157);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : 157)}…`;
}

/** Lay a page's words under the loading screen, inside #root. */
function withWords(template: string, headTag: string, head: string, words: string): string {
  return template
    .replace(headTag, () => `<head>${head}</head>`)
    .replace(ROOT_OPEN, () => `${ROOT_OPEN}\n        <main id="main-content" class="card-words">\n${words}\n</main>\n        `)
    // The loading words are not part of the page, so no search result quotes them.
    .replace(LOADER_OPEN, () => `<div data-nosnippet class="initial-loader"`);
}

async function main() {
  const distDir = resolve(root, 'dist');
  const template = await readFile(resolve(distDir, 'index.html'), 'utf8');

  const headMatch = template.match(/<head>([\s\S]*?)<\/head>/);
  if (!headMatch) throw new Error('[prerender] dist/index.html has no <head>...</head> to template');

  const moduleScriptAnchor = /(<script type="module" crossorigin src="\/assets\/)/;
  if (!moduleScriptAnchor.test(headMatch[1])) {
    throw new Error('[prerender] dist/index.html head is missing the expected module script tag — template shape changed, update this script');
  }

  if (template.split(ROOT_OPEN).length !== 2 || template.split(LOADER_OPEN).length !== 2) {
    throw new Error('[prerender] dist/index.html is missing #root or its loading screen — template shape changed, update this script');
  }

  // Written by build:content. A build without the library simply has no related articles.
  const articles = await readFile(resolve(distDir, 'learn/articles.json'), 'utf8')
    .then((text) => JSON.parse(text) as LibraryArticle[], () => [] as LibraryArticle[]);

  const raw = await readFile(resolve(root, 'data/oracle-corpus.json'), 'utf8');
  const { cards } = JSON.parse(raw) as { cards: CorpusCard[] };
  if (cards.length !== 64) {
    throw new Error(`[prerender] expected 64 cards in data/oracle-corpus.json, found ${cards.length}`);
  }

  let written = 0;
  for (const card of cards) {
    const number = card.number;
    const canonical = `${SITE_URL}/universal-language/${number}`;
    const title = `${card.card_name} · Code ${number} · Universal Language · Mandala Codes`;
    const description = firstSentence(card.essence, card.keywords);
    const imageId = card.artworks[0]?.coverImage;
    if (!imageId) throw new Error(`[prerender] card ${number} has no artwork coverImage to build an og:image from`);
    const piece = ulPieceForCard(number);
    if (!piece) throw new Error(`[prerender] card ${number} has no artwork to link to`);
    const image = `${SITE_URL}/media/image/${imageId.split('/').map(encodeURIComponent).join('/')}?w=400&h=400&gravity=center`;

    const titleEsc = escapeHtml(title);
    const descEsc = escapeHtml(description);

    let head = headMatch[1]
      .replace(/<title>[^<]*<\/title>/, `<title>${titleEsc}</title>`)
      .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${descEsc}$2`)
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${titleEsc}$2`)
      .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${descEsc}$2`)
      .replace(/(<meta\s+property="og:image"\s+content=")[^"]*(")/, `$1${image}$2`)
      .replace(/(<meta\s+property="og:image:width"\s+content=")[^"]*(")/, `$1300$2`)
      .replace(/(<meta\s+property="og:image:height"\s+content=")[^"]*(")/, `$1300$2`)
      .replace(/(<meta\s+name="twitter:card"\s+content=")[^"]*(")/, `$1summary$2`)
      .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${titleEsc}$2`)
      .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${descEsc}$2`)
      .replace(/(<meta\s+name="twitter:image"\s+content=")[^"]*(")/, `$1${image}$2`);

    const creativeWork = {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      '@id': `${canonical}#creativework`,
      name: title,
      url: canonical,
      description,
      image,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      creator: { '@type': 'Person', name: 'Adrian Rasmussen' },
      keywords: card.keywords,
      about: {
        '@type': 'VisualArtwork',
        name: card.card_name,
        url: artDesignHref(piece.id, number),
        image,
        creator: { '@type': 'Person', name: 'Adrian Rasmussen' },
      },
    };

    const extraTags = [
      `<link rel="canonical" href="${canonical}" />`,
      `<meta property="og:url" content="${canonical}" />`,
      '<script type="application/ld+json">',
      JSON.stringify(creativeWork),
      '</script>',
      BODY_STYLE,
    ].join('\n    ');

    head = head.replace(moduleScriptAnchor, `${extraTags}\n    $1`);

    const manuscript = await readFile(resolve(root, 'oracle/cards', `${String(number).padStart(2, '0')}.md`), 'utf8');
    const html = withWords(template, headMatch[0], head, renderCardBody(number, manuscript, articles));

    const outDir = resolve(distDir, 'universal-language', String(number));
    await mkdir(outDir, { recursive: true });
    await writeFile(resolve(outDir, 'index.html'), html);
    written++;
  }

  const deckBody = renderDeckBody();
  const deckUrl = `${SITE_URL}/universal-language`;
  const deck = resolveSeoConfig('/universal-language');
  const deckData = deckSchema(SITE_URL, deck.title, deck.description);
  const systemsUrl = `${SITE_URL}/the-systems`;
  const systems = resolveSeoConfig('/the-systems');
  // The app sends the home address on to the deck, so both name the deck as
  // the one address to index. The home page keeps its own title and preview.
  const pages = [
    { file: 'universal-language.html', seo: deck, canonical: deckUrl, ogUrl: deckUrl, schema: deckData, body: deckBody },
    { file: 'home.html', seo: null, canonical: deckUrl, ogUrl: SITE_URL, schema: deckData, body: deckBody },
    { file: 'the-systems.html', seo: systems, canonical: systemsUrl, ogUrl: systemsUrl, schema: systemsSchema(SITE_URL, systems.title, systems.description), body: renderSystemsBody() },
  ];
  for (const { file, seo, canonical, ogUrl, schema, body } of pages) {
    let head = headMatch[1];
    if (seo) {
      const title = escapeHtml(seo.title);
      const description = escapeHtml(seo.description);
      head = head
        .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
        .replace(/(<meta\s+(?:property="og:title"|name="twitter:title")\s+content=")[^"]*(")/g, (_, a, b) => `${a}${title}${b}`)
        .replace(/(<meta\s+(?:name="description"|property="og:description"|name="twitter:description")\s+content=")[^"]*(")/g, (_, a, b) => `${a}${description}${b}`);
    }
    const tags = [
      `<link rel="canonical" href="${canonical}" />`,
      `<meta property="og:url" content="${ogUrl}" />`,
      '<script type="application/ld+json">',
      JSON.stringify(schema).replace(/</g, '\\u003c'),
      '</script>',
      BODY_STYLE,
    ].join('\n    ');
    head = head.replace(moduleScriptAnchor, (anchor) => `${tags}\n    ${anchor}`);
    await writeFile(resolve(distDir, file), withWords(template, headMatch[0], head, body));
  }

  const llmsPath = resolve(distDir, 'llms.txt');
  const llms = await readFile(llmsPath, 'utf8');
  const optional = '## Optional';
  if (!llms.includes(optional)) throw new Error('[prerender] dist/llms.txt has no "## Optional" section to put the cards before');
  await writeFile(llmsPath, llms.replace(optional, () => `${renderDeckList(SITE_URL)}\n${optional}`));

  console.log(`[prerender] wrote ${written} card pages → dist/universal-language/{1..64}/index.html, and the deck, home and Systems pages`);
}

await main();
