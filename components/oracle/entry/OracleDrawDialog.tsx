import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { INDEX_CARDS as ALL_CARDS, INDEX_BY_NUMBER as CARD_BY_NUMBER, type OracleIndexCard as OracleCard } from '../../../data/oracleIndex';
import { useDialogFocus } from '../../../hooks/useDialogFocus';
import { castFromValues, coinTotal, tossCoins, type CastResult, type CoinValue } from '../../../utils/ichingCasting';
import { hexagramLineBooleans } from '../HexagramGlyph';
import { ulCardImageUrl } from '../../../utils/universalLanguage';
import './OracleDrawDialog.css';

// Names come from the same manuscripts as the deck. The ring follows the old
// circular arrangement, where each trigram sits opposite its inverse.
const RING = ['☰', '☴', '☵', '☶', '☷', '☳', '☲', '☱'].map(symbol => {
  const trigram = ALL_CARDS.flatMap(card => [card.iching.lower_trigram, card.iching.upper_trigram])
    .find(trigram => trigram.symbol === symbol)!;
  return { symbol, name: trigram.name.replace(/\s*\(.*\)\s*$/, '').trim(), lines: hexagramLineBooleans(symbol, symbol).slice(0, 3) };
});
type Trigram = typeof RING[number];
const plainTrigram = (name: string) => name.replace(/\s*\(.*\)\s*$/, '').trim();

const LINE_SENTENCE: Record<CoinValue, string> = { 6: 'a changing yin line', 7: 'a yang line', 8: 'a yin line', 9: 'a changing yang line' };
// What a person reads under the coins when a throw lands.
const LINE_SAY: Record<CoinValue, string> = { 6: 'A broken line, changing', 7: 'A solid line, not changing', 8: 'A broken line, not changing', 9: 'A solid line, changing' };
// One throw, in the order Adrian asked for (2027-01-01): the coins land, the line they made
// appears under them with words under it saying what it is, it goes down into the hexagram, and it rests there. The coins
// and the words stay until the next throw, so there is time to read them while the line moves.
// `at` is when each of those four begins; `end` is when the next throw may begin. A tapped throw is a
// little quicker than Auto throw, yet a fast double tap always falls inside the throw it started.
const PACE = {
  auto: { at: [700, 1150, 2250, 3000], end: 4500, hold: 600 },
  tap: { at: [700, 1050, 2000, 2750], end: 2850, hold: 1500 },
  // Reduced motion: the line is simply there. The pause only keeps one tap from counting twice.
  still: { at: [] as number[], end: 500, hold: 900 },
};
// Auto throw stays put for a moment before Pause and Skip take its place, so a double tap cannot reach them.
const AUTO_SWAP_MS = 450;

interface Props {
  theme: 'light' | 'dark';
  introduction?: React.ReactNode;
  onInteraction?: () => void;
  onClose: () => void;
  onOpen: (number: number, cast?: CastResult) => void;
}

/* Three equal ways to reach a card: you tap the site's coins, you throw your own
   and say what landed, or you choose the two halves yourself. */
