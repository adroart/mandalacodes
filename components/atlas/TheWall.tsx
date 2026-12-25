import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ArtworkPlate from './ArtworkPlate';
import DreamSignature from './DreamSignature';
import { ART_ORIGIN } from '../../lib/atlas/artSite';
import HexagramGlyph from '../oracle/HexagramGlyph';
import {
  LedgerControlRow,
  LedgerSearchField,
  LedgerSelect,
  LedgerTally,
} from './LedgerControls';
import { PieceStatus } from './PieceStatus';
import {
  ledgerKindLabel,
  matchesSearch,
  matchesState,
  isLedgerState,
  LEDGER_STATE_OPTIONS,
  type LedgerRow,
  type LedgerStateFilter,
} from './ledgerRow';

/* ─── The wall ────────────────────────────────────────────────────────────
 * The exploratory reading of the one record: every piece a uniform card in a
 * calm grid. Closed cards show artwork and title. Opening one shows its
 * artwork first, with its public dream one turn away (the dream leads where
 * there is no photograph). Dream prose is visible only in that opened record.
 *
 * Clicking a card does NOT open a popup: the card grows in place into the
 * full record, spanning the grid while the other cards slide out of its way
 * (a FLIP reflow), and folds back into its spot on close. The record keeps
 * the same two-face turn; ← → walk the wall in filtered order.
 *
 * Closed cards retain the pointer tilt and a subtle glow for placed pieces.
 * The opened record has the dream/art turn and keyboard navigation.
 *
 * The wall shares the ledger's filter grammar and URL params (lk / ls / lq)
 * so a narrowing made here still holds on the ledger.
 */

export interface WallCard extends LedgerRow {
  /** 'sixty-four' | 'mandala' | 'signature' | 'jewelry' | category slug. */
  kind: string;
  /** 1–64 when the piece embodies a code. */
  cardNumber?: number;
  /** Tile-sized delivery URL (the wall), and a larger one for the record. */
  coverImage?: string;
  coverImageLarge?: string;
  year?: string;
  dimensions?: string;
  material?: string;
}

type Face = 'dreams' | 'art';
type Density = 'near' | 'mid' | 'far';

interface Props {
  cards: WallCard[];
  onSelectOnGlobe: (pieceId: string, editionNumber?: number) => void;
}

const DENSITY_GRID: Record<Density, string> = {
  near: 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3',
  mid: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
  far: 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7',
};

/** How big the open record stands at each density — an NxN block of cells,
 *  never wider than the column count at any breakpoint. */
const RECORD_SPAN: Record<Density, string> = {
  near: 'col-span-1 min-[420px]:col-span-2 min-[420px]:row-span-2',
  mid: 'col-span-2 row-span-2 sm:col-span-3 sm:row-span-3',
  far: 'col-span-2 row-span-2 sm:col-span-3 sm:row-span-3',
};

/** Fine pointer + motion allowed: the tilt/sheen instruments only make sense
 *  with a hand to follow. Checked once; touch keeps the calm static card. */
const HANDED =
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    .matches;

/** Quiet paper grain, one tile, blended over both faces. */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='wg'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='140' height='140' filter='url(%23wg)' opacity='0.55'/></svg>\")";

/** The wall's private keyframes. Transform/opacity only. */
const WALL_CSS = `
@keyframes wall-rise { from { opacity: 0; transform: translateY(16px) scale(0.985); } }
@keyframes wall-breathe { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.7; } }
.wall-rise { animation: wall-rise 640ms cubic-bezier(.22,.1,.2,1) both; }
.wall-glow { animation: wall-breathe 5.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .wall-rise, .wall-glow { animation: none; }
}
`;

/** Piece detail line for the art face: only what the record truly carries. */
function detailLine(c: WallCard): string {
  return [c.year, c.dimensions, c.material].filter(Boolean).join(' · ');
}

function piecePathOf(c: WallCard): string {
  return `/piece/${c.pieceId}${
    typeof c.editionNumber === 'number' ? `/${c.editionNumber}` : ''
  }`;
}

