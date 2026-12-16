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
 * No account, no IP or device stored. A visitor may sign with a name and an
 * Instagram handle, both shown on the wall, and leave an email that only
 * Adrian sees (Adrian, 2026-12-02). All three are optional; otherwise the
 * words stand unsigned. The email never leaves the admin view.
 */

export const VISITOR_INTENTION_MAX = 500;
export const VISITOR_NAME_MAX = 40;
export const VISITOR_EMAIL_MAX = 120;

/** The stored array is trimmed to this many entries, oldest first out, so the
 *  R2 object stays small enough to read on every page view. */
export const VISITOR_INTENTION_STORE_CAP = 5000;

/** How many live entries one public read returns. */
export const VISITOR_INTENTION_PAGE = 200;

export interface VisitorIntention {
  id: string;
  pieceId: string;
  text: string;
  /** The visitor's own signature, when they chose to give one. */
  name?: string;
  /** Instagram handle without the @, shown on the wall as a link. */
  instagram?: string;
  /** Private: only the admin view ever returns it. */
  email?: string;
  createdAt: string;
  hidden?: boolean;
  hiddenAt?: string;
}

/** What the public wall sees: no hidden entries, no moderation fields. */
export interface PublicVisitorIntention {
  id: string;
  pieceId: string;
  text: string;
  name?: string;
  instagram?: string;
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
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return { ok: false, error: 'Write a few words first.' };
  if ([...text].length > VISITOR_INTENTION_MAX) {
    return { ok: false, error: `Keep it under ${VISITOR_INTENTION_MAX} characters.` };
  }
  return { ok: true, text };
}

const LINK_TLDS =
  'com|net|org|io|co|me|ly|xyz|info|biz|app|dev|ai|gg|tv|cc|ru|cn|top|site|online|shop|store|link|click|live|club|vip|icu|buzz|fun|pro|tk|ml|ga|cf|gq|ws|win|bet';
const LINK_PATTERNS: readonly RegExp[] = [
  /(?:https?|ftp):\/\//i,
  /\bwww\./i,
  // something.tld/ , or a bare domain-looking word whose ending is a common link ending
  /\b[a-z0-9][a-z0-9-]*\.[a-z]{2,24}\//i,
  new RegExp(`\\b[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.(?:${LINK_TLDS})(?![a-z0-9-])`, 'i'),
];

/** True when the text carries a web address: http(s), www., or a domain-looking
 *  word. An ordinary full stop between sentences is not a link. */
export function containsLink(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  return LINK_PATTERNS.some((re) => re.test(raw));
}

export type NameResult = { ok: true; name?: string } | { ok: false; error: string };

/** An optional signature: one line, trimmed. Blank means unsigned. */
export function cleanSignature(raw: unknown): NameResult {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== 'string') return { ok: false, error: 'That name could not be read.' };
  const name = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return { ok: true };
  if ([...name].length > VISITOR_NAME_MAX) {
    return { ok: false, error: `Keep your name under ${VISITOR_NAME_MAX} characters.` };
  }
  return { ok: true, name };
}

export type FieldResult = { ok: true; value?: string } | { ok: false; error: string };

/** Accepts "@handle", "handle" or an instagram.com link; keeps the handle. */
export function cleanInstagram(raw: unknown): FieldResult {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== 'string') return { ok: false, error: 'That Instagram could not be read.' };
  let v = raw.trim();
  if (!v) return { ok: true };
  v = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  if (!/^[A-Za-z0-9._]{1,30}$/.test(v)) {
    return { ok: false, error: 'That does not look like an Instagram handle.' };
  }
  return { ok: true, value: v };
}

export function cleanEmail(raw: unknown): FieldResult {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== 'string') return { ok: false, error: 'That email could not be read.' };
  const v = raw.trim();
  if (!v) return { ok: true };
  if (v.length > VISITOR_EMAIL_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    return { ok: false, error: 'That email does not look right.' };
  }
  return { ok: true, value: v };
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
    const pub: PublicVisitorIntention = { id: e.id, pieceId: e.pieceId, text: e.text, createdAt: e.createdAt };
    if (e.name) pub.name = e.name;
    if (e.instagram) pub.instagram = e.instagram;
    out.push(pub);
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
