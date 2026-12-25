import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { ProfileInputs } from '../../lib/profile/storage';
import ProfileForm from './ProfileForm';
import SignInPanel from '../account/SignInPanel';
import DialogClose from '../shared/DialogClose';
import { useAccount } from '../../lib/account/useAccount';

/**
 * The birth-time entry popup. A warm, on-theme modal (same chrome as the
 * Welcome sign-in) wrapping the birth-date / time / place form. Used in both
 * places that ask for a birth moment: the reading's in-your-chart line and the
 * oracle index rail-top. The chart computes locally on save; no account needed.
 *
 * Two steps:
 *   form    → a "New here | Sign in" switch at the top (when accounts are on),
 *             then either the birth-date / time / place form or the sign-in
 *             form, in the same card. Someone with an account sees where to
 *             sign in before anything else (Adrian, 2026-11-23, direction B).
 *   confirm → after the chart is computed, a confirmation offering three ways
 *             on: see the whole chart, go back to the card, or save by creating
 *             an account. The callers wire what each action does.
 *
 * `showCardOption` controls whether "back to this card" is offered (true on a
 * card, false on the index where there is no single card).
 */
const C = {
  surface: 'var(--color-wood-50)',
  field: 'var(--color-paper-100)',
  ink: 'var(--color-wood-900)',
  sub: 'var(--color-wood-700)',
  bronze: 'var(--color-bronze-700)',
  onBronze: 'var(--color-paper-50)',
  fieldBorder: 'var(--color-wood-300)',
  line: 'var(--color-wood-200)',
  glow: 'color-mix(in oklab, var(--color-bronze-500) 18%, transparent)',
};

const BirthTimeModal: React.FC<{
  initial?: ProfileInputs | null;
  /** Offer "back to this card" on the confirmation (true on a card surface). */
  showCardOption?: boolean;
  onClose: () => void;
  /** Confirmation: go to the full Hologenetic chart. */
  onSeeChart?: () => void;
  /** Confirmation: keep reading this card (just close). */
  onBackToCard?: () => void;
  /** Confirmation: save by creating an account (opens the Welcome sign-in). */
  onSave?: () => void;
}> = ({
  initial,
  showCardOption = false,
  onClose,
  onSeeChart,
  onBackToCard,
  onSave,
}) => {
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [tab, setTab] = useState<'new' | 'signin'>('new');
  const { available: canSignIn } = useAccount();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const ring = (
    <div className="oracle-birth-ring" style={{
      width: 54, height: 54, margin: '0 auto 16px', borderRadius: '50%',
      border: `1.5px solid ${C.bronze}`, display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: C.glow,
    }}>
      <span style={{ width: 18, height: 18, borderRadius: '50%', border: `1.5px solid ${C.bronze}` }} />
    </div>
  );
  const brand = (
    <p className="oracle-birth-brand" style={{
      fontFamily: 'var(--font-ui)', fontSize: 'var(--text-label)', fontWeight: 700,
      letterSpacing: '0.24em', textTransform: 'uppercase', color: C.bronze, margin: '0 0 10px',
    }}>
      Mandala Codes
    </p>
  );

  const pillPrimary: React.CSSProperties = {
    width: '100%', cursor: 'pointer', background: C.bronze, color: C.onBronze, border: 'none',
    borderRadius: 12, padding: 14, marginBottom: 10,
    fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 700,
    letterSpacing: '0.12em', textTransform: 'uppercase',
  };
  const pillGhost: React.CSSProperties = {
    width: '100%', cursor: 'pointer', background: C.surface, color: C.ink,
    border: `1px solid ${C.fieldBorder}`, borderRadius: 12, padding: 13, marginBottom: 10,
    fontFamily: 'var(--font-ui)', fontSize: 17, fontWeight: 500,
  };

  return createPortal(
    <div
      className="oracle-birth-backdrop"
      style={{
        position: 'fixed', inset: 0, zIndex: 100, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 24,
        background: 'rgba(38,35,33,0.45)', backdropFilter: 'blur(3px)',
      }}
      onClick={onClose}
    >
      <div
        className="oracle-birth-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Your birth time"
        style={{
          width: '100%', maxWidth: 420, maxHeight: '92vh', overflowY: 'auto',
          background: C.surface, borderRadius: 20,
          boxShadow: '0 24px 60px -20px rgba(0,0,0,0.45)',
          padding: '28px 26px', color: C.ink, textAlign: 'center',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {import.meta.env.VITE_ORACLE_APP === 'true'
          ? <button type="button" className="oracle-birth-close" aria-label="Close birth time" onClick={onClose}><X size={20} aria-hidden="true" /></button>
          : <DialogClose label="Close birth time" onClose={onClose} />}
        {step === 'form' && (
          <>
            {canSignIn && (
              <div className="birth-card__switch" role="tablist" aria-label="New here or sign in">
                <button type="button" role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')}>New here</button>
                <button type="button" role="tab" aria-selected={tab === 'signin'} onClick={() => setTab('signin')}>Sign in</button>
              </div>
            )}
            {tab === 'new' || !canSignIn ? (
              <>
                <h2 className="birth-card__title">When were you born?</h2>
                <div style={{ textAlign: 'left' }}>
                  <ProfileForm compact initial={initial} onSaved={() => setStep('confirm')} />
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'left' }}>
                <SignInPanel bare untitled onSignedIn={onClose} />
              </div>
            )}
            <style>{`
              .birth-card__switch { display: flex; gap: var(--space-1); padding: var(--space-1); margin: 0 0 var(--space-5); border-radius: var(--space-3); background: color-mix(in oklab, var(--color-wood-900) 8%, transparent); }
              .birth-card__switch button { flex: 1; min-height: var(--space-7); border: 0; border-radius: var(--space-2); background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-lg); color: var(--color-wood-900); }
              .birth-card__switch button[aria-selected='true'] { background: var(--color-bronze-700); color: var(--color-paper-50); font-weight: 600; }
              .birth-card__title { font-family: var(--font-display); font-weight: 500; font-size: var(--text-4xl); line-height: 1.05; color: var(--color-wood-900); margin: 0 0 var(--space-5); }
              .oracle-birth-panel .profile-form { gap: var(--space-4); max-width: none; }
              .oracle-birth-panel .profile-form .field { min-height: var(--space-7); font-size: var(--text-xl); }
              .oracle-birth-panel .profile-form__submit { min-height: var(--space-7); font-size: var(--text-base); margin-top: var(--space-1); }
            `}</style>
          </>
        )}

        {step === 'confirm' && (
          <>
            {ring}
            {brand}
            <h2 style={{
              fontFamily: 'var(--font-display)', fontWeight: 500, fontSize: 28,
              lineHeight: 1.05, color: C.ink, margin: '0 0 6px',
            }}>
              Your chart is lit
            </h2>
            <p style={{
              fontFamily: 'var(--font-reading)', letterSpacing: '0.015em', fontSize: 17,
              color: C.sub, lineHeight: 1.35, margin: '0 0 22px',
            }}>
              Your placement now glows across all sixty-four. Where to next?
            </p>

            <button type="button" style={pillPrimary} onClick={() => { onSeeChart?.(); }}>
              See your whole chart
            </button>
            {showCardOption && onBackToCard && (
              <button type="button" style={pillGhost} onClick={() => { onBackToCard(); }}>
                Back to this card
              </button>
            )}
            {onSave && (
              <button type="button" style={pillGhost} onClick={() => { onSave(); }}>
                Save it to your account
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default BirthTimeModal;