/* The wall's controls are the shared ones (LedgerControls.tsx). It keeps kind
   as a real filter, unlike the ledger: a card field has no sections to jump
   to, so narrowing is the only way to see one kind on its own. */

/* ─── The hand instruments: tilt + sheen vars on one element ─────────────── */

function useTilt() {
  const ref = useRef<HTMLDivElement | null>(null);

  /* Applied synchronously in the move event (no rAF) and frozen while any
     button is down: a transform that lands BETWEEN pointerdown and pointerup
     shifts the geometry mid-gesture and the browser then resolves the click
     to the grid instead of the card. Settled geometry before the press is
     what makes every click land. The spring-back transition rides only on
     leave, so following the hand stays per-frame crisp. */
  const onMove = useCallback((e: React.PointerEvent) => {
    if (!HANDED || e.buttons !== 0) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.transition = 'none';
    el.style.setProperty('--ry', `${((px - 0.5) * 9).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - py) * 9).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--lift', '1.02');
    el.style.setProperty('--sheen', '1');
  }, []);

  const onLeave = useCallback(() => {
    if (!HANDED) return;
    const el = ref.current;
    if (!el) return;
    el.style.transition = 'transform 450ms cubic-bezier(.3,.1,.16,1)';
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--lift', '1');
    el.style.setProperty('--sheen', '0');
  }, []);

  return { ref, onMove, onLeave };
}

/** The raking-light sheen a face catches under the hand. */
const Sheen: React.FC<{ strong?: boolean }> = ({ strong }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
    style={{
      opacity: 'var(--sheen, 0)' as unknown as number,
      background: `radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(222,188,126,${
        strong ? 0.18 : 0.12
      }), transparent 65%)`,
    }}
  />
);

/** Paper grain, blended over a face. */
const Grain: React.FC = () => (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-0 opacity-[0.05]"
    style={{ backgroundImage: GRAIN, mixBlendMode: 'overlay' }}
  />
);

/* ─── Kind marks: each family of work carries its own embossed sigil ──────
 * The sixty-four wear their hexagram; mandalas a ring of petals; signature
 * pieces a single flourish of the hand; jewelry a cut stone. All stroke
 * currentColor so they emboss in the same bronze whisper. */

const MandalaMark: React.FC<{ width: number }> = ({ width }) => (
  <svg width={width} height={width} viewBox="0 0 100 100" fill="none" aria-hidden>
    <circle cx="50" cy="50" r="10" stroke="currentColor" strokeWidth="2" />
    <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="2" />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return (
        <circle
          key={i}
          cx={50 + 24 * Math.cos(a)}
          cy={50 + 24 * Math.sin(a)}
          r="14"
          stroke="currentColor"
          strokeWidth="2"
        />
      );
    })}
  </svg>
);

const SignatureMark: React.FC<{ width: number }> = ({ width }) => (
  <svg width={width} height={width * 0.6} viewBox="0 0 100 60" fill="none" aria-hidden>
    <path
      d="M6 44 C22 8, 34 54, 48 30 S 70 6, 74 34 C 76 46, 86 44, 94 36"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

const JewelryMark: React.FC<{ width: number }> = ({ width }) => (
  <svg width={width} height={width} viewBox="0 0 100 100" fill="none" aria-hidden>
    <path
      d="M30 22 H70 L88 44 L50 86 L12 44 Z"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path d="M12 44 H88 M30 22 L42 44 L50 86 L58 44 L70 22 M42 44 H58" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

/** The embossed sigil for a card's kind, centered behind the dream. */
const KindMark: React.FC<{ card: WallCard; width: number }> = ({ card, width }) => {
  let mark: React.ReactNode = null;
  if (card.kind === 'sixty-four' && typeof card.cardNumber === 'number') {
    mark = <HexagramGlyph gate={card.cardNumber} width={width} />;
  } else if (card.kind === 'mandala') {
    mark = <MandalaMark width={width} />;
  } else if (card.kind === 'signature') {
    mark = <SignatureMark width={width} />;
  } else if (card.kind === 'jewelry') {
    mark = <JewelryMark width={width} />;
  }
  if (!mark) return null;
  /* A faint warm watermark, the same on paper and on the night surface: a
     breath of bronze, not the heavy dark bars that read as a loading
     skeleton. Kept low so it never competes with the dream over it. */
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-center justify-center text-bronze-400 opacity-[0.035]"
    >
      {mark}
    </span>
  );
};

/* ─── One card, two faces ─────────────────────────────────────────────────── */

const WallTile: React.FC<{
  card: WallCard;
  riseDelayMs: number;
  density: Density;
  onOpen: (key: string, rect: DOMRect) => void;
}> = ({ card, riseDelayMs, density, onOpen }) => {
  const tilt = useTilt();
  const far = density === 'far';
  const placed = card.norm === 'placed';
  const open = () => {
    const rect = tilt.ref.current?.getBoundingClientRect();
    if (rect) onOpen(card.key, rect);
  };
  return (
    <li data-flipkey={card.key} className="wall-rise" style={{ animationDelay: `${riseDelayMs}ms` }}>
      <div
        ref={tilt.ref}
        onPointerMove={tilt.onMove}
        onPointerLeave={tilt.onLeave}
        className={`group/card relative ${far ? 'aspect-[4/7]' : 'aspect-[2/3]'} sm:aspect-[3/4]`}
        style={{ transform: 'perspective(1100px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) scale(var(--lift, 1))' }}
      >
        {placed && <span aria-hidden className="wall-glow pointer-events-none absolute -inset-px" style={{ boxShadow: '0 0 10px rgba(196,170,124,0.2)' }} />}
        <button type="button" onClick={open} aria-label={`Open the record of ${card.title}`} className="absolute inset-0 flex flex-col overflow-hidden border border-bronze-500/40 bg-[#151311] text-left focus:outline-2 focus:outline-bronze-400 focus:outline-offset-[-2px]">
          <span className="relative w-full aspect-square shrink-0">
            <ArtworkPlate src={card.coverImage} alt={card.title} title="" aspect="cover" />
          </span>
          <span className="relative flex-1 min-h-0 w-full border-t border-white/10 px-1.5 sm:px-3 flex flex-col justify-center text-center">
            <span className={`block font-display text-[#f0e8d8] leading-[1.15] line-clamp-2 ${far ? 'text-[13px]' : 'text-[15px]'}`}>{card.title}</span>
            <span className="block font-label text-label uppercase tracking-[0.04em] sm:tracking-[0.16em] leading-snug text-[#c8b084]"><PieceStatus row={card} /></span>
          </span>
          <Sheen strong />
        </button>
      </div>
    </li>
  );
};

/** The flip control — a named button seated tight in a face's upper-right
 *  corner: "show art" on the dream side, "show dream" on the reverse. A small
 *  caps label with a hairline that draws in from the right under the hand, so
 *  it reads as a considered switch rather than an icon. Stops propagation so
 *  turning the card never also opens the record. */
const FlipButton: React.FC<{
  label: string;
  onTurn: () => void;
  far: boolean;
  dark?: boolean;
  /** True when this mark's face is turned away — unclickable, unfocusable. */
  away?: boolean;
}> = ({ label, onTurn, far, dark, away }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onTurn();
    }}
    tabIndex={away ? -1 : 0}
    aria-label={label}
    className={`group/flip relative shrink-0 font-label uppercase tracking-[0.18em] leading-none pb-1 transition-colors ${
      far ? 'text-[8px]' : 'text-label'
    } ${
      dark
        ? 'text-[#c8b084]/85 hover:text-[#f0e2c2]'
        : 'text-accent/85 hover:text-link'
    }`}
  >
    {label}
    <span
      aria-hidden
      className={`absolute left-auto right-0 bottom-0 h-px w-0 transition-[width] duration-300 ease-out group-hover/flip:w-full ${
        dark ? 'bg-[#c8b084]/70' : 'bg-bronze-500/70'
      }`}
    />
  </button>
);

