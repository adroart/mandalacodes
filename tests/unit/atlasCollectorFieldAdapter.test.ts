import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  adaptCollectorFieldState,
  isCollectorFieldState,
} from '../../functions/api/atlas/_collectorField';
import { readCanonicalAtlasState } from '../../functions/api/atlas/_canonical';
import { onRequestGet } from '../../functions/api/atlas/index';

/* Shape captured live from Adrian-Website's canonical /api/atlas
 * (collector field, schemaVersion 3) during the 2026-08-19 rollout
 * rehearsal. The adapter must project it into PublicAtlasState. */
function collectorFieldFixture() {
  return {
    generatedAt: '2026-08-19T07:54:41.273Z',
    schemaVersion: 3,
    lights: [
      {
        artworkId: 'UL-162',
        title: 'Adornments of Time - 63',
        series: 'Universal Language',
        year: 2024,
        identity: [
          {
            publicCode: 'AR-STCBHMPP',
            editionLabel: 'Edition 1',
            status: 'registered',
            ordinal: 1,
            city: {
              id: 'denpasar-id',
              label: 'Denpasar, Indonesia',
              country: 'Indonesia',
              lat: -8.65,
              lng: 115.2167,
            },
            brightness: 1,
            markerSize: 1,
          },
          {
            publicCode: 'AR-XXTESTQQ',
            editionLabel: 'Edition 2',
            status: 'private',
            ordinal: 2,
            city: null,
            brightness: 1,
            markerSize: 1,
          },
          {
            publicCode: null,
            editionLabel: 'Edition 3',
            status: 'unregistered',
            ordinal: null,
            city: null,
            brightness: 0.24,
            markerSize: 1,
          },
        ],
      },
      {
        artworkId: 'UL-100',
        title: 'Art of Living - 32',
        series: 'Universal Language',
        year: 2024,
        identity: [
          {
            publicCode: null,
            editionLabel: null,
            status: 'unregistered',
            ordinal: null,
            city: null,
            brightness: 0.24,
            markerSize: 1,
          },
        ],
      },
    ],
    facets: {
      series: ['Universal Language'],
      years: [2024],
      places: [{ id: 'denpasar-id', label: 'Denpasar, Indonesia' }],
    },
    chainTips: {
      'UL-162:1': 'sourcetip-aaaa',
      'UL-162:1:native': 'nativetip-bbbb',
      'UL-162:2:native': 'nativetip-cccc',
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('collector-field → PublicAtlasState adapter', () => {
  it('recognizes the collector-field shape and not the legacy shape', () => {
    expect(isCollectorFieldState(collectorFieldFixture())).toBe(true);
    expect(isCollectorFieldState({ pieces: [], cities: [] })).toBe(false);
    expect(isCollectorFieldState(null)).toBe(false);
  });

  it('projects registered identities into lights', () => {
    const state = adaptCollectorFieldState(collectorFieldFixture());
    expect(state).not.toBeNull();
    expect(state?.pieces.filter((p) => !p.atStudio)).toHaveLength(2);

    const placed = state?.pieces.find((p) => p.editionNumber === 1);
    expect(placed).toMatchObject({
      pieceId: 'UL-162',
      series: 'Universal Language',
      cityId: 'denpasar-id',
      status: 'placed',
      pieceType: 'mandala',
      claimOrdinal: 1,
    });

    const withheld = state?.pieces.find((p) => p.editionNumber === 2);
    expect(withheld).toMatchObject({
      pieceId: 'UL-162',
      cityId: null,
      status: 'seeking',
      claimOrdinal: 2,
    });
  });

  it('never shows a practice piece from the registry rehearsal', () => {
    const state = collectorFieldFixture();
    const adapted = adaptCollectorFieldState({
      ...state,
      lights: [...state.lights, {
        artworkId: 'ZZ-901', title: 'NON-PRODUCTION Practice Plate', series: 'Practice',
        identity: [{ publicCode: 'AR-PRACTICE', editionLabel: 'Original', status: 'unregistered' }],
      }],
    });
    expect(adapted?.pieces.some((piece) => piece.pieceId === 'ZZ-901')).toBe(false);
    expect(adapted?.pieces).toEqual(adaptCollectorFieldState(state)?.pieces);
  });

  it('resolves cities from the Mandala manifest and keeps chain tips', () => {
    const state = adaptCollectorFieldState(collectorFieldFixture());
    const cities = state?.cities.filter((c) => c.id !== 'bali-id') ?? [];
    expect(cities).toHaveLength(1);
    expect(cities[0]).toMatchObject({
      id: 'denpasar-id',
      city: 'Denpasar',
      countryCode: 'ID',
    });
    expect(state?.chainTips).toEqual({
      'UL-162:1': 'sourcetip-aaaa',
      'UL-162:2': 'nativetip-cccc',
    });
  });

  it('lights nothing, and rests everything at the studio, when nothing is registered yet', () => {
    const fixture = collectorFieldFixture();
    for (const light of fixture.lights) {
      for (const identity of light.identity) identity.status = 'unregistered';
    }
    const state = adaptCollectorFieldState(fixture);
    expect(state?.pieces.every((p) => p.atStudio && p.status === 'unawakened')).toBe(true);
    expect(state?.pieces.some((p) => typeof p.claimOrdinal === 'number')).toBe(false);
    expect(state?.cities.map((c) => c.id)).toEqual(['bali-id']);

    // A feed with no works at all is still a valid empty ledger.
    const empty = adaptCollectorFieldState({ schemaVersion: 3, lights: [] });
    expect(empty?.pieces).toEqual([]);
    expect(empty?.cities).toEqual([]);
  });

  it('keys an edition-less identity ("Original") under :0 and keeps its tip', () => {
    const state = adaptCollectorFieldState({
      generatedAt: '2026-08-19T07:54:41.273Z',
      schemaVersion: 3,
      lights: [
        {
          artworkId: 'SG-7',
          title: 'Signature Work',
          series: 'Signature',
          year: 2023,
          identity: [
            {
              publicCode: 'AR-ORIG0001',
              editionLabel: 'Original',
              status: 'registered',
              ordinal: 1,
              city: null,
            },
          ],
        },
      ],
      chainTips: { 'SG-7:0': 'origtip-dddd' },
    });

    expect(state?.pieces).toHaveLength(1);
    // No "Edition N" label parses to no editionNumber: the piece-key
    // convention (`pieceId:editionNumber ?? 0`) puts its tip under :0.
    expect(state?.pieces[0]?.editionNumber).toBeUndefined();
    expect(state?.chainTips).toEqual({ 'SG-7:0': 'origtip-dddd' });
  });

  it('writes one :0 tip when two edition-less identities share an artwork (first wins)', () => {
    const state = adaptCollectorFieldState({
      generatedAt: '2026-08-19T07:54:41.273Z',
      schemaVersion: 3,
      lights: [
        {
          artworkId: 'SG-7',
          title: 'Signature Work',
          series: 'Signature',
          year: 2023,
          identity: [
            {
              publicCode: 'AR-ORIG0001',
              editionLabel: 'Original',
              status: 'registered',
              ordinal: 1,
              city: null,
            },
            {
              publicCode: 'AR-ORIG0002',
              editionLabel: 'Artist Proof',
              status: 'registered',
              ordinal: 2,
              city: null,
            },
          ],
        },
      ],
      chainTips: { 'SG-7:0': 'origtip-dddd' },
    });

    // Both identities cross the seam as pieces...
    expect(state?.pieces).toHaveLength(2);
    // ...but the shared :0 tip is written once, by the first identity —
    // matching the pieces array's first-match lookup convention.
    expect(state?.chainTips).toEqual({ 'SG-7:0': 'origtip-dddd' });
  });

  it('rejects payloads that are neither shape', () => {
    expect(adaptCollectorFieldState({ nonsense: true })).toBeNull();
  });
});

describe('/api/atlas proxy with a collector-field upstream', () => {
  it('serves adapted PublicAtlasState to the page', async () => {
    const fetch = vi.fn(async () =>
      Response.json({ ok: true, state: collectorFieldFixture() }),
    );
    vi.stubGlobal('fetch', fetch);

    const response = await onRequestGet({
      request: new Request('https://mandalacodes.com/api/atlas'),
      env: {},
    } as never);

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      ok: boolean;
      state: { pieces: unknown[]; cities: unknown[] };
    };
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.state.pieces)).toBe(true);
    expect(Array.isArray(body.state.cities)).toBe(true);
    expect(body.state.pieces.filter((p: { atStudio?: boolean }) => !p.atStudio)).toHaveLength(2);
  });

  it('still passes the legacy shape through untouched', async () => {
    const canonical = {
      ok: true,
      state: { generatedAt: 'x', schemaVersion: 2, pieces: [], cities: [] },
    };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(canonical)));

    const response = await onRequestGet({
      request: new Request('https://mandalacodes.com/api/atlas'),
      env: {},
    } as never);

    await expect(response.json()).resolves.toEqual(canonical);
  });

  it('passes upstream failures through unadapted', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ ok: false, error: 'atlas_unavailable' }, { status: 503 }),
      ),
    );

    const response = await onRequestGet({
      request: new Request('https://mandalacodes.com/api/atlas'),
      env: {},
    } as never);

    expect(response.status).toBe(503);
  });
});

