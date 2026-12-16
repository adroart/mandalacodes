# Impeccable design pass, 2026-12-16

Impeccable 4.13.16 (pbakaus/impeccable). Critique of the deck home, the card reading, the Atlas and site navigation, plus a site audit, ranked into the list below and fixed in that order. Each image shows before and after, desktop above and phone below, on the same page at the same scroll position. The cloud session cannot reach mandalacodes.com, so card art came from the cached oracle artworks and the Atlas feed was a stand-in matching the live one (every work at the studio, no keepers yet).

| # | Problem a visitor met | What changed | Image |
|---|---|---|---|
| 1 | On a desktop, the draw opened pinned to the left of an empty black screen | The home page's two-column rule no longer catches the dialog's backdrop, so the draw sits in the middle | [01](01-draw-result.jpg) |
| 2 | The draw's result showed no art at the moment the oracle answers | Each card arrives with its artwork beside its name | [01](01-draw-result.jpg) |
| 3 | The globe turned its only light (the studio in Bali) out of view within seconds | While every light rests in one place, the globe sways gently around it and eases back after a drag; the light sits below the opening words; "click anywhere" on a desktop, at 12px | [02](02-atlas-globe.jpg) |
| 4 | The card's Piece tab left the site for the art site; the piece page buried the way to the sculpture | The tab opens the piece page. The artwork leads, "View the sculpture and inquire" is the one gold button, the card, the Atlas and the wall follow as quiet lines, and Back appears only when there is somewhere to go back to | [03](03-piece-page.jpg) |
| 5 | Day Book gold buttons, labels and faint text failed contrast on most pages (3.4:1) | Day action gold deepened to #8a6528 with paper ink, accent and faint text darkened; Nightfall untouched | [04](04-light-home.jpg), [05](05-light-systems.jpg) |
| 6 | The 64 deck tiles and the sign-in fields showed no keyboard focus, and Tab ran up the home column backwards | Focus rings on every home control, a gold line under the active sign-in field, and the markup now runs Draw, Today, This year, birth time | [06](06-home-focus.jpg), [07](07-signin.jpg) |
| 7 | The phone menu marked no current page and Tab could never reach Close | Real links with `aria-current`, Close inside the focus loop, Escape returns to the menu button | [08](08-phone-menu.jpg) |
| 8 | Text at 8.5 to 11px on sign-in, the Atlas, the registry, The Systems, the profile, the home tiles and the reading's phone tabs | Raised to the 12px label role; Atlas wall captions now wrap instead of cutting "at the studio in Bali" short | [07](07-signin.jpg), [12](12-systems.jpg), [13](13-atlas-wall.jpg) |
| 9 | The birth form hugged the left edge of a wide screen; "For me" forgot which card you came from | The form sits in a centred column until there is a chart; arriving from a card shows "Back to card N" | [09](09-profile.jpg) |
| 10 | The intention wall said "0 intentions left so far" with nowhere to go; the 404 had two buttons to the same page | The empty wall explains that intentions live inside a piece and links to the Atlas; the 404 offers the deck and the Atlas | [10](10-wall.jpg), [11](11-404.jpg) |
| 11 | Two `main` landmarks on home and profile, no h1 on the gateway or the phone Atlas, and the desktop reading slid text in even with reduced motion | One main per page, both headings added, sections shown at once under reduced motion | |

## Batch 2: speed

The home page downloaded every card's full text (the 1 MB oracle data chunk) only to draw the grid and run the draw. A light index (`data/oracle-index.json`, 20 KB: number, name, element, hexagram and trigram names, Gene Key names) is now written beside the corpus by `scripts/build-oracle-corpus.ts`, a unit test keeps it equal to the full data, and the grid, the draw, the today and year panels and the shared hexagram helpers read it. Production build, /universal-language: JavaScript downloaded 3.02 MB before, 2.01 MB after; the full card text now loads only on a card.

## Detector, before and after

| Scan | Before | After |
|---|---|---|
| 17 live pages, desktop | 59 findings | 42 |
| 17 live pages, phone | 62 findings | 45 |
| Functional text under the floor (live) | 19 per viewport | 0 |
| Source, font sizes off the type ramp | 763 | 623 |

What remains is mostly the deliberate uppercase label above headings (DESIGN.md's own voice) and the skip link's focus reveal, both intended.

## Not done in this pass

- Two places named "the wall" (the Atlas's artwork grid and the intention wall) is a naming choice for Adrian.

## Batch 3: Adrian's notes on the draw (2026-12-16)

- The draw result is short and plain, and leaves the art's reveal to the card's opening. A changing throw: "The gold line is moving. It shows where you are now, and where you're moving to." Two cards side by side, labelled Where you are and Where you're moving to. A steady throw: "No lines are moving. This one card is your answer." ([14](14-draw-changing.jpg), [15](15-draw-steady.jpg))
- Most people open one card and forget the other, so a card opened from a changing throw shows "From your throw" above its message: both cards, the one you are on marked, the other one tap away. Steady throws and cards opened any other way show nothing. ([16](16-throw-path.jpg))
- The card's opening ("Tap to begin") stays after a draw. A version that skipped it was rejected: "This is the wow part."
- "At the studio in Bali" on the wall and the registry is now a pin with "Bali" and an "Available" mark. Screen readers hear "In Bali, available". ([18](18-wall-cards.jpg))
