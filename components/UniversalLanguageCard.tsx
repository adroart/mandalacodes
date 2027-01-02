import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate, useLocation } from 'react-router-dom';
import type { CastResult } from '../utils/ichingCasting';
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../data/oracleIndex';
import { HexagramSVG, hexagramLineBooleans } from './oracle/HexagramGlyph';
import { astrologyGlyph, hebrewLetterGlyph, tarotNumeral } from '../utils/relationsDiagram';
import { getSynthesis, type CardSynthesis } from '../data/synthesisData';
import CardFolds from './oracle/reading/CardFolds';
import LineFirst from './oracle/reading/LineFirst';
import { artworkFacts } from './oracle/artworkPathCopy';
import ThrowPath from './oracle/reading/ThrowPath';
import { getParsedCard, mapIching, type MdIchingLine } from '../data/cardMarkdown';
import { HEXAGRAM_CHINESE } from '../data/hexagramChinese';
import { ulCardImageUrl, ulCardPublicId } from '../utils/universalLanguage';
import { img } from '../utils/media';
import { useMetaTags } from '../hooks/useMetaTags';
import { useDarkMode } from '../DarkModeContext';
import { EBReadingHost, type EBData } from './oracle/eb/generated/EBReading.host';
import CardReadingShell from './oracle/reading/CardReadingData';
import BuySheet from './oracle/BuySheet';
import OracleShareSheet from './oracle/OracleShareSheet';
import YourPositionCallout from './oracle/YourPositionCallout';
import RelationsStack from './oracle/RelationsStack';
import RelatedArticles from './oracle/RelatedArticles';
import ArtworkPath, { CardInSystems, CardMoments } from './oracle/ArtworkPath';
import { LAUNCH_FLAGS } from '../launchFlags';
import ChannelStatusLine from './oracle/ChannelStatusLine';
import SaveToCollectionButton from './account/SaveToCollectionButton';
import { cardCollectionItem } from '../lib/collections/items';
import { ulPieceForCard } from '../utils/universalLanguage';
import './oracle/eb/eb-template.css';
import './oracle/eb/oracle-foundation.css';
import OracleBottomNavigation from './oracle/OracleBottomNavigation';
import PublicInvocation from './oracle/invocation/PublicInvocation';
import { loadLiveInvocation } from '../lib/oracle/invocationApi';
import type { LiveInvocation } from '../lib/oracle/invocationTypes';
import { consumeCardEntranceRequest, requestsCardEntrance } from '../lib/oracle/cardEntrance';
import WorkingCardReading from './oracle/authoring/WorkingCardReading';
import WorkingCardIntro from './oracle/authoring/WorkingCardIntro';

const IN_APP = import.meta.env.VITE_ORACLE_APP === 'true';

const ReadingWorkingLayer = IN_APP ? WorkingCardReading : ({ children }: { cardNumber: number; children: React.ReactNode }) => <>{children}</>;

/* Earth's Breath card reading. The visible component is GENERATED from the
   imported design file (components/oracle/eb/generated/*) by the dc-import
   converter, with no hand-typed markup. This wrapper only builds the per-card data
   bag (EBData) from the live oracle data and hands it to the generated host. */

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function isAppleMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

