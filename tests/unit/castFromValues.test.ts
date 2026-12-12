import { describe, expect, it } from 'vitest';
import { castFromValues } from '../../utils/ichingCasting';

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
