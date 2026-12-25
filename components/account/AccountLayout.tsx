import React, { useEffect, useState } from 'react';
import { Link, useLocation, Navigate } from 'react-router-dom';
import { useAccount } from '../../lib/account/useAccount';
import { LAUNCH_FLAGS } from '../../launchFlags';
import SignInPanel from './SignInPanel';

interface AccountLayoutProps {
  title: string;
  children: React.ReactNode;
}

const NAV: Array<{ to: string; label: string }> = [
  { to: '/account', label: 'Overview' },
  { to: '/profile', label: 'Your chart' },
  { to: '/account/pieces', label: 'Your pieces' },
  { to: '/account/collections', label: 'Collections' },
];

// The whole features that live behind the account, shown as real links on the
// signed-out page so a visitor can step into any of them (each handles its own
// sign-in where it needs one; the chart works without an account at all).
const SIGNED_OUT_FEATURES: Array<{
  to: string; kicker: string; title: string; body: string;
}> = [
  {
    to: '/profile',
    kicker: 'Your chart',
    title: 'Your Hologenetic Profile',
    body: 'Eleven positions, drawn from your birth data, that follow you through every reading.',
  },
  {
    to: '/account/pieces',
    kicker: 'Your pieces',
    title: 'The artwork you hold',
    body: 'If you own a piece, see where it rests and the dream it carries.',
  },
  {
    to: '/account/collections',
    kicker: 'Collections',
    title: 'Saved cards',
    body: 'Gather cards into named groupings you can return to.',
  },
];

const ACCOUNT_HOME = {
  to: '/account',
  kicker: 'Overview',
  title: 'Your account',
  body: 'Everything that is yours here, in one place.',
};

/**
 * Shared chrome for every /account/* page. Redirects guests to home when
 * accounts are unavailable (auth not configured or flag off); shows a
 * brief sign-in prompt when signed out but configured.
 */
const AccountLayout: React.FC<AccountLayoutProps> = ({ title, children }) => {
  const location = useLocation();
  const { available, isLoaded, isSignedIn } = useAccount();

  // If the session never answers, say so instead of showing nothing forever.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (isLoaded) { setSlow(false); return undefined; }
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, [isLoaded]);

  if (!available && !LAUNCH_FLAGS.accounts) {
    return <Navigate to="/" replace />;
  }

  if (!isLoaded) {
    if (!slow) return <div className="min-h-screen" aria-hidden="true" />;
    return (
      <div className="min-h-screen pt-32 px-6 max-w-xl mx-auto">
        <p className="font-reading text-lg text-ink-soft" role="status">
          This is taking longer than it should.{' '}
          <button type="button" className="text-accent underline" onClick={() => window.location.reload()}>Try again</button>
        </p>
      </div>
    );
  }

  // Signed out: a whole page. The sign-in is a full-width horizontal band right
  // at the top under a compact heading, so login is the immediate hero and uses
  // the page width instead of a narrow tower. The three features sit below it,
  // each a large full-width editorial link.
  if (!isSignedIn) {
    /* Someone who tapped "Your pieces" gets a page about their pieces. All of
       these addresses used to show the same "Your account" words, so the tap
       looked like it had done nothing. */
    const here = SIGNED_OUT_FEATURES.find((f) => f.to !== '/profile' && location.pathname.startsWith(f.to));
    const others = here
      ? [ACCOUNT_HOME, ...SIGNED_OUT_FEATURES.filter((f) => f !== here)]
      : SIGNED_OUT_FEATURES;
    return (
      <div className="min-h-screen pt-24 pb-28 px-6 md:px-10 max-w-6xl mx-auto">
        <header className="mb-8 md:mb-10 max-w-3xl">
          <p className="font-label text-label uppercase tracking-[0.32em] text-accent mb-4">
            {here ? <Link to="/account" className="inline-flex min-h-11 items-center text-accent hover:text-link">← Your account</Link> : 'Mandala Codes'}
          </p>
          <h1 className="font-display text-4xl md:text-5xl leading-[1.05] text-ink">
            {here ? title : 'Your account'}
          </h1>
          <p className="font-reading text-xl md:text-2xl leading-relaxed text-ink-soft mt-4">
            {here ? `${here.body} Sign in to see yours.` : 'One place that holds everything that is yours here.'}
          </p>
        </header>

        {/* The sign-in band, spanning the full width. */}
        <div className="mb-14 md:mb-16">
          <SignInPanel bare horizontal />
        </div>

        {/* The features as large full-width link rows. */}
        <div className="divide-y divide-wood-200/70 border-y border-line/70">
          {others.map((f) => (
            <Link
              key={f.to}
              to={f.to}
              className="group flex items-baseline gap-5 py-7 transition-colors"
            >
              <div className="flex-1">
                <div className="font-label text-label uppercase tracking-[0.3em] text-accent mb-2.5">
                  {f.kicker}
                </div>
                <div className="font-display text-2xl md:text-3xl leading-tight text-ink mb-2 transition-colors group-hover:text-link">
                  {f.title}
                </div>
                <p className="font-reading text-[17px] leading-relaxed text-ink-muted max-w-[52ch]">
                  {f.body}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="font-reading text-2xl text-accent transition-all duration-300 ease-out group-hover:text-accent group-hover:translate-x-1 self-center"
              >
                &rarr;
              </span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-24 px-6 max-w-5xl mx-auto">
      <header className="mb-10">
        <h1 className="font-display text-3xl text-ink">{title}</h1>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[180px_minmax(0,1fr)] gap-10">
        <nav aria-label="Account">
          <ul className="flex flex-wrap gap-x-6 border-b border-line md:block md:space-y-2 md:border-0">
            {NAV.map((item) => {
              const active =
                item.to === '/account'
                  ? location.pathname === '/account'
                  : location.pathname.startsWith(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={[
                      'block font-label text-label uppercase tracking-[0.12em] py-3 md:tracking-[0.22em] md:py-2 transition-colors',
                      active ? 'text-accent' : 'text-ink-soft hover:text-accent',
                    ].join(' ')}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <section>{children}</section>
      </div>
    </div>
  );
};

export default AccountLayout;
