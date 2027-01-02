# Mandala Codes orientation TODO

Last reviewed 2026-11-21. Scope: Mandala Codes and Adrian Rasmussen Art, from a reading to an exact artwork, purchasing, and keeper registration. This is a detailed acceptance inventory, not authorization to enable registration, change real keeper choices, or implement the whole roadmap.

## Current priority

Atlas placement and identity work is closed with the dated evidence below. Public keeper registration remains closed. When this work is resumed, the next priority is the isolated sale/registration and recovery rehearsal, followed by physical acceptance and Adrian's approval. Broader orientation checks and optional work follow separately.

**Calm throw and calm card, 2027-01-01. Built on a preview, not live; waiting for Adrian to look.** Adrian picked three of ten ideas: a quiet screen for the question, the moving line read first, and a card of artwork, message and seven names that open. The first screen says why there are six throws, and hexagrams in the throw and on the changing line's screen have the square, heavy proportions of a printed I Ching (Adrian, 2027-01-02). In the throw, three coins land, the line they made appears under them, glowing white (black by day), with words under it saying what it is (changing or not changing); it goes down into the hexagram and takes its color there, while coins and words stay readable, six times; Throwing it yourself is the main way, by tapping the coins or pressing Throw (Adrian: "Default is not auto throw. You throw it on your own and you can pick auto."); Auto throw sits quieter beside it and does all six in about 28 seconds. After a line or more by hand it reads Auto finish, keeps those lines and opens the rest one by one. Every word of the card stays. Open: the words "Hold your question" are a placeholder for Adrian's own; each line's fuller I Ching text, opened by a tap, comes with the new line words; the phone app keeps its long card page, and its throw screen changes at its next build. The playbook's steps were walked again for this version.

**Tap the coins to draw, 2026-12-31.** Adrian: tap the coins once for each of the six throws, or press Auto throw below to finish. Each tap adds one line; Auto throw keeps the lines already there and throws the rest, with Pause and Skip to card while it plays. Odds and line reading unchanged. Looked at on a preview in phone and computer layouts, light and dark. The phone app shares the dialog and gets this at its next build.

**The year in both traditions, 2026-12-31.** Adrian: show both. The deck, the card page and the profile now name two year cards: the I Ching sign from Shao Yong's year count, which changes each year (13 for 2026, 19 for 2027, turning at Li Chun around February 4), and Human Design's Gate 41, where that year always opens (around January 22). Both rules live in `lib/astrology/today.ts`, checked by `tests/unit/yearCards.test.ts`. Pictures for the playbook's first step still need a fresh walk.

**Small and slow phones, 2026-12-26.** 35 pages opened at 320 and 360 px wide, plus the menus, the draw, the chart and the card tabs, and timed at 1.6 Mbps with a processor four times slower. No page downloads all 64 cards' text any more (the light index carries every field but prose), Learn asks only for picture sizes the media worker serves, the 4 MB birth-place list loads last instead of on every first visit, and a card opened with no signal says it needs a connection instead of "Something went wrong". Live since PR 498: the card page, Learn and the offline file were read on the live site; the timings are from a local copy. Adrian then approved three layout repairs from pictures: the top line of two Learn articles, the names in the share panel, and the button on the "piece not found" page all stay on a 320 px screen.

**Design pass over every page, 2026-12-25.** Impeccable run on every public page, phone and laptop, light and dark: 346 measured faults down to 21, each of those explained. Adrian picked two look changes: an artwork on the Atlas opens on its picture first, and the registry turns light with the site. Evidence in `docs/design-passes/2026-12-25-impeccable/`. Still open: the card page has two `main` landmarks, from its generated reading file. A second round the same day repaired the saved cards page, the save list, small-phone sign-in and the error screen. Both rounds are live (PR 488 and 491) and were looked at on mandalacodes.com signed out, 2026-12-25; the signed-in repairs were seen only with a stand-in account.

**Retired code removed, 2026-12-25.** The old keeper screens, the registry server code behind the closed boundary and the old Atlas admin are gone. Every retired `/api/atlas/*` address still answers 410 and every old page address still opens. `/admin/wall` is the one admin page: it hides and shows words on the wall, which had been unreachable. Checked with unit tests, local browser runs and the built worker; not yet proven on the live site, signed in as Adrian.