/* ─── The record, in the flow of the wall ─────────────────────────────────
 * Not a popup: this renders as a grid item spanning an NxN block of the
 * same grid, standing where the clicked card stood, so the other cards pack
 * around it (dense flow + the grid FLIP below) and it never sits alone on
 * its own row. It grows from the clicked card's rect, carries the same
 * two-face turn, and ← → walk the wall without leaving the record. */

const WallRecord: React.FC<{
  card: WallCard;
  originRect: DOMRect | null;
  initialFace: Face;
  /** Responsive col-span/row-span classes for the current density. */
  spanClass: string;
  hasPrev: boolean;
  hasNext: boolean;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
  onSelectOnGlobe: (pieceId: string, editionNumber?: number) => void;
}> = ({
  card,
  originRect,
  initialFace,
  spanClass,
  hasPrev,
  hasNext,
  onStep,
  onClose,
  onSelectOnGlobe,
}) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [face, setFace] = useState<Face>(initialFace);

  /* Grow from the clicked card's rect into place, then settle centered in
     the viewport. Steps between records swap in place with a soft rise. */
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      el.scrollIntoView({ block: 'center' });
      return;
    }
    if (originRect) {
      const final = el.getBoundingClientRect();
      const sx = originRect.width / final.width;
      const sy = originRect.height / final.height;
      const dx =
        originRect.left + originRect.width / 2 - (final.left + final.width / 2);
      const dy =
        originRect.top + originRect.height / 2 - (final.top + final.height / 2);
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.55 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 480, easing: 'cubic-bezier(.3,.1,.14,1)' },
      );
    } else {
      el.animate(
        [
          { transform: 'translateY(10px) scale(0.995)', opacity: 0.4 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 320, easing: 'ease-out' },
      );
    }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [originRect, card.key]);

  /* Keys walk and close — unless the reader is typing in the filter bar. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onStep(1);
      else if (e.key === 'ArrowLeft') onStep(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onStep]);

  const details = detailLine(card);
  /* The caption bar's link voice: true underlined links, no arrows, quiet
     until the hand arrives. Close sits a shade dimmer than the rest. */
  const linkClass =
    'font-label text-label lowercase tracking-[0.08em] underline underline-offset-[5px] decoration-[0.5px] decoration-bronze-500/40 text-link hover:text-accent hover:decoration-bronze-600 transition-colors';
  const closeClass =
    'font-label text-label lowercase tracking-[0.08em] underline underline-offset-[5px] decoration-[0.5px] decoration-wood-400/40 text-ink-faint hover:text-ink-soft hover:decoration-wood-600 transition-colors';
  const linkClassDark =
    'font-label text-label lowercase tracking-[0.08em] underline underline-offset-[5px] decoration-[0.5px] decoration-[#c8b084]/40 text-[#c8b084] hover:text-[#e8d9b0] hover:decoration-[#e8d9b0] transition-colors';
  const closeClassDark =
    'font-label text-label lowercase tracking-[0.08em] underline underline-offset-[5px] decoration-[0.5px] decoration-[#8a7a5c]/40 text-[#8a7a5c] hover:text-[#c8b084] hover:decoration-[#c8b084] transition-colors';

  return (
    <li
      data-flipkey="__record"
      className={`relative ${spanClass}`}
      aria-label={`The record of ${card.title}`}
    >
      {/* The record is a bigger card among the cards: it spans an NxN block
          of the same grid (dense flow packs the other dreams around it), so
          the big dream never stands alone on its own row. It fills the whole
          block, which is 3:4 like a scaled tile, so the enlarged view matches
          the small ones exactly, art and bars in the same proportion. */}
      <div
        ref={panelRef}
        className="relative w-full aspect-[3/4] max-h-[calc(100svh-2*var(--nav-height)-1rem)] will-change-transform"
        style={{ perspective: '2200px' }}
      >
        <div
          className={`absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(.62,.02,.34,1)] [transform-style:preserve-3d] motion-reduce:transition-none ${
            face === 'art' ? '[transform:rotateY(180deg)]' : ''
          }`}
        >
          {/* Dream page — three zones like the tile, at scale: an upper bar
              carrying the title and the flip control, the dream in the middle,
              and a lower bar with the walking arrows and the record's links.
              Title and links live on separate rows, so nothing overlaps. */}
          <div
            aria-hidden={face === 'art'}
            className={`absolute inset-0 [backface-visibility:hidden] flex flex-col overflow-hidden border border-bronze-500/30 bg-card shadow-[0_24px_80px_rgba(21,19,17,0.45)] ${
              face === 'art' ? 'pointer-events-none' : ''
            }`}
          >
            <KindMark card={card} width={280} />
            <Grain />
            {/* Upper bar: title + anchor, and the flip control tight right. */}
            <div className="relative z-10 flex items-start justify-between gap-4 px-5 sm:px-9 pt-5 pb-2">
              <span className="min-w-0">
                <span className="block font-display text-[18px] text-ink truncate">
                  {card.title}
                </span>
                <span className="block font-label text-label uppercase tracking-[0.18em] text-accent">
                  <PieceStatus row={card} />
                </span>
              </span>
              <FlipButton
                label="show art"
                onTurn={() => setFace('art')}
                far={false}
                away={face === 'art'}
              />
            </div>
            {/* Middle: the dream. */}
            <div className="relative flex-1 min-h-0 overflow-y-auto px-5 sm:px-9 pt-2 pb-4">
              {card.dream ? (
                <>
                  <p className="font-display text-[20px] sm:text-[23px] leading-[1.75] text-ink whitespace-pre-line">
                    {card.dream}
                  </p>
                  <DreamSignature signedBy={card.signedBy} className="mt-5" />
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2">
                  <p className="font-display text-2xl text-ink-soft">{card.title}</p>
                  <p className="font-label text-label uppercase tracking-[0.16em] text-ink-faint">
                    {card.norm === 'seeking'
                      ? 'seeking ground'
                      : 'waiting for a dream'}
                  </p>
                </div>
              )}
            </div>
            {/* Lower bar: walk left and right; the links rest in the middle. */}
            <div className="relative shrink-0 h-[52px] border-t border-line bg-card/95 px-3 sm:px-5 flex items-center">
              <StepArrow dir={-1} enabled={hasPrev} onStep={onStep} tone="paper" />
              <span className="mx-auto flex items-center gap-x-6 sm:gap-x-8">
                {card.onGlobe && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectOnGlobe(card.pieceId, card.editionNumber);
                    }}
                    className={linkClass}
                  >
                    on the globe
                  </button>
                )}
                <Link to={piecePathOf(card)} className={`inline-flex items-center ${linkClass}`}>
                  its page
                </Link>
                <button type="button" onClick={onClose} className={closeClass}>
                  close
                </button>
              </span>
              <StepArrow dir={1} enabled={hasNext} onStep={onStep} tone="paper" />
            </div>
          </div>

          {/* Art page — the square work whole and uncropped between the bars. */}
          <div
            aria-hidden={face === 'dreams'}
            className={`absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col overflow-hidden border border-bronze-500/40 bg-[#151311] shadow-[0_24px_80px_rgba(21,19,17,0.45)] ${
              face === 'dreams' ? 'pointer-events-none' : ''
            }`}
          >
            {/* Upper bar: title + details, and the flip control tight right. */}
            <div className="relative z-10 flex items-start justify-between gap-4 px-5 sm:px-9 pt-5 pb-2">
              <span className="min-w-0">
                <span className="block font-display text-[18px] text-[#f0e8d8] truncate">
                  {card.title}
                </span>
                {details && (
                  <span className="block font-label text-label uppercase tracking-[0.16em] leading-snug text-[#c8b084] text-balance">
                    {details}
                  </span>
                )}
              </span>
              <FlipButton
                label="show dream"
                onTurn={() => setFace('dreams')}
                far={false}
                dark
                away={face === 'dreams'}
              />
            </div>
            {/* Middle: the piece fills the whole space between the slim bars,
                whole and uncropped, as large as it can be without a crop. */}
            <div className="relative flex-1 min-h-0">
              <ArtworkPlate
                src={card.coverImageLarge ?? card.coverImage}
                alt={card.title}
                title=""
                aspect="cover"
                imgStyle={{ objectFit: 'contain' }}
                loading="eager"
              />
            </div>
            {/* Lower bar (slim, fixed). */}
            <div className="relative shrink-0 h-[52px] border-t border-white/10 px-3 sm:px-5 flex items-center">
              <StepArrow dir={-1} enabled={hasPrev} onStep={onStep} tone="stage" />
              <span className="mx-auto flex items-center gap-x-6 sm:gap-x-8">
                {card.onGlobe && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectOnGlobe(card.pieceId, card.editionNumber);
                    }}
                    className={linkClassDark}
                  >
                    on the globe
                  </button>
                )}
                <Link to={piecePathOf(card)} className={`inline-flex items-center ${linkClassDark}`}>
                  its page
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className={closeClassDark}
                >
                  close
                </button>
              </span>
              <StepArrow dir={1} enabled={hasNext} onStep={onStep} tone="stage" />
            </div>
          </div>
        </div>

      </div>
    </li>
  );
};

