export type AvailabilityStatus = 'READY_TO_SHIP' | 'MADE_TO_ORDER' | 'SOLD';

export type VariantAvailability = 'IN_STOCK' | 'MADE_TO_ORDER';

export interface SizeVariant {
  size: string;                        // e.g., '16"', '24"', '36"'
  price: number;                       // [DUMMY] placeholder — replace before going live
  stripePriceId?: string;              // Stripe Price ID for this size (e.g. price_xxx)
  availability: VariantAvailability;   // Per-variant stock status
  editionNumber?: number;              // For in-stock pieces: which number in the edition
}

export interface Artwork {
  id: string;
  title: string;
  category: string; // e.g. "Multidimensional Art", "Jewelry"
  series?: string; // e.g. "Universal Language", "Mandala", "Light Codes"
  cardNumber?: number; // 1–64 — the oracle code this piece embodies (UL series). The
                       // explicit artwork↔code link, derived from the "- N" title suffix.
  /** Curated sigil number lock (utils/pieceCode.ts). When present it wins over
   *  cardNumber, the pieceId's trailing digits, and the stable hash — the way
   *  to pin a permanent sigil number onto a piece whose id carries none. Set
   *  it once a sigil is printed; it is part of the forever contract from then
   *  on (see pieceCode.ts). */
  sigilNumber?: number;
  coverImage: string;
  images: string[];
  description: string;
  longDescription?: string;
  seriesDescription?: string; // Series boilerplate; description becomes piece-specific
  year: string;
  dimensions?: string;
  material?: string;

  // Master Doc Fields
  featured?: boolean; // For "Selected Works"
  availability: AvailabilityStatus;
  price?: number; // Optional if Sold. For MTO with madeToOrderSizes, use lowest size price.
  edition?: string; // e.g. "Edition of 10"
  editionSize?: number; // Total edition size (e.g. 10)
  editionSold?: number; // How many have sold
  editionNumber?: number; // This specific piece's number in the edition

  createdDate?: Date;

  // Commerce
  stripePriceId?: string; // Stripe Price ID (price_xxx) for Checkout Session API
  stripeUrl?: string;     // Legacy: direct Stripe Payment Link (fallback)

  // Size variants — if set, piece page shows unified configurator with per-variant availability.
  // Each variant has its own Stripe Price ID and stock status.
  sizeVariants?: SizeVariant[];
  madeToOrderSizes?: SizeVariant[]; // Legacy alias — still read as fallback in PiecePage + GalleryTileCard

  // Architecture update fields
  illuminated?: boolean; // Piece has LED/light work
  finish?: string; // e.g. "Natural", "Painted", "Gold Leaf"
  subcategory?: string; // Light Codes: "Frequency Foundations" | "Embodied Vibrations" | "Resonant Formations"
  relatedStorySlug?: string; // Links to Story.slug for bidirectional story linking
  isSignaturePiece?: boolean; // Multidimensional Art pieces outside any named series

  // Configurator opt-in: when set, the configurator only shows these add-ons.
  // When undefined, defaults to the full set (crystals, woodFrame, illumination
  // — illumination still gated by size tier). Use this to hide add-ons that
  // don't apply to a piece (e.g. jewelry shouldn't offer a wood frame).
  availableAddOns?: Array<'crystals' | 'woodFrame' | 'illumination'>;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  coverImage?: string;
  category: string;
  matchSeries?: string;
  pieceIds?: string[];
}