**Card pages carry their own words, 2026-12-25.** Each of the 64 card pages held only "Opening the deck..." until its code ran, so AI crawlers and link previews never saw the reading. The build now writes the whole reading and the links to the artwork, its light and its wall into each page, from the same manuscripts, under the unchanged loading screen (`scripts/cardPageBody.ts`), and lists the 64 cards in `llms.txt`. The 64 card pages were read live on 2026-12-25. The home page and the deck page now carry their own words the same way (`scripts/deckPageBody.ts`, `functions/index.js`); both were read live on 2026-12-25. The Systems page carries its own words too (`scripts/systemsPageBody.ts`), not yet proven on the live site.

**The intention wall keeps every word, 2026-12-24.** Adrian: "Keep every word for good." The wall was one file that dropped its oldest past 5,000 and could only show the newest 200. Each word is now its own object, nothing trims or deletes, and older words open a page at a time on the wall and in the admin view. Checked with unit tests past 6,000 words and against Cloudflare's local storage emulator; not yet proven on the live site.

**Site-wide design and flow pass, 2026-12-23.** Twenty corrections across the site: birth time accepts any way of writing it (2:30 pm was being turned into 23:0, and 11:05pm was read as morning), one shared footer on every reading page, a phone menu that says what each place is, piece and QR pages that lead with the artwork, "Find its light on the Atlas" really shows the light, and the artworks, ledger and registry share one switch. Caretaker registration stays closed, and the closed entrances now say so with working ways onward. Checked with unit tests, local browser runs, and on the live site the same day (birth time, Atlas piece, menu, footer).

**The word is keeper, 2026-12-23.** Adrian settled it the same day it had been changed to caretaker. Every screen and email visitors read says keeper again. The art site records it as ruling G64.

**Globe, caretaker wording and the artworks, 2026-12-23.** The new globe (each piece a light on a slow orbit around its city, with zoom) now draws a crowd in with finer lights, so the studio's works stay on Bali. Visitor wording says caretaker instead of keeper or steward, and the Atlas grid is called the artworks. Checked with unit tests and local browser runs; not yet proven on the live site.