const METHODS = ['coins', 'hand', 'trigrams'] as const;
type Method = typeof METHODS[number];
const METHOD_LABEL: Record<Method, string> = { coins: 'Throw here', hand: 'My own coins', trigrams: 'Pick trigrams' };

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function OracleDrawDialog({ theme, onClose, onOpen, introduction, onInteraction }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef(typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const [mode, setMode] = useState<Method>('coins');
  const [lower, setLower] = useState<Trigram | null>(null);
  const [upper, setUpper] = useState<Trigram | null>(null);
  const [step, setStep] = useState<'lower' | 'upper'>('lower');
  const [picks, setPicks] = useState(0);
  const [cast, setCast] = useState<CastResult | null>(null);
  // Coins thrown by hand: the totals entered so far, bottom line first, and
  // the card they make once all six are in.
  const [hand, setHand] = useState<CoinValue[]>([]);
  const [handCast, setHandCast] = useState<CastResult | null>(null);
  const shown = mode === 'hand' ? handCast : mode === 'coins' ? cast : null;
  const play = usePlayer();

  useDialogFocus(panel, true, onClose);
  useEffect(() => {
    if (cast || handCast) panel.current?.querySelector<HTMLElement>('.oracle-draw-cast-result')?.focus();
  }, [cast, handCast]);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const background = new Map<HTMLElement, boolean>();
    let branch = panel.current?.parentElement;
    while (branch && branch !== document.body) {
      for (const sibling of branch.parentElement?.children ?? []) {
        if (sibling instanceof HTMLElement && sibling !== branch) {
          background.set(sibling, sibling.inert);
          sibling.inert = true;
        }
      }
      branch = branch.parentElement;
    }
    return () => {
      document.body.style.overflow = previous;
      background.forEach((inert, element) => { element.inert = inert; });
      if (opener.current?.isConnected) opener.current.focus();
    };
  }, []);

  const throwCoins = () => { if (!cast && play.throwOnce(setCast)) onInteraction?.(); };
  const autoThrow = () => { if (!cast && play.throwRest(setCast)) onInteraction?.(); };
  const enterThrow = (value: CoinValue) => {
    if (handCast || hand.length >= 6) return;
    onInteraction?.();
    const next = [...hand, value];
    setHand(next);
    if (next.length === 6) window.setTimeout(() => setHandCast(castFromValues(next)), reducedMotion() ? 0 : 650);
  };
  const skip = () => setCast(play.skip());

  const card = mode !== 'trigrams'
    ? shown && CARD_BY_NUMBER.get(shown.primaryNumber)
    : lower && upper && ALL_CARDS.find(card => card.iching.lower_trigram.symbol === lower.symbol && card.iching.upper_trigram.symbol === upper.symbol);
  const changed = shown?.changedNumber ? CARD_BY_NUMBER.get(shown.changedNumber) : null;
  const pick = useCallback((trigram: Trigram) => {
    onInteraction?.();
    setPicks(count => count + 1);
    if (step === 'lower') { setLower(trigram); setStep('upper'); }
    else setUpper(trigram);
  }, [step, onInteraction]);

  const status = mode === 'coins' && !cast ? play.status
    : mode === 'hand' && !handCast ? (hand.length ? `Line ${hand.length}: ${hand[hand.length - 1]}, ${LINE_SENTENCE[hand[hand.length - 1]]}. ${hand.length < 6 ? `Throw ${hand.length + 1} of 6.` : ''}` : 'Throw your three coins, then tap each coin to show how it landed.')
    : shown && card ? `Currently at Hexagram ${card.number}, ${card.card_name}.${changed ? ` Moving to Hexagram ${changed.number}, ${changed.card_name}.` : ' Begin with this card as it stands.'}`
    : mode === 'trigrams' && lower ? `Lower trigram: ${lower.name}. ${upper ? `Upper trigram: ${upper.name}. Your hexagram is ready.` : 'Choose the upper trigram.'}` : '';

  // Rendered on the body, outside the page: the page fades in on every visit, and a dialog
  // inside it would fade too, letting the site menu show through. The wrapper keeps the theme tokens.
  return createPortal(<div className="oe-root"><div className="oracle-draw-backdrop" data-theme={theme} onClick={onClose}>
    <div ref={panel} className="oracle-draw" data-theme={theme} data-method={mode} role="dialog" aria-modal="true" aria-labelledby="oracle-draw-title" tabIndex={-1} onClick={event => event.stopPropagation()}>
      <header className="oracle-draw-header">
        <h2 id="oracle-draw-title" className="oracle-draw-sr">Draw a card</h2>
        <button className="oracle-draw-close" type="button" aria-label="Close draw a card" onClick={onClose}><span aria-hidden="true" /><span aria-hidden="true" /></button>
      </header>
      {introduction}
      <p className="oracle-draw-sr" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      <div id="draw-method" role="tabpanel" aria-labelledby={`draw-tab-${mode}`} className="oracle-draw-body">
        {mode === 'coins' && !cast && <CoinStage play={play} onThrow={throwCoins} onAuto={autoThrow} onSkip={skip} />}
        {mode === 'hand' && !handCast && <HandStage values={hand} onTap={onInteraction} onEnter={enterThrow} onUndo={() => setHand(values => values.slice(0, -1))} />}
        {shown && card && <DrawCastResult card={card} changed={changed || null} cast={shown} onOpen={onOpen} />}
        {mode === 'trigrams' && <TrigramRing lower={lower} upper={upper} step={step} picks={picks} card={card || null} onPick={pick} onEdit={setStep} onOpen={onOpen} />}
      </div>
      {/* The other ways to draw wait quietly at the foot, and step out while the coins fall by themselves. */}
      <span className={`oracle-draw-tabs ${play.auto ? 'is-away' : ''}`} role="tablist" aria-label="Drawing method">
        {METHODS.map((method, index) => <button key={method} id={`draw-tab-${method}`} role="tab" type="button" aria-selected={mode === method} aria-controls="draw-method" tabIndex={mode === method ? 0 : -1} disabled={play.locked && mode !== method} onClick={() => setMode(method)} onKeyDown={event => {
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            event.preventDefault();
            if (play.locked) return;
            const next = event.key === 'Home' ? METHODS[0] : event.key === 'End' ? METHODS[METHODS.length - 1] : METHODS[(index + (event.key === 'ArrowRight' ? 1 : METHODS.length - 1)) % METHODS.length];
            setMode(next);
            document.getElementById(`draw-tab-${next}`)?.focus();
          }
        }}>{METHOD_LABEL[method]}</button>)}
      </span>
    </div>
  </div></div>, document.body);
}

