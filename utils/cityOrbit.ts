/* Many pieces in one city orbit that one point (Adrian's rulings G30 and
 * G31, art site canon/rulings.md, 16 December 2026).
 *
 *   "When there are many dots in one place, you don't spread it out there...
 *   have like a spiraling orbiting dot so you could see many of them together
 *   in one place, but no, it's in one point, not in the other map points."
 *   Later the same day: "Think of it like a planetary orbit. For example, the
 *   wider spiral."
 *
 * Every piece keeps its own light at its own size (the piece's size and cost,
 * ruling G1) and its own glow (its caretaker's feeding, G2). The city never
 * grows into one bigger dot for its count. The lights sit on a wide golden
 * angle spiral around the city's single point and turn slowly, the inner ones
 * a little faster, like a planetary system. The city is the finest place the
 * grid ever shows, so a city never parts into separate points; zooming in
 * only brings the whole orbit closer.
 *
 * Offsets are in units of one light's on-screen radius, so the orbit keeps its
 * shape at every camera distance and the lights never pile on top of each
 * other. Pure, so the renderer, the pick and the tests share one layout. */

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Distance between neighbouring orbits, in light radii. Wide on purpose:
 *  Adrian picked the wider spiral. */
export const ORBIT_SPACING = 0.95;

/** Turns per second of the innermost light; outer lights turn slower. */
export const ORBIT_SPEED = 0.16;

/**
 * Where the k-th of `count` lights sits around its city, in light radii.
 * The first light sits a little off centre so the city's point itself stays
 * the empty heart of the orbit. `seconds` held at 0 (reduced motion) is still.
 */
export function orbitOffset(index: number, count: number, seconds: number): [number, number] {
  if (count <= 1) return [0, 0];
  const r = ORBIT_SPACING * Math.sqrt(index + 0.6) * 1.6;
  const turn = seconds * ORBIT_SPEED * Math.PI * 2 * (1 / (1 + r / 3));
  const a = index * GOLDEN + turn;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** The outer radius of an orbit of `count` lights, in light radii (0 for one). */
export function orbitRadius(count: number): number {
  return count <= 1 ? 0 : ORBIT_SPACING * Math.sqrt(count - 1 + 0.6) * 1.6;
}

/* User zoom (G31). 0 = the resting framing, 1 = closest. The camera moves
   from the resting distance toward ZOOM_CLOSEST_DIST; a pinch or ctrl-wheel
   step moves the target, the camera eases after it. */
export const ZOOM_CLOSEST_DIST = 1.75;
export const ZOOM_WHEEL_STEP = 0.0025;

export function clampZoom(z: number): number {
  return Math.max(0, Math.min(1, z));
}

/** Camera distance for a zoom level, between the resting and closest distance. */
export function zoomedDistance(restDist: number, zoom: number): number {
  const z = clampZoom(zoom);
  const close = Math.min(restDist, ZOOM_CLOSEST_DIST);
  // Ease so the first steps feel generous and the last ones fine.
  const e = 1 - Math.pow(1 - z, 2);
  return restDist + (close - restDist) * e;
}

/** How much drag and idle turn slow when zoomed in, so the surface under the
 *  finger moves with it instead of racing past. */
export function zoomTurnScale(restDist: number, dist: number): number {
  const over = Math.max(0.05, dist - 1);
  const restOver = Math.max(0.05, restDist - 1);
  return Math.max(0.12, Math.min(1, over / restOver));
}
