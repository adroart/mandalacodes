import React from 'react';
import { Link } from 'react-router-dom';
import type { Artwork } from '../types';
import { img } from '../utils/media';
import { artDesignHref } from '../lib/atlas/artSite';

/** A catalogue design is not evidence that a physical object has been issued. */
export default function ArtworkDesignPage({ art }: { art: Artwork }) {
  return <article className="min-h-screen bg-band text-ink px-6 pt-[calc(var(--nav-height)+2rem)] pb-24">
    <div className="max-w-2xl mx-auto">
      <Link className="inline-block min-h-[44px] underline" to={art.cardNumber ? `/universal-language/${art.cardNumber}` : '/universal-language'}>Return to the reading</Link>
      <p className="font-label text-xs uppercase tracking-widest mt-5">{art.series} · {art.id} · Artwork design</p>
      <h1 className="font-display text-4xl sm:text-5xl mt-4">{art.title}</h1>
      <img className="w-full max-w-md mx-auto my-8" src={img(art.coverImage, { w: 900 })} alt={art.title} />
      <p className="font-reading text-lg leading-relaxed">Made by hand by Adrian Rasmussen. This page describes the artwork design. A registered physical piece has its own public code and Piece Record.</p>
      {/* The ways onward from a piece, one line each: its card, its place on
          the globe, the sculpture itself, and the words people leave in it. */}
      <nav aria-label="This piece" className="mt-6 border-t border-line">
        {art.cardNumber && <Link className="block py-4 border-b border-line text-link underline" to={`/universal-language/${art.cardNumber}`}>Read its Oracle card, code {art.cardNumber}</Link>}
        <Link className="block py-4 border-b border-line text-link underline" to={`/atlas?piece=${encodeURIComponent(art.id)}`}>See where it rests on the Atlas</Link>
        <a className="block py-4 border-b border-line text-link underline" href={artDesignHref(art.id, art.cardNumber)}>View the sculpture and inquire</a>
        <Link className="block py-4 border-b border-line text-link underline" to={`/wall/${encodeURIComponent(art.id)}`}>Leave your intention in this piece</Link>
      </nav>
    </div>
  </article>;
}
