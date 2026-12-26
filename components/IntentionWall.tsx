import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiUrl } from '../lib/apiOrigin';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FULL_ARCHIVE } from '../data/mockData';
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../data/oracleIndex';
import { img } from '../utils/media';
import { LASTING_LINE } from '../utils/lastingLine';
import { todaysEnergy } from '../lib/astrology/today';
import { loadAtlasState } from '../lib/atlas/state';
import { cleanLedgerTitle } from './atlas/ledgerRow';
import { useMetaTags } from '../hooks/useMetaTags';
import { claimSeoTitle } from '../useSeoMeta';
import {
  VISITOR_INTENTION_MAX,
  VISITOR_NAME_MAX,
  VISITOR_EMAIL_MAX,
  type PublicVisitorIntention,
} from '../utils/visitorIntentions';

/**
 * The intention wall: what a visitor reaches by scanning the QR beside a
 * publicly displayed piece (/qr/wall/:pieceId redirects here).
 *
 *   /wall/:pieceId  the piece, glowing; one box to leave your intention in
 *                   it; the words everyone else left; then the doors to own
 *                   the piece or write to Adrian.
 *   /wall           every piece's words together, so someone standing at one
 *                   piece can see what people felt at the others.
 *
 * No sign in. A name, an Instagram and a private email are optional and
 * remembered on this phone. A post shows at once and rises into the piece;
 * Adrian can hide one afterwards from the admin page. After sending, the
 * visitor is shown ways further into the oracle. (Adrian, 2026-12-02.)
 *
 * Buying, requesting and contact stay on the art site, which owns sales: this
 * page leads to the piece's own page, and that page opens the door.
 */

const LABEL = 'font-label text-label uppercase tracking-[0.2em] text-ink-muted';
const ONWARD = 'flex items-center justify-between gap-4 min-h-11 py-3 border-b border-line font-reading text-body text-ink hover:text-link transition-colors';
const BUTTON = 'btn btn-primary';

/** The visitor's signature, kept only on their own phone for next time. */
const SIGNATURE_KEY = 'mc.wall.signature';

interface Signature {
  name: string;
  instagram: string;
  email: string;
}

function readSignature(): Signature {
  const empty = { name: '', instagram: '', email: '' };
  try {
    const raw = localStorage.getItem(SIGNATURE_KEY);
    if (!raw) return empty;
    const v = JSON.parse(raw) as Partial<Signature>;
    return {
      name: typeof v.name === 'string' ? v.name : '',
      instagram: typeof v.instagram === 'string' ? v.instagram : '',
      email: typeof v.email === 'string' ? v.email : '',
    };
  } catch {
    return empty;
  }
}

function saveSignature(sig: Signature): void {
  try {
    if (sig.name || sig.instagram || sig.email) localStorage.setItem(SIGNATURE_KEY, JSON.stringify(sig));
    else localStorage.removeItem(SIGNATURE_KEY);
  } catch {
    /* private window: the signature just is not remembered */
  }
}

const ARCHIVE_BY_ID = new Map(FULL_ARCHIVE.map((a) => [a.id, a]));

function pieceTitle(pieceId: string): string {
  const art = ARCHIVE_BY_ID.get(pieceId);
  return art ? art.title.replace(/\s*-\s*\d+$/, '') : pieceId;
}

function when(iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return '';
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(then).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

interface WallPage {
  items: PublicVisitorIntention[];
  /** Where the words before these begin; null at the first word ever left. */
  next: string | null;
}

async function fetchWall(pieceId?: string, after?: string): Promise<WallPage> {
  const query = new URLSearchParams({ ...(pieceId ? { pieceId } : {}), ...(after ? { after } : {}) }).toString();
  const res = await fetch(apiUrl(query ? `/api/wall?${query}` : '/api/wall'));
  if (!res.ok) throw new Error(`wall ${res.status}`);
  const body = (await res.json()) as { ok?: boolean; intentions?: PublicVisitorIntention[]; next?: string | null };
  return { items: Array.isArray(body.intentions) ? body.intentions : [], next: body.next ?? null };
}

/** The small eight-point mark that seals each card, drawn from the deck's
 *  geometry rather than any one artwork. */
const Seal: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="w-4 h-4 text-accent opacity-70">
    <g fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="6" y="6" width="12" height="12" />
      <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" />
      <circle cx="12" cy="12" r="2" />
    </g>
  </svg>
);