/* The throws so far, and the one in the air. Each throw is tossed when it is asked for, by a tap or
   by Auto throw, which carries on from whatever is already there. It runs on its own clock so it can
   pause, skip, and be cleared on close. */
interface Throws { coins: number[][]; phase: number; throwing: boolean; auto: boolean; swapped: boolean; leaving: boolean; paused: boolean }
function usePlayer() {
  const [state, setState] = useState<Throws>({ coins: [], phase: 0, throwing: false, auto: false, swapped: false, leaving: false, paused: false });
  // The live copy. Two taps can arrive before React draws the first, so the guards read this one.
  const now = useRef(state);
  const set = (change: Partial<Throws>) => { now.current = { ...now.current, ...change }; setState(now.current); };
  const clock = useRef(0);
  const queue = useRef<{ at: number; run: () => void }[]>([]);
  const ticker = useRef<ReturnType<typeof setInterval>>();
  const clear = () => { queue.current = []; clearInterval(ticker.current); ticker.current = undefined; clock.current = 0; };
  useEffect(() => clear, []);
  const later = (ms: number, run: () => void) => {
    queue.current.push({ at: clock.current + ms, run });
    if (ticker.current) return;
    ticker.current = setInterval(() => {
      if (now.current.paused) return;
      clock.current += 50;
      const due = queue.current.filter(item => item.at <= clock.current);
      queue.current = queue.current.filter(item => item.at > clock.current);
      due.forEach(item => item.run());
      if (!queue.current.length) { clearInterval(ticker.current); ticker.current = undefined; }
    }, 50);
  };
  const read = () => castFromValues(now.current.coins.map(coinTotal));
  const finish = (hold: number, done: (cast: CastResult) => void) => {
    later(hold, () => set({ leaving: true }));
    later(hold + 320, () => { set({ throwing: false, auto: false, leaving: false }); done(read()); });
  };
  const toss = (done: (cast: CastResult) => void) => {
    const pace = reducedMotion() ? PACE.still : now.current.auto ? PACE.auto : PACE.tap;
    set({ coins: [...now.current.coins, tossCoins()], phase: pace.at.length ? 0 : 4, throwing: true });
    pace.at.forEach((at, index) => later(at, () => set({ phase: index + 1 })));
    later(pace.end, () => {
      if (now.current.coins.length === 6) finish(pace.hold, done);
      else if (now.current.auto) toss(done);
      else set({ throwing: false });
    });
  };
  /** One tap, one line. Says whether the tap counted: it does not while coins are in the air. */
  const throwOnce = (done: (cast: CastResult) => void) => {
    const { throwing, auto, coins } = now.current;
    if (throwing || auto || coins.length >= 6) return false;
    toss(done);
    return true;
  };
  /** The lines that are left. A throw already in the air lands first and is kept. */
  const throwRest = (done: (cast: CastResult) => void) => {
    const { throwing, auto, coins } = now.current;
    if (auto || coins.length >= 6) return false;
    if (reducedMotion()) {
      clear();
      set({ coins: complete(coins), phase: 4, throwing: true, auto: true });
      finish(PACE.still.hold, done);
      return true;
    }
    set({ auto: true, swapped: false });
    later(AUTO_SWAP_MS, () => set({ swapped: true }));
    if (!throwing) toss(done);
    return true;
  };
  const complete = (coins: number[][]) => [...coins, ...Array.from({ length: 6 - coins.length }, tossCoins)];
  const skip = () => { clear(); set({ coins: complete(now.current.coins), phase: 4, throwing: false, auto: false, leaving: false, paused: false }); return read(); };
  const togglePause = () => set({ paused: !now.current.paused });
  const { coins, phase, throwing } = state;
  const t = coins.length;
  const line = t ? coins[t - 1] : null;
  const ready = !throwing && !state.auto && t < 6;
  const status = !line ? '' : phase === 0 ? `Throwing line ${t}.` : phase < 3 ? `Line ${t}: ${line.filter(coin => coin === 3).length} heads.`
    : `Line ${t}: ${coinTotal(line)}, ${LINE_SENTENCE[coinTotal(line)]}.${ready ? ` Throw ${t + 1} of 6.` : ''}`;
  return { ...state, ready, locked: state.auto || state.leaving, throwOnce, throwRest, skip, togglePause, status };
}
type Player = ReturnType<typeof usePlayer>;

