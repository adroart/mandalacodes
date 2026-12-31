import { eclipticLongitudes } from './ephemeris';
import { findSunCrossing, longitudeToGateLine, WHEEL_START_DEG } from './gates';
import type { GateLine } from './types';

/**
 * The gate/line that today's Sun is currently transiting. By default uses "now"
 * (the user's machine clock interpreted as UTC by the Date constructor;
 * the gate boundary resolution is ~6.5 days so timezone differences are
 * never material).
 */
export function todaysEnergy(now: Date = new Date()): GateLine {
  return longitudeToGateLine(eclipticLongitudes(now).sun);
}

/**
 * The year's keynote — Gate 41 line 1, the Human Design new year. The Sun
 * crosses into Gate 41 (302 tropical) around Jan 21 to 22 each year; the
 * exact moment shifts a few hours year to year. We find that exact moment
 * and return its gate/line (always 41.1 by definition) along with the
 * year of the current solar cycle.
 *
 * For dates before this year's Gate 41 transit, returns the previous
 * year's cycle, since the new cycle hasn't started yet.
 */
export function yearsEnergy(now: Date = new Date()): GateLine & {
  year: number;
  transitAt: Date;
} {
  const findTransit = (yr: number): Date => {
    const winLo = new Date(Date.UTC(yr, 0, 19, 0, 0, 0));
    const winHi = new Date(Date.UTC(yr, 0, 25, 0, 0, 0));
    return findSunCrossing(WHEEL_START_DEG, winLo, winHi);
  };

  const candidateYear = now.getUTCFullYear();
  const candidateTransit = findTransit(candidateYear);
  const cycleYear = now.getTime() >= candidateTransit.getTime()
    ? candidateYear
    : candidateYear - 1;
  const transitAt = cycleYear === candidateYear
    ? candidateTransit
    : findTransit(cycleYear);

  // Read the gate from the wheel's own start, not from the Sun at transitAt: the
  // crossing is found to within 0.0001 degrees, and a hair early is Gate 60.
  return { ...longitudeToGateLine(WHEEL_START_DEG), year: cycleYear, transitAt };
}

/**
 * The sign each year carries in the I Ching year count from Shao Yong's
 * Huangji Jingshi: sixty of the sixty-four hexagrams (all but 1, 2, 29 and 30)
 * laid over the sixty-year stem-branch cycle. The first entry is 1984, the
 * year this cycle opened, so 2024 to 2028 read 55, 49, 13, 19, 41.
 */
export const ICHING_YEAR_SEQUENCE: readonly number[] = [
  20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4,
  59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50, 28, 44, 24, 27,
  3, 42, 51, 21, 17, 25, 36, 22, 63, 37, 55, 49, 13, 19, 41,
  60, 61, 54, 38, 58, 10, 11, 26, 5, 9, 34, 14, 43, 23, 8,
];
const ICHING_CYCLE_START = 1984;
/** Li Chun, the start of the Chinese solar year: the Sun at 15 degrees Aquarius. */
const LI_CHUN_DEG = 315;

/**
 * The I Ching sign of the current year. Unlike the Human Design year, which
 * opens on Gate 41 every time, this one changes each year. The sources for the
 * count do not name the day it turns over; Adrian's site turns it at Li Chun,
 * around February 4, when stem-branch years are customarily changed.
 */
export function ichingYear(now: Date = new Date()): { sign: number; year: number; turnedAt: Date } {
  const liChun = (yr: number): Date =>
    findSunCrossing(LI_CHUN_DEG, new Date(Date.UTC(yr, 1, 1)), new Date(Date.UTC(yr, 1, 8)));

  let year = now.getUTCFullYear();
  let turnedAt = liChun(year);
  if (now.getTime() < turnedAt.getTime()) {
    year -= 1;
    turnedAt = liChun(year);
  }
  const place = (((year - ICHING_CYCLE_START) % 60) + 60) % 60;
  return { sign: ICHING_YEAR_SEQUENCE[place], year, turnedAt };
}