/** The walking arrows, seated at the caption bar's outer corners. A missing
 *  neighbor leaves an equal-width silence so the bar never shifts. */
const StepArrow: React.FC<{
  dir: 1 | -1;
  enabled: boolean;
  onStep: (dir: 1 | -1) => void;
  tone: 'paper' | 'stage';
}> = ({ dir, enabled, onStep, tone }) => {
  if (!enabled) return <span aria-hidden className="shrink-0 w-[27px]" />;
  return (
    <button
      type="button"
      aria-label={dir === 1 ? 'Next piece' : 'Previous piece'}
      onClick={() => onStep(dir)}
      className={`shrink-0 px-1.5 font-display text-[19px] leading-none transition-all duration-200 ${
        dir === 1 ? 'hover:translate-x-0.5' : 'hover:-translate-x-0.5'
      } ${
        tone === 'paper'
          ? 'text-accent hover:text-bronze-500'
          : 'text-[#c8b084] hover:text-[#e8d9b0]'
      }`}
    >
      <span aria-hidden>{dir === 1 ? '→' : '←'}</span>
    </button>
  );
};

/* ─── Grid FLIP: cards slide to their new places, never teleport ──────────
 * On every layout-affecting render (record opens/closes/steps, filters,
 * density), each tile's previous rect is compared to its new one and the
 * difference is played back as a transform settling to rest. Measurement is
 * per commit, not per frame, so the wall's 60fps rule holds. */

