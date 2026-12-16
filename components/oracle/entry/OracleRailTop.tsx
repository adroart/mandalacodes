/* The oracle rail-top: the identity ladder.
   Four states, all account-aware, composed here (not in the generated host) so
   it can use the real profile + account hooks and the live sign-in modal.

     1. Guest, no codes  -> "Enter your birth time" button that expands the
        birth date/time/place form inline. (Rung 1: Light.)
     2. Codes lit, not signed in -> illuminated confirmation with the bright
        profile link, plus a quiet "keep my reading" that opens sign-in.
        (Rung 2+3: Keep — the account is born here.)
     3. Signed in -> a "welcome back" with the bright profile link, plus the
        account switcher above it. (Rung 4: signed-in is special.)
     4. The switcher: Google-style faces. Tap a face to switch accounts (sign
        out then in), "Add" opens sign-in for another person. Shown whenever a
        birth moment exists, so partners on one phone can swap.

   Once a birth moment exists, states 2 and 3 open with the birthday guide:
   the cards lit on the deck, by name, in the deck's own three inks. It is the
   deck's explanation, kept in the column so nothing is laid over the grid. */
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BirthTimeModal from '../BirthTimeModal';
import SignInModal from '../../account/SignInModal';
import type { ProfileInputs } from '../../../lib/profile/storage';
import type { ProfileSequence } from '../../../lib/astrology/types';
import HexagramGlyph from '../HexagramGlyph';

/** One family of the birthday chart and the cards it lit, in chart order. */
export interface BirthFamily {
  sequence: ProfileSequence;
  /** The family in plain words ("How you love"). */
  title: string;
  /** Its Gene Keys name, as on the chart ("Venus"). */
  tag: string;
  cards: { key: string; label: string; number: number; name: string }[];
}