function CoinStage({ play, onThrow, onAuto, onSkip }: { play: Player; onThrow: () => void; onAuto: () => void; onSkip: () => void }) {
  const { coins, phase, ready, auto, swapped, leaving, paused } = play;
  const actions = useRef<HTMLDivElement>(null);
  const autoHadFocus = useRef(false);
  const t = coins.length;
  const current = t ? coins[t - 1] : null;
  const value = current ? coinTotal(current) : null;
  // The line made under the coins, and the place in the hexagram it goes down into.
  const made = useRef<HTMLSpanElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const showLine = !!current && (phase === 2 || phase === 3);
  useLayoutEffect(() => {
    const line = made.current, place = slot.current?.querySelector('.oracle-draw-bar');
    if (!line || !place) return;
    const from = line.getBoundingClientRect(), to = place.getBoundingClientRect();
    line.style.transform = phase === 3 ? `translateY(${to.top + to.height / 2 - from.top - from.height / 2}px)` : '';
  }, [phase]);
  // Auto throw gives way to Pause and Skip. Keyboard focus goes with it instead of falling off the page.
  const running = auto && swapped && !leaving;
  useEffect(() => { if (running && autoHadFocus.current) actions.current?.querySelector('button')?.focus(); }, [running]);
  // Holding Enter or Space is one throw, not a stream of them.
  const once = (event: React.KeyboardEvent) => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault(); };
  return <section className={`oracle-draw-coins-stage oracle-draw-cast ${t ? '' : 'is-quiet'} ${leaving ? 'is-leaving' : ''} ${paused ? 'is-paused' : ''}`}>
    <div className="oracle-draw-say">
      <h3>{!t ? 'Hold your question' : `Line ${t} of 6`}</h3>
      {/* Why six throws, before the first one (Adrian, 2027-01-02: "People don't understand these lines"). */}
      {!t && <p>Three coins make one line. Six lines make a hexagram, one of the 64 symbols of the I{'\u00a0'}Ching. Yours opens your card.</p>}
    </div>
    {/* The coins are the button: one tap throws all three. Their line appears under them, and under it the
        words for what it is. Coins and words stay while the line goes down behind the words. */}
    <div className="oracle-draw-table">
      <button type="button" className={`oracle-draw-throw ${ready ? 'is-ready' : ''}`} aria-label="Throw the coins" aria-describedby="oracle-draw-prompt" aria-disabled={!ready} onClick={onThrow} onKeyDown={once}>
        <span className="oracle-draw-coin-row" aria-hidden="true">
          {[0, 1, 2].map(k => {
            const face = current ? current[k] : 0;
            const lying = !!current && phase >= 1;
            const look = !current ? 'is-idle' : phase === 0 ? (t % 2 ? 'is-spin-a' : 'is-spin-b') : face === 3 ? 'is-heads' : 'is-tails';
            return <span key={k} className="oracle-draw-coin-slot">
              <span className={`oracle-draw-coin ${look}`} style={{ animationDelay: `${k * 90}ms` }}><span><span /></span></span>
              <span className={`oracle-draw-coin-face ${lying ? 'is-in-a' : ''}`} style={{ animationDelay: `${k * 90}ms` }}>{lying ? (face === 3 ? 'Heads' : 'Tails') : ''}</span>
            </span>;
          })}
        </span>
        <span id="oracle-draw-prompt" className={t ? 'oracle-draw-sr' : 'oracle-draw-prompt'}>{ready ? `Tap the coins for throw ${t + 1} of 6` : `Throw ${Math.max(t, 1)} of 6`}</span>
      </button>
      {t > 0 && <>
        <div className="oracle-draw-new" aria-hidden="true">
          {showLine && <span ref={made} className={`oracle-draw-made oracle-draw-bar is-placed ${value === 6 || value === 8 ? 'is-yin' : ''}`}><span /><span /></span>}
        </div>
        <p className={`oracle-draw-caption ${value === 6 || value === 9 ? 'is-changing' : ''}`} aria-hidden="true">{phase >= 2 && <span>{LINE_SAY[value!]}</span>}</p>
      </>}
    </div>
    <div className="oracle-draw-build" aria-label="Your six lines, line 1 at the bottom">
      {[5, 4, 3, 2, 1, 0].map(index => {
        const made = coins[index] ? coinTotal(coins[index]) : null;
        const placed = made !== null && (index < t - 1 || phase >= 4);
        return <div key={index} ref={index === t - 1 ? slot : undefined} className="oracle-draw-build-row" role="img" aria-label={`Line ${index + 1}${placed ? `: ${LINE_SENTENCE[made]}` : ''}`} data-value={placed ? made : undefined}>
          <span className={`oracle-draw-bar ${placed ? 'is-placed' : ''} ${placed && (made === 6 || made === 9) ? 'is-moving' : ''} ${placed && (made === 6 || made === 8) ? 'is-yin' : ''} ${placed && index === t - 1 ? 'is-landing' : ''}`} aria-hidden="true"><span /><span /></span>
        </div>;
      })}
    </div>
    <div className="oracle-draw-actions" ref={actions}>
      {running ? <>
        <button type="button" className={`oracle-draw-secondary ${paused ? 'is-on' : ''}`} aria-pressed={paused} onClick={play.togglePause}>{paused ? 'Resume' : 'Pause'}</button>
        <button type="button" className="oracle-draw-secondary is-quiet" onClick={onSkip}>Skip to card</button>
      </> : <>
        {/* Throwing it yourself is the way in (Adrian, 2027-01-01). Auto throw is there to pick,
            and once a line is made it finishes the ones that are left. */}
        <button type="button" className="oracle-draw-primary is-throw" aria-disabled={!ready} onKeyDown={once} onClick={onThrow}>Throw</button>
        <button type="button" className="oracle-draw-secondary is-quiet" aria-disabled={auto || t === 6} onFocus={() => { autoHadFocus.current = true; }} onBlur={() => { autoHadFocus.current = false; }} onKeyDown={once} onClick={onAuto}>{t ? 'Auto finish' : 'Auto throw'}</button>
      </>}
    </div>
  </section>;
}

