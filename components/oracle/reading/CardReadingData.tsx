/* The seam between the real oracle data and the imported card reading.

   Everything visible is the design files' own markup. This only builds the slot
   bag they bind, from the live sources the current reading page already uses:

     CARD_BY_NUMBER   the card record (name, hexagram, element, gene keys, gate)
     getSynthesis     the authored prose per lens, loaded per card

   Nothing here is written by hand. Where a card has no prose authored yet for a
   lens, that slot is left empty rather than filled with sample text. */
import React, { useEffect, useState } from 'react';
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../../../data/oracleIndex';
import { getSynthesis, type CardSynthesis } from '../../../data/synthesisData';
import { ulCardArtFloatsFree, ulPieceForCard } from '../../../utils/universalLanguage';
import CardReading, { type CardReadingLens } from './CardReading';
import Navigation from '../../Navigation';
import { NAV_ITEMS } from '../../NavigationCore';
import { isChunkLoadError } from '../../ChunkErrorBoundary';
import { warmOracleForOffline } from '../../../lib/oracle/offlineWarm';
import { hexagramLineBooleans } from '../HexagramGlyph';
import CardArtwork from './CardArtwork';
import CardReadingBodyHost, { type CardReadingBodyData } from './generated/CardReadingBody.host';

/* Prose in these files is paragraph-separated by blank lines. */
const paras = (s?: string): string[] =>
  (s ?? '').split('\n\n').map((p) => p.trim()).filter(Boolean);

import { RELATIONS_PANEL_ENABLED } from '../eb/generated/EBReading.host';

/* The six lenses, in the order the design's rail expects them. Relations is
   paused (2026-09-16) and drops out of every jump bar while the flag is off. */
const LENSES: CardReadingLens[] = ([
  { id: 'ul', label: 'Universal Language', tab: 'UL', glyph: 'star' },
  { id: 'iching', label: 'I Ching', tab: 'I Ching', glyph: 'hex' },
  { id: 'genekeys', label: 'Gene Keys', tab: 'Gene Keys', glyph: 'sprout' },
  { id: 'humandesign', label: 'Human Design', tab: 'Human Design', glyph: 'diamond' },
  { id: 'body', label: 'Body', tab: 'Body', glyph: 'circle' },
  { id: 'relations', label: 'Relations', tab: 'Relations', glyph: 'rings' },
] as CardReadingLens[]).filter((l) => RELATIONS_PANEL_ENABLED || l.id !== 'relations');


/* The design's own top block: kicker, card name, the hexagram divider and the
   keywords. The live reading's hero has no kicker and no hexagram divider, so
   it cannot reproduce this layout; the design file can, and it is generated
   markup rather than markup written here. Only its header shows (see
   card-reading-fullbleed.css) and the live reading supplies every chapter.

   The fields below the header are required by the type but never rendered, so
   they are left empty rather than computed twice. */
function buildHeader(card: any, syn?: CardSynthesis): CardReadingBodyData {
  const hexLines = hexagramLineBooleans(
    card.iching.upper_trigram.symbol,
    card.iching.lower_trigram.symbol,
  ).map((solid) => ({ solid, broken: !solid }));

  const none = { hexChar: '', upperTrigram: '', lowerTrigram: '', upperLines: [], lowerLines: [],
    hexName: '', trigramLine: '', icComb: '', icRead: [], icJudge: '', icImage: '',
    gkShadowName: '', gkGiftName: '', gkSiddhiName: '', gkPartnerName: '', gkShadow: [],
    gkRepressive: '', gkReactive: '', gkGift: [], gkSiddhi: [], gkPartner: '',
    hdCentre: '', hdCentreLine: '', hdGate: [], hdChannel: [], hdCircuit: [],
    bodySite: '', bodySiteRaw: '', bodyAminoName: '', bodyPhys: [], bodyAmino: [],
    relTitle: '', relIntro: '', relRows: [],
    dropCap: '', leadRest: '', essenceRest: [] };

  return {
    ...none,
    ulKicker: `Universal Language ${card.number}`,
    cardName: card.card_name,
    keywordsLine: (syn?.keywords ?? []).join(' · '),
    hexLines,
  };
}

interface Props {
  cardNumber: number;
  variant?: 'mobile' | 'desktop';
  /* The reading itself, passed in by whoever owns it. Passed in rather than
     imported here: the card page already loads this shell, so importing the
     page back would leave the two waiting on each other. That loop is invisible
     in development and breaks the built site. */
  reading: React.ReactNode;
}