interface OracleRailTopProps {
  /** Whether the visitor's codes are lit (a birth moment is present). */
  hasCodes: boolean;
  /** Whether a real account session is active. */
  isSignedIn: boolean;
  /** Whether accounts are configured at all (launch flag / auth available). */
  accountsAvailable: boolean;
  /** The signed-in person's display name or email, for the welcome + switcher. */
  displayName: string | null;
  /** Prefill for the birth form (their saved inputs, if any). */
  initialInputs: ProfileInputs | null;
  /** Sign the current session out (used by the switcher to swap accounts). */
  onSignOut: () => void;
  /** The visitor's birthday cards by family; empty until a birth moment exists. */
  birthFamilies?: BirthFamily[];
  /** Point the deck at these cards (null lets go). */
  onPoint?: (cards: number[] | null) => void;
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

/* The birthday cards by name. Each line opens its card, exactly as its cell
   does; resting on a line, or on a family's heading, shows where it sits. */
const BirthdayGuide: React.FC<{
  families: BirthFamily[];
  onPoint?: (cards: number[] | null) => void;
  greeting?: string;
}> = ({ families, onPoint, greeting }) => {
  const count = new Set(families.flatMap((f) => f.cards.map((c) => c.number))).size;
  const release = () => onPoint?.(null);
  return (
    <div data-oe="birthguide">
      <h2>{greeting ?? 'Your birthday on the sixty-four'}</h2>
      <p data-oe="birthlead">
        Your birth time lights {NUMBER_WORDS[count] ?? count} of the sixty-four cards. Each keeps its
        colour and its word in the deck.
      </p>
      {families.map((family) => (
        <section key={family.sequence} data-oe="birthfamily" style={{ '--oe-family': `var(--seq-${family.sequence})` } as React.CSSProperties}>
          <h3
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') onPoint?.(family.cards.map((c) => c.number)); }}
            onPointerLeave={release}
          >
            {family.title}
            <span>{family.tag}</span>
          </h3>
          <ul data-oe="birthrows">
            {family.cards.map((card) => (
              <li key={card.key}>
                <Link
                  to={`/universal-language/${card.number}`}
                  state={{ entrance: true }}
                  data-oe="birthrow"
                  data-oe-card={card.number}
                  onPointerEnter={(event) => { if (event.pointerType === 'mouse') onPoint?.([card.number]); }}
                  onPointerLeave={release}
                  onFocus={() => onPoint?.([card.number])}
                  onBlur={release}
                >
                  <HexagramGlyph gate={card.number} width={18} />
                  <span>
                    <span data-oe="birthrole">{card.label}<b>{card.number}</b></span>
                    <span data-oe="birthname">{card.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

/* The account only carries an email, so derive a friendly name from it: the
   part before the @, lightly cased ("maya.lee" -> "Maya"). */
function friendlyName(email: string | null): string | null {
  if (!email) return null;
  const local = email.split('@')[0]?.split(/[._-]/)[0] ?? '';
  if (!local) return null;
  return local.charAt(0).toUpperCase() + local.slice(1);
}


const OracleRailTop: React.FC<OracleRailTopProps> = ({
  hasCodes,
  isSignedIn,
  accountsAvailable,
  displayName,
  initialInputs,
  onSignOut,
  birthFamilies = [],
  onPoint,
}) => {
  const navigate = useNavigate();
  const [formOpen, setFormOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const name = friendlyName(displayName);

  // A single quiet account line, folded INTO the card under a hairline. Signed
  // in: "Reading as <name>" with one Switch action (single-session auth, so
  // switch = sign out then sign in as the other). No separate box, no pills.
  const accountLine = accountsAvailable && hasCodes && isSignedIn && (
    <div style={accountRowStyle}>
      <span style={readingAsStyle}>
        Reading as <b style={{ color: 'var(--ink,#262321)', fontWeight: 600 }}>{name || 'you'}</b>
      </span>
      <button type="button" onClick={() => onSignOut()} style={accountActionStyle}>
        Switch
      </button>
    </div>
  );

  // Rung 4: signed in — welcome, profile link, then the one account line below.
  if (hasCodes && isSignedIn) {
    return (
      <div data-oe="railinvite" style={litCardStyle}>
        <BirthdayGuide families={birthFamilies} onPoint={onPoint} greeting={name ? `Welcome back, ${name}` : undefined} />
        <div data-oe="birthlinks">
          <Link to="/profile">Your profile, pieces &amp; grid →</Link>
          <Link to="/atlas?yours=1">Your cards as artworks →</Link>
        </div>
        {accountLine}
      </div>
    );
  }

  // Rung 2+3: codes lit, no account — confirmation + bright link, then the
  // collapsed save pitch. Sign-in lives in that pitch; no separate switcher.
  if (hasCodes) {
    return (
      <>
        <div data-oe="railinvite" style={litCardStyle}>
          <BirthdayGuide families={birthFamilies} onPoint={onPoint} />
          <div data-oe="birthlinks">
            <Link to="/profile">Your birthday chart →</Link>
            <Link to="/atlas?yours=1">Your cards as artworks →</Link>
            {accountsAvailable && (
              // The click already says "yes, keep it": go straight to the modal,
              // which carries the why. No intermediate expand-the-pitch step.
              <button type="button" onClick={() => setSignInOpen(true)}>
                Save your reading →
              </button>
            )}
          </div>
        </div>
        {signInOpen && <SignInModal context="reading" onClose={() => setSignInOpen(false)} onSignedIn={() => setSignInOpen(false)} />}
      </>
    );
  }

  // Rung 1: guest, no codes — the birth-time button opens the popup. On save,
  // the second screen offers to keep it (the Welcome sign-in).
  return (
    <>
      {/* An outlined button of its own, so it reads as something to press;
          the line beneath says what it gives. */}
      <div data-oe="railinvite">
        <button type="button" data-oe="birthbtn" onClick={() => setFormOpen(true)}>
          Enter your birth time
        </button>
        <p data-oe="birthsub">See which cards are most relevant to you, lit throughout the oracle.</p>
      </div>

      {formOpen && (
        <BirthTimeModal
          initial={initialInputs}
          onClose={() => setFormOpen(false)}
          onSeeChart={() => { setFormOpen(false); navigate('/profile'); }}
          onSave={accountsAvailable ? () => { setFormOpen(false); setSignInOpen(true); } : undefined}
        />
      )}

      {signInOpen && (
        <SignInModal context="reading" onClose={() => setSignInOpen(false)} onSignedIn={() => setSignInOpen(false)} />
      )}
    </>
  );
};

/* ── shared inline styles ── */
const litCardStyle: React.CSSProperties = {
  background: 'var(--bg2,#fff)',
  border: '1px solid var(--line2,#d2c7b4)',
  borderRadius: '12px',
  padding: '20px 18px 14px',
};
// The single in-card account line: name on the left, one action on the right,
// divided from the card above by a hairline.
const accountRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  marginTop: '14px',
  paddingTop: '12px',
  borderTop: '1px solid var(--line,#e3ddd1)',
};
const readingAsStyle: React.CSSProperties = {
  fontFamily: 'var(--font-ui)',
  fontSize: '12px',
  color: 'var(--ink3,#8a7a5e)',
};
const accountActionStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '.1em',
  textTransform: 'uppercase',
  color: 'var(--accent,#8a744e)',
};

export default OracleRailTop;
