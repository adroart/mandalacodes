# Mandala Codes

Adrian's rulings for the shared Resonant Grid, the globe, keepers and wording live in the art site repo. Start at its front door, https://github.com/adroart/Adrian-Website/blob/v2/canon/README.md , and read https://github.com/adroart/Adrian-Website/blob/v2/canon/rulings.md . A row there beats any default here. The globe: dot size is the piece (size and cost); glow is the keeper's feeding. The word visitors read is "keeper" (ruling G64).

Oracle deck reader and site at mandalacodes.com (Universal Language cards, readings, atlas, learn pages).

- Stack: React 18 + Vite 5 + TypeScript, react-router-dom 7, three.js, Tailwind 4; Cloudflare Pages Functions in `functions/`, workers in `workers/`, better-auth login.
- Dev: `npm run dev` (vite, port 2222). `npm run dev:full` builds then runs `wrangler pages dev dist` on 2222.
- Deploy: Cloudflare Pages (`wrangler.toml`, `pages_build_output_dir = "dist"`; R2 media bucket). `npm run build` also runs content/search/oracle-corpus prebuild steps. `.github/workflows/test.yml` is CI only (no deploy step).
- Shared words: transcription is primed and corrected from AR Create's shared word library. The committed copy is `shared/words.snapshot.json` (versioned, refreshed one way by `words-sync` on Adrian's Mac; never read AR Create's data folder), read through `shared/words.ts`; the oracle's word choices are in `shared/oracleWords.ts`. Both Groq calls (`functions/api/oracle/reflections/_shared.ts`, `functions/api/oracle/authoring/process.ts`) use it, and the raw words are kept next to the fixed ones.
- Phone pickup: recordings made on the phone oracle get a better transcript from AR Create on Adrian's Mac (website reflection segments and memos; for card recordings made in the Oracle app this repo's side exists under `pickup/takes`, contract in `docs/oracle/pickup-takes.md`, but AR Create does not call it yet; see `docs/oracle/VOICE-STATUS.md`). The Mac pulls (never push): `functions/api/oracle/pickup/` lists recordings waiting, serves their audio and takes the result back, behind the dedicated `AR_PICKUP_TOKEN` Pages secret (refuses everything while unset). A new or changed key only takes effect at the next Pages deploy, so redeploy after setting it. The phone's Groq draft is never overwritten (kept in the segment metadata as `draft`); text Adrian already edited gets a comparison (accept, keep or decide later) instead of a replacement. Logic in `utils/oracleBetterTranscript.ts`; tests in `tests/unit/pickupApi.test.ts`. Nothing polls this endpoint on a timer.
- Tests: `npm run test:unit` (vitest, `tests/unit`), `npm run test:allowance` (node test runner on `tests/shared-allowance.test.mjs`), `npm test` (Playwright specs in `tests/`, config `playwright.config.ts`; `test:pwa`, `test:oracle-app`, `test:oracle-account` use their own configs; `test:oracle-voice` is the voice workspace lane, scripted speech only). `npm run typecheck` before PRs.

@AGENTS.md

@./THINKING.md
## Handoffs (standing rule, global)

**Never give Adrian a zip file for a handoff.** A handoff is plain files saved on GitHub, given to him as links he can open. No archive as the handoff, and none as a "second copy" either. (Adrian, 2026-11-16.)