/* For coins thrown by hand: tap each coin to show how it landed, then set the
   line. Heads count 3 and tails 2, so three coins give 6, 7, 8 or 9. The card
   builds from the bottom, one line per throw. */
function HandStage({ values, onTap, onEnter, onUndo }: { values: CoinValue[]; onTap?: () => void; onEnter: (value: CoinValue) => void; onUndo: () => void }) {
  // Each coin as it lies on the table: null until tapped, then heads or tails.
  const [coins, setCoins] = useState<(boolean | null)[]>([null, null, null]);
  const done = values.length === 6;
  const headsFor = (value: CoinValue) => value - 6;
  const ready = coins.every(coin => coin !== null);
  const total = ready ? (coins.reduce((sum, heads) => sum + (heads ? 3 : 2), 0) as CoinValue) : null;
  const turn = (index: number) => { onTap?.(); setCoins(now => now.map((heads, k) => k === index ? !heads : heads)); };
  const set = () => { if (total === null) return; onEnter(total); setCoins([null, null, null]); };
  return <section className="oracle-draw-coins-stage oracle-draw-hand">
    <h3>Your own coins</h3>
    <p className="oracle-draw-intro">Throw three coins. Tap each coin here until it matches yours, then set the line. Six throws build your card from the bottom up.</p>
    <div className="oracle-draw-coin-row oracle-draw-hand-coins" role="group" aria-label={`Throw ${Math.min(values.length + 1, 6)} of 6: how did your coins land?`}>
      {coins.map((heads, k) => <span key={k} className="oracle-draw-coin-slot">
        <button type="button" className={`oracle-draw-coin ${heads === null ? 'is-unset' : heads ? 'is-heads' : 'is-tails'}`} disabled={done} aria-label={`Coin ${k + 1}: ${heads === null ? 'not set' : heads ? 'heads' : 'tails'}`} onClick={() => turn(k)}><span><span /></span></button>
        <span className="oracle-draw-coin-face">{heads === null ? 'Tap' : heads ? 'Heads, 3' : 'Tails, 2'}</span>
      </span>)}
    </div>
    <p className="oracle-draw-rule" aria-live="polite">{done ? 'Your card is ready' : total === null ? 'Heads count 3, tails count 2.' : `${total}: ${LINE_SENTENCE[total]}.`}</p>
    <div className="oracle-draw-build" aria-label="Your six lines, line 1 at the bottom">
      {[5, 4, 3, 2, 1, 0].map(index => {
        const value = values[index];
        const placed = value !== undefined;
        const moving = value === 6 || value === 9;
        const yang = value === 7 || value === 9;
        return <div key={index} className={`oracle-draw-build-row ${index === values.length ? 'is-target' : ''}`}>
          <span className={`oracle-draw-build-coins ${placed ? 'is-in' : ''}`} aria-label={`Line ${index + 1}`}>
            {placed && [0, 1, 2].map(k => <span key={k} className={k < headsFor(value) ? 'is-heads' : ''} />)}
          </span>
          <span className={`oracle-draw-bar ${placed ? 'is-placed' : ''} ${placed && moving ? 'is-moving' : ''} ${placed && !yang ? 'is-yin' : ''}`} aria-hidden="true"><span /><span /></span>
          <span className="oracle-draw-build-total">{placed && <strong className={moving ? 'is-moving' : ''}>{value}</strong>}</span>
        </div>;
      })}
    </div>
    <div className="oracle-draw-actions">
      <button type="button" className="oracle-draw-secondary is-quiet" disabled={!values.length || done} onClick={onUndo}>Undo last line</button>
      <button type="button" className="oracle-draw-primary" disabled={total === null || done} onClick={set}>Set line {Math.min(values.length + 1, 6)}</button>
    </div>
  </section>;
}

