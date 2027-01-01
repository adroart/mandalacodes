import { describe, expect, it } from 'vitest';
import { ICHING_YEAR_SEQUENCE, ichingYear, yearsEnergy } from '../../lib/astrology/today';

const mid = (year: number) => new Date(Date.UTC(year, 5, 15));

describe('the year in the I Ching', () => {
  it('uses sixty signs once each, without 1, 2, 29 and 30', () => {
    expect(ICHING_YEAR_SEQUENCE).toHaveLength(60);
    expect(new Set(ICHING_YEAR_SEQUENCE).size).toBe(60);
    for (const left of [1, 2, 29, 30]) expect(ICHING_YEAR_SEQUENCE).not.toContain(left);
  });

  it('gives each year its published sign', () => {
    const signs = [2024, 2025, 2026, 2027, 2028, 2029, 2030].map((y) => ichingYear(mid(y)).sign);
    expect(signs).toEqual([55, 49, 13, 19, 41, 60, 61]);
    expect(ichingYear(mid(1984)).sign).toBe(20);
    expect(ichingYear(mid(2044)).sign).toBe(20);
    expect(ichingYear(mid(1983)).sign).toBe(8);
  });

  it('turns over at Li Chun, not on January 1', () => {
    expect(ichingYear(new Date('2027-01-01T00:00:00Z'))).toMatchObject({ sign: 13, year: 2026 });
    expect(ichingYear(new Date('2027-02-03T12:00:00Z'))).toMatchObject({ sign: 13, year: 2026 });
    expect(ichingYear(new Date('2027-02-04T12:00:00Z'))).toMatchObject({ sign: 19, year: 2027 });
  });
});

describe('the year in Human Design', () => {
  it('opens on Gate 41 every year, around January 22', () => {
    for (const y of [2024, 2025, 2026, 2027, 2028, 2029, 2030]) expect(yearsEnergy(mid(y))).toMatchObject({ gate: 41, year: y });
    expect(yearsEnergy(new Date('2027-01-21T12:00:00Z')).year).toBe(2026);
    expect(yearsEnergy(new Date('2027-01-23T00:00:00Z')).year).toBe(2027);
  });
});
