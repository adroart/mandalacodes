import type { CityCentroid, PublicAtlasState } from '../../../types';
import { parsePieceLight } from '../../../lib/atlas/pieceLight';
import { CITIES_BY_ID, STUDIO_CITY_ID } from '../../../data/cities';
import { GRID_MAX_SIZE, GRID_MIN_SIZE } from '../../../utils/gridLight';

/* Adrian-Website's canonical /api/atlas speaks the collector-field shape
 * (schemaVersion 3): artworks as `lights`, each carrying per-edition
 * `identity` rows. Mandala's Atlas surfaces still speak PublicAtlasState
 * (pieces + cities). This adapter is the seam: it projects the collector
 * field into the shape every Mandala reader already understands, so the
 * canonical record stays canonical and Mandala's presentation stays intact.
 *
 * Registered identities cross the seam as lights. Every other identity is a
 * work no caretaker has registered yet: it crosses as an ember resting with the
 * others at the studio in Bali (Adrian, 2026-12-02: "if they're at the art
 * studio in Bali stacked up together, they should begin there"). An ember
 * carries the work's public identity only, never a holder, a sale or a dream. */

interface CollectorFieldCity {
  id?: unknown;
  label?: unknown;
  country?: unknown;
  lat?: unknown;
  lng?: unknown;
}

interface CollectorFieldIdentity {
  publicCode?: unknown;
  placedBy?: unknown;
  editionLabel?: unknown;
  status?: unknown;
  ordinal?: unknown;
  city?: CollectorFieldCity | null;
  light?: unknown;
  markerSize?: unknown;
  brightness?: unknown;
}

interface CollectorFieldLight {
  artworkId?: unknown;
  title?: unknown;
  series?: unknown;
  year?: unknown;
  identity?: unknown;
}

export interface CollectorFieldState {
  generatedAt?: unknown;
  schemaVersion?: unknown;
  lights?: unknown;
  chainTips?: unknown;
}

export function isCollectorFieldState(state: unknown): state is CollectorFieldState {
  if (!state || typeof state !== 'object') return false;
  const candidate = state as CollectorFieldState;
  return Array.isArray(candidate.lights) && !('pieces' in candidate);
}

function editionNumberFromLabel(label: unknown): number | undefined {
  if (typeof label !== 'string') return undefined;
  const match = /^Edition (\d+)$/.exec(label.trim());
  if (!match) return undefined;
  const edition = Number(match[1]);
  return Number.isSafeInteger(edition) && edition > 0 ? edition : undefined;
}

/** The registry's rehearsal pieces (ZZ-901 and on) are real rows made to test
 * plates and scans. They are not works, so visitors never see them here. */
const PRACTICE_ARTWORK = /^ZZ-\d+$/;

/** The facet a work files under on the wall and the registry. */
function kindFor(series: string | undefined): string {
  if (series === 'Universal Language') return 'sixty-four';
  if (series === 'Mandala') return 'mandala';
  if (!series) return 'other';
  return series.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other';
}

function centroidFor(city: CollectorFieldCity): CityCentroid | null {
  if (typeof city.id !== 'string' || !city.id) return null;
  const known = CITIES_BY_ID.get(city.id);
  if (known) return known;
  /* A canonical city Mandala's manifest doesn't know yet: keep the piece on
   * the map with the feed's own coordinates rather than dropping it. */
  if (typeof city.lat !== 'number' || typeof city.lng !== 'number') return null;
  const label = typeof city.label === 'string' ? city.label : city.id;
  return {
    id: city.id,
    city: label.split(',')[0].trim() || city.id,
    country: typeof city.country === 'string' ? city.country : '',
    countryCode: '',
    lat: city.lat,
    lng: city.lng,
  };
}

/* The feed's size and glow for a light (Adrian's rulings G1 and G2): carried
 * only when they are sane numbers, so readers fall back to the neutral values
 * otherwise. Never recomputed here. */
function gridFields(identity: CollectorFieldIdentity): { markerSize?: number; brightness?: number } {
  const out: { markerSize?: number; brightness?: number } = {};
  const size = identity.markerSize;
  if (typeof size === 'number' && Number.isFinite(size) && size >= GRID_MIN_SIZE && size <= GRID_MAX_SIZE) {
    out.markerSize = size;
  }
  const glow = identity.brightness;
  if (typeof glow === 'number' && Number.isFinite(glow) && glow > 0 && glow <= 1) out.brightness = glow;
  return out;
}

