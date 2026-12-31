/**
 * I Ching coin-casting engine — the traditional three-coin method.
 *
 * A reading is six tosses, building a hexagram bottom-to-top. Each toss of
 * three coins yields a value 6, 7, 8 or 9:
 *
 *   6  old yin    ⚋ ✕   broken, moving   → becomes yang in the changed hexagram
 *   7  young yang ⚊      solid,  stable
 *   8  young yin  ⚋      broken, stable
 *   9  old yang   ⚊ ○   solid,  moving   → becomes yin  in the changed hexagram
 *
 * Three coins, heads = 3 / tails = 2, summed. The probabilities below
 * (1/8, 3/8, 3/8, 1/8) reproduce the classical odds exactly, so a cast here
 * behaves the same as three real coins on a table.
 *
 * The "moving lines" are the lines you read in the line statements. Flip
 * every moving line and you get the second, changed hexagram — the shape the
 * present moment is turning into.
 */

import { INDEX_CARDS as ALL_CARDS } from '../data/oracleIndex';

/** Trigram line patterns, top-to-bottom. true = yang (solid). */
const TRIGRAM_LINES: Record<string, readonly [boolean, boolean, boolean]> = {
  '☰': [true, true, true],
  '☱': [false, true, true],
  '☲': [true, false, true],
  '☳': [false, false, true],
  '☴': [true, true, false],
  '☵': [false, true, false],
  '☶': [true, false, false],
  '☷': [false, false, false],
};

export type CoinValue = 6 | 7 | 8 | 9;

/** A single cast line. `position` is 1 (bottom) to 6 (top). */
export interface CastLine {
  /** 1 = bottom line, 6 = top line. */
  position: number;
  /** Raw three-coin sum: 6, 7, 8, or 9. */
  value: CoinValue;
  /** Whether the line is yang (solid) in the *primary* hexagram. */
  yang: boolean;
  /** A moving line (old yin or old yang) — these are the lines you read. */
  moving: boolean;
}

export interface CastResult {
  /** Six lines, index 0 = bottom (position 1), index 5 = top (position 6). */
  lines: CastLine[];
  /** Card number 1–64 of the primary hexagram. */
  primaryNumber: number;
  /**
   * Card number 1–64 of the changed hexagram, or null when nothing moves
   * (no moving lines means the present moment is not in transition).
   */
  changedNumber: number | null;
  /** Positions (1–6) of the moving lines, ascending. Empty when none move. */
  movingPositions: number[];
}

/**
 * Six booleans for a hexagram, bottom-to-top, from upper + lower trigram
 * symbols. Bottom-to-top is the casting order (line 1 is cast first).
 */
function hexagramBitsBottomUp(upper: string, lower: string): boolean[] {
  const u = TRIGRAM_LINES[upper] ?? [true, true, true];
  const l = TRIGRAM_LINES[lower] ?? [true, true, true];
  // top-to-bottom is [u0,u1,u2,l0,l1,l2]; bottom-up reverses that.
  return [l[2], l[1], l[0], u[2], u[1], u[0]];
}

/**
 * Lookup from a bottom-up six-bit yang pattern (e.g. "111111") to the
 * Universal Language card number that carries that hexagram. Built once from
 * the oracle data, so it always tracks the real card set.
 */
const BITS_TO_NUMBER: Map<string, number> = (() => {
  const map = new Map<string, number>();
  for (const card of ALL_CARDS) {
    const bits = hexagramBitsBottomUp(
      card.iching.upper_trigram.symbol,
      card.iching.lower_trigram.symbol,
    );
    map.set(bits.map((b) => (b ? '1' : '0')).join(''), card.number);
  }
  return map;
})();

/** The card number for an arbitrary six-line yang pattern (bottom-up). */
export function numberFromBits(bits: boolean[]): number | null {
  return BITS_TO_NUMBER.get(bits.map((b) => (b ? '1' : '0')).join('')) ?? null;
}

/** The six bottom-up yang bits for a given card number. */
export function bitsForCard(cardNumber: number): boolean[] | null {
  const card = ALL_CARDS.find((c) => c.number === cardNumber);
  if (!card) return null;
  return hexagramBitsBottomUp(
    card.iching.upper_trigram.symbol,
    card.iching.lower_trigram.symbol,
  );
}

/** One toss of three coins, as they landed: heads = 3, tails = 2. */
export function tossCoins(): number[] {
  return [0, 1, 2].map(() => (Math.random() < 0.5 ? 2 : 3));
}

/** What a toss of three coins adds up to: 6, 7, 8 or 9. */
export function coinTotal(coins: number[]): CoinValue {
  return coins.reduce((sum, coin) => sum + coin, 0) as CoinValue;
}

/**
 * A cast from six throws, on screen or by hand: the totals in the order
 * thrown, the first throw being the bottom line.
 */
export function castFromValues(values: CoinValue[]): CastResult {
  if (values.length !== 6) throw new Error('A cast needs six lines');
  const lines: CastLine[] = values.map((value, i) => ({
    position: i + 1,
    value,
    yang: value === 7 || value === 9,
    moving: value === 6 || value === 9,
  }));
  const primaryNumber = numberFromBits(lines.map((l) => l.yang)) ?? 1;
  return finalizeCast(lines, primaryNumber);
}

/** Derive the changed hexagram from the lines that move. */
function finalizeCast(lines: CastLine[], primaryNumber: number): CastResult {
  const movingPositions = lines.filter((l) => l.moving).map((l) => l.position);

  let changedNumber: number | null = null;
  if (movingPositions.length > 0) {
    // Flip every moving line, keep stable lines, look up the result.
    const changedBits = lines.map((l) => (l.moving ? !l.yang : l.yang));
    changedNumber = numberFromBits(changedBits);
  }

  return { lines, primaryNumber, changedNumber, movingPositions };
}
