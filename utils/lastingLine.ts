/**
 * Words left on the wall also go, without names, into a copy that is kept for
 * good beside the ledger of Adrian's pieces (Adrian, 2026-12-24: "If someone
 * posts something that should live forever. End of story."). The art site makes
 * that copy: ruling G80 in its canon/rulings.md, scripts/copies/run.mjs.
 *
 * LASTING_LINE is what people read before they leave words. Adrian chose it on
 * 2026-12-25. While it is empty nothing shows, and no words go into the copy.
 * The art site's line, in its data/v2/lastingLine.ts, also says "You can add to
 * it", which people can't do on this wall.
 */
export const LASTING_LINE: string = "What you share here stays with the piece for good. You can't take it back.";

/**
 * The moment from which everybody saw that line, the day after it went
 * live, never earlier. GET /api/wall hands it on, and only
 * words left from then on go into the copy. Set the two together.
 */
export const LASTING_SINCE: string = '2026-12-27T00:00:00Z';

/** What GET /api/wall says: since when people are told, or null for not yet. */
export const lastingSince = (): string | null => (LASTING_LINE && LASTING_SINCE) || null;