function DrawCastResult({ card, changed, cast, onOpen }: { card: OracleCard; changed: OracleCard | null; cast: CastResult; onOpen: Props['onOpen'] }) {
  const moving = cast.movingPositions;
  const count = moving.length;
  return <section className="oracle-draw-cast-result" aria-label="Your hexagram" tabIndex={-1} data-changing={changed ? 'true' : 'false'}>
    {/* Plain words first: what happened, and what to do with it. */}
    <header className="oracle-draw-explain oracle-draw-rise">
      <h3>{changed ? 'Your card is changing' : 'Your card is steady'}</h3>
      {changed && <LineTurn yang={!!cast.lines[moving[0] - 1]?.yang} />}
      <p>{changed
        ? `The gold ${count === 1 ? 'line is' : 'lines are'} changing. ${count === 1 ? 'It shows' : 'They show'} where you are now, and where you’re moving to.`
        : 'No lines are changing. This one card is your answer.'}</p>
    </header>
    <div className="oracle-draw-pair">
      <CastFigure card={card} cast={cast} step={changed ? 1 : 0} label="Your throw" onOpen={() => onOpen(card.number, cast)} />
      {changed && <>
        <span className="oracle-draw-arrow oracle-draw-rise" style={{ animationDelay: '900ms' }} aria-hidden="true" />
        <CastFigure card={changed} cast={cast} step={2} destination label="Changes to" onOpen={() => onOpen(changed.number, cast)} />
      </>}
    </div>
  </section>;
}