const WallList: React.FC<{ items: PublicVisitorIntention[]; showPiece: boolean; freshId: string | null }> = ({
  items,
  showPiece,
  freshId,
}) => (
  <ul className="sm:columns-2 gap-4">
    {items.map((i) => (
      <li
        key={i.id}
        className={`iwall-card break-inside-avoid mb-4 border border-line px-5 pt-5 pb-4 ${
          i.id === freshId ? 'iwall-arrive border-accent' : ''
        }`}
      >
        <Seal />
        <p className="font-display text-card-title text-ink leading-[1.4] mt-3 whitespace-pre-line break-words">
          {i.text}
        </p>
        <p className="font-reading text-caption text-ink-faint mt-3">
          {i.name && (
            <>
              <span className="text-ink-muted">{i.name}</span>
              {' · '}
            </>
          )}
          {i.instagram && (
            <>
              <a
                href={`https://instagram.com/${encodeURIComponent(i.instagram)}`}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                className="text-accent hover:text-bronze-500"
              >
                @{i.instagram}
              </a>
              {' · '}
            </>
          )}
          {showPiece && (
            <>
              <Link to={`/wall/${encodeURIComponent(i.pieceId)}`} className="text-accent hover:text-bronze-500">
                {pieceTitle(i.pieceId)}
              </Link>
              {' · '}
            </>
          )}
          {when(i.createdAt)}
        </p>
      </li>
    ))}
  </ul>
);

/** After a visitor leaves their words: ways further into the oracle. The
 *  piece's own card first, when it has one, then a card for themselves. */
const GoDeeper: React.FC<{ cardNumber?: number }> = ({ cardNumber }) => {
  const card = cardNumber ? CARD_BY_NUMBER.get(cardNumber) : undefined;
  return (
    <div className="iwall-card iwall-arrive mt-6 border border-line px-5 py-6 text-center">
      <p className={LABEL}>Go deeper</p>
      {card && (
        <p className="font-reading text-body text-ink-soft leading-[1.6] mt-3">
          This piece is card {card.number} of the Universal Language oracle.
        </p>
      )}
      <div className="mt-5 flex flex-col items-center gap-3">
        {card && (
          <Link to={`/universal-language/${card.number}`} className={BUTTON}>
            Read this piece's card
          </Link>
        )}
        <Link to="/universal-language?draw=1" className={card ? 'btn btn-secondary' : BUTTON}>
          Draw a card for yourself
        </Link>
      </div>
    </div>
  );
};

