import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Artwork } from '../types';
import { img, srcset } from '../utils/media';
import { artDesignHref } from '../lib/atlas/artSite';
import { useMetaTags } from '../hooks/useMetaTags';
import { claimSeoTitle } from '../useSeoMeta';

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

/** A catalogue design is not evidence that a physical object has been issued.
    The page is the meeting point of a card and its artwork: the artwork leads,
    what it is made of and how large it is come next, the one way to see it
    in photographs is the page's main action, and the card, its place on the
    Atlas and the wall sit quietly beside it. */
export default function ArtworkDesignPage({ art }: { art: Artwork }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Back only when the visitor arrived from inside the site; a direct visit has nowhere to return to.
  const cameFromSite = location.key !== 'default';
  // The catalogue carries the card number in the title ("Ease in This - 9"); the page says it in words instead.
  const title = art.title.replace(/\s*-\s*\d+\s*$/, '');
  const facts = [
    art.material && ['Made of', sentence(art.material)],
    art.dimensions && ['Size', art.dimensions],
    art.year && ['Year', art.year],
  ].filter(Boolean) as [string, string][];
  useEffect(() => claimSeoTitle(), []);
  useMetaTags({
    title: `${title} · ${art.series ?? 'Artwork'}`,
    description: `${title}, a physical artwork made by hand by Adrian Rasmussen.`,
    image: art.coverImage ? `https://mandalacodes.com${img(art.coverImage, { w: 1200 })}` : undefined,
  });
  const quiet = 'flex items-center justify-between gap-4 min-h-[44px] py-3 border-b border-line text-body text-ink hover:text-link transition-colors';
  return <article className="min-h-screen bg-band text-ink px-[var(--page-gutter)] pt-[calc(var(--nav-height)+var(--space-6))] pb-24">
    <div className="max-w-5xl mx-auto">
      {cameFromSite && <button type="button" className="btn btn-quiet -ml-1 mb-4" onClick={() => navigate(-1)}>← Back</button>}
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-12 md:items-start">
        <img className="w-full aspect-square object-cover bg-card" src={img(art.coverImage, { w: 1100 })} srcSet={srcset(art.coverImage, [400, 640, 800, 1100])} sizes="(min-width: 768px) 500px, 92vw" alt={title} width={1100} height={1100} />
        <div>
          <p className="font-label text-label uppercase tracking-[var(--tracking-caps)] text-ink-muted">{art.series}{art.cardNumber ? ` · Card ${art.cardNumber}` : ''}</p>
          <h1 className="font-display text-page-title leading-tight mt-2">{title}</h1>
          <p className="font-reading text-body leading-relaxed text-ink-soft mt-4">A physical artwork, made by hand by Adrian Rasmussen.</p>
          {facts.length > 0 && <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 font-reading text-body">
            {facts.map(([name, value]) => <React.Fragment key={name}><dt className="text-ink-muted">{name}</dt><dd className="m-0 text-ink">{value}</dd></React.Fragment>)}
          </dl>}
          <a className="btn btn-primary btn-block mt-6" href={artDesignHref(art.id, art.cardNumber)}>See the artwork</a>
          <p className="mt-2 text-center font-reading text-caption text-ink-muted">Photographs of it, on the artist's site</p>
          {/* The ways onward from a piece, one line each: its card, its place on
              the globe, and the words people leave in it. */}
          <nav aria-label="This piece" className="mt-6 border-t border-line">
            {art.cardNumber && <Link className={quiet} to={`/universal-language/${art.cardNumber}`}>Read its Oracle card<span aria-hidden="true">→</span></Link>}
            <Link className={quiet} to={`/atlas?piece=${encodeURIComponent(art.id)}`}>See where it rests on the Atlas<span aria-hidden="true">→</span></Link>
            <Link className={quiet} to={`/wall/${encodeURIComponent(art.id)}`}>Leave your words in this piece<span aria-hidden="true">→</span></Link>
          </nav>
        </div>
      </div>
    </div>
  </article>;
}