/** A single line turning into its opposite, drawn small beside the words that
    explain it: broken becomes solid, or solid becomes broken. */
function LineTurn({ yang }: { yang: boolean }) {
  return <span className="oracle-draw-turn" aria-hidden="true">
    <span className={`oracle-draw-bar is-placed is-moving ${yang ? '' : 'is-yin'}`}><span /><span /></span>
    <span className="oracle-draw-turn-arrow" />
    <span className={`oracle-draw-bar is-placed is-moving ${yang ? 'is-yin' : ''}`}><span /><span /></span>
  </span>;
}

/** One card of the throw: its six lines, its name and what it means for you.
    On the first card the changing lines pulse; on the card it becomes they
    turn over, so the change is seen happening. */
function CastFigure({ card, cast, destination = false, step, label, onOpen }: { card: OracleCard; cast: CastResult; destination?: boolean; step: 0 | 1 | 2; label: string; onOpen: () => void }) {
  const bits = hexagramLineBooleans(card.iching.upper_trigram.symbol, card.iching.lower_trigram.symbol);
  const start = destination ? 1120 : 120;
  const role = step === 0 ? 'Your answer' : step === 1 ? 'Where you are' : 'Where you’re moving to';
  return <figure className="oracle-draw-cast-figure" data-phase={destination ? 'next' : 'current'} aria-label={label}>
    <p className="oracle-draw-step oracle-draw-rise" style={{ animationDelay: `${start}ms` }}><em>{role}</em></p>
    <span className="oracle-draw-cast-glyph" aria-hidden="true">
      {bits.map((yang, index) => {
        const line = cast.lines[5 - index];
        const fromBottom = 5 - index;
        const delay = destination ? 1220 + fromBottom * 60 : 160 + fromBottom * 90;
        const kind = line.moving ? (destination ? 'is-morph' : 'is-pulse') : '';
        return <span key={index} className={`oracle-draw-bar is-placed oracle-draw-draw ${kind} ${line.moving ? 'is-moving' : ''} ${yang ? '' : 'is-yin'} ${destination && line.moving && !line.yang ? 'from-yin' : ''} ${destination && line.moving && line.yang ? 'from-yang' : ''}`}
          style={{ animationDelay: line.moving ? `${delay}ms, ${delay + (destination ? 520 : 760)}ms` : `${delay}ms` }}><span /><span /></span>;
      })}
    </span>
    <figcaption className="oracle-draw-rise" style={{ animationDelay: `${start + 300}ms` }}>
      <h4>{card.card_name}</h4>
      <p>Card {card.number}</p>
    </figcaption>
    <button type="button" className={`${destination ? 'oracle-draw-secondary' : 'oracle-draw-primary'} oracle-draw-rise`} style={{ animationDelay: `${start + 480}ms` }} aria-label={`Open card ${card.number}`} onClick={onOpen}>Open card {card.number}</button>
  </figure>;
}

