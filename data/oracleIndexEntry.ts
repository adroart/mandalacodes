import type { OracleCard } from './oracleData';

/** The few fields the deck grid, the draw and the small panels read from a
    card. Kept apart from the full card so the home page does not download
    every card's text (about 1 MB) just to draw sixty-four hexagrams. */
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
  };
}
