/* Adrian's rulings for the shared Resonant Grid (art site repo,
 * todo/plans/rulings.md G1 to G3): the dot's SIZE is the piece (its physical
 * size and catalogue price); its GLOW is the caretaker's feeding; nobody is
 * behind. These tests hold the globe to that. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  GRID_BASE_GLOW,
  GRID_EMBER_GLOW,
  GRID_NEUTRAL_SIZE,
  clusterGlow,
  clusterMarkerSize,
  gridGlow,
  gridMarkerSize,
  markerEnergy,
  markerScale,
} from '../../utils/gridLight';
import { adaptCollectorFieldState } from '../../functions/api/atlas/_collectorField';

const BANDS = [undefined, 'small', 'medium', 'large'] as const;
const PRICES = [undefined, 120, 900, 5000, 48000];

describe('glow is the caretaker feeding, never size or price', () => {
  it('brightness does not change with size band, price or marker size', () => {
    for (const glow of [undefined, 0.6, 0.83, 0.94, 1]) {
      const energies = new Set<number>();
      for (const sizeBand of BANDS) {
        for (const price of PRICES) {
          for (const markerSize of [0.8, 1, 1.3, 1.6]) {
            const node = { status: 'placed', glow, sizeBand, price, markerSize };
            energies.add(markerEnergy(node));
          }
        }
      }
      expect(energies.size).toBe(1);
    }
  });

  it('brightness rises with feeding, continuously and soft capped', () => {
    const steps = [0.6, 0.83, 0.94, 1].map((glow) => markerEnergy({ status: 'placed', glow }));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
    expect(steps[steps.length - 1]).toBeLessThanOrEqual(1.25);
  });

  it('an ember rests dimmer than any registered light', () => {
    const ember = markerEnergy({ status: 'unawakened' });
    expect(ember).toBeLessThan(markerEnergy({ status: 'placed' }));
    expect(ember).toBe(markerEnergy({ status: 'unawakened', glow: GRID_EMBER_GLOW }));
  });

  it('falls back gracefully when the feed carries no brightness', () => {
    expect(gridGlow(undefined, true)).toBe(GRID_BASE_GLOW);
    expect(gridGlow(undefined, false)).toBe(GRID_EMBER_GLOW);
    expect(gridGlow('bright', true)).toBe(GRID_BASE_GLOW);
    expect(gridGlow(Number.NaN, false)).toBe(GRID_EMBER_GLOW);
    expect(gridGlow(7, true)).toBe(1);
  });
});

describe('size is the piece', () => {
  it('marker size grows with the feed markerSize and never with glow', () => {
    const small = markerScale({ markerSize: 0.8 });
    const large = markerScale({ markerSize: 1.6 });
    expect(large).toBeGreaterThan(small);
    // Glow is not an input to size at all.
    expect(markerScale({ markerSize: 1.2, glow: 0.6 } as { markerSize: number })).toBe(
      markerScale({ markerSize: 1.2, glow: 1 } as { markerSize: number }),
    );
  });

  it('falls back to the neutral size when the feed carries none', () => {
    expect(gridMarkerSize(undefined)).toBe(GRID_NEUTRAL_SIZE);
    expect(gridMarkerSize('big')).toBe(GRID_NEUTRAL_SIZE);
    expect(gridMarkerSize(9)).toBe(1.6);
    expect(gridMarkerSize(0.1)).toBe(0.8);
  });
});

describe('a city: size grows with its count, glow is its warmest light', () => {
  it('count grows size, soft capped', () => {
    expect(markerScale({ count: 1 })).toBe(1);
    expect(markerScale({ count: 4 })).toBeGreaterThan(markerScale({ count: 2 }));
    expect(markerScale({ count: 4096 })).toBeLessThanOrEqual(3);
  });

  it('a crowded city is no brighter than its warmest light', () => {
    const members = Array.from({ length: 20 }, () => ({ glow: 0.6, markerSize: 1 }));
    members.push({ glow: 0.83, markerSize: 1.4 });
    const glow = clusterGlow(members);
    expect(glow).toBe(0.83);
    expect(markerEnergy({ status: 'placed', glow })).toBe(markerEnergy({ status: 'placed', glow: 0.83 }));
    expect(clusterMarkerSize(members)).toBe(1.4);
  });
});

describe('the feed carries size and glow across the seam', () => {
  const feed = (identity: Record<string, unknown>) => ({
    generatedAt: '2026-12-16T00:00:00.000Z',
    schemaVersion: 3,
    lights: [
      {
        artworkId: 'UL-101',
        title: 'Fixture',
        series: 'Universal Language',
        identity: [identity],
      },
    ],
  });

  it('passes sane markerSize and brightness through', () => {
    const state = adaptCollectorFieldState(
      feed({ status: 'registered', city: { id: 'lisbon-pt', lat: 38.7, lng: -9.1 }, markerSize: 1.32, brightness: 0.83 }),
    );
    expect(state?.pieces[0].markerSize).toBe(1.32);
    expect(state?.pieces[0].brightness).toBe(0.83);
  });

  it('drops malformed values so readers fall back', () => {
    const state = adaptCollectorFieldState(
      feed({ status: 'unregistered', markerSize: 40, brightness: 'max' }),
    );
    expect(state?.pieces[0]).not.toHaveProperty('markerSize');
    expect(state?.pieces[0]).not.toHaveProperty('brightness');
  });
});

describe('the renderer reads no price and no potency', () => {
  const markers = readFileSync('components/atlas/three/Markers.tsx', 'utf8');
  const globe = readFileSync('components/atlas/Globe.tsx', 'utf8');

  it('Markers.tsx has no size band or price in its brightness', () => {
    expect(markers).not.toMatch(/POTENCY_BY_BAND|brightFor|PRICE_POTENCY|clusterBrightMul/);
    expect(markers).not.toMatch(/\.price\b|\.sizeBand\b/);
  });

  it('a globe node carries no price field', () => {
    expect(globe).not.toMatch(/^\s*price\?: number;/m);
  });
});
