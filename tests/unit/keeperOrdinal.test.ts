import { expect, it } from 'vitest';
import { stewardOrdinalLabel } from '../../utils/keeperOrdinal';

it('counts keepers in words up to ten, then in numbers', () => {
  expect(stewardOrdinalLabel(1)).toBe('first keeper');
  expect(stewardOrdinalLabel(2)).toBe('second keeper');
  expect(stewardOrdinalLabel(10)).toBe('tenth keeper');
  expect(stewardOrdinalLabel(11)).toBe('keeper 11');
});