const UniversalLanguageCard: React.FC = () => {
  const { number } = useParams<{ number: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode } = useDarkMode();
  const cardNum = number && !/[^0-9]/.test(number) ? Number(number) : NaN;
  const card = CARD_BY_NUMBER.get(cardNum);
  const [synthesis, setSynthesis] = useState<CardSynthesis | undefined>(undefined);
  const [liveInvocationState, setLiveInvocationState] = useState<{ cardNum: number; value: LiveInvocation | null }>({ cardNum, value: null });
  const liveInvocation = liveInvocationState.cardNum === cardNum ? liveInvocationState.value : null;
  const [ichingLines, setIchingLines] = useState<MdIchingLine[]>([]);
  const [ichingSymbol, setIchingSymbol] = useState('');
  /* The full entrance is opt-in and one-shot. Only the deck index and physical
     QR redirect request it; the marker is consumed below so reload, browser
     Back, shared links, Piece/Atlas returns, and every other route stay quiet. */
  const entranceEntry = useRef({ key: '', show: false });
  const entranceKey = `${location.key}:${cardNum}`;
  if (entranceEntry.current.key !== entranceKey) {
    entranceEntry.current = {
      key: entranceKey,
      show: requestsCardEntrance(location.search, location.state),
    };
  }
  const showEntrance = entranceEntry.current.show;
  const showSafariHandoff = new URLSearchParams(location.search).get('ref') === 'qr' && isAppleMobileDevice();
  const [buyOpen, setBuyOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  useEffect(() => {
    if (showEntrance) consumeCardEntranceRequest();
  }, [entranceKey, showEntrance]);
  useEffect(() => {
    document.documentElement.classList.add('oracle-card-page');
    return () => document.documentElement.classList.remove('oracle-card-page');
  }, []);
  useEffect(() => {
    let cancelled = false;
    getSynthesis(cardNum).then(d => { if (!cancelled) setSynthesis(d); }).catch(() => {});
    getParsedCard(cardNum)
      .then(p => {
        if (cancelled) return;
        const iching = p ? mapIching(p) : undefined;
        setIchingLines(iching?.lines ?? []);
        setIchingSymbol(iching?.symbol ?? '');
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [cardNum]);
  const refreshInvocation = useCallback(async () => {
    try { setLiveInvocationState({ cardNum, value: await loadLiveInvocation(cardNum, { fresh: true }) }); }
    catch { /* Keep the last confirmed live version visible; the editor retains retry state. */ }
  }, [cardNum]);
  useEffect(() => {
    const controller = new AbortController();
    loadLiveInvocation(cardNum, { signal: controller.signal })
      .then((value) => setLiveInvocationState({ cardNum, value }))
      .catch(() => { /* A different card never renders this state's value because it is keyed. */ });
    return () => controller.abort();
  }, [cardNum]);
  useMetaTags({
    title: card ? `${card.card_name} · Code ${cardNum} · Universal Language` : 'Card not found',
    description: card ? `${card.iching.hexagram_name} · ${card.gene_keys.shadow} / ${card.gene_keys.gift} / ${card.gene_keys.siddhi}. Universal Language Oracle by Adrian Rasmussen.` : undefined,
    image: card ? `https://mandalacodes.com${img(ulCardPublicId(cardNum) ?? 'adrian-website/placeholders/oracle-card-3', { w: 1200, h: 630 })}` : undefined,
  });

  if (!card) {
    return (
      <div className="eb-reading" data-palette={isDarkMode ? 'nightfall' : 'daybook'} style={{ minHeight: '100vh', background: 'var(--l-bg)', color: 'var(--l-1)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <h1 style={{ fontFamily: 'var(--font-reading)', fontWeight: 400, fontSize: 26, color: 'var(--l-1)', margin: '0 0 12px' }}>This card has not yet arrived.</h1>
          <p className="font-reading text-body text-ink-soft mb-8">The deck holds sixty-four, numbered 1 to 64.</p>
          <Link to="/universal-language" className="btn btn-secondary">Open the deck</Link>
        </div>
      </div>
    );
  }

  const cleanTrig = (s: string) => s.replace(/\s*\([^)]*\)\s*/g, '').trim();
  // "Heaven (Ch'ien)" becomes "Heaven · Ch'ien": keep the romanisation, lose the parens.
  const trigName = (s: string) => s.replace(/\s*\(([^)]+)\)\s*$/, ' · $1').trim();
  // Six hexagram lines top→bottom for the I Ching glyph; matches the printed plaque.
  const hexLines = hexagramLineBooleans(card.iching.upper_trigram.symbol, card.iching.lower_trigram.symbol);
  const keywords = synthesis?.keywords ?? [];
  const hexChar = HEXAGRAM_CHINESE[card.number]?.char ?? String(card.number);
  const imageUrl = ulCardImageUrl(card.number, 1080);

  // The per-card data bag the generated markup binds. Anything not yet authored
  // for a card falls back gracefully (the field is empty/handled in markup).
  const data: EBData = {
    cardName: card.card_name,
    code: card.number,
    imageUrl,
    keywords,
    shareUrl: typeof window !== 'undefined' ? window.location.href : `https://mandalacodes.com/universal-language/${card.number}`,
    shareText: `${card.card_name} · Code ${card.number} · Universal Language Oracle by Adrian Rasmussen`,
    // Moving lines come only from the parsed card manuscript. Leave a quiet
    // placeholder when a line is absent so the UI never renders a blank row.
    moving: [1, 2, 3, 4, 5, 6].map(n => {
      const md = ichingLines.find(l => l.line === n);
      const text = (md?.reading ?? '').trim();
      return {
        n,
        image: md?.image ?? '',
        // Only the complete cast has a destination; suppress the template
        // slot for the hypothetical result of changing this line alone.
        becomes: '',
        text: text || 'This line’s reading is being written.',
      };
    }),
    // Relations and kinship are mapped from the same card manuscript.
    reldata: buildReldata(card, synthesis),
    kin: buildKin(card, synthesis),
    overlays: OVERLAYS,
    // This card's own hexagram-symbol reading, when authored (`### The
    // symbol` under `## ICHING`). Most cards do not have one yet.
    ichingSymbolParas: ichingSymbol.split('\n\n').map(s => s.trim()).filter(Boolean),
    text: (() => {
      const P = (s?: string): string[] => (s ?? '').split('\n\n').map(x => x.trim()).filter(Boolean);
      const ulP = (synthesis?.essence ?? '').split('\n\n').map(s => s.trim()).filter(Boolean);
      const first = ulP[0] ?? '';
      return {
        cardName: card.card_name,
        // Use the SAME image source + transform the deck index uses (square
        // c_fill/g_center from UL_IMAGE_BY_NUMBER via ulCardImageUrl), so the
        // artwork on the reading is identical to the card on the index, not the
        // physical piece cover (which was a different image).
        // Never shown: this page renders inside the reading shell, which hides
        // the generated hero (card-reading-fullbleed.css) and shows its own
        // artwork, sized to the screen. A hidden image still downloads, so this
        // one asked for the full 1100 plate on every card for nobody.
        heroImage: 'data:,',
        lightboxImage: ulCardImageUrl(card.number, 1600),
        buyImage: ulCardImageUrl(card.number, 700),
        // hero uses the HEXAGRAM SYMBOL glyph (䷀ U+4DC0+n-1), like the file,
        // not the Chinese name character. The I Ching header keeps the name char.
        heroGlyph: String.fromCodePoint(0x4DBF + card.number),
        ichingGlyph: hexChar,
        code2: String(card.number).padStart(2, '0'),
        ichingHexName: card.iching.hexagram_name,
        ichingHexFormula: `${cleanTrig(card.iching.upper_trigram.name)} over ${cleanTrig(card.iching.lower_trigram.name)}`,
        // The actual hexagram glyph (broken/solid lines) + trigram names, so the
        // I Ching panel draws THIS card's hexagram rather than a hardcoded one.
        hexLines,
        ichingUpperName: trigName(card.iching.upper_trigram.name),
        ichingLowerName: trigName(card.iching.lower_trigram.name),
        ichingGua: `Guà ${card.number}`,
        ulDropcap: first.charAt(0),
        ulReadingFirst: first.slice(1),
        ulReadingRest: ulP.slice(1),
        ulReading: ulP,
        invocation: '',
        ichingCombinationHex: synthesis?.synthesis.iching.trigram_combination ?? '',
        // The card's written trigram paragraphs, empty until its text loads.
        ichingCombinationUpper: synthesis?.synthesis.iching.upper_nature ?? '',
        ichingCombinationLower: synthesis?.synthesis.iching.lower_nature ?? '',
        ichingReading: (synthesis?.synthesis.iching.reading ?? '').split('\n\n').map(s => s.trim()).filter(Boolean),
        ichingJudgement: (synthesis?.synthesis.iching.judgement_lines ?? []).join('\n'),
        ichingImage: (synthesis?.synthesis.iching.image_lines ?? []).join('\n'),

        // Gene Keys: names and prose from the Markdown-derived card layers.
        gkShadowName: card.gene_keys.shadow,
        gkGiftName: card.gene_keys.gift,
        gkSiddhiName: card.gene_keys.siddhi,
        gkShadowName2: card.gene_keys.shadow,
        gkGiftName2: card.gene_keys.gift,
        gkSiddhiName2: card.gene_keys.siddhi,
        gkShadowSub: '',
        gkGiftSub: '',
        gkSiddhiSub: '',
        gkShadowParas: P(synthesis?.synthesis.gene_keys.shadow),
        gkGiftParas: P(synthesis?.synthesis.gene_keys.gift),
        gkSiddhiParas: P(synthesis?.synthesis.gene_keys.siddhi),
        // The two faces of the shadow, inside the "go deeper" disclosure. The
        // markup carried card 1's prose as literals, so all 64 cards read as
        // Earth's Breath there. Names come from the KEYS subheadings
        // (the "Repressive nature" subheading), prose from the same section.
        gkRepressiveName: synthesis?.synthesis.gene_keys.repressive_name ? `Repressive · ${synthesis.synthesis.gene_keys.repressive_name}` : 'Repressive',
        gkReactiveName: synthesis?.synthesis.gene_keys.reactive_name ? `Reactive · ${synthesis.synthesis.gene_keys.reactive_name}` : 'Reactive',
        // Bare names for the two-cell strip that opens the disclosure; the
        // names above carry the "Repressive ·" prefix for the column headers.
        gkRepressiveFace: synthesis?.synthesis.gene_keys.repressive_name || 'Held in',
        gkReactiveFace: synthesis?.synthesis.gene_keys.reactive_name || 'Thrown out',
        gkRepressiveParas: P(synthesis?.synthesis.gene_keys.repressive),
        gkReactiveParas: P(synthesis?.synthesis.gene_keys.reactive),

        // Human Design
        hdGate: String(card.human_design.gate),
        hdDriveName: `Gate ${card.human_design.gate} · ${synthesis?.reference?.hd_keyword ?? card.human_design.keyword}`,
        hdCentreName: synthesis?.reference?.hd_center ?? 'Where it lives',
        hdChannelName: synthesis?.reference?.hd_harmonic_gate ? `Channel · Gate ${card.human_design.gate}–${synthesis.reference.hd_harmonic_gate}` : 'What completes it',
        hdDriveParas: P(synthesis?.synthesis.human_design.gate),
        hdCentreParas: P(synthesis?.synthesis.human_design.channel),
        hdChannelParas: P(synthesis?.synthesis.human_design.circuit),
        // The three tag chips under the panel: gate, centre, channel. The
        // channel reads "Channel of Inspiration 1–8" when the manuscript names
        // one gate pair; the integration cards (20, 34, 57) name a cluster
        // instead, so they fall back to the authored heading label.
        hdGateChip: `Gate ${card.human_design.gate}`,
        hdCentreChip: synthesis?.reference?.hd_center ?? '',
        hdChannelChip: synthesis?.reference?.hd_circuit && synthesis.reference.hd_harmonic_gate
          ? `${synthesis.reference.hd_circuit} ${card.human_design.gate}–${synthesis.reference.hd_harmonic_gate}`
          : (synthesis?.reference?.hd_channel_label ?? ''),

        // Body
        bodyOrganChip: synthesis?.reference?.body_physiology ? `Organ · ${synthesis.reference.body_physiology}` : 'The Body',
        bodyAminoChip: synthesis?.reference?.body_amino_acid ? `Amino acid · ${synthesis.reference.body_amino_acid}` : '',
        bodyPhysParas: P(synthesis?.synthesis.body.physiology),
        bodyAminoParas: P(synthesis?.synthesis.body.amino_acid),
        // Ring tag + the two section headers, from the card's own frontmatter.
        bodyRingChip: card.ring_name,
        bodyPhysHeading: synthesis?.reference?.body_physiology ? `Physiology · ${synthesis.reference.body_physiology}` : 'Physiology',
        bodyAminoHeading: synthesis?.reference?.body_amino_acid ? `Amino Acid · ${synthesis.reference.body_amino_acid}` : 'Amino Acid',

        // Relations intro
        relationsIntro: synthesis?.relations?.unity_line ?? '',
      };
    })(),
  };

  const piece = ulPieceForCard(card.number);
  const palette = isDarkMode ? 'nightfall' : 'daybook';
  const cast = location.state?.oracleCast as CastResult | undefined;
  // The line that moved belongs to the card that was thrown, not the one it changes to.
  const movedCast = cast?.primaryNumber === card.number && cast.movingPositions.length ? cast : undefined;
  // Whether this code is in your chart, what it is to you today, and keeping it. On the website these
  // wait under the seven names; in the phone app they stay beside the message.
  const cardActs = (
    <>
        <YourPositionCallout gate={card.number} />
        <CardMoments cardNumber={card.number} currentEntryId={typeof location.state?.journalEntryId === 'string' ? location.state.journalEntryId : undefined} />
        <SaveToCollectionButton
          item={cardCollectionItem(card.number)}
          label="Save this code"
        />
    </>
  );
  const artworkPath = <ArtworkPath cardNumber={card.number} cardName={card.card_name} piece={piece ?? null} imageUrl={ulCardImageUrl(card.number, 700)} palette={palette} currentEntryId={typeof location.state?.journalEntryId === 'string' ? location.state.journalEntryId : undefined} />;
  const pairName = synthesis?.relations?.pair && CARD_BY_NUMBER.get(synthesis.relations.pair.number)?.card_name;
  const folds = [
    { id: 'ul', name: 'The Reading', hint: keywords[0] ?? '' },
    { id: 'iching', name: 'I Ching', hint: card.iching.hexagram_name },
    { id: 'genekeys', name: 'Gene Keys', hint: `${card.gene_keys.shadow}, ${card.gene_keys.gift}, ${card.gene_keys.siddhi}` },
    { id: 'humandesign', name: 'Human Design', hint: `Gate ${card.human_design.gate}, ${card.human_design.keyword}` },
    { id: 'body', name: 'Body', hint: synthesis?.reference?.body_physiology ?? '' },
    { id: 'relations', name: 'Relations', hint: pairName ? `Paired with ${pairName}` : '' },
  ];
  return (
    <>
      <CardReadingShell cardNumber={card.number} reading={
      <>
      {/* The one act under the designed header: is this code in your chart?

          Where this wanted to go, and why it does not: the generated reading
          carries these boxes in a hero of its own, and that hero is hidden
          outright by the shell this page renders inside
          (card-reading-fullbleed.css hides .ul-hero-section), so both of the
          host's header slots reach nobody. So the act lands here instead,
          directly below the card name and its keywords. The .eb-reading
          wrapper carries the reading's palette variables to it, the same way
          the bottom bar does.

          The pull is the chart question, not the filing cabinet. A visitor
          wants to know whether this code is theirs; keeping it is the quiet
          second line beneath. The callout carries all three states on its own:
          no chart yet asks the question, a chart with this code in it names
          the placement, a chart without it says nothing. */}
      <div className="eb-reading ul-chart-row" data-palette={palette}>
        {movedCast && !IN_APP ? <LineFirst cardNumber={card.number} cast={movedCast} lines={ichingLines.length ? data.moving : []} /> : <ThrowPath cardNumber={card.number} cast={cast} />}
        {synthesis?.summary ? (
          <section className="ul-intro" aria-labelledby="ul-intro-heading">
            <h2 id="ul-intro-heading">Message at a glance</h2>
            {IN_APP
              ? <WorkingCardIntro cardNumber={card.number} original={synthesis.summary}/>
              : <p className="ul-essence">{synthesis.summary}</p>}
          </section>
        ) : null}
        {IN_APP && cardActs}
        <style>{chartRowStyles}</style>
      </div>
      <ReadingWorkingLayer key={card.number} cardNumber={card.number}>
      <EBReadingHost
        key={card.number}
        data={data}
        palette={isDarkMode ? 'nightfall' : 'daybook'}
        accent="bronze"
        reduceMotion={prefersReducedMotion()}
        showEntrance={showEntrance}
        initialCast={(location.state?.oracleCast as CastResult | undefined)?.primaryNumber === card.number ? location.state.oracleCast : undefined}
        onAcquire={() => setBuyOpen(true)}
        onShare={() => setShareOpen(true)}
        onOpenCode={(code) => navigate(`/universal-language/${code}`)}
        invocationSlot={<PublicInvocation invocation={liveInvocation} />}
        relationsSlot={LAUNCH_FLAGS.relationsStack ? (
          <RelationsStack
            code={card.number}
            gate={card.human_design.gate}
            relations={synthesis?.relations}
            channelProse={synthesis?.synthesis.human_design.circuit}
          />
        ) : undefined}
        hdChannelSlot={<ChannelStatusLine gate={card.human_design.gate} />}
      />
      </ReadingWorkingLayer>
      {/* The phone app keeps its open chapters: its editors work on them in place. */}
      {IN_APP ? artworkPath : <>
        <CardFolds key={card.number} chapters={folds} keynotes={keywords} artwork={piece ? artworkPath : null} artworkHint={piece ? artworkFacts(piece).replace(' · ', ', ') : ''} />
        <div className="eb-reading ul-chart-row is-after" data-palette={palette}>{cardActs}</div>
      </>}
      <CardInSystems cardNumber={card.number} palette={palette} />
      <RelatedArticles cardNum={card.number} palette={palette} />
      </>
      } />
      <BuySheet
        open={buyOpen}
        onClose={() => setBuyOpen(false)}
        piece={piece ?? null}
        imageUrl={ulCardImageUrl(card.number, 700)}
        imageAlt={`${card.card_name}, Universal Language ${card.number}.`}
        cardName={card.card_name}
        cardNumber={card.number}
      />
      <OracleShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        cardName={card.card_name}
        cardNumber={card.number}
        keywords={keywords}
      />

      <OracleBottomNavigation current={card} palette={palette} pieceId={piece ? String(piece.id) : null} onShare={() => setShareOpen(true)} onInvocationPublished={() => void refreshInvocation()} showSafariHandoff={showSafariHandoff} />
    </>
  );
};

/* The chart row's own seat. It holds two things, stacked and centred: the
   chart question, and under it the small chip that keeps the code. Both draw
   on the reading's own --l-rule, --l-1, --l-3 and --accent variables, so they
   follow Day Book and Nightfall without a second palette. The side inset is
   the reading's own: 44px once the shell is on its two-column layout, 10px
   below that (CardReading.tsx's own 820px breakpoint). */
const chartRowStyles = `
  .ul-chart-row {
    max-width: 1180px;
    margin: 0 auto;
    padding: 0 44px clamp(18px, 3vw, 28px);
    background: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
  }
  .ul-essence {
    font-family: var(--font-reading);
    font-size: clamp(17px, 1.6vw, 20px);
    line-height: 1.6;
    letter-spacing: 0.01em;
    color: var(--d-1);
    text-align: center;
    text-wrap: balance;
    max-width: 560px;
    margin: 0;
  }
  .ul-intro { max-width: 560px; min-width: 0; text-align: center; margin: 0 auto var(--space-2); }
  .ul-intro h2 {
    margin: 0 0 var(--space-2);
    font-family: var(--font-ui);
    font-size: var(--text-label);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: var(--tracking-caps);
    text-transform: uppercase;
    color: var(--l-2);
  }
  @media (max-width: 819px) {
    .ul-chart-row { padding-left: 10px; padding-right: 10px; }
  }

  /* The question sizes itself to its words and sits in the middle of the
     column, rather than spanning it. Smaller than the panel it replaces on
     purpose: one quiet offer, not a banner. */
  .ul-chart-row .ypc-wrap { width: auto; max-width: 100%; }
  /* The question, then Save this code as the quieter second line beneath it.
     Heights, padding and radius come from the master controls. */
  .ul-chart-row .ypc {
    width: auto;
    min-height: var(--control-h);
    justify-content: center;
    text-align: center;
    gap: var(--space-2);
    padding: 0 var(--control-pad-x);
    border-radius: var(--radius-control);
  }
  .ul-chart-row .ypc__mid { flex: 0 1 auto; align-items: center; gap: 2px; }
  .ul-chart-row .ypc__title,
  .ul-chart-row .ypc__title--out { font-size: var(--text-caption); }
  .ul-chart-row .ypc__go { font-size: var(--text-label); letter-spacing: 0; }

  /* Keeping the code is the second line. The chip's own colors are the account
     surfaces' paper ones, so they are traded here for the reading's, chooser
     included, since this one sits on the reading. */
  .ul-chart-row .stc__btn {
    display: inline-flex;
    align-items: center;
    height: var(--control-h);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: var(--tracking-caps);
    padding: 0 var(--control-pad-x);
    border-radius: var(--radius-control);
    /* --l-3 is the palette's faintest step. On Day Book it lands at 1.9 to 1
       against the reader's own paper, which is unreadable at this size, so the
       quiet step here is --l-2: still subordinate to the question above, still
       legible in both palettes. */
    color: var(--l-2);
    border-color: var(--l-rule, rgba(180,150,110,0.22));
  }
  .ul-chart-row .stc__btn:hover {
    background: none;
    border-color: color-mix(in oklab, var(--accent, #C99A5B) 55%, var(--l-rule, rgba(180,150,110,0.22)));
  }
  .ul-chart-row .stc__menu {
    z-index: 90;
    background: var(--l-bg);
    border-color: var(--l-rule, rgba(180,150,110,0.22));
    border-radius: 0;
    left: 50%;
    right: auto;
    translate: -50% 0;
    width: min(18rem, calc(100vw - 3rem));
  }
  .ul-chart-row .stc__menu-empty { color: var(--l-2); }
  .ul-chart-row .stc__menu-item { min-height: var(--control-h); color: var(--l-1); border-radius: 0; }
  .ul-chart-row .stc__menu-item:hover {
    background: color-mix(in oklab, var(--accent, #C99A5B) 12%, transparent);
  }
  .ul-chart-row .stc__create { border-top-color: var(--l-rule, rgba(180,150,110,0.22)); }
  .ul-chart-row .stc__input {
    color: var(--l-1);
    background: none;
    border-color: var(--l-rule, rgba(180,150,110,0.22));
    border-radius: 0;
  }
  .ul-chart-row .stc__create-btn {
    color: var(--l-bg);
    background: var(--accent, #C99A5B);
    border-radius: 0;
  }

`;

/* ── light data mappers (live, with graceful fallback) ── */
function buildReldata(card: any, syn?: CardSynthesis): EBData['reldata'] {
  const rel = syn?.relations;
  const pairNum = rel?.pair?.number;
  const pairCard = pairNum != null ? CARD_BY_NUMBER.get(pairNum) : undefined;
  const tarot = rel?.tarot?.teaching ?? syn?.synthesis.tarot.tarot_resonance ?? '';
  return {
    self: { kicker: 'Inverse · Its Own Reflection', kind: 'Itself', name: 'Its Own Reflection', body: [rel?.inverse?.teaching ?? 'The same lines turned, the situation seen from the other side.'] },
    pair: { kicker: 'The Pair · Programming Partner', kind: 'Complement', name: pairCard ? `UL ${pairCard.number} · ${pairCard.card_name}` : 'The Pair', body: [rel?.pair?.teaching ?? ''].filter(Boolean) },
    ring14: { kicker: 'Codon Ring', kind: 'Codon kin', name: rel?.codon_ring?.name ?? 'Codon Ring', body: [rel?.codon_ring?.teaching ?? ''].filter(Boolean) },
    tarot: { kicker: 'Tarot', kind: 'Arcana', name: rel?.tarot?.card ?? syn?.reference?.tarot_card ?? card.ring_tarot ?? 'Tarot', body: [tarot].filter(Boolean) },
    immortal: { kicker: 'The Eight Immortals', kind: 'Daoist', name: rel?.immortals ? (rel.immortals.same_trigram ? rel.immortals.upper.name : `${rel.immortals.upper.name} · ${rel.immortals.lower.name}`) : 'The Immortal', body: [rel?.immortals?.teaching ?? ''].filter(Boolean) },
    hebrew: { kicker: 'Hebrew Letter', kind: 'The Letter', name: rel?.hebrew_letter?.letter ?? syn?.reference?.hebrew_letter ?? 'Hebrew Letter', body: [rel?.hebrew_letter?.teaching ?? ''].filter(Boolean) },
    sky: { kicker: 'The Sky', kind: 'Astrology', name: rel?.sky?.value ?? syn?.reference?.astrology ?? 'The Sky', body: [rel?.sky?.teaching ?? ''].filter(Boolean) },
  };
}

function buildKin(card: any, syn?: CardSynthesis): EBData['kin'] {
  const rel = syn?.relations;
  const pairNum = rel?.pair?.number;
  const pairCard = pairNum != null ? CARD_BY_NUMBER.get(pairNum) : undefined;
  const sibs = card.codon_ring_siblings ?? [];
  const ringCard = sibs.length ? CARD_BY_NUMBER.get(sibs[0]) : undefined;
  const pairHexagram = pairCard ? (
    <HexagramSVG
      upper={pairCard.iching.upper_trigram.symbol}
      lower={pairCard.iching.lower_trigram.symbol}
      color="currentColor"
      width={27}
    />
  ) : '·';
  const tarotCard = rel?.tarot?.card ?? syn?.reference?.tarot_card ?? card.ring_tarot ?? '';
  const letterName = rel?.hebrew_letter?.letter ?? syn?.reference?.hebrew_letter ?? '';
  const letterGlyph = hebrewLetterGlyph(letterName);
  const skyValue = rel?.sky?.value ?? syn?.reference?.astrology ?? '';
  const skyGlyph = astrologyGlyph(skyValue);
  return [
    { key: 'pair', x: 24, y: 50, kind: 'kin', glyph: pairHexagram, fontRole: 'display', size: 'clamp(26px,6.8vw,34px)', dim: 'clamp(54px,13.5vw,66px)', svgR: 6.4, label: pairCard ? `UL ${pairCard.number}` : 'Pair' },
    { key: 'ring14', x: 76, y: 50, kind: 'kin', glyph: <CodonRingGlyph />, fontRole: 'display', size: 'clamp(26px,6.8vw,34px)', dim: 'clamp(54px,13.5vw,66px)', svgR: 6.4, label: ringCard ? `UL ${ringCard.number}` : 'Ring' },
    { key: 'sky', x: 21.7, y: 21.7, kind: 'corr', glyph: skyGlyph ? <AstrologyGlyph value={skyValue} /> : '·', fontRole: 'display', size: 'clamp(22px,5.6vw,28px)', dim: 'clamp(46px,11.5vw,56px)', svgR: 5.4, label: skyValue || 'Sky' },
    { key: 'tarot', x: 78.3, y: 21.7, kind: 'corr', glyph: tarotNumeral(tarotCard) || '·', fontRole: 'display', size: 'clamp(15px,4vw,19px)', dim: 'clamp(46px,11.5vw,56px)', svgR: 5.4, label: tarotCard || 'Tarot' },
    { key: 'hebrew', x: 21.7, y: 78.3, kind: 'corr', glyph: letterGlyph ? <HebrewGlyph glyph={letterGlyph} /> : '·', fontRole: 'display', size: 'clamp(23px,6vw,30px)', dim: 'clamp(46px,11.5vw,56px)', svgR: 5.4, label: letterName || 'Letter' },
    { key: 'immortal', x: 78.3, y: 78.3, kind: 'corr', glyph: '笛', fontRole: 'cjk', size: 'clamp(22px,5.8vw,28px)', dim: 'clamp(46px,11.5vw,56px)', svgR: 5.4, label: 'Immortal' },
  ];
}

function CodonRingGlyph() {
  return (
    <svg width="31" height="31" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="11" cy="19.5" r="6.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="21" cy="19.5" r="6.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="2" fill="currentColor" />
    </svg>
  );
}

function HebrewGlyph({ glyph }: { glyph: string }) {
  return (
    <svg width="28" height="32" viewBox="0 0 28 32" fill="none" aria-hidden="true" focusable="false">
      <text x="14" y="23" textAnchor="middle" direction="rtl" fontFamily="var(--font-display)" fontSize="23" fill="currentColor">
        {glyph}
      </text>
    </svg>
  );
}

function AstrologyGlyph({ value }: { value: string }) {
  const glyph = astrologyGlyph(value);
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" focusable="false">
      <text x="15" y="22" textAnchor="middle" fontFamily="Times New Roman, Georgia, serif" fontSize="22" fill="currentColor">
        {`${glyph}\uFE0E`}
      </text>
    </svg>
  );
}

// System overlays are the same three short essays for every card (about the systems,
// not the card), verbatim from the template.
const OVERLAYS: EBData['overlays'] = {
  iching: { kicker: 'The Book of Changes', title: 'I Ching', sub: 'attributed to Fu Xi, King Wen, the Duke of Zhou, and Confucius', gratitude: 'Richard Wilhelm and Cary F. Baynes', paras: [
    'A hexagram is six lines, read from the bottom up. Bottom is where the situation starts. Top is where it ends.',
    'A whole line pushes. A broken line gives way.',
    'The lower three lines are what is happening inside you. The upper three are what you are meeting in the world.',
    'When you cast, the lines that turn are where you stand now.' ] },
  genekeys: { kicker: 'A contemplative path', title: 'Gene Keys', sub: 'transmitted by Richard Rudd, 2002 onward', gratitude: 'Richard Rudd', paras: [
    'Each of the sixty-four keys names one energy at three heights: the Shadow, the Gift, and the Siddhi.',
    'The Shadow is the seed. It sits under the earth, surrounded by what has died, and it gets pushed down or lashed out from. Learned from, it begins to move.',
    'The Gift is the plant. You stop fighting the energy and start to stand with it, and it starts to give.',
    'The Siddhi is the flower. You stop holding it as yours at all. It is a force moving through you, and you are what it moves through.',
    'The point of learning the Shadow is to recognise it in yourself: to feel it instead of pushing it down, to hold it, to let the stories around it go, and to move up.' ] },
  humandesign: { kicker: 'A map of energy', title: 'Human Design', sub: 'received by Ra Uru Hu, Ibiza, January 1987', gratitude: 'Ra Uru Hu', paras: [
    'Human Design says you were born with a body wired a particular way. Nine centres, each a place where a kind of energy lives. Sixty-four gates, each a pressure or a theme that energy moves through. Thirty-six channels, each two gates joined into one working circuit.',
    'Some of it is fixed in you from birth. A centre or a gate that is defined in your chart runs all the time, and it is the most reliable thing you have. One that is open takes on the energy of whoever is near.',
    'Everyone meets every gate\'s theme, through the people around them and the turning of the year. So a card can tell you where an energy presses and what it drives, and only your chart can tell you whether it is yours all the time.' ] },
};

export default UniversalLanguageCard;
