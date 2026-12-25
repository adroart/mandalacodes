import React, { useId, useState } from 'react';
import './sign-in-panel.css';
import { useSignInActions, type SignInActions } from './signInActions';

/**
 * The sign-in form, free of any modal chrome. Three ways in:
 *   - Continue with Google (shown when configured)
 *   - Email + password (create account / log in)
 *   - Email me a code instead (no password)
 *
 * Rendered inline inside the account page (the signed-out state of
 * /account) so signing in happens *within* the whole account surface, not in
 * a popup. Colors are pinned to the light paper/wood/bronze system so the
 * panel reads correctly in dark mode.
 */

// Tokens borrowed from the Oracle entry's tile grammar (rounded soft-fill
// surfaces, bronze accent, warm hairlines) so the form reads as the same
// material as the rest of the site rather than a default rectangular form.
// All resolve through the global paper/wood/bronze variables, so they invert
// in dark mode with everything else.
const C = {
  ink: 'var(--color-wood-900)',
  sub: 'var(--color-ink-muted)',
  faint: 'var(--color-wood-400)',
  bronze: 'var(--color-bronze-600)',
  accent: 'var(--color-bronze-600)',
  // Whisper-thin hairlines, no fills. Classy = restraint: fields are defined by
  // a single underline, not a boxed surface; nothing is washed.
  line: 'color-mix(in oklab, var(--color-wood-600) 26%, transparent)',
  lineStrong: 'color-mix(in oklab, var(--color-wood-700) 42%, transparent)',
  onAccent: 'var(--color-paper-50)',
};

type Mode = 'login' | 'signup' | 'code-email' | 'code-verify';

export type { SignInActions } from './signInActions';
interface SignInPanelProps {
  onSignedIn?: () => void;
  bare?: boolean;
  horizontal?: boolean;
  authActions?: SignInActions;
  /** Native browser authentication returns here; website OAuth navigates away.
   *  Defaults to what the provided actions say. */
  googleReturnsToApp?: boolean;
  /** Drop the small heading too, where the surrounding card already says "Sign in". */
  untitled?: boolean;
}


/**
 * @param bare  When true, drops the boxed card chrome (border, shadow, pinned
 *   surface) and the redundant "Mandala Codes / Sign in" header so the form
 *   sits directly on the account page as one of its sections. Used by the
 *   signed-out account page; the standalone/modal use leaves it false.
 * @param horizontal  When true, the primary (login/signup) view lays its parts
 *   out across a wide band — heading + Google on the left, a vertical rule,
 *   then the email/password fields and the Sign in pill on the right — instead
 *   of one tall column. The short code modes stay vertical. Mobile collapses
 *   back to a column automatically.
 */
