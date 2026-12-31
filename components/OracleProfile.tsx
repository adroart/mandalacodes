import React, { useState } from 'react';
import { LAUNCH_FLAGS } from '../launchFlags';
import { Link, useSearchParams } from 'react-router-dom';
import { useProfile } from '../lib/profile/context';
import ProfileForm from './oracle/ProfileForm';
import ProfileGraph from './oracle/ProfileGraph';
import TodayEnergyPanel from './oracle/TodayEnergyPanel';
import YearEnergyPanel from './oracle/YearEnergyPanel';
import YourChannels from './account/YourChannels';
import { encodeSharedProfile } from '../lib/profile/share';
import { useMetaTags } from '../hooks/useMetaTags';

/**
 * /profile
 *
 * Renders the birth-data form when no profile is saved; the graph + summary
 * when one is. Local-first: works without signing in. Sync to D1 happens
 * silently when accounts are configured AND the user is signed in.
 */
const OracleProfile: React.FC = () => {
  const { profile, syncError, retrySync } = useProfile();
  const [editing, setEditing] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'copied'>('idle');

  const shareProfile = async () => {
    if (!profile) return;
    const token = encodeSharedProfile(profile.computed, profile.inputs.place.label);
    const url = `${import.meta.env.VITE_ORACLE_APP === 'true' ? 'https://mandalacodes.com' : window.location.origin}/profile/shared/${token}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My Hologenetic Profile', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareState('copied');
      window.setTimeout(() => setShareState('idle'), 2400);
    } catch {
      // User dismissed the share sheet, or clipboard denied; leave state idle.
    }
  };

  useMetaTags({
    title: 'Your Hologenetic Profile · Universal Language',
    description:
      'Enter your birth data once and your eleven positions follow you through every Universal Language reading.',
  });

  const showForm = editing || !profile;
  // Arriving from a card's "For me" keeps the way back to that card in view.
  const [search] = useSearchParams();
  const fromParam = Number(search.get('from'));
  const fromCard = Number.isInteger(fromParam) && fromParam >= 1 && fromParam <= 64 ? fromParam : null;

  return (
    // The form is one column, so the page centres to the column until there is a chart to spread out.
    <div className="min-h-screen pb-24 px-6 mx-auto pt-[calc(var(--nav-height)+3rem)] sm:pt-[calc(var(--nav-height)+4rem)]" style={{ maxWidth: showForm ? '760px' : '1560px' }}>
      {fromCard && (
        <Link to={`/universal-language/${fromCard}`} className="btn btn-quiet -ml-1 mb-6">← Back to card {fromCard}</Link>
      )}
      <header className="mb-10">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 24px' }}>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.75rem, 6.5vw, 2.25rem)',
              lineHeight: 1.1,
              color: 'var(--color-wood-900)',
              margin: 0,
            }}
          >
            Your Hologenetic Profile
          </h1>
          {!showForm && (
            <div style={{ display: 'flex', gap: 18, alignItems: 'baseline', flexShrink: 0 }}>
              <button
                type="button"
                onClick={shareProfile}
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-label)',
                  letterSpacing: '0.22em',
                  textTransform: 'uppercase',
                  color: shareState === 'copied' ? 'var(--color-wood-600)' : 'var(--color-bronze-600)',
                  background: 'transparent',
                  border: 0,
                  cursor: 'pointer',
                  padding: 4,
                  whiteSpace: 'nowrap',
                }}
              >
                {shareState === 'copied' ? 'Link copied' : 'Share'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                style={{
                  fontFamily: 'var(--font-ui)',
                  fontSize: 'var(--text-label)',
                  letterSpacing: '0.22em',
                  textTransform: 'uppercase',
                  color: 'var(--color-bronze-600)',
                  background: 'transparent',
                  border: 0,
                  cursor: 'pointer',
                  padding: 4,
                }}
              >
                Edit
              </button>
            </div>
          )}
        </div>
        {!showForm && (
          <div
            style={{
              fontFamily: 'var(--font-reading)',
              fontSize: 15,
              color: 'var(--color-wood-700)',
              marginTop: 8,
            }}
          >
            {profile!.inputs.date} at {profile!.inputs.time} ·{' '}
            <Link
              to="/atlas?piece=__birth-place__"
              style={{ color: 'var(--color-bronze-600)', textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              {profile!.inputs.place.label} · on the{' '}
              <span style={{ whiteSpace: 'nowrap' }}>Atlas →</span>
            </Link>
            <Link
              to="/atlas?yours=1"
              style={{ display: 'block', marginTop: 'var(--space-1)', color: 'var(--color-bronze-600)', textDecoration: 'none' }}
            >
              Your codes as artworks on the Atlas →
            </Link>
          </div>
        )}
        <p
          data-profile-introduction
          style={{
            fontFamily: 'var(--font-reading)',
            fontSize: 17,
            color: 'var(--color-wood-700)',
            marginTop: 10,
            lineHeight: 1.35,
          }}
        >
          This chart connects the elements of your life to the 64 codes, helping
          you understand their influences more deeply.{' '}
          <a
            href="https://genekeys.com/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--color-bronze-600)', textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            Explore the Gene Keys system to learn more&nbsp;→
          </a>
        </p>
      </header>

      {syncError && (
        <div role="alert" style={{ fontFamily: 'var(--font-ui)', fontSize: 12, color: 'var(--color-danger-text)', marginBottom: 24 }}>
          {syncError}
          <button
              type="button"
              onClick={retrySync}
              style={{ marginLeft: 12, color: 'inherit', textDecoration: 'underline', background: 'none', border: 0, cursor: 'pointer' }}
            >
              Try sync again
          </button>
        </div>
      )}

      {showForm ? (
        <ProfileForm
          initial={profile?.inputs ?? null}
          onSaved={() => setEditing(false)}
        />
      ) : (
        <>
          <ProfileGraph profile={profile!.computed} />
          <YourChannels profile={profile!.computed} />
        </>
      )}

      {/* The sky right now: today's Sun-transit gate and the year's keynote.
          Rendered in both branches; the panels need no profile. */}
      <section aria-label="The sky right now" style={{ marginTop: 48 }}>
        <p
          style={{
            fontFamily: 'var(--font-brand)',
            fontSize: 'var(--text-label)',
            letterSpacing: '0.32em',
            textTransform: 'uppercase',
            color: 'var(--color-bronze-600)',
            marginBottom: 14,
          }}
        >
          The sky right now
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <TodayEnergyPanel />
          <YearEnergyPanel system="I Ching" />
          <YearEnergyPanel system="Human Design" />
        </div>
      </section>

      <footer
        style={{
          marginTop: 64,
          paddingTop: 24,
          borderTop: '1px solid color-mix(in oklab, var(--color-wood-600) 12%, transparent)',
          fontFamily: 'var(--font-reading)',
          fontSize: 'var(--text-label)',
          color: 'var(--color-wood-600)',
          letterSpacing: '0.04em',
          lineHeight: 1.6,
        }}
      >
        <p>
          The Hologenetic Profile structure follows the Gene Keys synthesis by
          Richard Rudd. Artwork and interpretation by Adrian Rasmussen.
        </p>
        <p style={{ marginTop: 8 }}>
          Your birth data is stored on this device only.{LAUNCH_FLAGS.accounts && ' When you sign in, it syncs to your account so it follows you across browsers.'}
        </p>
        <p style={{ marginTop: 8 }}>
          Place data from{' '}
          <a
            href="https://www.geonames.org"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--color-bronze-600)', textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            GeoNames
          </a>
          , licensed under CC BY 4.0.
        </p>
      </footer>
    </div>
  );
};

export default OracleProfile;
