import { describe, expect, it } from 'vitest';
import { ALL_CARDS } from '../../data/oracleData';
import { INDEX_CARDS } from '../../data/oracleIndex';
import { toIndexCard } from '../../data/oracleIndexEntry';

describe('light card index', () => {
  it('matches the full card data exactly (rebuild with `npm run build:oracle-corpus`)', () => {
    expect(INDEX_CARDS).toEqual(ALL_CARDS.map(toIndexCard));
  });
  it('holds all sixty-four cards in order', () => {
    expect(INDEX_CARDS.map(card => card.number)).toEqual(Array.from({ length: 64 }, (_, i) => i + 1));
  });
});
