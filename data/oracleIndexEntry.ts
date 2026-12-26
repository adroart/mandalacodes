import type { OracleCard } from './oracleData';

/** The few fields every page reads about a card other than its prose. Kept
    apart from the full card so no page downloads all sixty-four cards' text
    (about 1 MB) to name one: a card page gets its own prose from its own
    chunk (data/synthesisData). */
export interface OracleIndexCard {
  number: number;
  card_name: string;
  element: string;
  iching: {
    hexagram_name: string;
    upper_trigram: { symbol: string; name: string };
    lower_trigram: { symbol: string; name: string };
  };
  gene_keys: { shadow: string; gift: string; siddhi: string };
  human_design: { gate: number; keyword: string };
  codon_ring_siblings: number[];
  ring_name: string;
  ring_tarot: string;
}

export function toIndexCard(card: OracleCard): OracleIndexCard {
  return {
    number: card.number,
    card_name: card.card_name,
    element: card.element,
    iching: {
      hexagram_name: card.iching.hexagram_name,
      upper_trigram: { symbol: card.iching.upper_trigram.symbol, name: card.iching.upper_trigram.name },
      lower_trigram: { symbol: card.iching.lower_trigram.symbol, name: card.iching.lower_trigram.name },
    },
    gene_keys: { shadow: card.gene_keys.shadow, gift: card.gene_keys.gift, siddhi: card.gene_keys.siddhi },
    human_design: { gate: card.human_design.gate, keyword: card.human_design.keyword },
    codon_ring_siblings: card.codon_ring_siblings,
    ring_name: card.ring_name,
    ring_tarot: card.ring_tarot,
  };
}