describe('readCanonicalAtlasState with a collector-field upstream', () => {
  it('returns the adapted state for internal readers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ ok: true, state: collectorFieldFixture() })),
    );

    const state = await readCanonicalAtlasState(
      new Request('https://mandalacodes.com/api/atlas/card/23'),
      {},
    );

    expect(state).not.toBeNull();
    expect(state?.pieces.filter((p) => !p.atStudio)).toHaveLength(2);
    expect(state?.cities.map((c) => c.id)).toContain('denpasar-id');
  });
});

it('keeps placement attribution separate from private identities and removes it with city withdrawal', () => {
  const fixture = collectorFieldFixture();
  Object.assign(fixture.lights[0].identity[0], { placedBy: 'Synthetic Keeper' });
  Object.assign(fixture.lights[0].identity[1], { placedBy: 'Private Keeper' });
  let state = adaptCollectorFieldState(fixture)!;
  expect(state.pieces[0].placedBy).toBe('Synthetic Keeper');
  expect(state.pieces[1].placedBy).toBeUndefined();
  Object.assign(fixture.lights[0].identity[0], { city: null, status: 'private' });
  state = adaptCollectorFieldState(fixture)!;
  expect(state.pieces[0].placedBy).toBeUndefined();
  expect(state.cities.filter((c) => c.id !== 'bali-id')).toHaveLength(0);
});