export interface Product {
  id: string;
  title: string;
  price: number;            // Lowest price (for sorting and "From $X")
  highPrice?: number;       // Highest price (for range display: "$X to $Y")
  category: string;
  image: string;
  available: boolean;
  description?: string;
  longDescription?: string;
  dimensions?: string;
  weight?: string;
  origin?: string;
  material?: string;
  edition?: string;
  isReadyToShip: boolean;
  hasVariants?: boolean;    // True when piece has sizeVariants (always goes to Configure)
  stripeUrl?: string;       // Legacy: direct Stripe Payment Link (fallback)
  stripePriceId?: string;   // Stripe Price ID (price_xxx) for Checkout Session API
  // For configured made-to-order items: add-on Stripe Price IDs sent as additional line items
  addOnPriceIds?: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type StoryCategory = 'Living Knowledge' | 'Beneath the Surface' | 'The Practice' | 'The Path';

export interface AudioTrack {
  title: string;
  url: string;
  duration?: string;
}

export interface Stanza {
  lines: string[];           // one entry per line; rendered with whitespace-pre-line
  startSeconds?: number;     // optional click-to-seek anchor; absent on all stanzas → page falls back to pure tide marker
}

export interface Track {
  id: string;                // 'river-poem-2026'
  slug: string;              // /poetry/<slug>
  title: string;
  openingLine?: string;      // first line, used as the index entry (falls back to poem[0].lines[0])
  audioUrl: string;          // https://audio.adrianrasmussen.com/<file>
  poem: Stanza[];            // the poem as structured stanzas
  coverImage?: string;       // Media object ID or full URL — rendered as a small seal, not a hero
  duration?: string;         // '3:42'
  durationSeconds?: number;
  releaseDate: string;       // ISO
  dedication?: string;       // optional Cormorant italic line under the title
  themes?: string[];
  aiNote?: string;           // optional honest credit line shown subtly at the page bottom
}

export interface Story {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  date: string;
  category: StoryCategory; // Updated from 'type'
  excerpt: string;
  content: string[];
  image?: string;
  readMinutes: number;
  tags: string[];
  tracks?: AudioTrack[];
  lyrics?: string[];

