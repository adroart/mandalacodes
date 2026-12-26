/* The kin of a card, in reading order. Shared by the Relations panel and by the
   prerendered card page (scripts/cardPageBody.ts), so both name the same bonds
   in the same words. No React and no styles here: the build runs it in Node. */
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../../data/oracleIndex';
import { channelsForGate } from '../astrology/channels';
import type { OracleRelations } from './types';

/** A row inside the ring bar: one sibling code. */
export interface RingMember {
  code: number;
  name: string;
}

/** One bar of the stack: a bond, the kin it names, and what to do with it. */
export interface Bar {
  key: string;
  /**
   * The word on the folded bar, in a life's words (Where it goes, What it
   * lacks, Its family, What completes it), never the lineage's. Chosen with
   * the Relations direction of 2026-09-16: each kin is a direction the energy
   * moves in a life, and the label names the road, not the bond.
   */
  label: string;
  /** The kicker on the open bar: the bond spelled out in the lineage's word. */
  bond: string;
  /** The kin's name, the largest line of the open bar. */
  kin: string;
  /** Small line under the name: code and hexagram, or a plain descriptor. */
  detail?: string;
  /** The teaching, split into paragraphs. */
  paras: string[];
  /** The kin card to open, when the kin is a card in the deck. */
  code?: number;
  /** The kin's gate, when the kin is a chart fact. */
  gate?: number;
  /** The channel, when the bar is one. */
  channel?: { partner: number; name: string };
  /** The ring's members, when the bar is the ring. */
  members?: RingMember[];
  /** Which family the bar belongs to. */
  group: 'deck' | 'around';
}

const paras = (s?: string): string[] => (s ?? '').split('\n\n').map((x) => x.trim()).filter(Boolean);
const cardName = (n?: number): string => (n != null ? CARD_BY_NUMBER.get(n)?.card_name ?? `Code ${n}` : '');
const hexName = (n?: number): string => (n != null ? CARD_BY_NUMBER.get(n)?.iching.hexagram_name ?? '' : '');
const detailFor = (n: number): string => (hexName(n) ? `Code ${n} · ${hexName(n)}` : `Code ${n}`);
/** Sky and letter teachings are authored as clauses ("the fixed water that ..."); lead them with their name. */
const lead = (name: string, teaching?: string): string => {
  const t = (teaching ?? '').trim();
  if (!t) return '';
  return `${name}: ${t.charAt(0).toLowerCase() + t.slice(1)}`;
};

/**
 * Build the bars in reading order. Cards that meet the same kin under two
 * bonds (64 pairs with 63 and partners it too) say so once, in one bar, the
 * way the manuscript does.
 */
export function buildBars(code: number, gate: number, relations: OracleRelations | undefined, channelProse: string | undefined): Bar[] {
  const out: Bar[] = [];
  const r = relations;
  const pairNum = r?.pair?.number;
  const inverse = r?.inverse;
  const partnerNum = r?.programming_partner?.number;

  // Pair, with the inverse folded in when it is the same card, and the
  // partner folded in when it is the same card again.
  if (pairNum != null) {
    const sameInverse = inverse && !inverse.is_self_inverse && inverse.number === pairNum;
    const samePartner = partnerNum === pairNum;
    const label = samePartner ? 'Where it goes, what it lacks' : 'Where it goes';
    const bond = [sameInverse ? 'Pair and inverse' : 'Pair', samePartner ? 'partner in the Gene Keys' : ''].filter(Boolean).join(', ');
    const body = [r?.pair?.teaching, samePartner ? r?.programming_partner?.teaching : ''].filter((t) => t && t.trim());
    out.push({ key: 'pair', label, bond, kin: cardName(pairNum), detail: detailFor(pairNum), paras: body.flatMap(paras), code: pairNum, gate: pairNum, group: 'deck' });
  }

  // The inverse gets its own bar when it differs from the pair, and a
  // reflection bar when the card is its own inverse.
  if (inverse) {
    if (inverse.is_self_inverse) {
      out.push({ key: 'inverse', label: 'No other side', bond: 'Inverse, its own reflection', kin: 'Itself, turned over', detail: 'One of eight codes that meet their own reflection', paras: paras(inverse.teaching), group: 'deck' });
    } else if (inverse.number !== pairNum) {
      out.push({ key: 'inverse', label: 'The other side', bond: 'Inverse', kin: cardName(inverse.number), detail: detailFor(inverse.number), paras: paras(inverse.teaching), code: inverse.number, gate: inverse.number, group: 'deck' });
    }
  }

  if (partnerNum != null && partnerNum !== pairNum) {
    out.push({ key: 'partner', label: 'What it lacks', bond: 'Partner in the Gene Keys', kin: cardName(partnerNum), detail: detailFor(partnerNum), paras: paras(r?.programming_partner?.teaching), code: partnerNum, gate: partnerNum, group: 'deck' });
  }

  // The Human Design channel: the gate's partner gate is a card on this deck.
  // Integration gates sit in three channels, so they get three bars.
  const channels = channelsForGate(gate);
  channels.forEach((ch) => {
    const partner = ch.gates[0] === gate ? ch.gates[1] : ch.gates[0];
    out.push({
      key: channels.length > 1 ? `channel-${partner}` : 'channel',
      label: 'What completes it',
      bond: ch.name,
      kin: cardName(partner),
      detail: detailFor(partner),
      paras: paras(channelProse),
      code: partner,
      gate: partner,
      channel: { partner, name: ch.name },
      group: 'deck',
    });
  });

  if (r?.codon_ring) {
    const members = (r.codon_ring.siblings ?? []).filter((n) => n !== code).map((n) => ({ code: n, name: cardName(n) }));
    out.push({ key: 'ring', label: 'Its family', bond: 'Codon ring', kin: r.codon_ring.name, detail: `${members.length + 1} codes, one family`, paras: paras(r.codon_ring.teaching), members, group: 'deck' });
  }

  if (r?.tarot?.teaching) {
    out.push({ key: 'tarot', label: 'Tarot', bond: 'Tarot', kin: r.tarot.card ?? r.codon_ring?.tarot ?? 'The arcana', detail: 'The ring’s arcana, and the two trigrams’', paras: paras(r.tarot.teaching), group: 'around' });
  }

  if (r?.immortals?.teaching) {
    const im = r.immortals;
    const kin = im.same_trigram ? im.upper.name : `${im.upper.name}, ${im.lower.name}`;
    out.push({ key: 'immortals', label: 'Immortals', bond: 'Immortals', kin, detail: im.same_trigram ? 'Above and below, the same' : 'Above, and below', paras: paras(im.teaching), group: 'around' });
  }

  if (r?.sky?.value || r?.hebrew_letter?.letter) {
    const names = [r?.sky?.value, r?.hebrew_letter?.letter].filter(Boolean);
    const body = [lead(r?.sky?.value ?? '', r?.sky?.teaching), lead(r?.hebrew_letter?.letter ?? '', r?.hebrew_letter?.teaching)].filter(Boolean);
    out.push({ key: 'deeper', label: 'Deeper', bond: 'Deeper correlation', kin: names.join(', and '), detail: 'Sky, and letter', paras: body, group: 'around' });
  }

  return out;
}
