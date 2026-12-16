# Where things live

A map of this repository: what each top folder is for, how files are named,
and where a new thing goes. Rules in `CLAUDE.md`, `AGENTS.md` and `THINKING.md`
win over anything here.

## Top folders

| Folder | What it holds |
| --- | --- |
| *(root)* | The website's entry points (`index.html`, `index.tsx`, `App.tsx`), shared root modules (`constants.ts`, `types.ts`, `launchFlags.ts`, `DarkModeContext.tsx`, `useSeoMeta.ts`), build and test configs, and the standing docs (`README`, `CLAUDE`, `AGENTS`, `THINKING`, `PRODUCT`, `DESIGN`, `TODO`, `ORIENTATION-TODO`). `oracle-app.html` is the phone app's entry. |
| `components/` | React components for the website, grouped by area (`account/`, `atlas/`, `oracle/`, `shared/`, `lightweaver/`). Page-level components sit at the top. |
| `hooks/` | React hooks shared across the website. |
| `lib/` | Logic with no UI, grouped by area (`oracle/`, `atlas/`, `account/`, `astrology/`, ...). Also used by `functions/` and `mcp/`. |
| `utils/` | Small single-purpose helpers (formatting, codes, media sizes). |
| `src/` | The global stylesheets (`theme.css`, `index.css`), `src/lib/` for page-load recovery helpers, and `src/mobile/` for the Oracle phone app (built by `vite.oracle.config.ts`). |
| `shared/` | Copies shared with other projects (words library, nav, fonts). Refreshed one way by sync tools on Adrian's Mac; do not edit in place. |
| `types/` | Shared TypeScript types that have no home module. |
| `data/` | Static data the site reads, and generated corpora (`oracle-corpus.json`, `oracle-search-index.json`) built by `npm run build`. |
| `oracle/` | The deck itself: `cards/01.md` to `64.md` are the source of truth, plus the writing guides, briefs, the printed book and `oracle/INDEX.md`. |
| `content-site/` | The Learn library (Astro + Keystatic), built into `public/learn/`. |
| `functions/` | Cloudflare Pages Functions: `api/` for the JSON API, the rest for page routes (`qr/`, `piece/`, `universal-language/`, ...). `_lib`, `_shared`, `_generated` are private helpers. |
| `workers/` | The standalone media Worker (`wrangler.media.toml`). |
| `mcp/` | The Oracle MCP server. |
| `mobile/` | Native iPhone shell and its signing and build notes (`mobile/README.md`). |
| `public/` | Static files served as is. `public/design/` and `public/learn/` are build output from other apps; do not edit by hand. |
| `scripts/` | Build steps, linters, generators and one-off operations, run through `npm run` or `npx tsx`. |
| `tools/` | Bridges to Adrian's Mac apps (AR Create, private writing bridge). |
| `tests/` | Playwright specs at the top, `unit/` (vitest), `node/` (node test runner), `fixtures.ts` and `support/`. |
| `docs/` | Technical notes, contracts and reviews. Subject folders: `oracle/`, `oracle-app/`, `design/`, `design-passes/`, `research/`, `reviews/`, `plans/`, `mockups/`. |
| `todo/` | Plans, handoffs and evidence. `todo/plans/` for plans, `todo/handoff/` for dated handoffs, `todo/evidence/` for proof screenshots. Live work is tracked in `TODO.md` and `ORIENTATION-TODO.md`, not here. |

## Naming

- React components and pages: `PascalCase.tsx`.
- Hooks: `useThing.ts`.
- Other TypeScript modules in `lib/`, `utils/`, `data/`: `camelCase.ts`. A few older `lib/oracle` files use kebab-case; leave them, use camelCase for new ones.
- Scripts in `scripts/` and `tools/`: `kebab-case.ts` or `.mjs`, named verb first (`build-`, `generate-`, `lint-`, `verify-`).
- Playwright specs: `kebab-case.spec.ts`. Unit tests: `camelCase.test.ts`, named after the module they test. Node tests: `kebab-case.test.mjs`.
- Docs: `kebab-case.md`, with a `YYYY-MM-DD-` prefix when the doc is a dated record (a review, an audit, a handoff). Standing docs at the root and in `oracle/` stay in CAPITALS.
- Stylesheets beside their component: `kebab-case.css`.

## Where new things go

- A new page: a component in `components/`, a route in `App.tsx`. Changing a URL people already use needs a redirect in `public/_redirects`.
- New logic: `lib/<area>/` if it belongs to an area, `utils/` if it is a small general helper.
- A new API endpoint: `functions/api/<area>/`.
- A one-off or maintenance script: `scripts/`, with a usage comment at the top. Add an `npm run` entry if it runs more than once.
- A throwaway probe or screenshot tool: keep it out of the repo, or delete it once the work lands.
- A plan: `todo/plans/`. A handoff: `todo/handoff/` with its date in the name. Open work: a line in `TODO.md`.
- Never delete `functions/qr/[number].js`: printed plaques point at it.
