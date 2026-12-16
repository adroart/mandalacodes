/* Data adapter — the ONLY hand-written seam between the app and the mechanically
   imported Oracle Entry design. It:
     1. maps the real 64 OracleCards into the design's lightweight EntryCard shape,
     2. supplies the real element/tint/image helpers (the design's oracle-cards.js
        equivalents, sourced from the live codebase),
     3. bridges the design's rail links + card selections to the app: Systems
        and "your codes" open the existing overlays; entering a reading routes to
        the full card page; opening a card is recorded in the journal.
   Everything visible is the generated design; this file is the wiring. */
import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { useDialogFocus } from '../../../hooks/useDialogFocus';
import { Link, useNavigate } from 'react-router-dom';
import { useDarkMode } from '../../../DarkModeContext';
import { INDEX_CARDS as ALL_CARDS, INDEX_BY_NUMBER as CARD_BY_NUMBER, type OracleIndexCard as OracleCard } from '../../../data/oracleIndex';
import { ulCardImageUrl } from '../../../utils/universalLanguage';
import {
  elementForCard,
  tintForCard,
  ELEMENTS,
  ELEMENT_DOT,
  primaryElement as appPrimaryElement,
} from '../../../lib/oracle/elements';
import { useJournal } from '../../../lib/oracle/journal';
import { useProfile } from '../../../lib/profile/context';
import { useAccount } from '../../../lib/account/useAccount';
import { signOut } from '../../../lib/account/authClient';
import { POSITION_KEYS, PROFILE_POSITIONS } from '../../../data/profilePositions';
import type { ProfileSequence } from '../../../lib/astrology/types';
import { LAUNCH_FLAGS } from '../../../launchFlags';
import { todaysEnergy, yearsEnergy } from '../../../lib/astrology/today';
import { OracleEntryHost, type EntryCard, type EntryAdapter } from './generated/OracleEntry.host';
import OracleRailTop, { type BirthFamily } from './OracleRailTop';
import OracleDrawDialog from './OracleDrawDialog';
import { warmOracleForOffline } from '../../../lib/oracle/offlineWarm';
import './OracleEntry.scoped.css';

/* Trigram names carry a parenthetical Chinese name ("Heaven (Ch'ien)"); the deck
   tiles want the plain element word only — "Heaven". Strip the parenthetical. */
function plainTrigram(name: string): string {
  return name.replace(/\s*\(.*\)\s*$/, '').trim();
}

/* ── map a real OracleCard → the design's EntryCard ─────────────────────────── */
function toEntryCard(c: OracleCard): EntryCard {
  return {
    n: c.number,
    name: c.card_name,
    u: c.iching.upper_trigram.symbol,
    l: c.iching.lower_trigram.symbol,
    un: plainTrigram(c.iching.upper_trigram.name),
    ln: plainTrigram(c.iching.lower_trigram.name),
    hx: c.iching.hexagram_name,
    el: c.element,
  };
}

/* The design's hexLines: derive the 6 boolean lines from the two trigram symbols. */
const TRIGRAM_LINES: Record<string, boolean[]> = {
  '☰': [true, true, true],
  '☷': [false, false, false],
  '☳': [false, false, true],
  '☵': [false, true, false],
  '☶': [true, false, false],
  '☴': [true, true, false],
  '☲': [true, false, true],
  '☱': [false, true, true],
};
function hexLines(u: string, l: string): boolean[] {
  const U = TRIGRAM_LINES[u] || [true, true, true];
  const L = TRIGRAM_LINES[l] || [false, false, false];
  return [...U, ...L];
}

/* The back of a flipped tile, while its art downloads, shows the same hexagram
   as the front with the colours swapped: the front's line colour becomes the
   ground and the page colour becomes the lines. Each card's hexagram is a mask
   drawn with the front glyph's own geometry (dc-hexagram-element.ts), so the
   two faces are the same sign. The colours and the fade live in
   OracleEntry.scoped.css. */
