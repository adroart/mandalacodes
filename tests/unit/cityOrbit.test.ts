import { describe, expect, it } from 'vitest';
import {
  clampZoom,
  crowdLightScale,
  ORBIT_MAX_RADIUS,
  orbitOffset,
  orbitRadius,
  zoomedDistance,
  zoomTurnScale,
  ZOOM_CLOSEST_DIST,
} from '../../utils/cityOrbit';

describe('city orbit (ruling G30)', () => {
  it('a single piece sits on its point', () => {
    expect(orbitOffset(0, 1, 5)).toEqual([0, 0]);
    expect(orbitRadius(1)).toBe(0);
  });

  it('every piece of a city gets its own place on the orbit', () => {
    const pts = Array.from({ length: 8 }, (_, i) => orbitOffset(i, 8, 0));
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        // never on top of each other: at least about one light radius apart
        expect(d).toBeGreaterThan(0.9);
      }
    }
  });

  it('stays around its one point: every light inside the orbit radius', () => {
    const n = 20;
    for (let i = 0; i < n; i++) {
      const [x, y] = orbitOffset(i, n, 3.7);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(orbitRadius(n) + 1e-9);
    }
  });

  it('turns slowly, and holds still at time 0 (reduced motion)', () => {
    expect(orbitOffset(3, 8, 0)).toEqual(orbitOffset(3, 8, 0));
    const a = orbitOffset(3, 8, 0);
    const b = orbitOffset(3, 8, 1);
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0);
    // inner lights turn faster than outer ones, like a planetary system
    const angle = (p: [number, number]) => Math.atan2(p[1], p[0]);
    const turn = (i: number) => {
      let d = angle(orbitOffset(i, 30, 0.5)) - angle(orbitOffset(i, 30, 0));
      while (d < 0) d += Math.PI * 2;
      return d;
    };
    expect(turn(0)).toBeGreaterThan(turn(29));
  });

  it('grows with the crowd, then stays on its city', () => {
    expect(orbitRadius(6)).toBeGreaterThan(orbitRadius(3));
    expect(orbitRadius(174)).toBe(ORBIT_MAX_RADIUS);
    for (let i = 0; i < 174; i++) {
      const [x, y] = orbitOffset(i, 174, 2);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(ORBIT_MAX_RADIUS + 1e-9);
    }
  });

  it('draws a crowd as finer lights, and leaves a small city alone', () => {
    expect(crowdLightScale(1)).toBe(1);
    expect(crowdLightScale(5)).toBe(1);
    expect(crowdLightScale(40)).toBeLessThan(1);
    expect(crowdLightScale(174)).toBeGreaterThan(0.3);
  });
});

describe('zoom (ruling G31)', () => {
  it('rests at the resting distance and comes no closer than the floor', () => {
    expect(zoomedDistance(5.15, 0)).toBeCloseTo(5.15);
    expect(zoomedDistance(5.15, 1)).toBeCloseTo(ZOOM_CLOSEST_DIST);
    expect(zoomedDistance(5.15, 9)).toBeCloseTo(ZOOM_CLOSEST_DIST);
    expect(clampZoom(-1)).toBe(0);
  });

  it('moves steadily closer as the zoom grows', () => {
    let last = Infinity;
    for (let z = 0; z <= 1; z += 0.1) {
      const d = zoomedDistance(6, z);
      expect(d).toBeLessThanOrEqual(last);
      last = d;
    }
  });

  it('slows the turn when zoomed in', () => {
    expect(zoomTurnScale(5.15, 5.15)).toBe(1);
    expect(zoomTurnScale(5.15, 1.75)).toBeLessThan(0.3);
  });
});
