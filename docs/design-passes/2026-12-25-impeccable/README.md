# Impeccable design pass, 2026-12-25

Impeccable 4.13.20 (pbakaus/impeccable), run over every public page of mandalacodes.com on a phone (390 and 320 wide) and a laptop (1440), in the light and dark versions. The look and Adrian's writing stay as they were. Two changes to how a page looks were shown as pictures first and picked by Adrian.

Pages were built from this branch and served with stand-in Atlas, account and wall data, so sign-in and saved data were not tried against the live services.

## Faults, worst first

| # | What a visitor met | What changed |
|---|---|---|
| 1 | On a phone, the Learn library's opening title sat on the busiest part of the artwork and could not be read | A deeper shade under the words and a taller picture ([01](01-learn-library-phone.jpg)) |
| 2 | A single artwork's page showed its code ("LC № 100") as its name, and called pieces outside the sixty-four "one of 64 designs" | The name comes from the public record ("Bodi"); that sentence shows only on the sixty-four ([02](02-single-artwork-phone.jpg)) |
| 3 | An artwork with no photograph showed a large empty black square with unreadable words | A smaller space that says "No photograph yet" |
| 4 | On a laptop, the card reading's left column was cut off at the bottom of the screen | It fits a 900px-high screen ([04](04-card-reading-laptop.jpg)) |
| 5 | Gene Key names split in the middle of a word on a phone | The size follows the tile's width, and words stay whole |
| 6 | Pop-ups had no visible or consistent way out, and Escape did not close sign-in | One close button, top right, 44px, on both; Escape works |
| 7 | The birth chart was small and cut at its edges on a phone | It fills the width |
| 8 | Text of 8 to 11px and faint text on Learn, the deck, the profile, sign-in and the account pages | Raised to the site's 12px floor and readable tones |
| 9 | The collections page said "no collections yet" when loading had failed | It says that only when it is true |
| 10 | Empty account pages left nowhere to go | A button to the artwork or to the deck |
| 11 | A wrong card or artwork address had no proper heading or tab title | Both have one |
| 12 | Behind the open phone menu, the page showed through underneath | The menu fills the screen |
| 13 | Small tap areas on sign-in choices, Learn tabs and "Sign it" | Larger |
| 14 | Privacy and Terms lines ran past 90 characters on a laptop | A shorter line |

## Picked by Adrian, 2026-12-25

- Tapping an artwork on the Atlas opens the artwork first; the words it carries are one turn away. Where there is no photograph, the words still open first. ([laptop](05-atlas-artwork-laptop.jpg), [phone](05-atlas-artwork-phone.jpg))
- The registry turns light with the rest of the site. Night belongs to the globe's own surface only. ([03](03-registry-light-phone.jpg))

## Measured, before and after

| Check | Before | After |
|---|---|---|
| Own audit: contrast, text size, tap size, overflow, headings | 346 | 21 |
| Impeccable detector, 25 pages, phone and laptop, advisories left out | 245 | 94 |

What remains, and why:

- 9 audit rows are Learn's opening title in the light version: the check cannot see that the words lie on a dark picture.
- 9 are the card page's phone tabs, kept at their tuned 11px so all six fit in a row.
- 1 is the phone Atlas heading, which is present for screen readers only.
- 1 is the Learn site name, 33px tall on a phone inside a taller bar.
- 1 is two `main` landmarks on the card page. They come from the generated reading file. Still open.
- Of the detector's 94, 46 are the keyboard "skip to content" link appearing on focus, 43 are the small capital labels above titles that DESIGN.md asks for, and the rest are the card opening and three decorative notes.

## Second round, same day

Adrian: "Make sure you continue to run impeccable." This round looked where the first could not see well: signed-in pages with saved cards in them, the pop-ups, the draw, the card reading's states, and screens 320 and 1920 wide.

| # | What a visitor met | What changed |
|---|---|---|
| 1 | Signed in with saved cards, "Your collections" ran off the side of a phone and hid Delete and Remove | It fits, and long names wrap ([06](06-saved-cards-phone.jpg)) |
| 2 | "Save this code" opened a list whose own Save button fell outside its box | The list has room for its field and button ([07](07-save-list-phone.jpg)) |
| 3 | On a 320px phone the sign-in buttons cut off their own words | The words wrap inside the button ([08](08-sign-in-small-phone.jpg)) |
| 4 | When a page broke, visitors saw a pink "System Error" that looked nothing like the site and offered no way on | A page in the site's own look, with "Load it again" and "Open the deck" ([09](09-error-screen-phone.jpg)) |
| 5 | One incomplete birth chart record from the server would break every card page | It is refused with the usual "could not sync" message. Guarded against; not seen happening to a visitor |
| 6 | On a 1920px screen the words under the artwork on a card were cut off | The artwork leaves them room |
| 7 | On a 320px phone the small line above Learn's title sat on the busy art | It stays on one line, on the dark part |

The audit still counts 21, the same rows as after the first round. It measures pages signed out, so it does not see faults 1 to 4.
