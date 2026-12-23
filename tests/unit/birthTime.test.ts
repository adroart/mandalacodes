import { describe, expect, it } from 'vitest';
import { parseBirthTime, sayBirthTime } from '../../lib/profile/birthTime';

describe('parseBirthTime', () => {
  it.each([
    ['9:30', '09:30'], ['930', '09:30'], ['0930', '09:30'], ['1430', '14:30'], ['14:30', '14:30'], ['14.30', '14:30'],
    ['2:30 pm', '14:30'], ['2:30PM', '14:30'], ['230p', '14:30'], ['11:05pm', '23:05'], ['11:05 p.m.', '23:05'],
    ['12:05 am', '00:05'], ['12:05 pm', '12:05'], ['9 am', '09:00'], ['00:15', '00:15'], ['14:30 pm', '14:30'],
  ])('reads %s as %s', (typed, expected) => expect(parseBirthTime(typed)).toBe(expected));

  it.each(['', '9', '25:00', '9:75', '14:30 am', '00:10 pm', 'noon', '12345'])('does not guess at %j', (typed) => {
    expect(parseBirthTime(typed)).toBeNull();
  });
});

it('says a time back in words', () => {
  expect(sayBirthTime('00:05')).toBe('12:05 at night');
  expect(sayBirthTime('09:30')).toBe('9:30 in the morning');
  expect(sayBirthTime('12:05')).toBe('12:05 in the afternoon');
  expect(sayBirthTime('23:05')).toBe('11:05 in the evening');
});
