/** The light card index: every card's number, name, element, hexagram and Gene
    Key names, without the readings. Generated beside the corpus by
    scripts/build-oracle-corpus.ts; tests/unit/oracleIndex.test.ts keeps it
    equal to the full data. Use data/oracleData for anything that reads prose. */
import indexData from './oracle-index.json';
import type { OracleIndexCard } from './oracleIndexEntry';

export type { OracleIndexCard } from './oracleIndexEntry';

export const INDEX_CARDS: OracleIndexCard[] = (indexData as { cards: OracleIndexCard[] }).cards;
export const INDEX_BY_NUMBER = new Map<number, OracleIndexCard>(INDEX_CARDS.map(card => [card.number, card]));
