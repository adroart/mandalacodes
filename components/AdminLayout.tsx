import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAccount } from '../lib/account/useAccount';
import { signOut } from '../lib/account/authClient';
import AtlasMovedNotice from './atlas/AtlasMovedNotice';
import { readAtlasBoundary, type AtlasBoundary } from '../lib/atlas/boundary';

/**
 * Wraps admin routes. Checks Better Auth session client-side, then verifies
 * the user's email is on the admin allowlist by pinging an admin-gated
 * endpoint we trust to return 403 cleanly. Falls back to /admin/login on any
 * unauthenticated state.
 *
 * Two-stage check: the session cookie says "you are signed in" → we still ask
 * the server "but are you admin?" The server is the only source of truth on
 * the ADMIN_EMAILS allowlist. The session rides along on the cookie via
 * fetchAuthed (credentials: 'include') — there is no bearer token anymore.
 *
 * `check` is the admin-only address asked. A page whose own server route has
 * moved to the art site passes that route, so it shows the moved notice.
 */
const AdminLayout: React.FC<{ children: React.ReactNode; check?: string }> = ({
  children,
  check = '/api/oracle/reflections/capability',
}) => {
  const { isLoaded, isSignedIn, email, fetchAuthed } = useAccount();
  const navigate = useNavigate();
  const location = useLocation();
  const [adminVerified, setAdminVerified] = useState<'checking' | 'yes' | 'no'>('checking');
  /* The ping can run against a route that is now retired. A 410 there
     says nothing about who is signed in, so it must never be read as "not an
     admin" — that told the one person who IS the admin the opposite of the
     truth. It gets the boundary instead. */
  const [movedBoundary, setMovedBoundary] = useState<AtlasBoundary | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      navigate('/admin/login', {
        state: { from: location.pathname },
        replace: true,
      });
      return;
    }
    // Ping an admin-gated endpoint: 200 means allowlist passed, 403 means signed-in but
    // not admin, 401 means no valid session. The session cookie rides along
    // via fetchAuthed (credentials: 'include') — no bearer token.
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchAuthed(check);
        if (cancelled) return;
        const boundary = await readAtlasBoundary(res);
        if (boundary) {
          if (!cancelled) setMovedBoundary(boundary);
          return;
        }
        if (res.ok) {
          setAdminVerified('yes');
        } else {
          setAdminVerified('no');
        }
      } catch {
        if (!cancelled) setAdminVerified('no');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, fetchAuthed, navigate, location.pathname, check]);

  const logout = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  if (movedBoundary) {
    return (
      <div className="min-h-screen bg-admin flex items-center justify-center px-6">
        <AtlasMovedNotice boundary={movedBoundary} className="max-w-md" />
      </div>
    );
  }

  if (!isLoaded || adminVerified === 'checking') {
    return (
      <div className="min-h-screen bg-admin flex items-center justify-center">
        <span className="font-label text-label uppercase tracking-[0.2em] text-wood-400 font-semibold">
          Checking session...
        </span>
      </div>
    );
  }

  if (adminVerified === 'no') {
    return (
      <div className="min-h-screen bg-admin flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <p className="font-label text-label uppercase tracking-[0.2em] text-accent font-semibold mb-3">
            Access denied
          </p>
          <h1 className="font-display text-card-title text-ink font-medium mb-4">
            Not an admin.
          </h1>
          <p className="font-reading text-caption text-ink-muted leading-relaxed mb-8">
            You are signed in as{' '}
            <span className="text-ink">
              {email ?? 'unknown'}
            </span>
            , but that email is not on the admin allowlist.
          </p>
          <button
            onClick={logout}
            className="font-label text-label uppercase tracking-[0.2em] text-ink-faint hover:text-ink transition-colors font-semibold"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-admin pt-[var(--nav-height)]">
      <div className="border-b border-line bg-card px-6 py-3 flex items-center justify-between gap-4">
        <span className="font-reading text-label text-ink-muted min-w-0 truncate">
          {email}
        </span>
        <button
          onClick={logout}
          className="btn btn-quiet btn-sm shrink-0"
        >
          Log out
        </button>
      </div>
      {children}
    </div>
  );
};

export default AdminLayout;
