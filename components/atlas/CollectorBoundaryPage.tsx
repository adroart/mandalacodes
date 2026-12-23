import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FULL_ARCHIVE } from '../../data/mockData';
import { artDesignHref, ART_ORIGIN } from '../../lib/atlas/artSite';

/** Retired entrances disclose the boundary before credentials or private input. */
export default function CollectorBoundaryPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const requestedPiece = params.get('piece') ?? '';
  const identity = /^([A-Za-z0-9-]+)(?::(\d+))?$/.exec(requestedPiece);
  const piece = FULL_ARCHIVE.find(art => art.id === identity?.[1]);
  const making = location.pathname === '/make';
  const onward = 'flex items-center justify-between gap-4 min-h-[44px] py-3 border-b border-line text-body text-ink hover:text-link transition-colors';
  return <section className="min-h-screen bg-page-paper text-ink px-6 pt-[calc(var(--nav-height)+4rem)] pb-20">
    <div className="max-w-xl mx-auto">
      <p className="font-label text-xs uppercase tracking-widest text-accent">{piece?.series ?? 'Physical artwork'}</p>
      <h1 className="font-display text-4xl mt-4">{making ? 'Have a piece made' : 'Your physical piece'}</h1>
      {piece && <p className="font-reading text-xl mt-4">{piece.title.replace(/\s*-\s*\d+\s*$/, '')}{identity?.[2] ? ` · Edition ${identity[2]}` : ''}</p>}
      <p className="font-reading text-lg leading-relaxed mt-6">{making
        ? 'Artwork details and inquiries are handled on the artist site.'
        : 'Caretaker registration is not open yet. Until it is, you can see the artwork, find its light on the Atlas, or read its card.'}</p>
      {/* Never the artist site's Atlas page from here: before registration
          opens it only points back to this site, and the two made a circle. */}
      <a className="btn btn-primary mt-7" href={piece ? artDesignHref(piece.id, piece.cardNumber) : `${ART_ORIGIN}/creations`}>
        See the artwork
      </a>
      <nav aria-label="Ways onward" className="mt-8 border-t border-line">
        <Link className={onward} to={piece ? `/atlas?piece=${encodeURIComponent(piece.id)}` : '/atlas'}>{piece ? 'See where it rests on the Atlas' : 'See the Atlas'}<span aria-hidden="true">→</span></Link>
        <Link className={onward} to={piece?.cardNumber ? `/universal-language/${piece.cardNumber}` : '/universal-language'}>{piece?.cardNumber ? 'Read its Oracle card' : 'Open the deck'}<span aria-hidden="true">→</span></Link>
      </nav>
    </div>
  </section>;
}