export const CardReadingData: React.FC<Props> = ({ cardNumber, variant, reading: readingBody }) => {
  const card = CARD_BY_NUMBER.get(cardNumber);
  const [syn, setSyn] = useState<CardSynthesis | undefined>();
  const [loadFailure, setLoadFailure] = useState<unknown>(null);
  useEffect(() => {
    let cancelled = false;
    setSyn(undefined);
    setLoadFailure(null);
    getSynthesis(cardNumber)
      .then((d) => { if (!cancelled) setSyn(d); })
      .catch((error: unknown) => { if (!cancelled) setLoadFailure(error); });
    return () => { cancelled = true; };
  }, [cardNumber]);

  /* A printed plaque sends its visitor straight here, never past the deck
     index, so this is where the deck has to be warmed for offline as well.
     Warming only from the index left a scanned card as the one card that
     could go blank the moment signal dropped. */
  useEffect(() => {
    warmOracleForOffline({ startAt: cardNumber });
  }, [cardNumber]);

  /* A card's prose is a chunk fetched on demand, so on a device that reached
     this card before the warm pass stored it, offline, that fetch simply
     fails. Swallowing it rendered every lens permanently empty and said
     nothing. Hand it up to the boundary that already owns this exact case and
     already has the sentence for it. Only failures that boundary accepts are
     rethrown; anything else (a malformed manuscript, say) is not a connection
     problem and must not be dressed as one. */
  if (loadFailure !== null && isChunkLoadError(loadFailure)) throw loadFailure;

  if (!card) return null;

  const keywords = syn?.keywords ?? [];
  const piece = ulPieceForCard(card.number);
  /* The piece tab stays on the site: the piece page carries the artwork, its
     place on the Atlas, the wall, and the way to see and ask about the sculpture. */
  const pieceHref = piece ? `/piece/${encodeURIComponent(piece.id)}` : '/universal-language';

  /* The design's left-hand meta block, from the card's own fields. */
  const meta = [
    { k: 'Element', v: card.element },
    { k: 'Gate', v: `${card.human_design.gate} · ${card.human_design.keyword}` },
    ...(keywords.length ? [{ k: 'Keynotes', v: keywords.join(', ') }] : []),
  ];

  /* Per-lens summary on the desktop rail, from the card record. */
  const lenses = LENSES.map((l) => {
    const g = card.gene_keys;
    const sum =
      l.id === 'ul' ? card.card_name
      : l.id === 'iching' ? card.iching.hexagram_name
      : l.id === 'genekeys' ? `${g.shadow} · ${g.gift} · ${g.siddhi}`
      : l.id === 'humandesign' ? `Gate ${card.human_design.gate} · ${card.human_design.keyword}`
      : l.id === 'body' ? (syn?.reference?.body_physiology ?? 'In the body')
      : syn?.relations?.pair ? `Paired with ${syn.relations.pair.number}` : 'Relations';
    return { ...l, sum };
  });

  /* The reading itself comes from the card page, which owns it. The shell only
     puts the designed header above it and the frame around it. */
  const reading = (
    <>
      <div className="card-reading__designed-header">
        <CardReadingBodyHost data={buildHeader(card, syn)} />
      </div>
      {readingBody}
    </>
  );

  /* Full width of its column at the artwork's own square proportion: never
     cropped (the pattern IS the piece) and never letterboxed inside a taller
     box. The slot's fixed height is released in card-reading-fullbleed.css.

     Until the plate arrives, the slot holds the card's own hexagram with the
     page's colours swapped, breathing (the same in-between the deck shows on a
     flipped tile). The art is never held back: it draws over the hexagram the
     moment it lands, and the hexagram clears once it has. */
  const artwork = <CardArtwork cardNumber={card.number} />;

  return (
    <CardReading
      variant={variant}
      lenses={lenses}
      meta={meta}
      /* The desktop header is the design file's own, and its defaults drifted
         from the site menu ("Systems" against "The Systems"). It reads the
         site's list so the two cannot disagree again. */
      headerLabels={NAV_ITEMS.filter((item) => !item.signedInOnly).map((item) => ({
        label: item.label,
        href: item.path,
        active: item.path === '/universal-language',
      }))}
      cardKicker={`No. ${card.number} · Universal Language`}
      cardName={card.card_name}
      hexLines={hexagramLineBooleans(card.iching.upper_trigram.symbol, card.iching.lower_trigram.symbol).map((solid) => ({ solid, broken: !solid }))}
      hexHref="#iching"
      cardNumber={String(card.number)}
      elementLine={card.element}
      gateLine={`Gate ${card.human_design.gate} · ${card.human_design.keyword} · Universal Language`}
      keynotes={keywords}
      forMeHref={`/profile?from=${card.number}`}
      pieceHref={pieceHref}
      familyHref="/family"
      tabs={[
        { id: 'family', label: 'Family', color: '#8d7f69', href: '/family' },
        { id: 'forme', label: 'For Me', color: '#8d7f69', href: `/profile?from=${card.number}` },
        { id: 'deck', label: 'The 64', color: '#c6a667', href: '/universal-language' },
        { id: 'piece', label: 'Artwork', color: '#8d7f69', href: pieceHref },
        { id: 'share', label: 'Share', color: '#8d7f69', href: '#share' },
      ]}
      reading={reading}
      artwork={artwork}
      artFloatsFree={ulCardArtFloatsFree(card.number)}
      topNav={import.meta.env.VITE_ORACLE_APP ? <></> : <Navigation />}
    />
  );
};

export default CardReadingData;
