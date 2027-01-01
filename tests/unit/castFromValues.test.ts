import { describe, expect, it } from 'vitest';
import { castFromValues, coinTotal, tossCoins } from '../../utils/ichingCasting';

describe('castFromValues (coins thrown by hand)', () => {
  it('reads the first throw as the bottom line and finds the changed card', () => {
    const cast = castFromValues([8, 9, 7, 7, 8, 7]);
    expect(cast.primaryNumber).toBe(50);
    expect(cast.movingPositions).toEqual([2]);
    expect(cast.changedNumber).toBe(56);
  });

  it('has no changed card when no line moves', () => {
    const cast = castFromValues([7, 7, 7, 7, 7, 7]);
    expect(cast.primaryNumber).toBe(1);
    expect(cast.changedNumber).toBeNull();
  });

  it('needs all six throws', () => {
    expect(() => castFromValues([7, 7, 7])).toThrow();
  });
});

describe('tossCoins (coins thrown on screen)', () => {
  it('counts heads as 3 and tails as 2', () => {
    expect([[2, 2, 2], [2, 3, 2], [3, 2, 3], [3, 3, 3]].map(coinTotal)).toEqual([6, 7, 8, 9]);
  });

  it('keeps the three-coin odds: 1, 3, 3 and 1 in eight', () => {
    const counts: Record<number, number> = { 6: 0, 7: 0, 8: 0, 9: 0 };
    const random = Math.random;
    // Every way three coins can land, once each.
    for (let way = 0; way < 8; way++) {
      let coin = 0;
      Math.random = () => ((way >> coin++) & 1 ? 0.75 : 0.25);
      counts[coinTotal(tossCoins())]++;
    }
    Math.random = random;
    expect(counts).toEqual({ 6: 1, 7: 3, 8: 3, 9: 1 });
  });
});
