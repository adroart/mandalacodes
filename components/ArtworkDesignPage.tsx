import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Artwork } from '../types';
import { img } from '../utils/media';
import { artDesignHref } from '../lib/atlas/artSite';

/** A catalogue design is not evidence that a physical object has been issued.
    The page is the meeting point of a card and its artwork: the artwork leads,
    the one way to see and ask about the sculpture is the page's main action,
    and the card, its place on the Atlas and the wall sit quietly beside it. */
export default function ArtworkDesignPage({ art }: { art: Artwork }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Back only when the visitor arrived from inside the site; a direct visit has nowhere to return to.
  const cameFromSite = location.key !== 'default';
  const quiet = 'flex items-center justify-between gap-4 min-h-[44px] py-3 border-b border-line text-body text-ink hover:text-link transition-colors';
  return <article className="min-h-screen bg-band text-ink px-[var(--page-gutter)] pt-[calc(var(--nav-height)+var(--space-6))] pb-24">
    <div className="max-w-5xl mx-auto">
      {cameFromSite && <button type="button" className="btn btn-quiet -ml-1 mb-4" onClick={() => navigate(-1)}>← Back</button>}
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-12 md:items-start">
        <img className="w-full aspect-square object-cover bg-card" src={img(art.coverImage, { w: 1100 })} alt={art.title} width={1100} height={1100} />
        <div>
          <p className="font-label text-label uppercase tracking-[var(--tracking-caps)] text-ink-muted">{art.series} · {art.id}</p>
          <h1 className="font-display text-page-title leading-tight mt-2">{art.title}</h1>
          <p className="font-reading text-body leading-relaxed text-ink-soft mt-4">Made by hand by Adrian Rasmussen. This page shows the artwork design. Each physical piece made from it carries its own public code and Piece Record.</p>
          <a className="btn btn-primary btn-block mt-6" href={artDesignHref(art.id, art.cardNumber)}>View the sculpture and inquire</a>
          {/* The ways onward from a piece, one line each: its card, its place on
              the globe, and the words people leave in it. */}
          <nav aria-label="This piece" className="mt-6 border-t border-line">
            {art.cardNumber && <Link className={quiet} to={`/universal-language/${art.cardNumber}`}>Read its Oracle card, code {art.cardNumber}<span aria-hidden="true">→</span></Link>}
            <Link className={quiet} to={`/atlas?piece=${encodeURIComponent(art.id)}`}>See where it rests on the Atlas<span aria-hidden="true">→</span></Link>
            <Link className={quiet} to={`/wall/${encodeURIComponent(art.id)}`}>Leave your intention in this piece<span aria-hidden="true">→</span></Link>
          </nav>
        </div>
      </div>
    </div>
  </article>;
}
