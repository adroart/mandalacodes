# Mandala Codes

## In plain words

Mandala Codes is an oracle you can read on your phone: [mandalacodes.com](https://mandalacodes.com). It has 64 cards, each with its own mandala, and each card is explained through the I Ching, Gene Keys and Human Design.

**What you can do**

- **Deck:** draw a card, or open any of the 64.
- **The Systems:** find out what the I Ching, Gene Keys and Human Design are.
- **Learn:** read about mandalas and where they come from.
- **Atlas:** see the artworks and where they live.
- **Account:** keep your birth chart, saved cards and pieces.

**How it connects.** The paintings are sold on the [art website](https://adrianrasmussen.com), never here. A card's link to the original takes you there. The code on a printed plaque opens its card here.

## For whoever works on the code

The Universal Language oracle — a reading deck of 64 mandalas connecting the I Ching, Gene Keys, and Human Design. Lives at [mandalacodes.com](https://mandalacodes.com).

## Stack

- Vite + React 18 + TypeScript + Tailwind CSS 4 + React Router v7
- Cloudflare Pages (auto-deploys from `main`)
- Cloudflare Functions for `/qr/:n` redirects + per-card OG meta injection
- Authored source of truth for all 64 cards: `oracle/cards/01.md` through `64.md`
- Deterministic hosted artifacts: `data/oracle-corpus.json` and `data/oracle-search-index.json`

For where each folder and file belongs, see [`docs/STRUCTURE.md`](docs/STRUCTURE.md).

## Run locally

```bash
npm install
npm run dev      # http://localhost:2222
npm run build    # production build to dist/
```

The browser reads the card Markdown directly. The REST API and hosted MCP read
generated artifacts built from the same validated Markdown corpus; the local
MCP reads the manuscripts from disk. Artwork metadata is linked separately
from `data/mockData.ts`, and live personal invocations remain in their versioned
D1/private-R2 publication system. See [`oracle/INDEX.md`](oracle/INDEX.md) for
the human-and-agent infrastructure map and [`oracle/PARSER_SPEC.md`](oracle/PARSER_SPEC.md)
for the runtime contract.

## Writing (Learn library)

Articles live in `content-site/` (Astro + Keystatic) and publish as static
HTML under `/learn/*`. Run `npm run write` and open
http://localhost:4321/learn/keystatic to write in a CMS UI; every save is a
markdown file in `content-site/src/content/articles/`. Commit + push to
publish. See `content-site/README.md`.

## Routes

- `/` — redirects to `/universal-language` (the QR-arrival gateway lives at `/gateway`, still reachable directly)
- `/learn` — the Learn library (static articles, RSS, llms.txt, sitemap)
- `/the-systems` — explainer for I Ching / Gene Keys / Human Design
- `/universal-language` — deck index, all 64 cards
- `/universal-language/:n` — individual card reader (1–64)
- `/qr/:n` — Cloudflare Function redirect for printed plaques → `/universal-language/:n?ref=qr`

## QR plaque contract

Physical plaques encode `mandalacodes.com/qr/:n` (and legacy plaques on adrianrasmussen.com/qr/:n redirect here). Both URLs resolve. **Never delete `functions/qr/[number].js` on either domain** — the plaques are printed and in the wild.

## Relationship to adrianrasmussen.com

The 64 paintings exist on both sites. mandalacodes.com is the oracle reader; adrianrasmussen.com is where the paintings are sold. "View the original" CTAs on card pages link out to the art site. One Stripe account, one inventory, no checkout on mandalacodes.