**Registration rehearsed on a practice copy, 2026-12-25.** The art site ran keeping and passing on with both launch switches on, on an isolated local backend: a sale by invitation, first claim, wrong code, contested claim, hand-over, sixty silent days, a lost email, and a full restore. What broke is fixed in [art site PR 453](https://github.com/adroart/Adrian-Website/pull/453), whose `docs/rehearsal-2026-12-25.md` is the evidence for the isolated parts of items 1, 2 and 4 below. Those boxes stay open until it merges and the browser walk is repeated. Real email, real plates, the live database and Adrian's sign-off are not covered. Registration stays closed, and Mandala Codes only reads the art site's record.

**Every work on the map, 2026-12-02.** Adrian: a piece is on the map the moment it is created, owned or not, and works at the art studio in Bali begin there together. The Atlas now carries every work in the canonical feed that no keeper has registered as an ember at the studio (island-level `bali-id`, flag `atStudio`), on the globe, the wall and the registry. It reads only the art site's public feed; registration stays closed and no keeper choice is created. Not yet proven on a deployment.

**Light on a piece, 2026-12-15.** The Atlas feed's optional `light` (name, up to six colours) now rides through the adapter, validated, and shows as a quiet Light line on the side panel, the piece page and Your pieces. A malformed or hidden light is simply absent. Not yet proven against a deployment or a real feed entry. Your pieces also reads the holder's own hidden light from `piece_lights` (joined on `keeper_pieces.public_code`, this steward only) and shows it with "Kept off the public record."; not yet proven against a deployment.

**Globe size and glow follow Adrian's rulings, 2026-12-16.** The dot's size is the piece (the feed's `markerSize`, from physical size and catalogue price); its glow is the caretaker's feeding (the feed's `brightness`). The old potency code that put size band and price into brightness is gone, and a city glows as its warmest light while its count grows only its size. Visitor screens say "You are Light 47" and caretaker. `utils/gridLight.ts`, `tests/unit/gridLight.test.ts`. An older feed without the two fields falls back to size 1 and glow 0.6 or 0.24. Not yet proven on a deployment or against a live feed carrying the fields.

**Door to the lights, 2026-12-16.** Your pieces shows one quiet link, "Open the lights", on a piece that has a plate code and a light. It opens that piece on led.mandalacodes.com in a new tab. `/api/account/pieces` now returns the plate's public code. The link itself is not rendered in any test and has not run against a deployment.

**Registry contract proven against the real schema, 2026-12-15.** `tests/unit/registryContract.test.ts` runs the real handlers (`functions/api/account/pieces.js`, `functions/api/atlas/index.ts`, `_canonical.ts`, `_inscriptions.ts`) against a SQLite built from the art site's migrations 001 to 054, and compiles every `.prepare(` literal in `functions/` that names an art-site table (keeper_pieces, keeper_intentions, piece_lights, atlas_inscriptions, atlas_sale_events, atlas_piece_content) against it. Proven: Your pieces lists only the holder's pieces, shows only the holder's own hidden light, never another person's, drops a released piece, a piece that passed to someone else, and a void or superseded plate; the previous keeper's intention text no longer reaches the next holder (fixed, was a defect). The Atlas feed fixture (`tests/unit/fixtures/registry-contract/art-site-atlas-feed.json`) is the art site's own feed builder run on synthetic rows: through the real handler no hidden light, unshared name, private text, birth place or precise coordinate crosses, and a previous holder's city consent does not place a piece that passed on. Not proven: a deployment, a real feed entry, the art site's `/api/keeper/light` write path from this repo, or the oracle and profile tables. To refresh after an art-site migration: `git -C <adrian-website> pull`, then `node scripts/registry-schema-snapshot.mjs <adrian-website>/migrations --rev <short sha>`, commit the regenerated `registry.schema.sql`, and run `npx vitest run tests/unit/registryContract.test.ts`. The feed fixture is regenerated only when the art site's feed shape changes; its header says how it was made.

## Direction and ownership

Read [North Star](../home-repo/NORTH-STAR.md), [Mandala outcome](PRODUCT.md), and [art-site outcome](../Adrian-Website/PRODUCT.md).

- Mandala owns the complete oracle experience, learning, code relationships, and Atlas discovery.
- The art site owns catalog identity, availability, sales, and the registry across all series.
- The Atlas connects them. A catalog design is not evidence of a registered physical piece, and no public placement is not evidence that no artwork exists.
- The keeper chooses city placement. Attribution is a separate choice, hidden by default. Never create a real keeper's choices to make a demonstration look populated.

## Verified receipt: preserve these results

Acceptance recorded at 2026-11-19T13:16:04.671Z:

| Site | Revision | Deployment build |
| --- | --- | --- |
| Mandala | `4ed3a28b1e3ee968272a52805a16e603da4f35cd` | `c22074e7-d542-41cc-aff8-0d7b604232e7` |
| Art | `67f567cfd360a91eefe7d675d2d2cef88bbb6a8e` | `2664082e-96c2-430c-99e5-1c3b933c1944` |

- Earlier live reading: code 39 changing to 5, illustrated card, Atlas, exact Nobel Spark catalog and matching return.
- Final live mobile ledger: card 23 View artwork opens the exact Beneath the Surface entry, with card 23 return context.
- Atlas synthetic checks at 320 and 393 pixels: anonymous city placement, independent name opt-in, name withdrawal retaining the city, city withdrawal removing city and attribution, exact artwork navigation.
- Title/code search and empty-placement wording were repaired and verified in the preceding release.
- Available artwork: Doorways Of The Unknown - 48, 90 cm, reaches a purchase-request form retaining artwork and size. No request submitted.
- Real public feed: 173 catalog entries, zero registered pieces, zero shared cities. No real collected piece was available for a keeper walkthrough.
- All browser API writes were blocked during final live acceptance; zero attempted writes were recorded. No real ownership, identity, location, or keeper choice changed.
- Public collector endpoint returned 404. Public keeper registration remains closed. Checkout was not enabled by this work.

Evidence: `/Users/adrianrasmussen/.codex/releases/atlas-placement-policy-20261119/cross-site-closeout/result.json` and `mandala-live-acceptance/result.json` in the same release directory. These are dated proofs for the revisions above. A newer deployment requires its own proof.

## Remaining acceptance for the stated current outcomes

These are the checks to finish or qualify. An unchecked row means missing acceptance evidence here, not necessarily missing implementation.

### 1. Complete sale-to-registry identity proof

- [ ] On an isolated backend, use an explicitly synthetic available artwork and edition. Follow discovery, selection, inquiry or supported sale, and the registry handoff.
- [ ] Confirm catalog artwork ID, edition/size, sales record, invitation and registry record identify the same piece. Check similarly named pieces cannot be substituted.
- [ ] Exercise duplicate payment/event delivery or retry where the implemented sale workflow supports it; it must not create duplicate ownership or invitations.
- [ ] Record which commercial path passed: inquiry, invoice, test payment, or checkout. The verified inquiry form alone does not prove payment, fulfillment or ownership registration.
- [ ] Keep synthetic sales, recipients and notifications isolated. No real purchase or outbound collector message is authorized by this checklist.

### 2. Existing-piece entrances

- [ ] Use a synthetic issued physical instance to exercise invitation, keeper registration and artist registration independently of a new sale.
- [ ] Verify QR/public code resolves the exact artwork and edition before and after registration. Private Ownership Codes must not enter public URLs or logs.
- [ ] Exercise first arrival, returning verified account, incorrect code, already registered piece, contested ownership, interrupted session and safe retry.
- [ ] Verify the keeper can reach their piece again through normal navigation without remembering a private URL.
- [ ] Confirm story, record and recovery access reflect the intended permissions. Reconcile the old click-through document's screen order with today's implementation before recording sign-off.

### 3. Keeper consent through the real application backend

- [ ] Repeat the four consent combinations on the isolated registration backend: private/anonymous, city/anonymous, private/name preference, city/named. A name preference must never make an unplaced identity public.
- [ ] Confirm initial defaults are private and anonymous, city placement requires an intentional action, and the chosen city uses a curated city centroid rather than a precise address.
- [ ] Confirm saved choices survive reload and that late-loading server values do not overwrite choices being edited.
- [ ] Withdraw name sharing: city remains anonymously placed. Withdraw city sharing: both public location and attribution disappear.
- [ ] Check canonical public feed and both Atlas ledger and selected-piece display, including other public responses and cached views, for leaked names, private text or precise coordinates.
- [ ] Later, an actual keeper may participate voluntarily. Record their own choice rather than setting it on their behalf. No real keeper is needed to run the isolated canary now.

### 4. Registration release gates

The detailed source of truth is [public keeper registration readiness](../Adrian-Website/docs/public-keeper-registration-readiness.md). Its existing gates remain:

- [ ] Fresh read-only production-copy damage checks and current migration rehearsal.
- [ ] Clean scratch restore of encrypted registry backups plus separately copied media; record versions, counts and integrity results.
- [ ] Production bindings, versioned Ownership Code keys, independent recovery-key custody, backup qualification, unlock and audit access; letter runner secret and disabled schedule where the rollout plan requires it.
- [ ] Non-production identity and plate recovery files independently copied and re-uploaded, both qualified Current; archive restore verifies identity, lineage, keeper state and QR resolution, and rejects non-empty targets.
- [ ] Physical plate acceptance: correct artwork/edition, manifest and SVG hashes, iPhone and Android scans on real metal under the runbook's lighting, angle, attachment, abrasion and cleaning conditions. Activate only the correctly attached plate.
- [ ] Adrian's collector walkthrough and wording/factual-content sign-off on the non-production backend.
- [ ] Explicit Adrian approval to enable `livingLegacy`; normal CI/deployment, exact deployed revision proof, physical QR canary, then controlled widening.

Do not substitute browser fixtures for recovery, physical hardware or production readiness evidence. Do not revive the retired Mandala ledger's old launch commands or claim-light ritual.

## Broader orientation checks

These cover the product direction beyond the Atlas fix. They were not all re-proven by this release. Run focused checks against current code before treating an old TODO as an open defect.

### 5. Oracle as a complete standalone experience

- [ ] A newcomer can find casting without an account, understand the result and read the illustrated primary card without having to buy artwork.
- [ ] Stable, changing and resulting readings preserve the right card and moving-line context; browser back, refresh and shared links retain meaningful destinations.
- [ ] The I Ching, Gene Keys, Human Design, Tarot/relations and body material are reachable, legible and correctly distinguished wherever supported by the current reader.
- [ ] Related artwork is accurate, and missing artwork or missing placement has honest wording and a usable next action.
  **2026-12-15, branch `claude/project-thread-gambau` (PR 455), browser evidence only.** The card now ends on its artwork: the piece's image, material and size from the archive, then three steps (the art site's page for it, its piece page, its wall). In the Oracle phone app the Atlas has a place in the bar and the piece page, wall and Atlas open inside the app with a Back control; the draw offers three equal ways (the app throws, your own coins entered coin by coin, the trigram ring). Checked at 390x844 in Chromium against the app's dev server with a stand-in Atlas record; not yet checked on the installed iPhone build, and the app's Atlas and wall reads need this branch deployed (they answer the app across origins) and a new phone build. Merged as PR 455. A follow-up on the same branch adds today's card to the Atlas page (one tap selects its light on the globe) and opens Explore at a card's own place in each system (`/the-systems?card=N#genekeys`); same browser evidence, same limits.
- [ ] Search finds representative numbers, titles and concepts; all 64 images have the correct artwork, functioning source and meaningful alt text.
- [ ] Verify published manuscript/frontmatter and rendered output together. Read `oracle/INDEX.md` and `oracle/GUIDELINE.md` before any editorial action. Generated corpus/search files are outputs, not authoring sources.

### 6. Profile, account and return paths

- [ ] If included in the orientation, enter representative birth data and verify the calculated profile, its eleven positions and links back to cards.
- [ ] Check anonymous versus signed-in behavior, save and return, account recovery and sign-out boundaries. Keep birth data private.
- [ ] Confirm each sign-in entrance explains the action it supports. The Save and chart entrances were checked with action-specific wording in the 2026-11-16 release, build `e37cc5ed`. [PR #411](https://github.com/adroart/mandalacodes/pull/411)
- [ ] Treat cross-site shared login and a consolidated “my pieces” surface as scope decisions requiring current inspection, not prerequisites silently added to the Atlas release.

### 7. Actual phone, accessibility and resilience

- [ ] Run the core journey on real iPhone Safari and Android Chrome. The recorded 320/393 browser checks do not replace real device acceptance.
- [ ] Check narrow reflow, long names/titles, touch targets, visible focus, keyboard operation, labels, contrast and reduced motion against each site's WCAG AA target.
- [ ] Deny WebGL or use a device without 3D: Atlas ledger and exact artwork navigation must remain usable.
- [ ] Exercise slow/failed feed loading, image failure, refresh and back navigation. Empty, private and error states must be distinguishable.
- [ ] For an offline promise: load/install as intended, enter airplane mode, reload, open an untouched card and confirm both words and picture; test pending reflection handling without losing private data.
- [ ] Decide the actual offline promise, cache persistence expectations and gallery-iPad scope before adding offline features or marketing claims.

**Native Oracle voice, 2026-11-20.** Installed iPhone build 19 (`66abeefd`) verified widget rendering, and the earlier microphone check verified capture, transcription and reopen with nonempty audio. Native empty-capture retry was deferred after the automation preflight timed out. Adrian chose to leave the two blank verification sessions in place and asked to leave the phone disconnected. The temporary runner was removed and owner records were preserved. Interruption, offline recovery and physical Apply/Undo remain open. [Native acceptance and device ledger](docs/oracle/VOICE-STATUS.md#current-acceptance)

**Service worker caching repaired, 2026-11-21.** A Cloudflare cache rule now respects the origin browser TTL for only `mandalacodes.com/sw.js` and `mandalacodes.com/registerSW.js`. The zone’s four-hour browser TTL default still applies elsewhere. The rule sets no edge TTL override and required no purge. On deployment `a4587ddb-3885-4628-89d4-2e61747f9ea7` (`b88bf134`), both scripts returned `Cache-Control: no-cache` on the public domain and the immutable Pages deployment, with matching bytes.

### 8. Commerce, content and discoverability

- [ ] Confirm representative published pieces have approved titles, images, materials, dimensions, editions, availability and correct purchase destinations.
- [ ] Verify enquiry completion and studio receipt only in an approved synthetic environment; the live form was reached but not submitted.
- [ ] If checkout is in scope, separately accept pricing, payment, taxes/shipping, confirmation and fulfillment. Keep the existing shop gate otherwise.
- [ ] Check physical card QR destinations, canonical domain redirects and representative card/artwork metadata/indexability. Older SEO/QR TODOs need current evidence before implementation.
- [ ] If /make is in scope, verify its authenticated submission and admin queue on a full backend, with studio photos supplied by Adrian.
- [ ] Verify Learn navigation/content and the actual article publishing entrance if learning/publishing is part of the orientation.

## Decisions and later work, not automatic registration blockers

On 2026-11-24, local Oracle review checks covered the full recording draft, optional sentence comparison, one-tap word correction and Undo, and a right-aligned Done above a simulated phone keyboard. Physical keyboard and production acceptance are separate.

The older Mandala TODO and cross-site plan contain these themes. Their status needs reconciliation against current code and shipped work before scheduling them:

- Adrian's whole-deck voice and source review: five-card pilot, opening/entrance decisions, Gene Keys/Human Design personal pass, moving-line voice pass, invocations and artwork-specific readings. The 384 moving-line texts already exist; do not reopen them as empty placeholders.
- Known editorial flags in the old TODO, including card 39/38 repeated DESIGN wording and cards 1/2 final-versus-scaffold status. Verify current manuscripts first; do not rewrite without the writing rules and Adrian's decisions.
- Workbook and faithful handwritten-transcription workflow; connective-layer source research and source citation review.
- Where intention belongs, how a keeper reaches it, and which Atlas vocabulary or visual mechanisms support the intended experience.
- Nine Learn articles are AI-written stand-ins, not Adrian's writing (marked `writtenBy: ai` in `content-site/src/content/articles/`): sand mandalas, Aztec Sun Stone, Celtic spirals, Islamic geometry, Jung, Kalachakra, Navajo sandpainting, rose windows, Sri Yantra. Adrian, 2026-12-25: good as filler for now, not in the long run; Adrian means to go deeper into them. Do not use them as samples of Adrian's voice.
- Learning-site browser publishing, additional decks, authority content, lookbooks, recommendations, quote integration and external MCP connections.
- Collection/profile bridges and duplicated metadata/renderers, where still present.
- Annual rituals, letters, inheritance/transfer extensions and richer collector community features, only as selected for the next phase.

No feature in this section is newly authorized for implementation. Preserve the art site's registry ownership and the retired-ledger boundary.

## What Adrian needs to supply or decide

1. Confirm the first public registration cohort and pieces, and the scope of the collector walkthrough.
2. Review wording, artwork facts and any personal Oracle writing decisions; agents can prepare comparisons but cannot supply Adrian's lived voice or a keeper's consent.
3. Provide physical plates/devices or arrange access for the required real-metal acceptance.
4. Confirm who holds independent recovery material and who operates recovery. Keep secrets out of this document and chats.
5. Give explicit public registration launch approval after the evidence is complete. Checkout/fulfillment and wider optional features need their own scope decisions.

## How to use this list

- Read this file when starting work in Mandala Codes, alongside the product direction and current outcome.
- This is a standing backlog, not an instruction to resume it automatically. Continue the user's current request; use this list to preserve context and choose work when asked.
- Start with the remaining current-outcome acceptance above when registration readiness is the chosen task. Complete one bounded item at a time.
- Mark an item complete only with evidence. Add the verification date, revision/environment and a short result or evidence link beside the item. If blocked, record the exact missing input and next action.
- Keep completed release receipts as dated history. Check for newer revisions before describing them as current live behavior.
- Keep this file as the single maintained orientation list. The art site's registration-readiness document remains the detailed source for its launch gates. Older TODOs and plans need reconciliation before use.
- Never enable public registration or checkout, change real keeper choices, send real messages, or implement optional features merely because they appear here.
- Preserve unrelated working-tree changes. A fresh chat can work from this file without the original conversation.

Suggested first task when the timing is right:

```
Read AGENTS.md, PRODUCT.md and ORIENTATION-TODO.md. Prepare the non-production keeper-registration acceptance rehearsal with the art site's docs/public-keeper-registration-readiness.md. Inventory the existing isolated backend and recovery tooling, then run checks that cannot affect real keepers or send real messages. Keep livingLegacy and shop unchanged. Record exact passes, missing hardware/keys/decisions and the next required action in ORIENTATION-TODO.md. Do not implement optional roadmap items or enable public registration.
```
