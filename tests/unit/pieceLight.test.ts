import { describe, expect, it } from 'vitest';
import { adaptCollectorFieldState } from '../../functions/api/atlas/_collectorField';
import { parsePieceLight, sanitizePieceLights } from '../../lib/atlas/pieceLight';

function feed(light?: unknown, hasLight = true) {
  return {
    generatedAt: '2026-12-15T00:00:00.000Z',
    schemaVersion: 3,
    lights: [
      {
        artworkId: 'UL-100',
        title: 'Test - 1',
        series: 'Universal Language',
        identity: [
          {
            publicCode: 'AR-TESTLIGHT',
            editionLabel: 'Edition 1',
            status: 'private',
            ordinal: 1,
            city: null,
            ...(hasLight ? { light } : {}),
          },
        ],
      },
    ],
  };
}

describe('piece light in the Atlas feed', () => {
  it('parses a feed without a light', () => {
    const state = adaptCollectorFieldState(feed(undefined, false));
    expect(state?.pieces).toHaveLength(1);
    expect(state?.pieces[0].light).toBeUndefined();
  });

  it('parses a feed with a light and validates it', () => {
    const state = adaptCollectorFieldState(
      feed({
        name: 'Slow \u0007dawn',
        colors: ['#FFAA00', '#12345', 'red', '#00ff00', 5, '#000000', '#111111', '#222222', '#333333', '#444444'],
        updatedAt: 1765000000000,
        extra: 'ignored',
      }),
    );
    expect(state?.pieces[0].light).toEqual({
      name: 'Slow dawn',
      colors: ['#ffaa00', '#00ff00', '#000000', '#111111', '#222222', '#333333'],
      updatedAt: 1765000000000,
    });
  });

  it.each([
    ['a string', 'glow'],
    ['null', null],
    ['an array', []],
    ['no name', { colors: [], updatedAt: 1 }],
    ['a number name', { name: 7, colors: [], updatedAt: 1 }],
    ['an overlong name', { name: 'x'.repeat(81), colors: [], updatedAt: 1 }],
    ['a blank name', { name: ' \n\t ', colors: [], updatedAt: 1 }],
  ])('treats a malformed light (%s) as no light, never a failed feed', (_label, bad) => {
    const state = adaptCollectorFieldState(feed(bad));
    expect(state).not.toBeNull();
    expect(state?.pieces).toHaveLength(1);
    expect(state?.pieces[0].light).toBeUndefined();
  });

  it('tolerates bad colours and updatedAt inside an otherwise valid light', () => {
    expect(parsePieceLight({ name: 'Calm', colors: 'nope', updatedAt: 'x' })).toEqual({
      name: 'Calm',
      colors: [],
      updatedAt: 0,
    });
  });

  it('sanitizes lights on an already-projected state', () => {
    const state = sanitizePieceLights({
      pieces: [{ light: { name: 'ok', colors: ['#abcdef'], updatedAt: 1 } }, { light: 'bad' }, {}],
    });
    expect((state.pieces as any[])[0].light.name).toBe('ok');
    expect('light' in (state.pieces as any[])[1]).toBe(false);
  });
});
