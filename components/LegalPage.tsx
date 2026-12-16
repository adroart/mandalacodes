import React from 'react';
import { Link } from 'react-router-dom';
import { SITE } from '../constants';

/** The one address people write to for access, deletion or questions. */
export const CONTACT_EMAIL = SITE.email;

export interface LegalSection {
  id: string;
  heading: string;
  body: React.ReactNode[];
}

interface LegalPageProps {
  kicker: string;
  title: string;
  intro: string;
  sections: LegalSection[];
  other: { to: string; label: string };
}

const LegalPage: React.FC<LegalPageProps> = ({ kicker, title, intro, sections, other }) => (
  <article className="min-h-screen bg-page-paper text-ink">
    <div className="mx-auto max-w-3xl px-5 pb-20 pt-[calc(var(--nav-height)+3rem)] sm:px-8 sm:pt-[calc(var(--nav-height)+4rem)]">
      <header>
        <p className="mb-5 font-label text-label font-semibold uppercase tracking-[0.12em] text-link">{kicker}</p>
        <h1 className="font-display text-[clamp(2.4rem,6vw,4rem)] leading-[1] tracking-[-0.025em]">{title}</h1>
        <p className="mt-6 font-reading text-card-title leading-[1.55] text-wood-800">{intro}</p>
        <p className="mt-4 font-reading text-body text-ink-muted">Last updated December 2026</p>
      </header>

      {sections.map((s) => (
        <section key={s.id} aria-labelledby={s.id} className="mt-10 border-t border-line pt-8">
          <h2 id={s.id} className="font-display text-[26px] leading-tight sm:text-section-heading">{s.heading}</h2>
          <div className="mt-4 space-y-4 font-reading text-body leading-[1.65] text-wood-800">
            {s.body.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </section>
      ))}

      <p className="mt-12 border-t border-line pt-6 font-reading text-body text-ink-muted">
        Questions, access or deletion: <a className="text-link underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        {' · '}
        <Link className="text-link underline underline-offset-4" to={other.to}>{other.label}</Link>
      </p>
    </div>
  </article>
);

export default LegalPage;
