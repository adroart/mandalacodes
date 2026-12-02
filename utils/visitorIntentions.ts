/**
 * Pure, I/O-free rules for the intention wall: words a visitor leaves in a
 * publicly displayed piece after scanning the QR beside it.
 *
 * Kept apart from the keepers' map of dreams (utils/intentions.ts): these are
 * strangers standing in front of a piece, not the people who hold it, so they
 * live in their own R2 array (atlas/visitorIntentions.json) and never touch a
 * steward record, the ledger, or the globe.
 *
 * Shown at once, tended afterward (Adrian, 2026-12-02, matching the
 * 2026-07-04 rule for the map of dreams): a post is live the moment it is
 * sent, and Adrian can hide it later from the admin page. Hiding flips a flag
 * and never deletes, so a mistaken hide can be undone.
 *
 * No name, no account, no IP or device stored. The only thing kept besides
 * the words is which piece they were left in and when.
 */

export const VISITOR_INTENTION_MAX = 500;

/** The stored array is trimmed to this many entries, oldest first out, so the
 *  R2 object stays small enough to read on every page view. */
export const VISITOR_INTENTION_STORE_CAP = 5000;

/** How many live entries one public read returns. */
export const VISITOR_INTENTION_PAGE = 200;

export interface VisitorIntention {
  id: string;
  pieceId: string;
  text: string;
  createdAt: string;
  hidden?: boolean;
  hiddenAt?: string;
}

/** What the public wall sees: no hidden entries, no moderation fields. */
export interface PublicVisitorIntention {
  id: string;
  pieceId: string;
  text: string;
  createdAt: string;
}

export function genVisitorIntentionId(): string {
  const rnd = crypto.getRandomValues(new Uint8Array(8));
  let hex = '';
  for (let i = 0; i < rnd.length; i++) hex += rnd[i].toString(16).padStart(2, '0');
  return `vin-${Date.now().toString(36)}-${hex}`;
}

export type TextResult = { ok: true; text: string } | { ok: false; error: string };

/**
 * Clean what the visitor typed: strip control characters, keep at most two
 * line breaks in a row, trim. Empty or over-long text is refused rather than
 * cut, so the visitor sees exactly what will appear.
 */
export function cleanIntentionText(raw: unknown): TextResult {
  if (typeof raw !== 'string') return { ok: false, error: 'Write a few words first.' };
  const text = raw
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁦-⁩]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return { ok: false, error: 'Write a few words first.' };
  if ([...text].length > VISITOR_INTENTION_MAX) {
    return { ok: false, error: `Keep it under ${VISITOR_INTENTION_MAX} characters.` };
  }
  return { ok: true, text };
}

/** Piece ids are short slugs like "UL-104"; anything else is refused before
 *  it reaches storage. */
export function isPlausiblePieceId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
}

/** Append a new entry, trimming the oldest past the store cap. */
export function appendVisitorIntention(
  current: readonly VisitorIntention[],
  entry: VisitorIntention,
  cap = VISITOR_INTENTION_STORE_CAP,
): VisitorIntention[] {
  const next = [...current, entry];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

/** Live entries, newest first, optionally for one piece. */
export function publicWall(
  all: readonly VisitorIntention[],
  pieceId?: string,
  limit = VISITOR_INTENTION_PAGE,
): PublicVisitorIntention[] {
  const out: PublicVisitorIntention[] = [];
  for (let i = all.length - 1; i >= 0 && out.length < limit; i--) {
    const e = all[i];
    if (e.hidden) continue;
    if (pieceId && e.pieceId !== pieceId) continue;
    out.push({ id: e.id, pieceId: e.pieceId, text: e.text, createdAt: e.createdAt });
  }
  return out;
}

/** Hide or show one entry. Returns null when the id is unknown. */
export function planSetHidden(
  current: readonly VisitorIntention[],
  id: string,
  hidden: boolean,
  now: string,
): { next: VisitorIntention[]; entry: VisitorIntention } | null {
  const idx = current.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const entry: VisitorIntention = { ...current[idx] };
  if (hidden) {
    entry.hidden = true;
    entry.hiddenAt = now;
  } else {
    delete entry.hidden;
    delete entry.hiddenAt;
  }
  const next = current.slice();
  next[idx] = entry;
  return { next, entry };
}