function TrigramRing({ lower, upper, step, picks, card, onPick, onEdit, onOpen }: { lower: Trigram | null; upper: Trigram | null; step: 'lower' | 'upper'; picks: number; card: OracleCard | null; onPick: (trigram: Trigram) => void; onEdit: (step: 'lower' | 'upper') => void; onOpen: Props['onOpen'] }) {
  const selected = step === 'lower' ? lower : upper;
  const bits = hexagramLineBooleans(upper?.symbol ?? '☰', lower?.symbol ?? '☰');
  const bounce = picks % 2 ? 'is-picked-a' : 'is-picked-b';
  return <section className="oracle-draw-controls oracle-draw-ring-mode">
    <div className="oracle-draw-ring-head">
      <h3>{step === 'lower' ? 'Choose the bottom half' : 'Now choose the top half'}</h3>
      <p className="oracle-draw-help">A card is two halves of three lines. Start at the bottom.</p>
    </div>
    <div className="oracle-draw-steps" aria-label="Selection order">
      <button type="button" aria-current={step === 'lower' ? 'step' : undefined} onClick={() => onEdit('lower')}><span>1 · Bottom half</span><strong>{lower?.name ?? 'Not chosen'}</strong></button>
      <button type="button" disabled={!lower} aria-current={step === 'upper' ? 'step' : undefined} onClick={() => onEdit('upper')}><span>2 · Top half</span><strong>{upper?.name ?? 'Not chosen'}</strong></button>
    </div>
    <div className="oracle-draw-ring-room">
      <div className="oracle-draw-ring">
        <div className="oracle-draw-trigrams" role="group" aria-label={`${step === 'lower' ? 'Lower' : 'Upper'} trigram choices`}>
          {RING.map((trigram, k) => {
            const angle = -Math.PI / 2 + k * Math.PI / 4;
            const on = selected?.symbol === trigram.symbol;
            return <button key={trigram.symbol} type="button" className={on ? bounce : undefined} aria-label={trigram.name} aria-pressed={on} onClick={() => onPick(trigram)}
              style={{ left: `${50 + 38.8 * Math.cos(angle) - 10.6}%`, top: `${50 + 38.8 * Math.sin(angle) - 10.6}%` }}>
              <span className="oracle-draw-trigram-lines" aria-hidden="true">{trigram.lines.map((yang, i) => <span key={i} className={`oracle-draw-bar is-placed ${yang ? '' : 'is-yin'}`}><span /><span /></span>)}</span>
              <span>{trigram.name}</span>
            </button>;
          })}
        </div>
        <div className="oracle-draw-figure oracle-draw-selection" aria-label="Combined hexagram">
          <svg width="66" height="68" viewBox="0 0 76 78" fill="currentColor" aria-hidden="true">
            {bits.map((solid, index) => {
              const chosen = index < 3 ? upper : lower;
              return <g key={index} className={chosen ? 'is-chosen' : 'is-unfilled'}>{solid ? <rect x="0" y={index * 14} width="76" height="8" /> : <><rect x="0" y={index * 14} width="33" height="8" /><rect x="43" y={index * 14} width="33" height="8" /></>}</g>;
            })}
          </svg>
          {(['upper', 'lower'] as const).map(half => {
            const trigram = half === 'upper' ? upper : lower;
            return <div key={half} className={`oracle-draw-selection-half is-${half}`} aria-label={`${half === 'upper' ? 'Upper' : 'Lower'} trigram`}><button type="button" disabled={half === 'upper' && !lower} aria-label={`Edit ${half} trigram${trigram ? `, ${trigram.name}` : ''}`} onClick={() => onEdit(half)}><span className="oracle-draw-sr">{trigram?.name ?? 'Not chosen'}</span></button></div>;
          })}
        </div>
      </div>
    </div>
    <div className="oracle-draw-preview" aria-label="Your hexagram" aria-live="polite" aria-atomic="true">
      <p>{card ? <><span>Hexagram {card.number}</span><span> of 64</span></> : 'Your hexagram'}</p>
      <h3 className={card ? `oracle-draw-rise-${picks % 2 ? 'a' : 'b'}` : 'is-placeholder'}>{card ? card.card_name : 'Your card appears here'}</h3>
      <p>{card ? card.iching.hexagram_name : lower ? 'Now choose the top half.' : 'Choose the bottom half first.'}</p>
      <button type="button" className="oracle-draw-primary" disabled={!card} onClick={() => card && onOpen(card.number)}>{card ? `Open card ${card.number}` : 'Open card'}</button>
    </div>
  </section>;
}
