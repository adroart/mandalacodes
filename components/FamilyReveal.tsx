import React from 'react';
import { Link } from 'react-router-dom';

/* The Family page. Reached from the "Family" slot on the reading's bottom bar.
   This is the one page whose whole job is to explain what Mandala Codes IS to
   a visitor who arrived thinking it is only a free oracle: a circle of
   resonance, one language across many lineages, real art living in the world.

   It stands on the same page as About and the rest of the site (one shell, one
   set of type roles). It used to carry a stylesheet of its own, with its links
   in twelve pixel grey capitals. The words are Adrian's to edit. */

const DOOR = 'flex min-h-14 items-center justify-between gap-4 border-b border-line py-3 font-reading text-body text-ink no-underline transition-colors hover:text-link';

const FamilyReveal: React.FC = () => (
  <article className="min-h-screen bg-page-paper text-ink">
    <div className="mx-auto max-w-2xl px-5 pb-20 pt-[calc(var(--nav-height)+3rem)] sm:px-7 sm:pt-[calc(var(--nav-height)+4rem)]">
      <p className="mb-4 font-label text-label uppercase tracking-[0.2em] text-accent">One movement · Many lineages</p>
      <h1 className="font-display text-page-title font-medium leading-[1.05] text-ink">The Family</h1>

      <div className="mt-8 space-y-5 font-reading text-body leading-[1.65] text-ink-soft sm:text-[20px]">
        <p>
          Every code in this oracle is a doorway other people have walked
          through before you. Some drew it on an ordinary morning. Some carry
          it as the shape of a whole life. You are not reading alone.
        </p>
        <p>
          Mandala Codes is a circle of resonance. One universal language,
          spoken through many traditions and many people at once. When a life
          anchors to a code, a light appears in the world, and the family
          grows by one.
        </p>
        <p>
          We share dreams here, not opinions. The wisdom stays free. The art
          is real, made by hand, and it lives in homes and hands across the
          earth.
        </p>
      </div>

      <nav aria-label="Ways in" className="mt-10 border-t border-line">
        <Link className={DOOR} to="/atlas">See where we are in the world<span aria-hidden="true">→</span></Link>
        <Link className={DOOR} to="/profile">Find your codes<span aria-hidden="true">→</span></Link>
        <Link className={DOOR} to="/universal-language">Return to the 64<span aria-hidden="true">→</span></Link>
      </nav>
    </div>
  </article>
);

export default FamilyReveal;