  isFeatured?: boolean;
  relatedArtifactId?: string;
}

/* ─── Atlas ────────────────────────────────────────────────────────────────
 * Types for the /atlas page: a globe of placed Universal Language pieces.
 * Ported from Adrian-Website. The ledger / steward backend lives in a
 * follow-up PR; this repo only consumes the public projection.
 * ──────────────────────────────────────────────────────────────────────── */

export interface CityCentroid {
  id: string;            // 'lisbon-pt', 'denpasar-id' — stable kebab-case slug
  city: string;
  region?: string;
  country: string;
  countryCode: string;   // ISO 3166-1 alpha-2, uppercase
  lat: number;
  lng: number;
}

/** The public face of a keeper's "sign your dream" choice (Ring 4,
 *  2026-07-19): a display name and, optionally, ONE link. Both are the
 *  keeper's own, chosen deliberately and revocably from their book. This is
 *  the ONLY place a name may appear in public state, and only ever rides
 *  alongside an already-public dream (see PublicAtlasState.pieces.signedBy).
 *  Never in a hashed payload. */
export interface PublicSignature {
  /** The name as the keeper asked for it to appear. Present whenever a
   *  signature is shown (a signature with no name has nowhere to render, so
   *  it is never projected). */
  name?: string;
  /** ONE https link the keeper offers, when they added one. */
  link?: string;
}

export interface PublicAtlasState {
  generatedAt: string;
  /** Bumped to 2 in M1: pieces gained pieceType, claimOrdinal, and the
   *  'unawakened' status. All three are additive — schemaVersion-1 consumers
   *  read the shared fields and ignore the rest. */
  schemaVersion: number;
  pieces: Array<{
    pieceId: string;
    /** Canonical public instance code, never an ownership credential. */
    publicCode?: string;
    /** Keeper-chosen display name, present only with public placement and name consent. */
    placedBy?: string;
    editionNumber?: number;
    series?: string;
    category?: string;
    cityId: string | null;
    /** 'unawakened' = sold-but-unclaimed: the chain places it at a city but
     *  no `claimed` event has landed yet. Renders as a dim point distinct
     *  from 'placed' (claimed + placed) and 'seeking' (no city). Carries no
     *  holder data — its existence is already public via the chain. */
    status: 'seeking' | 'placed' | 'unawakened';
    /** True for a work no keeper has registered yet: it rests with the others
     *  at the studio in Bali (status 'unawakened', cityId the studio). It says
     *  nothing about a sale or a holder; it is the catalogue's own entry. */
    atStudio?: boolean;
    /** The work's title as the canonical record names it, for works this
     *  site's own archive does not carry. */
    title?: string;
    placedAt?: string;
    /** Marker color category. 'mandala' for Universal Language pieces, 'other'
     *  for everything else; overridable per piece via the genesis event. */
    pieceType?: 'mandala' | 'other';
    /** Founding Lights ordinal — this piece's permanent claim-order number
     *  across ALL chains (1 = first light ever claimed). Present only once the
     *  piece carries a `claimed` event. Never reveals the holder. */
    claimOrdinal?: number;
    /** M5 — whether this piece may join the kinship constellation (shared-
     *  trigram arcs + holder-chart attach). A single derived BOOLEAN, never
     *  the consent object: a piece with a `claimed` event needs its current
     *  steward's Ring 3 (ring3ChartPresence === true) to be eligible; an
     *  artist-placed piece with no claim keeps today's behavior (eligible —
     *  it's the artist's own data). Absent is treated as eligible by readers
     *  for backward compatibility with schemaVersion-2 consumers. Carries no
     *  holder data: it answers only "draw arcs to this piece?" */
    kinshipEligible?: boolean;
    /** The taxonomy facet the visitor can filter the world by. Derived
     *  server-side in toPublicState from archive/genesis meta:
     *  'sixty-four' (series Universal Language), 'mandala' (series Mandala or
     *  pieceType mandala outside UL), 'signature' (isSignaturePiece), else a
     *  slug of the category. Additive & optional: schemaVersion-2 consumers
     *  and pre-kind cached state simply lack it (the KIND filter row hides
     *  when fewer than two kinds are present). Never personal. */
    kind?: string;
    /** M6, Lens 2 — the piece's shared dream, when the keeper has chosen to
     *  let it ride publicly and the piece itself is otherwise visible here.
     *  No name, no city tie-in beyond what's already public. Absent = no
     *  live shared intention (the default for almost every piece). */
    intention?: string;
    /** "Sign your dream" (Ring 4, 2026-07-19) — the OPTIONAL, keeper-chosen
     *  identity line that rides wherever this piece's public dream appears.
     *  Present ONLY when BOTH the dream is public here (an `intention` is
     *  attached above) AND the piece's steward turned their signature on
     *  (signature.shown === true with a name to show). The name here is
     *  public BY THE KEEPER'S EXPLICIT, REVOCABLE CHOICE — the sole exception
     *  to "no name in public state". It lives only on the mutable steward
     *  record and is derived at regen time; it NEVER rides a hashed payload.
     *  No dream on the map = this is absent everywhere. Additive & optional:
     *  older readers ignore it. */
    signedBy?: PublicSignature;
    /** The light inside this piece, when it has one and its holder has not
     *  hidden it: the look's name and up to six colours. Validated by
     *  lib/atlas/pieceLight; absent is the common case. */
    light?: { name: string; colors: string[]; updatedAt: number };
    /** The marker size the art site's feed gives this light: the piece's
     *  physical size and public catalogue price, 0.8 to 1.6 (Adrian's ruling
     *  G1). Absent on an older feed: readers use the neutral 1. */
    markerSize?: number;
    /** The glow the art site's feed gives this light: the caretaker's own
     *  feeding (ruling G2). 0.24 for an unregistered ember; 0.6, 0.83, 0.94
     *  or 1 for a registered light. Absent on an older feed: readers use 0.6
     *  for a registered light and 0.24 for an ember. */
    brightness?: number;
  }>;
  cities: CityCentroid[];
  /** Per-piece chain-tip hashes, keyed `pieceId:editionNumber ?? 0` → the
   *  last event's `hash` on that chain. This is the Continuity plank: the
   *  public GitHub mirror's commit history over these tips is the actual
   *  tamper-evidence (the server could otherwise rewrite R2 and recompute
   *  every hash). Hashes only — a tip reveals nothing about events, holders,
   *  or places. Scope: ONLY chains of pieces visible in `pieces` above —
   *  withdrawn/retired pieces stay entirely undisclosed, same rule as the
   *  pieces array. Additive (older readers ignore it). */
  chainTips?: Record<string, string>;
}

/* ─── Ledger (private) ─────────────────────────────────────────────────────
 * Append-only event log + steward records that back the public projection.
 * These never leave the Cloudflare Functions side except via the public
 * state derivation. Server-only types live alongside their public siblings
 * so the projector (utils/ledgerProjection.ts) can be imported by both.
 * ──────────────────────────────────────────────────────────────────────── */

export type LedgerEventType =
  | 'created'
  | 'placed'
  | 'moved'
  | 'withdrawn'
  | 'revealed'
  | 'retired'
  | 'claimed'     // first bind; Founding Lights ordinal source; no PII
  | 'inscribed'   // body lives in D1; chain holds pointer + salted commitment
  | 'transferred'; // stewardship passed; opaque refs only

export interface LedgerEvent {
  id: string;
  pieceId: string;
  editionNumber?: number;
  type: LedgerEventType;
  date: string;
  cityId?: string | null;
  /** Non-personal operational text only — admin-authored notes are stripped
   *  from steward-facing responses. Never put names/emails/free prose here. */
  note?: string;
  actor: 'admin' | 'steward' | 'heir';
  /** Opaque actor reference (auth userId today) — never an email or name.
   *  Optional and additive: the canonicalizer drops undefined, so events
   *  written before this field existed keep their original hashes. */
  actorRef?: string;
  /** 'inscribed' only — id of the D1 atlas_inscriptions row. The body lives
   *  exclusively in mutable D1 storage; the chain carries the pointer plus
   *  a salted commitment so the entry's existence is tamper-evident while
   *  its content stays erasable (chain content invariant). */
  inscriptionId?: string;
  /** 'inscribed' only — SHA-256(salt || body), hex. The salt lives beside
   *  the body in D1 and is deleted with it on legal erasure, making the
   *  commitment unlinkable. Never a hash of the bare body. */
  contentHash?: string;
  /** 'inscribed' only — non-personal category label. */
  inscriptionKind?: 'intention' | 'story' | 'dedication';
  /** 'transferred' only — opaque ref of the outgoing steward. Never an
   *  email or name. */
  fromRef?: string;
  /** 'transferred' only — opaque ref of the incoming steward. */
  toRef?: string;
  /** 'transferred' only — why stewardship moved. */
  transferKind?: 'sale' | 'gift' | 'inheritance' | 'artist-rebind';
  /** Marker type override, set on `created` (genesis) only. Lets a piece that
   *  lives outside FULL_ARCHIVE declare its globe color category without a
   *  series lookup. When absent, `pieceType` is derived from the series in
   *  toPublicState (Universal Language → mandala, else other). Additive &
   *  optional: dropped by the canonicalizer when undefined, so pre-existing
   *  hashes stay valid. Never personal. */
  pieceType?: 'mandala' | 'other';
  /** 'created' (genesis) only — the piece's series and category, carried on
   *  the chain so a piece that lives OUTSIDE FULL_ARCHIVE still projects its
   *  series/category into public state (buildArtworkMeta falls back to these).
   *  Non-personal facts, whitelist-parsed like everything else. Additive &
   *  optional: dropped by the canonicalizer when undefined, so pre-existing
   *  hashes stay valid. */
  series?: string;
  category?: string;
  prevHash: string | null;
  hash: string;
}

export interface PieceRecord {
  pieceId: string;
  editionNumber?: number;
  currentCityId: string | null;
  status: 'seeking' | 'placed' | 'withdrawn' | 'retired';
  history: LedgerEvent[];
  isPublic: boolean;
  /** Date of the first `claimed` event on this chain, when one exists. The
   *  Founding Lights ordinal (rank across all chains) is derived from this in
   *  a second pass; here we only record the per-piece "when". Additive. */
  claimedAt?: string;
  /** Marker-type override carried on the genesis `created` event, if any.
   *  Surfaces to toPublicState which falls back to a series-derived value. */
  pieceType?: 'mandala' | 'other';
}

/* ─── Consent (M2) ─────────────────────────────────────────────────────────
 * The four-rings consent model, captured at claim (or retroactively on the
 * steward's next visit). Consent is revocable, so it lives ONLY on the
 * mutable StewardRecord — never in a hashed ledger payload, never in the
 * public projection. `consentHistory` is the append-style audit trail of
 * every captured state; the chain content invariant (no PII, nothing
 * revocable in hashes) is law here.
 * ──────────────────────────────────────────────────────────────────────── */

/** Bump when the consent wording/shape changes; stamped onto every capture. */
export const CONSENT_VERSION = 1;

/** Ring 4 — identity, per-field flags. All default false; the public gallery
 *  surface is density-gated and unbuilt — only the schema ships. */
export interface Ring4Fields {
  face: boolean;
  name: boolean;
  intention: boolean;
  business: boolean;
  mission: boolean;
}

/**
 * One captured consent state. Ring 1 (the private living record) is always
 * on and needs no flag. Ring 2 is the single active question at claim —
 * map presence, city-level only, active opt-in (never pre-ticked). Rings 3
 * and 4 are not asked at claim; they're recorded as 'deferred' and can be
 * opened later from the piece's book.
 */
export interface ConsentState {
  version: number;
  /** ISO timestamp, stamped server-side at capture. */
  capturedAt: string;
  /** Opaque auth userId of the consenting steward, stamped server-side. */
  capturedBy: string;
  /** Ring 2 — "Place your piece as a light on the world map?" */
  ring2MapPresence: boolean;
  /** Ring 3 — chart presence. 'deferred' until the holder opts in/out later. */
  ring3ChartPresence: boolean | 'deferred';
  /** Ring 4 — identity flags. 'deferred' until the holder opens them later. */
  ring4: Ring4Fields | 'deferred';
}

/**
 * Heir registration (M3) — a HINT for whoever settles the steward's estate,
 * never an auto-binding credential. Activation is always a mediated
 * `transferred` event issued by the artist/executor. Lives ONLY on the
 * mutable StewardRecord: heir emails/names never enter a hashed payload,
 * the public projection, or the GitHub mirror.
 */
export interface HeirRegistration {
  email: string;
  name?: string;
  /** ISO timestamp, stamped server-side at registration. */
  registeredAt: string;
  /** Opaque auth userId of the steward who registered the heir. */
  registeredBy: string;
  /** 'pending' on registration; 'active'/'revoked' via later edits.
   *  Status is informational only — no value ever grants access. */
  status: 'pending' | 'active' | 'revoked';
}

/* ─── Claim requests (M4) ──────────────────────────────────────────────────
 * Self-serve "Request stewardship": a signed-in visitor asks to become the
 * steward of a piece (secondary sale, auction, gift, retroactive collector,
 * inheritance — one mechanism for all five). Requests live in mutable R2
 * storage only (atlas/claimRequests.json); nothing here ever enters a hashed
 * payload or the public projection. Anti-takeover: requests against a piece
 * with a BOUND steward route to that holder, never to the admin by default —
 * the current holder decides who inherits their record.
 * ──────────────────────────────────────────────────────────────────────── */

export interface ClaimRequest {
  id: string;
  pieceId: string;
  editionNumber?: number;
  /** Opaque auth userId of the requester. */
  requesterRef: string;
  /** Requester's email from the verified JWT — needed to seed the steward
   *  record on approval. Mutable storage only, never the chain. */
  requesterEmail: string;
  /** Was requesterEmail proven by a verified session at request time? The
   *  self-serve path (request-claim.ts) always records this true — its own
   *  Better Auth session backs the email. The machine-authenticated
   *  claim-bridge (claim-bridge.ts) records it false: the email arrives as a
   *  SERVER claim relayed from Adrian-Website, never independently verified
   *  by this server. Per the plan, asserted identity must never be
   *  presented as verified — the holder UI reads this flag to label
   *  bridge-asserted emails accordingly. Absent means true (every row
   *  created before this field existed came from the always-verified user
   *  path). */
  requesterEmailVerified?: boolean;
  /** Where the request originated. 'bridge' = the machine-authenticated
   *  functions/api/atlas/claim-bridge.ts (no user session); absent means
   *  'user' — the ordinary signed-in self-serve request-claim path — for
   *  every row created before this field existed. */
  source?: 'user' | 'bridge';
  /** Optional evidence ("bought at the Vienna auction, lot 12"). ≤500 chars. */
  note?: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'declined';
  /** 'holder' when the piece has a bound steward (the CURRENT holder
   *  decides — anti-takeover); 'admin' otherwise. */
  routedTo: 'admin' | 'holder';
  /** Stamped on resolution. resolvedBy is an opaque auth userId. */
  resolvedAt?: string;
  resolvedBy?: string;
  /** Claim-block warning deliveries (utils/claimWindow.ts), oldest first.
   *  Ordinals are 1-based, matching that module's CLAIM_WARNING_DAYS order.
   *  Populated only once the claim-block escalation is wired to a real
   *  notification channel — currently DORMANT, see that module's header.
   *  Absent/empty means no warning has been recorded as delivered. */
  warnings?: Array<{ ordinal: number; sentAt: string }>;
  /** ISO timestamp of the current holder's most recent explicit response to
   *  the claim-block escalation — an acknowledgement short of a decision
   *  (decisions are `status` + `resolvedAt`/`resolvedBy`). Feeds
   *  evaluateClaimWindow's `holderResponded` flag. Absent = no response
   *  recorded. */
  holderRespondedAt?: string;
}

/* ─── Letters — the piece writes back (M5) ─────────────────────────────────
 * In-app letters a piece writes to its steward: a kin piece lit somewhere on
 * Earth, a claim anniversary, a change of hands. No email infrastructure
 * exists — letters live in the product (a future ops layer could bolt on a
 * sender). They are MUTABLE R2 (atlas/letters.json), NEVER chain events: the
 * chain content invariant is law and a letter is generated prose, not a
 * tamper-evident fact.
 *
 * The body references ONLY public facts: a piece lit in a city that is itself
 * ring2-public, the shared trigram (an attribute of the hexagram, not the
 * holder), an ordinal. Never a name, never an email, never an opaque ref.
 * Letters live in private R2 and are served only to the bound steward, but
 * the body discipline holds regardless: nothing in here could identify a
 * person even if it leaked.
 * ──────────────────────────────────────────────────────────────────────── */

export type LetterKind =
  | 'kin-claim'
  | 'anniversary'
  | 'transfer'
  | 'tending'
  | 'words-anniversary';

export interface AtlasLetter {
  id: string;
  /** Recipient piece, keyed `pieceId:editionNumber ?? 0` — the steward of
   *  THIS piece reads the letter. Never a userId: the binding to a holder is
   *  resolved at read time through the steward record, so a transfer carries
   *  the unread letters to the new holder automatically. */
  recipientKey: string;
  kind: LetterKind;
  /** ISO timestamp the letter was generated. */
  createdAt: string;
  /** The prose, in the piece's own voice. Public facts only — never PII. */
  body: string;
  /** ISO timestamp the recipient opened it, when read. Absent = unread. */
  readAt?: string;
}

/* ─── Shared intentions — the map of dreams (M6, Lens 2) ───────────────────
 * A steward may let one intention-kind inscription ride publicly on the
 * globe, alone: no name, no city, no chart, just the words. Entries live in
 * mutable R2 (atlas/sharedIntentions.json) — never the chain. Sharing is
 * NOT approval-gated (Adrian, 2026-07-04: an approval step on someone's
 * dream demotes the project); it is sorted at share time (only kind
 * 'intention' inscriptions qualify) and quality-assured afterward through
 * the admin tending queue (keep / re-home / withdraw).
 * ──────────────────────────────────────────────────────────────────────── */

export interface SharedIntention {
  id: string;
  pieceId: string;
  editionNumber?: number;
  /** The D1 atlas_inscriptions row this entry mirrors — the source of
   *  truth for the text stays the inscription; this is display-only. */
  inscriptionId: string;
  /** The inscription body captured at share time, up to the shared-dream
      cap (1200 chars, see utils/intentions.ts). */
  text: string;
  sharedAt: string;
  /** 'live' — shown on the map. 'rehomed' — moved to its right field (or
   *  back to the private book) by the tending queue. 'withdrawn' — the
   *  keeper took it back, or the tending queue erased it. */
  status: 'live' | 'rehomed' | 'withdrawn';
  /** Set once an admin has reviewed the entry via the tending queue. An
   *  entry may be tended more than once (e.g. re-shared after withdrawal). */
  tended?: boolean;
  tendedAt?: string;
}

/* ─── The catalog room (Adrian, 2026-07-18) ────────────────────────────────
 * Every work Adrian has ever made enters through one form; each entry becomes
 * a permanent catalog row feeding every downstream surface (certificate, share
 * card, atlas meta, plaque). Storage is MUTABLE R2 (atlas/catalog.json) beside
 * the steward records, with the same etag read-modify-write discipline.
 *
 * The runtime catalog is the MERGE of the code-defined FULL_ARCHIVE and these
 * R2 entries (FULL_ARCHIVE wins on id collision). A catalog id + sigil are
 * minted once and frozen forever (the forever contract): id format
 * `${prefix}-${number}` so the trailing digits align with the sigil, and
 * `sigilNumber` is reserved at creation and NEVER reused, even after an entry
 * is deleted while unprinted and unclaimed.
 *
 * `keeperEmail` and `notes` are PRIVATE — they never appear in any public
 * response, any chained payload, or the plaque artifact.
 * ──────────────────────────────────────────────────────────────────────── */

export type CatalogKind = 'mandala' | 'signature' | 'jewelry' | 'other';

/** Where the work lives now — the "where it is" field, in Adrian's language:
 *  with a keeper at a city, available, or resting with the artist. */
export type CatalogStatus = 'with-keeper' | 'available' | 'with-artist';

export interface CatalogEntry {
  /** Permanent id, minted once as `${prefix}-${number}`, e.g. MA-7. Never
   *  renamed, never reused (the forever contract). */
  id: string;
  title: string;
  kind: CatalogKind;
  /** Named series; required for kind 'other' (it derives that prefix), and the
   *  sixty-four stay code-defined so they are never entered here. */
  series?: string;
  year?: string;
  dimensions?: string;
  material?: string;
  /** Media object ID (or full URL) for the cover; the merge feeds it to
   *  the certificate plate and the share card. */
  coverImage?: string;
  images?: string[];
  status: CatalogStatus;
  /** City the piece rests in — set when a keeper holds it at a place. */
  cityId?: string;
  /** Price in MINOR units (cents). Public ONLY when status is 'available'. */
  price?: number;
  /** The acquire link — an optional field on available pieces, never a pillar.
   *  Public ONLY when status is 'available'. */
  acquireUrl?: string;
  /** PRIVATE. The known keeper's email for a past sale — enables one-click
   *  claim-invitation issuance. NEVER public, never chained, never on a plaque. */
  keeperEmail?: string;
  /** Admin-only annotations. NEVER returned to a non-admin caller. */
  notes?: string;
  /** Reserved at creation from the kind prefix's next free number. Equals the
   *  id's trailing digits and pins the sigil forever. */
  sigilNumber: number;
  createdAt: string;
  /** Stamped when the piece's plaque/insert is printed — from then on the
   *  entry is permanent (deletion is refused). */
  printedAt?: string;
  /** Stamped when a steward record + claim invitation are issued (the PAST
   *  path). Also blocks deletion. */
  claimIssuedAt?: string;
}

/**
 * The catalog store (R2 atlas/catalog.json). `nextNumberByPrefix` is the
 * monotone id-minting counter per sigil prefix — it only ever increments, so
 * a number is never reused even after an entry is deleted.
 */
export interface CatalogStore {
  nextNumberByPrefix: Record<string, number>;
  entries: CatalogEntry[];
}

/**
 * "Sign your dream" (Ring 4 identity, 2026-07-19). A keeper may choose to
 * display their name and ONE link wherever their piece's PUBLIC dream appears,
 * so resonant people can dive deeper or connect. OFF by default, revocable at
 * any time, and held ONLY here on the mutable steward record — never in any
 * chained/hashed payload. It reaches public state only as the derived
 * PublicSignature attached to an already-public dream (utils/ledgerProjection.
 * toPublicState), and only while `shown` is true; a private dream = no
 * signature anywhere.
 */
export interface StewardSignature {
  /** Name as it should appear, trimmed, at most 60 characters. Optional even
   *  when shown (though a signature with no name projects nothing). */
  displayName?: string;
  /** ONE link the keeper offers — an https URL only, at most 200 characters,
   *  validated (javascript:/data: and every non-https scheme are rejected). */
  link?: string;
  /** Whether the signature rides with the public dream. Default false; the
   *  keeper flips it from their book, and every flip is audited onto
   *  consentHistory (Ring 4). */
  shown: boolean;
}

/**
 * Steward record — binds a piece to an auth user identity.
 *
 * Admin creates the record with the collector's `email`. On first sign-in
 * matching that email, the steward `claim` Function fills `clerkUserId`.
 * From then on, lookups can match by `clerkUserId` even if the user's
 * primary email later changes.
 *
 * `name` and `notes` are admin-only context. `outreachStatus` tracks where
 * the collector is in the bind funnel for the admin dashboard:
 *   no-contact → invited (email sent) → claimed (clerkUserId bound) → declined
 *
 * `claimed` is machine-owned: it is set ONLY by the two-phase claim/consent
 * flow (`functions/api/atlas/steward/claim.ts` Phase B). Every other value
 * is admin-settable from the roster (`functions/api/atlas/stewards/
 * outreach.ts`), which rejects a manual write of `claimed` with a 400.
 * `contacted` and `paused` are PLACEHOLDER manual labels. Adrian names the
 * final manual states before this ships to steward-facing prose (see
 * `todo/plans/repair/phase-2-field-features.md` item F); the mechanism and
 * the type are structurally final, the words are not.
 */
export interface StewardRecord {
  pieceId: string;
  editionNumber?: number;
  /** Collector's email, set by admin at issuance. OPTIONAL since the claim-code
   *  path: a code-carrying record (minted for a piece passing through Adrian's
   *  hands) can exist with no email at all — the printed code is the credential,
   *  and the collector's account anchors the bind at claim time. Legacy records
   *  and the sale-queue path still always carry an email. */
  email?: string;
  /** Bound after the collector's first signed-in /atlas/claim hit matches the email. */
  clerkUserId?: string;
  /** Display name, admin-set. Optional. */
  name?: string;
  /** Admin-only notes — never returned to non-admin Functions. */
  notes?: string;
  /** When the record was created. */
  issuedAt: string;
  outreachStatus:
    | 'no-contact'
    | 'invited'
    | 'claimed'
    | 'declined'
    | 'contacted'
    | 'paused';
  /** When the collector most recently exercised the claim or edit flow. */
  lastClaimAt?: string;
  /** Current consent state. Absent on records issued before M2 — the
   *  steward sees the consent step once on their next visit. */
  consent?: ConsentState;
  /** Audit trail: every consent state ever captured, oldest first. */
  consentHistory?: ConsentState[];
  /** "Sign your dream" — the keeper's optional public identity line (Ring 4).
   *  Absent = never turned on. Mutable and revocable; never chained. See
   *  StewardSignature. */
  signature?: StewardSignature;
  /**
   * The claim-ritual answer — "What do you hope this piece holds for you?"
   * Private Ring 1 content belonging to the AUTHORING steward only: never
   * in any hashed payload, never in public state, never returned to other
   * parties (admin roster included). M3 migrates this into the real
   * inscription model (D1 row + salted commitment + `inscribed` event).
   */
  pendingFirstInscription?: { text: string; createdAt: string };
  /**
   * "Pass it on" registrations — hints for the executor (see
   * HeirRegistration). The transfer itself always happens through the
   * artist via an audited `transferred` event; nothing here binds anyone.
   */
  heirs?: HeirRegistration[];
  /**
   * Claim-code credential (utils/claimCode.ts). The code is printed on the
   * piece's back insert; possession of the piece is the credential. We store
   * ONLY the SHA-256 hash — the plaintext is shown to the admin once at mint
   * and never persisted, logged, or returned again.
   *
   * `claimCodeUsedAt` is stamped the moment a correct code binds an account
   * (single use). Reissuing (stewards/reissue-code.ts) overwrites the hash,
   * bumps `claimCodeVersion`, and refreshes `claimCodeIssuedAt`, which
   * invalidates the old code. All four are absent on records with no code
   * (legacy email-only records).
   */
  claimCodeHash?: string;
  claimCodeIssuedAt?: string;
  claimCodeUsedAt?: string;
  claimCodeVersion?: number;
}