/**
 * Project a collector-field state into PublicAtlasState. Returns null when
 * the input does not carry a readable lights array — never a partial guess.
 */
export function adaptCollectorFieldState(state: unknown): PublicAtlasState | null {
  if (!isCollectorFieldState(state)) return null;
  const lights = state.lights as CollectorFieldLight[];

  const pieces: PublicAtlasState['pieces'] = [];
  const cities = new Map<string, CityCentroid>();
  const sourceTips =
    state.chainTips && typeof state.chainTips === 'object'
      ? (state.chainTips as Record<string, string>)
      : {};
  const chainTips: Record<string, string> = {};
  const studioKeys = new Set<string>();

  for (const light of lights) {
    if (typeof light.artworkId !== 'string' || !light.artworkId) continue;
    if (PRACTICE_ARTWORK.test(light.artworkId)) continue;
    const identities = Array.isArray(light.identity) ? light.identity : [];
    const series = typeof light.series === 'string' ? light.series : undefined;
    for (const raw of identities) {
      if (!raw || typeof raw !== 'object') continue;
      const identity = raw as CollectorFieldIdentity;
      const pieceLight = parsePieceLight(identity.light);
      const editionNumber = editionNumberFromLabel(identity.editionLabel);
      const publicCode =
        typeof identity.publicCode === 'string' && /^AR-[A-Z0-9-]+$/.test(identity.publicCode)
          ? identity.publicCode
          : undefined;
      /* 'registered' = public with a shared city; 'private' = registered,
       * city withheld. Everything else rests at the studio. */
      if (identity.status !== 'registered' && identity.status !== 'private') {
        const studio = CITIES_BY_ID.get(STUDIO_CITY_ID);
        if (!studio) continue;
        const key = `${light.artworkId}:${editionNumber ?? 0}`;
        if (studioKeys.has(key)) continue;
        studioKeys.add(key);
        cities.set(studio.id, studio);
        pieces.push({
          pieceId: light.artworkId,
          ...(publicCode ? { publicCode } : {}),
          ...(editionNumber !== undefined ? { editionNumber } : {}),
          ...(series ? { series } : {}),
          ...(typeof light.title === 'string' && light.title.trim() && light.title.length <= 200
            ? { title: light.title.trim() } : {}),
          cityId: studio.id,
          status: 'unawakened',
          atStudio: true,
          ...(pieceLight ? { light: pieceLight } : {}),
          ...gridFields(identity),
          kind: kindFor(series),
          pieceType: series === 'Universal Language' ? 'mandala' : 'other',
        });
        continue;
      }
      const centroid = identity.city ? centroidFor(identity.city) : null;
      if (centroid) cities.set(centroid.id, centroid);
      const ordinal =
        Number.isSafeInteger(Number(identity.ordinal)) && Number(identity.ordinal) > 0
          ? Number(identity.ordinal)
          : undefined;
      pieces.push({
        pieceId: light.artworkId,
        ...(publicCode ? { publicCode } : {}),
        ...(editionNumber !== undefined ? { editionNumber } : {}),
        ...(series ? { series } : {}),
        ...(typeof light.title === 'string' && light.title.trim() && light.title.length <= 200
          ? { title: light.title.trim() } : {}),
        ...(centroid && identity.status === 'registered' && typeof identity.placedBy === 'string' &&
          identity.placedBy.trim() && identity.placedBy.length <= 200
          ? { placedBy: identity.placedBy.trim() } : {}),
        cityId: centroid ? centroid.id : null,
        status: centroid ? 'placed' : 'seeking',
        pieceType: series === 'Universal Language' ? 'mandala' : 'other',
        ...(ordinal !== undefined ? { claimOrdinal: ordinal } : {}),
        ...(pieceLight ? { light: pieceLight } : {}),
        ...gridFields(identity),
      });
      const tipKey = `${light.artworkId}:${editionNumber ?? 0}`;
      /* Two edition-less identities of one artwork both key to `:0`. First
       * wins — the same convention the pieces array's first-match lookup
       * follows — so a later identity never silently overwrites the tip. */
      if (!(tipKey in chainTips)) {
        const tip = sourceTips[tipKey] || sourceTips[`${tipKey}:native`];
        if (typeof tip === 'string' && tip) chainTips[tipKey] = tip;
      }
    }
  }

  return {
    generatedAt:
      typeof state.generatedAt === 'string' ? state.generatedAt : new Date().toISOString(),
    schemaVersion: 2,
    pieces,
    cities: [...cities.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    ...(Object.keys(chainTips).length ? { chainTips } : {}),
  };
}