function useGridFlip(ulRef: React.RefObject<HTMLUListElement | null>) {
  const prev = useRef<Map<string, { left: number; top: number }>>(new Map());
  useLayoutEffect(() => {
    const ul = ulRef.current;
    if (!ul) {
      prev.current = new Map();
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = new Map<string, { left: number; top: number }>();
    for (const child of Array.from(ul.children) as HTMLElement[]) {
      const key = child.dataset.flipkey;
      if (!key) continue;
      /* offsetLeft/offsetTop, NOT getBoundingClientRect: client rects are
         viewport-relative and transform-inclusive, so a re-render landing
         mid-scroll (the site scrolls smoothly) or mid-animation would read
         the scroll delta as movement and fling every card. Layout offsets
         are immune to both. */
      const pos = { left: child.offsetLeft, top: child.offsetTop };
      next.set(key, pos);
      if (reduce || key === '__record') continue;
      const was = prev.current.get(key);
      if (!was) continue;
      const dx = was.left - pos.left;
      const dy = was.top - pos.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      child.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 440, easing: 'cubic-bezier(.3,.1,.16,1)' },
      );
    }
    prev.current = next;
  });
}

/* ─── The wall itself ─────────────────────────────────────────────────────── */

const TheWall: React.FC<Props> = ({ cards, onSelectOnGlobe }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const kindOptions = useMemo(() => {
    const present = Array.from(new Set(cards.map((c) => c.kind)));
    const ordered = [
      'sixty-four',
      ...present.filter((k) => k !== 'sixty-four').sort(),
    ].filter((k) => present.includes(k));
    return ['all', ...ordered];
  }, [cards]);

  const [kind, setKindState] = useState<string>(() => {
    const k = searchParams.get('lk');
    return k && kindOptions.includes(k) ? k : 'all';
  });
  const [state, setStateState] = useState<LedgerStateFilter>(() => {
    const s = searchParams.get('ls');
    return isLedgerState(s) ? s : 'all';
  });
  const [search, setSearchState] = useState<string>(
    () => searchParams.get('lq') ?? '',
  );
  /** What the field holds; `search` follows a beat later so a long wall is not
   *  refiltered on every keystroke. */
  const [typed, setTyped] = useState<string>(() => searchParams.get('lq') ?? '');

  const mirror = (key: string, value: string, clearVal: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === clearVal) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );
  };
  const setKind = (v: string) => {
    setKindState(v);
    mirror('lk', v, 'all');
  };
  const setState = (v: LedgerStateFilter) => {
    setStateState(v);
    mirror('ls', v, 'all');
  };
  const setSearch = useCallback(
    (v: string) => {
      setSearchState(v);
      mirror('lq', v, '');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setSearchParams],
  );
  useEffect(() => {
    if (typed === search) return;
    const t = setTimeout(() => setSearch(typed), 180);
    return () => clearTimeout(t);
  }, [typed, search, setSearch]);

  const filterActive = kind !== 'all' || state !== 'all' || search.trim() !== '';
  const clearAll = () => {
    setKind('all');
    setState('all');
    setTyped('');
    setSearch('');
  };

  /* Counts on every option, so a dead end is visible before it is chosen. */
  const kindSelectOptions = useMemo(
    () =>
      kindOptions.map((k) => ({
        value: k,
        label: k === 'all' ? 'every kind' : ledgerKindLabel(k),
        count: k === 'all' ? cards.length : cards.filter((c) => c.kind === k).length,
      })),
    [kindOptions, cards],
  );
  const stateSelectOptions = useMemo(
    () =>
      LEDGER_STATE_OPTIONS.map((o) => ({
        ...o,
        count: cards.filter(
          (c) => (kind === 'all' || c.kind === kind) && matchesState(c, o.value),
        ).length,
      }))
        // A status nothing stands in is not a choice worth offering.
        .filter((o) => o.value === 'all' || o.count > 0 || o.value === state),
    [cards, kind, state],
  );

  const [density, setDensity] = useState<Density>('mid');

  const visible = useMemo(
    () =>
      cards.filter(
        (c) =>
          (kind === 'all' || c.kind === kind) &&
          matchesState(c, state) &&
          matchesSearch(c, search),
      ),
    [cards, kind, state, search],
  );

  const dreamsRiding = useMemo(
    () => visible.filter((c) => !!c.dream).length,
    [visible],
  );

  /* The open record: which card, and the wall-rect it grew from. It renders
     IN the grid at the opened card's index, spanning every column, so the
     other cards make way rather than being covered. */
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const openIndex = useMemo(
    () => (openKey ? visible.findIndex((c) => c.key === openKey) : -1),
    [openKey, visible],
  );
  const openCard = openIndex >= 0 ? visible[openIndex] : null;

  const openRecord = useCallback((key: string, rect: DOMRect) => {
    setOriginRect(rect);
    setOpenKey(key);
  }, []);
  const closeRecord = useCallback(() => setOpenKey(null), []);
  const stepRecord = useCallback(
    (dir: 1 | -1) => {
      if (openIndex < 0) return;
      const next = visible[openIndex + dir];
      if (next) {
        setOriginRect(null); // steps swap in place; only the first open travels
        setOpenKey(next.key);
      }
    },
    [openIndex, visible],
  );

  const gridRef = useRef<HTMLUListElement | null>(null);
  useGridFlip(gridRef);

  return (
    <section aria-labelledby="atlas-wall-heading">
      <style>{WALL_CSS}</style>
      <h2
        id="atlas-wall-heading"
        className="font-display text-3xl text-ink font-medium mb-2"
      >
        The artworks
      </h2>
      {cards.length > 0 && (
        <p className="font-reading text-base text-ink-soft leading-[1.7] max-w-prose">
          Every piece Adrian has made for the record. Open one to see it whole.
        </p>
      )}

      {/* ── Reading distance and wall filters. An empty record has nothing to
             stand back from, search or sort, so the controls wait with it. ── */}
      {cards.length > 0 && (
      <div className="mt-6 mb-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div
            role="group"
            aria-label="How large the artworks show"
            className="flex items-center ml-auto -mr-3"
          >
            <span className="font-label text-label uppercase tracking-[0.2em] text-ink-faint mr-1">
              size
            </span>
            {(['near', 'mid', 'far'] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={density === d}
                aria-label={`${d === 'near' ? 'Large' : d === 'mid' ? 'Medium' : 'Small'} artworks`}
                onClick={() => setDensity(d)}
                className="group inline-flex h-11 w-11 items-center justify-center"
              >
                {/* The mark is the size it gives; the button around it is a full touch target. */}
                <span aria-hidden className={`rounded-[2px] border transition-colors ${
                  d === 'near' ? 'h-5 w-5' : d === 'mid' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'
                } ${
                  density === d
                    ? 'bg-bronze-500 border-bronze-500'
                    : 'bg-transparent border-wood-400 group-hover:border-bronze-500'
                }`} />
              </button>
            ))}
          </div>
        </div>

        <LedgerControlRow>
          <LedgerSearchField
            value={typed}
            onChange={setTyped}
            ariaLabel="Search the artworks by title, city, or dream"
          />
          <LedgerSelect
            label="kind"
            value={kind}
            options={kindSelectOptions}
            onChange={setKind}
            emphasis={kind !== 'all'}
          />
          <LedgerSelect
            label="status"
            value={state}
            options={stateSelectOptions}
            onChange={setState}
            emphasis={state !== 'all'}
          />
        </LedgerControlRow>

        <LedgerTally onClear={filterActive ? clearAll : undefined}>
          {filterActive
            ? `${visible.length} of ${cards.length} pieces`
            : `${cards.length} pieces`}
          {dreamsRiding > 0 && ` · ${dreamsRiding} dreams riding`}
        </LedgerTally>
      </div>
      )}

      {visible.length === 0 ? (
        cards.length === 0 ? (
          /* An empty atlas, not an over-narrowed one: no filter reduced this
             to nothing, so there is nothing to loosen. */
          <div className="py-8">
            <p className="font-display text-lg text-ink-soft">
              the sky is waiting for its first light.
            </p>
            <a
              href={`${ART_ORIGIN}/creations/multidimensional-art/universal-language`}
              className="inline-block mt-3 font-label text-label uppercase tracking-[0.2em] text-accent hover:text-link transition-colors"
            >
              see the artwork →
            </a>
          </div>
        ) : (
          <p className="font-reading text-base text-ink-muted leading-[1.7] py-8">
            Nothing matches. Loosen a filter.
          </p>
        )
      ) : (
        <ul
          ref={gridRef}
          className={`grid gap-3 sm:gap-4 [grid-auto-flow:dense] ${DENSITY_GRID[density]}`}
>
          {visible.map((c, i) => {
            const isOpen = openCard?.key === c.key;
            if (isOpen && openCard) {
              return (
                <WallRecord
                  key="__record"
                  card={openCard}
                  originRect={originRect}
                  spanClass={RECORD_SPAN[density]}
                  initialFace={openCard.coverImage ? 'art' : 'dreams'}
                  hasPrev={openIndex > 0}
                  hasNext={openIndex < visible.length - 1}
                  onStep={stepRecord}
                  onClose={closeRecord}
                  onSelectOnGlobe={onSelectOnGlobe}
                />
              );
            }
            return (
              <WallTile
                key={c.key}
                card={c}
                riseDelayMs={(i % 28) * 24}
                density={density}
                onOpen={openRecord}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default TheWall;
