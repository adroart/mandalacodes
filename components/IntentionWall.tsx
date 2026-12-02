import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FULL_ARCHIVE } from '../data/mockData';
import { CARD_BY_NUMBER } from '../data/oracleData';
import { img } from '../utils/media';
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
 *   /wall/:pieceId  one box to leave your intention in this piece, then the
 *                   words everyone else left in it.
 *   /wall           every piece's words together, so someone standing at one
 *                   piece can see what people felt at the others.
 *
 * No sign in. A name, an Instagram and a private email are optional and
 * remembered on this phone. After sending, the visitor is shown ways further
 * into the oracle (Adrian, 2026-12-02).
 * A post shows at once; Adrian can hide one afterwards
 * from the admin page (Adrian, 2026-12-02).
 */

const LABEL = 'font-label text-label uppercase tracking-[0.2em] text-ink-muted';
const LINK =
  'font-label text-label uppercase tracking-[0.2em] font-semibold text-accent hover:text-bronze-500 transition-colors';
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

async function fetchWall(pieceId?: string): Promise<PublicVisitorIntention[]> {
  const res = await fetch(pieceId ? `/api/wall?pieceId=${encodeURIComponent(pieceId)}` : '/api/wall');
  if (!res.ok) throw new Error(`wall ${res.status}`);
  const body = (await res.json()) as { ok?: boolean; intentions?: PublicVisitorIntention[] };
  return Array.isArray(body.intentions) ? body.intentions : [];
}

const WallList: React.FC<{ items: PublicVisitorIntention[]; showPiece: boolean }> = ({
  items,
  showPiece,
}) => (
  <ul className="space-y-4">
    {items.map((i) => (
      <li key={i.id} className="border border-line bg-page-paper px-5 py-4">
        <p className="font-reading text-body text-ink leading-[1.6] whitespace-pre-line break-words">
          {i.text}
        </p>
        <p className="font-reading text-caption text-ink-faint mt-2">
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
    <div className="mt-6 border border-line bg-page-paper px-5 py-6 text-center">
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
        <Link to="/universal-language" className={card ? 'btn btn-secondary' : BUTTON}>
          Draw a card for yourself
        </Link>
      </div>
    </div>
  );
};

const IntentionWall: React.FC = () => {
  const { pieceId } = useParams<{ pieceId?: string }>();
  const art = pieceId ? ARCHIVE_BY_ID.get(pieceId) : undefined;
  const [items, setItems] = useState<PublicVisitorIntention[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [text, setText] = useState('');
  const [sig, setSig] = useState<Signature>(readSignature);
  const setField = (k: keyof Signature) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setSig((prev) => ({ ...prev, [k]: e.target.value }));
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setItems(null);
    setLoadError(false);
    fetchWall(pieceId)
      .then((list) => active && setItems(list))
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

  const length = useMemo(() => [...text.trim()].length, [text]);
  const tooLong = length > VISITOR_INTENTION_MAX;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pieceId || !length || tooLong || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const res = await fetch('/api/wall', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pieceId,
          text,
          name: sig.name.trim() || undefined,
          instagram: sig.instagram.trim() || undefined,
          email: sig.email.trim() || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        intention?: PublicVisitorIntention;
      };
      if (res.status === 429) {
        setSendError('You have left a few already. Please come back a little later.');
      } else if (!res.ok || !body.intention) {
        setSendError(body.error || 'That did not go through. Please send again.');
      } else {
        const posted = body.intention;
        setItems((prev) => [posted, ...(prev ?? [])]);
        setSentId(posted.id);
        setText('');
        saveSignature({ name: sig.name.trim(), instagram: sig.instagram.trim(), email: sig.email.trim() });
      }
    } catch {
      setSendError('No connection. Please send again.');
    } finally {
      setSending(false);
    }
  };

  const heading = pieceId ? pieceTitle(pieceId) : 'The intention wall';

  return (
    <div className="min-h-screen bg-band text-ink">
      <div className="px-5 sm:px-6 pb-32 max-w-2xl mx-auto pt-[calc(var(--nav-height)+1.5rem)] sm:pt-[calc(var(--nav-height)+2.5rem)]">
        <header className="text-center">
          {art?.coverImage && (
            <img
              src={img(art.coverImage, { w: 600, crop: 'fit' })}
              alt={heading}
              className="mx-auto w-40 sm:w-48 mb-6 shadow-[0_2px_24px_-8px_rgba(0,0,0,0.55)]"
            />
          )}
          <p className={LABEL}>{pieceId ? 'Intention wall' : 'Every piece'}</p>
          <h1
            className="font-display text-page-title text-ink font-medium leading-[1.05] mt-3"
            style={{ fontFamily: 'var(--font-brand)', letterSpacing: '0.04em' }}
          >
            {heading}
          </h1>
          {!pieceId && (
            <p className="font-reading text-body text-ink-muted leading-[1.6] max-w-md mx-auto mt-4">
              Words people have left in Adrian's pieces, wherever they hang.
            </p>
          )}
        </header>

        {pieceId && (
          <form onSubmit={send} className="mt-10">
            <label htmlFor="intention" className="block font-display text-card-title text-ink text-center leading-[1.3]">
              Leave your intention in this piece
            </label>
            <p className="font-reading text-caption text-ink-muted text-center mt-2">
              What you feel, what you hope for. It joins the wall right away.
            </p>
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
            <details className="mt-3" open={!!(sig.name || sig.instagram || sig.email)}>
              <summary className="cursor-pointer font-reading text-caption text-ink-muted">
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
              <p className="font-reading text-caption text-ink-faint mt-2">
                Your name and Instagram show on the wall. Your email stays private: only Adrian sees it.
              </p>
            </details>
            <div className="mt-3 flex items-center justify-between gap-4">
              <span className={`font-reading text-caption ${tooLong ? 'text-accent' : 'text-ink-faint'}`}>
                {length > VISITOR_INTENTION_MAX * 0.8 ? `${length} / ${VISITOR_INTENTION_MAX}` : ''}
              </span>
              <button type="submit" className={BUTTON} disabled={!length || tooLong || sending}>
                {sending ? 'Sending' : 'Send'}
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

        <section className="mt-10" aria-label="Intentions">
          {items === null ? (
            <p className={`${LABEL} text-center`} aria-live="polite">
              Opening the wall
            </p>
          ) : loadError ? (
            <p className="font-reading text-body text-ink-muted text-center">
              The wall is out of reach for a moment. Please try again shortly.
            </p>
          ) : items.length === 0 ? (
            <p className="font-reading text-body text-ink-muted text-center">
              {pieceId ? 'Nothing here yet. Yours can be the first.' : 'Nothing here yet.'}
            </p>
          ) : (
            <WallList items={items} showPiece={!pieceId} />
          )}
        </section>

        <div className="mt-10 text-center">
          {pieceId ? (
            <Link to="/wall" className={LINK}>
              See every piece's wall →
            </Link>
          ) : (
            <Link to="/atlas" className={LINK}>
              Explore the Atlas →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default IntentionWall;