const SignInPanel: React.FC<SignInPanelProps> = ({ onSignedIn, bare = false, horizontal = false, authActions: givenActions, googleReturnsToApp: givenReturnsToApp, untitled = false }) => {
  const contextActions = useSignInActions();
  const authActions = givenActions ?? contextActions;
  const googleReturnsToApp = givenReturnsToApp ?? !!authActions.googleReturnsToApp;
  const fieldId = useId();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = () => { onSignedIn?.(); };

  const doGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    let redirecting = false;
    try {
      const result = await authActions.signInWithGoogle('/account');
      if (result.error) throw result.error;
      if (googleReturnsToApp) done();
      else redirecting = true;
    } catch (cause) {
      setError(googleReturnsToApp && cause instanceof Error ? cause.message : 'Could not start Google sign-in. Try another way below.');
    } finally {
      if (!redirecting) setBusy(false);
    }
  };

  const doPassword = async () => {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      const result = mode === 'signup'
        ? await authActions.signUpWithPassword(email.trim(), password, name.trim())
        : await authActions.signInWithPassword(email.trim(), password);
      if (result.error) throw result.error;
      done();
    } catch {
      setError(mode === 'signup'
        ? 'Could not create the account. The email may already be in use, or the password is too short (8+ characters).'
        : 'Could not sign in. Check your email and password, or try another way below.');
    } finally { setBusy(false); }
  };

  const sendCode = async () => {
    if (busy || !email.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await authActions.sendSignInCode(email.trim());
      if (result.error) throw result.error;
      setMode('code-verify');
    } catch { setError('Could not send the code. Check the email and try again.'); }
    finally { setBusy(false); }
  };

  const verify = async () => {
    if (busy || code.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const result = await authActions.verifySignInCode(email.trim(), code.trim());
      if (result.error) throw result.error;
      done();
    } catch { setError('That code could not be verified. Try again, or request a new one.'); }
    finally { setBusy(false); }
  };

  const labelCls = 'block mb-1.5';
  const labelStyle: React.CSSProperties = {
    fontFamily: 'var(--font-ui)', fontSize: 'var(--text-label)', letterSpacing: 'var(--tracking-caps)',
    textTransform: 'uppercase', color: C.sub, fontWeight: 600,
  };
  // Underline-only fields: a single hairline beneath, no box, no fill, no
  // radius. The minimal, classy treatment.
  const inputStyle: React.CSSProperties = {
    width: '100%', border: 0, borderBottom: `1px solid ${C.line}`, background: 'transparent',
    borderRadius: 0, padding: '8px 1px', fontFamily: 'var(--font-ui)',
    fontSize: 19, color: C.ink, outline: 'none',
  };
  // A tight bronze bar, thin and quiet, not a slab. Small caps label.
  const primaryStyle: React.CSSProperties = {
    width: '100%', background: C.accent, color: C.onAccent, borderRadius: 0,
    fontFamily: 'var(--font-ui)', fontSize: 'var(--text-button)', letterSpacing: 'var(--tracking-caps)',
    textTransform: 'uppercase', fontWeight: 600, padding: '12px', cursor: 'pointer', border: 0,
  };
  const linkStyle: React.CSSProperties = {
    background: 'transparent', border: 0, cursor: 'pointer', color: C.sub,
    fontFamily: 'var(--font-ui)', fontSize: 'var(--text-label)', letterSpacing: 'var(--tracking-caps)',
    textTransform: 'uppercase', fontWeight: 600, padding: 'var(--space-3) 0', textAlign: 'left',
    width: 'fit-content', textDecoration: 'underline', textUnderlineOffset: 5, textDecorationThickness: 1,
    textDecorationColor: C.lineStrong,
  };
  const title =
    mode === 'signup' ? 'Create your account'
    : mode === 'code-email' ? 'Sign in with a code'
    : mode === 'code-verify' ? 'Enter your code'
    : 'Sign in';

  const subtitle =
    mode === 'signup' ? 'Save cards and keep your chart on every device.'
    : mode === 'code-email' ? 'We will email you a one-time code. No password.'
    : mode === 'code-verify' ? `We sent a code to ${email}.`
    : 'Welcome back.';

  // No card. Bare mode sits open on the page; only the non-bare (modal) use
  // keeps a light boxed surface.
  const wrapperStyle: React.CSSProperties = bare
    ? { width: '100%', maxWidth: horizontal ? '100%' : 380, color: C.ink }
    : {
        width: '100%', maxWidth: 380, color: C.ink,
        background: 'var(--color-paper-50)', border: `1px solid ${C.line}`,
        padding: 32, boxShadow: '0 20px 50px -20px rgba(0,0,0,0.16)',
      };

  return (
    <div className="sign-in-panel" style={wrapperStyle} aria-busy={busy}>
      {horizontal && (
        <style>{`
          .sip-h { display: grid; grid-template-columns: minmax(0,0.85fr) auto minmax(0,1.45fr); gap: 40px; align-items: center; }
          .sip-h__left { display: flex; flex-direction: column; justify-content: center; }
          .sip-h__right { display: flex; flex-direction: column; gap: 18px; justify-content: center; }
          .sip-h__fields { display: flex; gap: 28px; }
          .sip-h__rule { display: flex; flex-direction: column; align-items: center; gap: 9px; align-self: stretch; }
          .sip-h__rule-line { flex: 1; width: 1px; background: ${C.line}; }
          .sip-h__rule-or { font-family: var(--font-ui); font-size: var(--text-label); text-transform: uppercase; letter-spacing: var(--tracking-caps); color: ${C.sub}; }
          @media (max-width: 760px) {
            .sip-h { grid-template-columns: 1fr; gap: 22px; }
            .sip-h__rule { flex-direction: row; }
            .sip-h__rule-line { width: auto; height: 1px; }
            .sip-h__fields { flex-direction: column; gap: 18px; }
            .sip-h__left > div { margin-top: 14px !important; padding-top: 0 !important; }
          }
        `}</style>
      )}
      {/* Bare mode (inside the account page) drops the brand line and the big
          serif title — the page already carries "Your account" — and shows
          just a quiet sub-heading so the form reads as a section, not a card. */}
      {untitled ? null : bare ? (
        <div style={{ marginBottom: 22 }}>
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 'var(--text-label)', letterSpacing: 'var(--tracking-caps)', textTransform: 'uppercase', color: C.bronze, fontWeight: 600, margin: 0 }}>
            {title}
          </p>
        </div>
      ) : (
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <p style={{ ...labelStyle, color: C.bronze, marginBottom: 8 }}>Mandala Codes</p>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: C.ink, fontWeight: 500, margin: 0 }}>
            {title}
          </h2>
          <p style={{ fontFamily: 'var(--font-ui)', fontSize: 14, color: C.sub, marginTop: 8 }}>
            {subtitle}
          </p>
        </div>
      )}

      {error && (
        <div role="alert" style={{
          marginBottom: 16, padding: '8px 12px', border: '1px solid var(--color-danger-border)',
          background: 'var(--color-danger-surface)', color: 'var(--color-danger-text)', fontFamily: 'var(--font-ui)', fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {(mode === 'login' || mode === 'signup') && (
        horizontal ? (
          // Wide band: Google + heading on the left, vertical rule, fields and
          // the Sign in pill on the right. Collapses to a column under 760px.
          <div className="sip-h">
            <div className="sip-h__left">
              {/* Email leads (the fields to the right). Google stays only as a
                  quiet lowercase text option here, no icon or logo. */}
              <div style={{
                display: 'flex', flexDirection: 'column',
              }}>
                <button type="button" disabled={busy} style={linkStyle} onClick={() => { setError(null); setMode(mode === 'signup' ? 'login' : 'signup'); }}>
                  {mode === 'signup' ? 'Have an account? Sign in' : 'Create an account'}
                </button>
                <button type="button" disabled={busy} style={{ ...linkStyle, color: C.sub }} onClick={() => { setError(null); setMode('code-email'); }}>
                  Email me a code instead
                </button>
                <button type="button" style={{ ...linkStyle, color: C.sub, textTransform: 'lowercase', letterSpacing: '0.06em' }} onClick={doGoogle} disabled={busy}>
                  continue with google
                </button>
              </div>
            </div>

            <div className="sip-h__rule" aria-hidden="true">
              <span className="sip-h__rule-line" />
              <span className="sip-h__rule-or">or</span>
              <span className="sip-h__rule-line" />
            </div>

            <div className="sip-h__right">
              {mode === 'signup' && (
                <div>
                  <label htmlFor={`${fieldId}-name`} className={labelCls} style={labelStyle}>Name (optional)</label>
                  <input id={`${fieldId}-name`} autoComplete="name" disabled={busy} value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} placeholder="Your name" />
                </div>
              )}
              <div className="sip-h__fields">
                <div style={{ flex: 1 }}>
                  <label htmlFor={`${fieldId}-email`} className={labelCls} style={labelStyle}>Email</label>
                  <input id={`${fieldId}-email`} autoComplete="email" autoCapitalize="none" disabled={busy} type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} placeholder="you@example.com" />
                </div>
                <div style={{ flex: 1 }}>
                  <label htmlFor={`${fieldId}-password`} className={labelCls} style={labelStyle}>Password</label>
                  <input
                    id={`${fieldId}-password`} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} disabled={busy} type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && doPassword()}
                    style={inputStyle}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                  />
                </div>
              </div>
              <button type="button" onClick={doPassword} disabled={busy || !email.trim() || !password} style={primaryStyle}>
                {busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}
              </button>
            </div>
          </div>
        ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {mode === 'signup' && (
            <div>
              <label htmlFor={`${fieldId}-name`} className={labelCls} style={labelStyle}>Name (optional)</label>
              <input id={`${fieldId}-name`} autoComplete="name" disabled={busy} value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} placeholder="Your name" />
            </div>
          )}
          <div>
            <label htmlFor={`${fieldId}-email`} className={labelCls} style={labelStyle}>Email</label>
            <input id={`${fieldId}-email`} autoComplete="email" autoCapitalize="none" disabled={busy} type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} placeholder="you@example.com" />
          </div>
          <div>
            <label htmlFor={`${fieldId}-password`} className={labelCls} style={labelStyle}>Password</label>
            <input
              id={`${fieldId}-password`} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} disabled={busy} type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && doPassword()}
              style={inputStyle}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
            />
          </div>
          <button type="button" onClick={doPassword} disabled={busy || !email.trim() || !password} style={primaryStyle}>
            {busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>

          <div style={{
            display: 'flex', flexDirection: 'column', gap: 2, marginTop: 8,
            paddingTop: 16, borderTop: `1px solid ${C.line}`,
          }}>
            <button type="button" disabled={busy} style={linkStyle} onClick={() => { setError(null); setMode(mode === 'signup' ? 'login' : 'signup'); }}>
              {mode === 'signup' ? 'Have an account? Sign in' : 'Create an account'}
            </button>
            <button type="button" disabled={busy} style={{ ...linkStyle, color: C.sub }} onClick={() => { setError(null); setMode('code-email'); }}>
              Email me a code instead
            </button>
            {/* Google: a quiet lowercase text option, subordinate to email. */}
            <button type="button" style={{ ...linkStyle, color: C.sub, textTransform: 'lowercase', letterSpacing: '0.06em' }} onClick={doGoogle} disabled={busy}>
              continue with google
            </button>
          </div>
        </div>
        )
      )}

      {mode === 'code-email' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor={`${fieldId}-email`} className={labelCls} style={labelStyle}>Email</label>
            <input id={`${fieldId}-email`} autoComplete="email" autoCapitalize="none" disabled={busy} type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendCode()} style={inputStyle} placeholder="you@example.com" />
          </div>
          <button type="button" onClick={sendCode} disabled={busy || !email.trim()} style={primaryStyle}>
            {busy ? 'Sending...' : 'Send code'}
          </button>
          <button type="button" disabled={busy} style={linkStyle} onClick={() => { setError(null); setMode('login'); }}>
            Back to sign in
          </button>
        </div>
      )}

      {mode === 'code-verify' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor={`${fieldId}-code`} className={labelCls} style={labelStyle}>6-digit code</label>
            <input
              id={`${fieldId}-code`} autoComplete="one-time-code" disabled={busy} type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              onKeyDown={(e) => e.key === 'Enter' && verify()}
              style={{ ...inputStyle, textAlign: 'center', letterSpacing: '0.3em' }}
              placeholder="123456"
            />
          </div>
          <button type="button" onClick={verify} disabled={busy || code.length < 6} style={primaryStyle}>
            {busy ? 'Verifying...' : 'Sign in'}
          </button>
          <button type="button" disabled={busy} style={linkStyle} onClick={() => { setError(null); setCode(''); setMode('code-email'); }}>
            Use a different email
          </button>
        </div>
      )}
    </div>
  );
};

export default SignInPanel;
