/* The size and glow of a light on the Atlas globe.
 *
 * Adrian's rulings for the shared Resonant Grid (art site repo,
 * todo/plans/rulings.md G1 to G3, 16 December 2026):
 *
 *   SIZE is the piece: "the size of the piece and the cost of the piece
 *   determines the size of the dot." Its physical size and its public
 *   catalogue price, folded into one continuous scale. Never what anyone paid.
 *
 *   GLOW is the caretaker's feeding: "The brightness of the glow is determined
 *   by how much someone interacts with the piece. And feeds it." The dream
 *   placed, the dream shared, each yearly ritual.
 *
 *   Nobody is behind: continuous, soft capped, never a count or a tier.
 *
 * The art site's public feed (/api/atlas) computes both per identity, as
 * `markerSize` (0.8 to 1.6) and `brightness` (0.24 for an unregistered ember;
 * 0.6, 0.83, 0.94, 1 for a registered light). Mandala Codes reads them and
 * never recomputes them from its own catalogue, so the two globes agree. A feed
 * that does not carry them yet falls back to the neutral values below. */

/** The neutral marker size: a work the feed does not size yet. */
export const GRID_NEUTRAL_SIZE = 1;
export const GRID_MIN_SIZE = 0.8;
export const GRID_MAX_SIZE = 1.6;

/** The dim ember of a work nobody has registered yet. */
export const GRID_EMBER_GLOW = 0.24;
/** A new registered light: already beautiful. */
export const GRID_BASE_GLOW = 0.6;
export const GRID_FULL_GLOW = 1;

/** The feed's marker size, or the neutral size when it is missing or malformed. */
export function gridMarkerSize(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return GRID_NEUTRAL_SIZE;
  return Math.max(GRID_MIN_SIZE, Math.min(GRID_MAX_SIZE, raw));
}

/** The feed's glow, or the resting glow for the light's state when it is
 *  missing or malformed. */
export function gridGlow(raw: unknown, registered: boolean): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return registered ? GRID_BASE_GLOW : GRID_EMBER_GLOW;
  }
  return Math.min(GRID_FULL_GLOW, raw);
}

/** A city of several lights glows as its warmest light. Never a count
 *  multiplier: a city with many lights is not ahead of a city with one. */
export function clusterGlow(members: ReadonlyArray<{ glow?: number }>): number | undefined {
  let warmest: number | undefined;
  for (const m of members) {
    if (typeof m.glow === 'number' && (warmest === undefined || m.glow > warmest)) warmest = m.glow;
  }
  return warmest;
}

/** A city of several lights is drawn at its largest piece; its count grows
 *  the marker separately (clusterSizeMul), soft capped. */
export function clusterMarkerSize(members: ReadonlyArray<{ markerSize?: number }>): number | undefined {
  let largest: number | undefined;
  for (const m of members) {
    if (typeof m.markerSize === 'number' && (largest === undefined || m.markerSize > largest)) largest = m.markerSize;
  }
  return largest;
}

/* SUPERSEDED on the globe by ruling G30 (16 December 2026): a city's pieces
   now orbit its one point as their own lights (utils/cityOrbit.ts) and the
   globe no longer grows a city marker for its count. Kept for the flat map's
   fallback and older callers.

   City clustering (Phase 2A, Adrian's answer 2): a city marker grows in SIZE
   with the number of pieces resting there, under a soft cap so a twenty piece
   city never dwarfs the globe. Its brightness does not grow with the count
   (rulings G2, G3). Each doubling adds a fixed step; count 1 returns 1. */
export const CLUSTER_SIZE_CAP = 3.0;
export function clusterSizeMul(count: number): number {
  if (count <= 1) return 1;
  return Math.min(CLUSTER_SIZE_CAP, 1 + 0.6 * Math.log2(count));
}

/** The shader's energy factor for a glow. A new registered light (0.6) sits
 *  near the old neutral 1; a fully fed light reaches 1.25; the ember rests
 *  lower (its alpha dims it further). Continuous, no steps of its own. */
export function glowEnergy(glow: number): number {
  const g = Math.max(0, Math.min(GRID_FULL_GLOW, glow));
  return 0.55 + 0.7 * g;
}

/** The point size multiplier for a light: the piece's marker size times the
 *  city count growth. Glow never enters it. */
export function markerScale(node: { markerSize?: number; count?: number }): number {
  return gridMarkerSize(node.markerSize) * clusterSizeMul(node.count ?? 1);
}

/** The shader energy for a node on the globe. A piece without a feed glow
 *  rests at the glow for its state; the visitor's birth place and a seeking
 *  marker are not pieces with a caretaker and sit at the neutral 1. Reads
 *  only the glow and the state: never the size band, the marker size or any
 *  price. */
export function markerEnergy(node: { status: string; glow?: number }): number {
  if (node.status === 'placed') return glowEnergy(gridGlow(node.glow, true));
  if (node.status === 'unawakened') return glowEnergy(gridGlow(node.glow, false));
  return 1;
}