/* Adrian, 2026-12-02: a work no keeper has registered rests with the others
 * at the studio in Bali, on the globe, the wall and the registry. */
it('rests every unregistered work at the studio in Bali, as an ember', () => {
  const state = adaptCollectorFieldState(collectorFieldFixture())!;
  const studio = state.pieces.filter((p) => p.atStudio);
  expect(studio.map((p) => [p.pieceId, p.editionNumber])).toEqual([
    ['UL-162', 3],
    ['UL-100', undefined],
  ]);
  for (const p of studio) {
    expect(p).toMatchObject({ cityId: 'bali-id', status: 'unawakened', kind: 'sixty-four' });
    // An ember is the work's public identity only: no holder, light or dream.
    expect(p.claimOrdinal).toBeUndefined();
    expect(p.placedBy).toBeUndefined();
    expect(p.intention).toBeUndefined();
  }
  expect(studio[1].title).toBe('Art of Living - 32');
  expect(state.cities.map((c) => c.id)).toContain('bali-id');
});

it('files a work outside the sixty-four under its own series', () => {
  const un = { publicCode: null, editionLabel: null, status: 'unregistered', ordinal: null, city: null };
  const state = adaptCollectorFieldState({
    schemaVersion: 3,
    lights: [
      { artworkId: 'LC-100', title: 'Bodi', series: 'Light Codes', identity: [un, un] },
      { artworkId: 'MA-1', title: 'A mandala', series: 'Mandala', identity: [un] },
      { artworkId: 'XX-1', title: 'Untitled', series: null, identity: [un] },
    ],
  })!;
  // Two edition-less identities of one work are one ember, not two.
  expect(state.pieces.map((p) => [p.pieceId, p.kind])).toEqual([
    ['LC-100', 'light-codes'],
    ['MA-1', 'mandala'],
    ['XX-1', 'other'],
  ]);
});
