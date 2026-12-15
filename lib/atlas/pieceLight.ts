/* The light inside a piece, as the art site's public Atlas feed may carry it:
 * `light?: { name, colors, updatedAt }` on an identity entry. Optional and
 * untrusted. A malformed light means no light; it never fails a feed. */

export interface PieceLight {
  name: string;
  /** Lowercase '#rrggbb', at most six. */
  colors: string[];
  /** Unix milliseconds. */
  updatedAt: number;
}

export const PIECE_LIGHT_NAME_MAX = 80;
export const PIECE_LIGHT_COLORS_MAX = 6;

const COLOR = /^#[0-9a-f]{6}$/i;

const CONTROL = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]', 'g');

export function parsePieceLight(raw: unknown): PieceLight | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  try {
    const candidate = raw as { name?: unknown; colors?: unknown; updatedAt?: unknown };
    if (typeof candidate.name !== 'string') return null;
    const name = candidate.name.replace(CONTROL, '').trim();
    if (!name || name.length > PIECE_LIGHT_NAME_MAX) return null;
    const colors: string[] = [];
    if (Array.isArray(candidate.colors)) {
      for (const color of candidate.colors) {
        if (colors.length >= PIECE_LIGHT_COLORS_MAX) break;
        if (typeof color === 'string' && COLOR.test(color)) colors.push(color.toLowerCase());
      }
    }
    const updatedAt =
      typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt)
        ? candidate.updatedAt
        : 0;
    return { name, colors, updatedAt };
  } catch {
    return null;
  }
}

/** Replace any `light` on already-projected pieces with a validated copy, or
 *  drop it. Safe on any input. */
export function sanitizePieceLights<T extends { pieces?: unknown }>(state: T): T {
  if (!state || !Array.isArray(state.pieces)) return state;
  for (const piece of state.pieces as Array<Record<string, unknown>>) {
    if (!piece || typeof piece !== 'object' || !('light' in piece)) continue;
    const light = parsePieceLight(piece.light);
    if (light) piece.light = light;
    else delete piece.light;
  }
  return state;
}