const IntentionWall: React.FC = () => {
  const { pieceId } = useParams<{ pieceId?: string }>();
  const art = pieceId ? ARCHIVE_BY_ID.get(pieceId) : undefined;
  // The all-pieces wall has no form of its own, so while it is empty it offers
  // one piece to begin with: the one behind today's card.
  const todaysPiece = useMemo(() => {
    const today = todaysEnergy().gate;
    return FULL_ARCHIVE.find((a) => a.series === 'Universal Language' && a.cardNumber === today);
  }, []);
  const [items, setItems] = useState<PublicVisitorIntention[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  /** Older pages, each its own list so the words already on screen never move. */
  const [older, setOlder] = useState<PublicVisitorIntention[][]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [olderState, setOlderState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const wallShown = useRef(pieceId);
  // Arriving from a reading, the question that was asked waits in the box.
  // Nothing is sent until the visitor reads it over and sends it themselves.
  const carried = useLocation().state as { intention?: unknown } | null;
  const [text, setText] = useState(() => typeof carried?.intention === 'string' ? carried.intention.slice(0, VISITOR_INTENTION_MAX) : '');
  const [sig, setSig] = useState<Signature>(readSignature);
  const setField = (k: keyof Signature) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSig((prev) => ({ ...prev, [k]: e.target.value }));
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [sentId, setSentId] = useState<string | null>(null);
  /** The words just sent, shown rising into the piece for a moment. */
  const [rising, setRising] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setItems(null);
    setLoadError(false);
    setOlder([]);
    setNext(null);
    setOlderState('idle');
    wallShown.current = pieceId;
    fetchWall(pieceId)
      .then((page) => {
        if (!active) return;
        setItems(page.items);
        setNext(page.next);
      })
      .catch(() => {
        if (active) {
          setItems([]);
          setLoadError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [pieceId]);

  const showOlder = async () => {
    if (!next || olderState === 'loading') return;
    setOlderState('loading');
    try {
      const page = await fetchWall(pieceId, next);
      if (wallShown.current !== pieceId) return;
      setOlder((prev) => [...prev, page.items]);
      setNext(page.next);
      setOlderState('idle');
    } catch {
      if (wallShown.current === pieceId) setOlderState('failed');
    }
  };

  const length = useMemo(() => [...text.trim()].length, [text]);
  const tooLong = length > VISITOR_INTENTION_MAX;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pieceId || !length || tooLong || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch(apiUrl('/api/wall'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pieceId,
          text,
          name: sig.name.trim() || undefined,
          instagram: sig.instagram.trim() || undefined,
          email: sig.email.trim() || undefined,
          website: honeypot,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string;
        intention?: PublicVisitorIntention;
      };
      if (res.status === 429) {
        setSendError('You have left a few already. Please come back a little later.');
      } else if (body.code === 'links_not_allowed') {
        setSendError("Links can't be left on the wall.");
      } else if (!res.ok || !body.intention) {
        setSendError(body.error || 'That did not go through. Please send again.');
      } else {
        const posted = body.intention;
        setItems((prev) => [posted, ...(prev ?? [])]);
        setSentId(posted.id);
        setRising(posted.text);
        window.setTimeout(() => setRising(null), 2600);
        setText('');
        saveSignature({ name: sig.name.trim(), instagram: sig.instagram.trim(), email: sig.email.trim() });
      }
    } catch {
      setSendError('No connection. Please send again.');
    } finally {
      setSending(false);
    }
  };

  // A piece outside the catalogue still has its name on the public record.
  const [recordTitle, setRecordTitle] = useState<string | null>(null);
  useEffect(() => {
    setRecordTitle(null);
    if (!pieceId || ARCHIVE_BY_ID.has(pieceId)) return;
    let active = true;
    loadAtlasState()
      .then((state) => {
        const piece = state.pieces.find((p) => p.pieceId === pieceId);
        if (active && piece?.title) setRecordTitle(cleanLedgerTitle(piece.title));
      })
      .catch(() => undefined); // the piece's code stands in for its name
    return () => {
      active = false;
    };
  }, [pieceId]);

  const heading = pieceId ? recordTitle ?? pieceTitle(pieceId) : 'The intention wall';
  useEffect(() => claimSeoTitle(), []);
  useMetaTags({
    title: pieceId ? `${heading} · Intention wall` : 'The Intention Wall',
    description: "Words people have left in Adrian Rasmussen's artworks, wherever they hang.",
  });
  const count = older.reduce((sum, page) => sum + page.length, items?.length ?? 0);
  const counted = `${count.toLocaleString()}${next ? '+' : ''}`;
  const countLine =
    items === null || loadError
      ? ''
      : pieceId
        ? count === 0
          ? 'Waiting for its first words'
          : `${counted} ${count === 1 ? 'intention' : 'intentions'} held in this piece`
        : count === 0
          ? ''
          : `${counted} ${count === 1 ? 'intention' : 'intentions'} left so far`;

  return (
    <div className="min-h-screen bg-band text-ink overflow-x-hidden">
      <div className="px-5 sm:px-6 pb-32 max-w-2xl mx-auto pt-[calc(var(--nav-height)+1.5rem)] sm:pt-[calc(var(--nav-height)+2.5rem)]">
        <header className="text-center">
          <div className={`relative mx-auto flex items-center justify-center ${art?.coverImage ? 'aspect-square w-64 sm:w-80' : 'h-32 w-32'}`}>
            <span aria-hidden className="iwall-halo absolute -inset-10 rounded-full" />
            {art?.coverImage ? (
              <img
                src={img(art.coverImage, { w: 800, crop: 'fit' })}
                alt={heading}
                className="relative w-full h-full object-contain drop-shadow-2xl"
              />
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden className="relative w-24 h-24 text-accent">
                <g fill="none" stroke="currentColor" strokeWidth="0.5">
                  <rect x="6" y="6" width="12" height="12" />
                  <rect x="6" y="6" width="12" height="12" transform="rotate(45 12 12)" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="12" cy="12" r="9" />
                </g>
              </svg>
            )}
          </div>
          <p className={`${LABEL} mt-8`}>{pieceId ? 'Intention wall' : 'Every piece'}</p>
          <h1
            className="font-display text-page-title text-ink font-medium leading-[1.05] mt-3"
          >
            {heading}
          </h1>
          {!pieceId && (
            <p className="font-reading text-body text-ink-muted leading-[1.6] max-w-md mx-auto mt-4">
              Words people have left in Adrian's pieces, wherever they hang.
            </p>
          )}
          <p className="font-reading text-caption text-accent mt-4 min-h-[1.5em]" aria-live="polite">
            {countLine}
          </p>
        </header>

        {pieceId && (
          <form onSubmit={send} className="relative mt-10">
            {rising && (
              <p
                aria-hidden
                className="iwall-rise pointer-events-none absolute inset-x-0 top-16 text-center font-display text-card-title text-accent px-6 line-clamp-2"
              >
                {rising}
              </p>
            )}
            <label htmlFor="intention" className="block font-display text-card-title text-ink text-center leading-[1.3]">
              Leave your words in this piece
            </label>
            <p className="font-reading text-caption text-ink-muted text-center text-balance mt-2">
              What you feel, what you hope for. It joins the wall right away.
            </p>
            {LASTING_LINE && (
              <p className="font-reading text-caption text-ink-muted text-center text-balance mt-2">{LASTING_LINE}</p>
            )}
            <textarea
              id="intention"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (sentId) setSentId(null);
              }}
              rows={4}
              className="field mt-5 w-full"
            />
            {/* Spam trap: hidden from people, tempting to bots. */}
            <div aria-hidden="true" className="sr-only">
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>
            <details className="mt-3" open={!!(sig.name || sig.instagram || sig.email)}>
              <summary className="cursor-pointer py-3 font-reading text-caption text-ink-muted">
                Sign it, if you like
              </summary>
              <label htmlFor="intention-name" className="sr-only">Your name</label>
              <input
                id="intention-name"
                value={sig.name}
                onChange={setField('name')}
                maxLength={VISITOR_NAME_MAX}
                autoComplete="name"
                placeholder="Your name"
                className="field mt-3 w-full"
              />
              <label htmlFor="intention-instagram" className="sr-only">Your Instagram</label>
              <input
                id="intention-instagram"
                value={sig.instagram}
                onChange={setField('instagram')}
                maxLength={60}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="Instagram, like @yourname"
                className="field mt-3 w-full"
              />
              <label htmlFor="intention-email" className="sr-only">Your email</label>
              <input
                id="intention-email"
                type="email"
                value={sig.email}
                onChange={setField('email')}
                maxLength={VISITOR_EMAIL_MAX}
                autoComplete="email"
                placeholder="Email, to hear from Adrian"
                className="field mt-3 w-full"
              />
              <p className="font-reading text-caption text-ink-muted mt-2">
                Your name and Instagram show on the wall. Your email stays private: only Adrian sees it.
              </p>
            </details>
            <div className="mt-4 flex items-center justify-between gap-4">
              <span className={`font-reading text-caption ${tooLong ? 'text-accent' : 'text-ink-faint'}`}>
                {length > VISITOR_INTENTION_MAX * 0.8 ? `${length} / ${VISITOR_INTENTION_MAX}` : ''}
              </span>
              <button type="submit" className={BUTTON} disabled={!length || tooLong || sending}>
                {sending ? 'Sending' : 'Leave it here'}
              </button>
            </div>
            <p className="font-reading text-caption text-center mt-3 min-h-[1.5em]" aria-live="polite">
              {sendError ? (
                <span className="text-accent">{sendError}</span>
              ) : sentId ? (
                <span className="text-ink-muted">Your words are in the piece now.</span>
              ) : null}
            </p>
            {sentId && <GoDeeper cardNumber={art?.cardNumber} />}
          </form>
        )}

        <section className="mt-12" aria-label="Words">
          {items === null ? (
            <p className={`${LABEL} text-center`} aria-live="polite">
              Opening the wall
            </p>
          ) : loadError ? (
            <p className="font-reading text-body text-ink-muted text-center">
              The wall is out of reach for a moment. Please try again shortly.
            </p>
          ) : items.length === 0 ? (
            pieceId ? (
              <p className="font-reading text-body text-ink-muted text-center">Nothing here yet. Yours can be the first.</p>
            ) : (
              /* The all-pieces wall has no form of its own: point to where an intention is left. */
              <div className="text-center">
                <p className="font-reading text-body text-ink-muted">
                  No intentions yet. Each one is left inside a piece
                  {todaysPiece ? `. Today's is ${pieceTitle(todaysPiece.id)}.` : '.'}
                </p>
                {todaysPiece
                  ? <Link to={`/wall/${todaysPiece.id}`} className="btn btn-primary mt-5">Leave the first words</Link>
                  : null}
              </div>
            )
          ) : (
            <>
              <WallList items={items} showPiece={!pieceId} freshId={sentId} />
              {older.map((page, n) => (
                <WallList key={n} items={page} showPiece={!pieceId} freshId={null} />
              ))}
              {next && (
                <div className="text-center mt-4">
                  <button type="button" className="btn btn-secondary" onClick={showOlder} disabled={olderState === 'loading'}>
                    {olderState === 'loading' ? 'Opening' : 'Show earlier words'}
                  </button>
                  <p className="font-reading text-caption text-accent mt-3 min-h-[1.5em]" aria-live="polite">
                    {olderState === 'failed' ? 'Those did not open. Please try again.' : ''}
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        {/* The ways onward, one line each, the same shape as the piece page. */}
        <nav aria-label="Ways onward" className="mt-12 border-t border-line">
          {pieceId ? (
            <>
              <Link className={ONWARD} to={`/piece/${encodeURIComponent(pieceId)}`}>See this piece<span aria-hidden="true">→</span></Link>
              {art?.cardNumber && <Link className={ONWARD} to={`/universal-language/${art.cardNumber}`}>Read its Oracle card<span aria-hidden="true">→</span></Link>}
              <Link className={ONWARD} to="/wall">See every piece's wall<span aria-hidden="true">→</span></Link>
            </>
          ) : (
            <Link className={ONWARD} to="/atlas?view=artworks">Choose a piece from the artworks<span aria-hidden="true">→</span></Link>
          )}
        </nav>
      </div>
    </div>
  );
};

export default IntentionWall;