const HEX_BACK_CSS = ALL_CARDS.map((card) => {
  const LH = 9.6, GAP = 6.2, y0 = (100 - (6 * LH + 5 * GAP)) / 2;
  const rects = hexLines(card.iching.upper_trigram.symbol, card.iching.lower_trigram.symbol)
    .map((solid, i) => {
      const y = y0 + i * (LH + GAP);
      return solid
        ? `<rect x="8" y="${y}" width="84" height="${LH}" rx="0.6"/>`
        : `<rect x="8" y="${y}" width="34" height="${LH}" rx="0.6"/><rect x="58" y="${y}" width="34" height="${LH}" rx="0.6"/>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${rects}</svg>`;
  return `.oe-root [data-oe="ichgrid"] [data-oe-num="${card.number}"]{--oe-hex:url("data:image/svg+xml,${encodeURIComponent(svg)}")}`;
}).join('\n');

/* ── reused overlay shell ───────────────────────────────────────────────────── */
const Overlay: React.FC<{ onClose: () => void; width: string; children: React.ReactNode; label: string }> = ({ onClose, width, children, label }) => {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, true, onClose);
  return <div onClick={onClose} className="oracle-entry-overlay fixed inset-0 z-[80] flex items-center justify-center p-6 overflow-auto bg-[rgba(30,26,22,0.55)] [backdrop-filter:blur(5px)]">
    <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onClick={(e) => e.stopPropagation()} className="bg-page-paper shadow-[0_24px_60px_rgba(30,26,22,0.4)] cursor-default" style={{ width }}>
      {children}
    </div>
  </div>;
};

/* One deck cell, and a CSS string for a word it carries. */
const deckCell = (n: number) => `.oe-root [data-oe="ichgrid"] [data-oe-num="${n}"]`;
const cssWord = (word: string) => JSON.stringify(word);

/* The three families of the birthday chart, in the words the guide uses. The
   Gene Keys name stays beside each as the small tag, as on the chart. */
const FAMILIES: { sequence: ProfileSequence; title: string; tag: string }[] = [
  { sequence: 'activation', title: 'What you are here for', tag: 'Activation' },
  { sequence: 'venus', title: 'How you love', tag: 'Venus' },
  { sequence: 'pearl', title: 'How you prosper', tag: 'Pearl' },
];

const OracleEntryPage: React.FC = () => {
  const navigate = useNavigate();
  const { isDarkMode } = useDarkMode();
  const { record: recordJournal } = useJournal();
  const { profile } = useProfile();
  const account = useAccount();
  const [drawOpen, setDrawOpen] = useState(false);
  const closeDraw = useCallback(() => setDrawOpen(false), []);
  const [systemsOpen, setSystemsOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);

  /* The visitor's own codes: the set of card numbers (gate == card number) drawn
     from the 11 hologenetic positions of their saved profile. Empty until a birth
     moment is entered. Drives both the rail's "Your codes" state and the deck glow.

     The codes light from whatever profile is present. A visitor can enter their
     birth moment right here in the rail (no account required) and their codes
     illuminate immediately from the local profile; the confirmation then invites
     them to keep it as an account. The profile context clears the local profile
     on sign-out, so a signed-out visitor with no profile sees no data.
     Gated by the same launch flag as YourPositionCallout. */
  const yourCodes = useMemo(() => {
    if (!LAUNCH_FLAGS.hologeneticProfile || !profile) return new Set<number>();
    const set = new Set<number>();
    for (const key of POSITION_KEYS) {
      const gl = profile.computed[key];
      if (gl?.gate) set.add(gl.gate);
    }
    return set;
  }, [profile]);
  const hasCodes = yourCodes.size > 0;

  /* Which connection each of your cards IS: a map from card number → the
     position name(s) that landed on it ("Life's Work", "Evolution", …). A
     single card can carry more than one position, so the value is a list.
     Drives the small label that sits above each of your cards in the deck. */
  const codeLabels = useMemo(() => {
    const map = new Map<number, string[]>();
    if (!LAUNCH_FLAGS.hologeneticProfile || !profile) return map;
    // The mandala graph uses terse tags ("SQ"); the deck caption spells them out
    // so a card's connection reads in plain words above it. Only the deck label
    // expands — the canonical position label stays short for the graph.
    const expand: Record<string, string> = { SQ: 'Spiritual Quality' };
    for (const pos of PROFILE_POSITIONS) {
      const gate = profile.computed[pos.key]?.gate;
      if (!gate) continue;
      const list = map.get(gate) ?? [];
      list.push(expand[pos.label] ?? pos.label);
      map.set(gate, list);
    }
    return map;
  }, [profile]);

  /* Build the adapter once. All 64 real cards, real images, real element model. */
  const entryCards = useMemo(() => ALL_CARDS.map(toEntryCard), []);
  const byNumber = useMemo(() => new Map(entryCards.map((c) => [c.n, c])), [entryCards]);

  const adapter = useMemo<EntryAdapter>(() => {
    const ELEMENT_DOT_MAP: Record<string, string> = { ...ELEMENT_DOT };
    return {
      CARDS: entryCards,
      ELEMENT_DOT: ELEMENT_DOT_MAP,
      ELEMENTS: [...ELEMENTS],
      hexLines,
      // The design filters by primaryElement(prose); reuse the app's real model,
      // keyed by card number for exact parity with the rest of the site.
      primaryElement: (prose: string) => appPrimaryElement(prose),
      tintFor: (card: EntryCard) => tintForCard(card.n),
      cardImg: (card: EntryCard, size: number) => ulCardImageUrl(card.n, size),
      // The real Sun-transit engine: gate 1-64 equals the card number. The year
      // gate is Gate 41 by definition of the Human Design year, not a bug.
      cardForToday: () => byNumber.get(todaysEnergy().gate),
      cardForYear: () => byNumber.get(yearsEnergy().gate),
    };
  }, [entryCards, byNumber]);

  const onEnterReading = useCallback(
    (n: number) => {
      const c = CARD_BY_NUMBER.get(n);
      // Deck selections deliberately receive the one-shot entrance ceremony.
      navigate(`/universal-language/${n}`, { state: { entrance: true } });
      return c;
    },
    [navigate],
  );

  const onCardOpened = useCallback(
    (n: number) => {
      const c = CARD_BY_NUMBER.get(n);
      if (c) recordJournal(c.number, c.card_name);
    },
    [recordJournal],
  );

  // Close overlays on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (systemsOpen) setSystemsOpen(false);
        else if (gridOpen) setGridOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [systemsOpen, gridOpen]);

  /* A flipped tile's art is marked once it has fully arrived, so the waiting
     hexagram behind it can stop (the lines live in OracleEntry.scoped.css).
     Image events do not bubble, so one listener on the root catches them on
     the way down. The unflipped placeholder (a data: image) is never marked.
     A plate that fails to load is marked too, and hidden, so the tile keeps
     breathing on its hexagram instead of showing a broken image. */
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const mark = (attribute: string) => (event: Event) => {
      const el = event.target;
      if (el instanceof HTMLImageElement && el.closest('[data-oe-num]') && !el.src.startsWith('data:')) {
        el.setAttribute(attribute, '');
      }
    };
    const onLoad = mark('data-oe-loaded');
    const onError = mark('data-oe-failed');
    root.addEventListener('load', onLoad, true);
    root.addEventListener('error', onError, true);
    return () => {
      root.removeEventListener('load', onLoad, true);
      root.removeEventListener('error', onError, true);
    };
  }, []);

  // Opening the deck is a strong signal the visitor is here for a reading;
  // quietly make the whole deck available offline from this point on.
  useEffect(() => {
    warmOracleForOffline();
  }, []);

  /* Your birthday cards, once: card by card for the plate, family by family
     for the guide beside it. A card holding two positions is one cell (its
     first position names it, "+1" says there is more) and two lines in the
     guide. Screen readers hear every position through the tile's label. */
  const birth = useMemo(() => {
    const cells = new Map<number, { sequence: ProfileSequence; labels: string[]; prime: boolean }>();
    const families: BirthFamily[] = FAMILIES.map((f) => ({ ...f, cards: [] }));
    if (!LAUNCH_FLAGS.hologeneticProfile || !profile) return { cells, families: [] as BirthFamily[] };
    for (const pos of PROFILE_POSITIONS) {
      const gate = profile.computed[pos.key]?.gate;
      if (!gate) continue;
      const cell = cells.get(gate) ?? { sequence: pos.sequence, labels: [], prime: false };
      cell.labels.push(pos.label);
      if (pos.key === 'lifesWork') cell.prime = true;
      cells.set(gate, cell);
      families.find((f) => f.sequence === pos.sequence)?.cards.push({
        key: pos.key, label: pos.label, number: gate, name: CARD_BY_NUMBER.get(gate)?.card_name ?? '',
      });
    }
    return { cells, families: families.filter((f) => f.cards.length > 0) };
  }, [profile]);

  /* What each lit cell carries, as custom properties; OracleEntry.scoped.css
     draws them. A birthday card gets its family's ink and its word at the
     foot, and Life's Work is filled solid. Today and This year get a gold
     ring and their word in the top corner, so a card that is both keeps both
     (before, "This year" replaced the birthday word outright). */
  const deckCss = useMemo(() => {
    const out: string[] = [];
    for (const [n, cell] of birth.cells) {
      const ink = `var(--seq-${cell.sequence})`;
      const word = cell.labels[0] + (cell.labels.length > 1 ? ` +${cell.labels.length - 1}` : '');
      out.push(`${deckCell(n)}{--oe-family:${ink};--oe-role:${cssWord(word)}}`);
      if (cell.prime) out.push(`${deckCell(n)}{--oe-cell:${ink} !important;--ink3:var(--bg) !important;--oe-on:var(--bg);--oe-when-ink:var(--bg) !important}`);
    }
    const today = todaysEnergy().gate;
    const year = yearsEnergy().gate;
    const sky = (n: number, ink: string, label: string, width: string) => {
      const yours = birth.cells.has(n);
      return `${deckCell(n)}{--oe-when:${cssWord(label)};--oe-when-ink:var(${ink});--oe-ring:var(${ink});--oe-ring-w:${width}${yours ? '' : `;--ink3:var(${ink})`}}`;
    };
    out.push(sky(today, '--dayInk', 'Today', '2px'));
    if (year !== today) out.push(sky(year, '--yearInk', 'This year', '1px'));
    return out.join('\n');
  }, [birth]);

  /* The guide and the plate point at each other. Resting on a card's line in
     the guide (or a whole family) quiets every other cell; resting on a cell
     marks its line. Pointer and keyboard only, so a phone is never left in a
     dimmed state. The cell-to-line mark is set straight on the line and never
     through state: a re-render redraws every glyph, and a glyph redrawn in
     the middle of a press swallows the tap that was opening the card. */
  const [pointed, setPointed] = useState<number[] | null>(null);
  const pointCss = useMemo(() => {
    if (!pointed?.length) return '';
    const others = pointed.map((n) => `:not([data-oe-num="${n}"])`).join('');
    const rest = `.oe-root [data-oe="ichgrid"] [data-oe-num]${others}`;
    // The cell keeps its ground (fading the cell itself would show the lattice
    // through it); what it carries goes quiet. Life's Work is drawn in the
    // ground's own colour on a solid fill, so it takes its ink back first.
    const prime = [...birth.cells].find(([, cell]) => cell.prime)?.[0];
    const primeRule = prime && !pointed.includes(prime) ? `${deckCell(prime)}{--ink3:var(--oe-family) !important;--oe-on:var(--oe-family)}\n` : '';
    return `${primeRule}${rest}{--oe-cell:var(--bg) !important;--oe-ring-w:0px !important}
${rest} > button{opacity:.25 !important}
${rest}::before,${rest}::after{opacity:.25}`;
  }, [pointed, birth]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || birth.cells.size === 0) return;
    const over = (event: Event) => {
      const cell = (event.target as HTMLElement).closest?.<HTMLElement>('[data-oe="ichgrid"] [data-oe-num]');
      const n = cell?.dataset.oeNum;
      root.querySelectorAll<HTMLElement>('[data-oe="birthrow"]').forEach((row) => {
        row.toggleAttribute('data-oe-active', n !== undefined && row.dataset.oeCard === n);
      });
    };
    root.addEventListener('pointerover', over);
    root.addEventListener('focusin', over);
    return () => {
      root.removeEventListener('pointerover', over);
      root.removeEventListener('focusin', over);
    };
  }, [birth]);

  return (
    <div ref={rootRef} className="oe-root pt-[var(--nav-height)]">
      <style>{HEX_BACK_CSS}</style>
      <style>{deckCss}</style>
      <style>{pointCss}</style>
      <OracleEntryHost
        adapter={adapter}
        theme={isDarkMode ? 'dark' : 'light'}
        yourCodes={yourCodes}
        codeLabels={codeLabels}
        hasCodes={hasCodes}
        onEnterReading={onEnterReading}
        onCardOpened={onCardOpened}
        onDrawCard={() => import.meta.env.VITE_ORACLE_APP ? navigate('/draw', { state: { returnTo: '/universal-language' } }) : setDrawOpen(true)}
        onOpenSystems={() => setSystemsOpen(true)}
        onOpenGrid={() => {
          // Always open the sign-in / birth-moment overlay: this is where you
          // enter your birthday and sign in so all four of your codes light up
          // across the chart. (Was wrongly routing the linked state to /atlas.)
          setGridOpen(true);
        }}
        // Once a birth moment is saved, the invite collapses to its illuminated
        // confirmation and points here: the full Hologenetic profile.
        onOpenProfile={() => navigate('/profile')}
        // The full rail-top: the identity ladder (birth-time entry -> lit
        // confirmation + keep-this -> signed-in welcome + account switcher).
        inviteSlot={
          <OracleRailTop
            hasCodes={hasCodes}
            isSignedIn={account.available && account.isSignedIn}
            accountsAvailable={account.available}
            displayName={account.email}
            initialInputs={profile?.inputs ?? null}
            birthFamilies={birth.families}
            onPoint={setPointed}
            onSignOut={() => { void signOut(); }}
          />
        }
      />

      {drawOpen && <OracleDrawDialog theme={isDarkMode ? 'dark' : 'light'} onClose={closeDraw} onOpen={(number, cast) => {
        onCardOpened(number);
        navigate(`/universal-language/${number}`, { state: { entrance: true, oracleCast: cast } });
      }} />}

      {/* Systems overlay (kept from the previous index — the rail links target it) */}
      {systemsOpen && (
        <Overlay label="Oracle systems" onClose={() => setSystemsOpen(false)} width="min(580px, 94vw)">
          <div className="px-8 pt-[30px] pb-[22px] border-b border-line">
            <p className="m-0 mb-1.5 font-label text-label font-bold uppercase tracking-[0.2em] text-accent">The Universal Language</p>
            <h2 className="m-0 font-display font-medium text-page-title leading-[1.04] text-ink">Four systems, one frequency</h2>
          </div>
          <div className="px-8 pt-2 pb-3.5">
            {[
              ['I Ching', "The 64 hexagrams. Each card's six-line figure, the ancient Book of Changes, read here as living code."],
              ['Gene Keys', 'Shadow, Gift, and Siddhi: the spectrum each code travels, from reactive pattern to its realized essence.'],
              ['Human Design', 'The gate, where the code lives in the bodygraph, and how its energy wants to move through a life.'],
              ['Tarot', 'The codon rings gather the 64 into the Major Arcana, the archetypal throughline that orders the deck.'],
            ].map(([label, body], i, arr) => (
              <div key={label} className={`flex gap-4 py-[18px] ${i < arr.length - 1 ? 'border-b border-line-faint' : ''}`}>
                <span className="flex-[0_0_84px] font-label text-label font-bold uppercase tracking-[0.14em] text-ink-soft pt-[3px]">{label}</span>
                <span className="font-reading text-caption leading-[1.6] text-wood-800">{body}</span>
              </div>
            ))}
          </div>
          <div className="px-8 pt-5 pb-[30px] bg-band">
            <p className="m-0 mb-[18px] font-reading text-body leading-[1.5] tracking-[0.015em] text-ink-soft">
              Every card is one frequency spoken in four languages. The connections between them are the grammar of the whole.
            </p>
            <p className="m-0 mb-[18px] font-reading text-caption leading-[1.5] text-ink-soft">Downloaded card text can be read offline. Artwork needs an internet connection.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/the-systems" className="font-label text-label font-semibold uppercase tracking-[0.18em] text-ink-soft border border-line-strong px-6 py-3 hover:border-bronze-600 hover:text-ink transition-colors no-underline">Read the full story →</Link>
              <button type="button" onClick={() => setSystemsOpen(false)} className="font-label text-label font-semibold uppercase tracking-[0.18em] text-ink-inverse bg-wood-900 px-7 py-3 hover:bg-bronze-600 transition-colors">Close</button>
            </div>
          </div>
        </Overlay>
      )}

      {/* "Your codes" → link your birth moment (kept from the previous index) */}
      {gridOpen && (
        <Overlay label="Your codes" onClose={() => setGridOpen(false)} width="min(460px, 94vw)">
          <div className="px-8 pt-8 pb-7">
            <p className="m-0 mb-1.5 font-label text-label font-bold uppercase tracking-[0.2em] text-accent">Sign in to yours</p>
            <h2 className="m-0 font-display font-medium text-section-heading leading-[1.05] text-ink">Link your birth moment</h2>
            <p className="m-0 mt-3.5 font-reading text-[13.5px] leading-[1.6] text-ink-soft max-w-[34em]">
              Your exact birth moment links you to four of the sixty-four codes. Add your date, time, and place, and your readings will flag when one of your four appears.
            </p>
            <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3.5 mt-6">
              <Link to="/profile" className="font-label text-label font-bold uppercase tracking-[0.16em] text-ink-inverse bg-wood-900 px-6 py-3 hover:bg-bronze-600 transition-colors no-underline">Enter my birth moment →</Link>
              <button type="button" onClick={() => setGridOpen(false)} className="font-label text-label font-semibold uppercase tracking-[0.16em] text-ink-soft hover:text-ink transition-colors">Not now</button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
};

export default OracleEntryPage;
