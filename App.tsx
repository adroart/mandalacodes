import React, { useEffect, Suspense, lazy } from 'react';
import { Link, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { useEdgeSwipeBack } from './hooks/useEdgeSwipeBack';

const UniversalLanguageIndex = lazy(() => import('./components/oracle/entry/OracleEntryPage'));
const UniversalLanguageCard = lazy(() => import('./components/UniversalLanguageCard'));
const OracleGateway = lazy(() => import('./components/OracleGateway'));
const FamilyReveal = lazy(() => import('./components/FamilyReveal'));
const OracleSystems = lazy(() => import('./components/OracleSystems'));
const AboutPage = lazy(() => import('./components/AboutPage'));
const ArtistsHubPage = lazy(() => import('./components/FeaturedArtistsPage').then((module) => ({ default: module.ArtistsHubPage })));
const ArtistFeaturePage = lazy(() => import('./components/FeaturedArtistsPage'));
const LightCodesPage = lazy(() => import('./components/LightCodesPages').then((module) => ({ default: module.LightCodesPage })));
const LightCodePage = lazy(() => import('./components/LightCodesPages'));
const AtlasPage = lazy(() => import('./components/AtlasPage'));
const AdminLogin = lazy(() => import('./components/AdminLogin'));
const AdminWall = lazy(() => import('./components/AdminWall'));
const AdminPieceContent = lazy(() => import('./components/AdminPieceContent'));
const PiecePage = lazy(() => import('./components/PiecePage'));
const IntentionWall = lazy(() => import('./components/IntentionWall'));
const CollectorBoundaryPage = lazy(() => import('./components/atlas/CollectorBoundaryPage'));
const TheRegistry = lazy(() => import('./components/atlas/TheRegistry'));
const OracleProfile = lazy(() => import('./components/OracleProfile'));
const SharedProfile = lazy(() => import('./components/SharedProfile'));
const AccountDashboard = lazy(() => import('./components/AccountDashboard'));
const CollectionsManager = lazy(() => import('./components/account/CollectionsManager'));
const AccountPieces = lazy(() => import('./components/account/AccountPieces'));
const PrivacyPage = lazy(() => import('./components/PrivacyPage'));
const TermsPage = lazy(() => import('./components/TermsPage'));
const NotFound = lazy(() => import('./components/NotFound'));
const LightweaverLanding = lazy(() => import('./components/lightweaver/LightweaverLanding'));

import Navigation from './components/Navigation';
import SiteFooter from './components/SiteFooter';
import ChunkErrorBoundary from './components/ChunkErrorBoundary';
import { useSeoMeta } from './useSeoMeta';
import { DarkModeProvider } from './DarkModeContext';
import { AccountProvider } from './lib/account/AccountProvider';
import { ProfileProvider } from './lib/profile/context';
import { CollectionsProvider } from './lib/collections/context';

// Two domains share the same Pages bundle:
//   mandalacodes.com           → Oracle / Universal Language / Atlas (default routes)
//   led.mandalacodes.com       → Lightweaver Studio/install/support surface
// Hostname detection picks which route table applies.
const isLedHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (host === 'led.mandalacodes.com' || host.startsWith('led.')) return true;
  // Escape hatch: `?led=1` forces the Lightweaver route table on any host,
  // including preview URLs (xxx.mandalacodes.pages.dev) which never match
  // the led. prefix. Sticks in localStorage so the user only needs to add
  // it once per device.
  try {
    if (new URLSearchParams(window.location.search).get('led') === '1') {
      window.localStorage.setItem('force_led_host', '1');
      return true;
    }
    if (window.localStorage.getItem('force_led_host') === '1') return true;
  } catch {}
  return false;
};

const AppInner: React.FC = () => {
  const location = useLocation();
  const ledHost = isLedHost();

  useSeoMeta(location.pathname);
  useEdgeSwipeBack();

  // A new page opens at the top. Going back (or forward) returns to where the
  // visitor was on that page, so opening card 50 from the deck and coming back
  // does not mean scrolling the deck again. Positions are kept per history
  // entry for this tab only.
  const navigationType = useNavigationType();
  useEffect(() => {
    try { window.history.scrollRestoration = 'manual'; } catch {}
    const key = `mc-scroll:${location.key}`;
    let frame = 0;
    let saved = 0;
    try { saved = Number(window.sessionStorage.getItem(key)) || 0; } catch {}
    if (navigationType === 'POP' && saved > 0) {
      // The page is lazy-loaded and may still be growing, so keep trying for a
      // moment until it is tall enough to reach the saved position.
      const started = Date.now();
      const restore = () => {
        window.scrollTo(0, saved);
        if (Math.abs(window.scrollY - saved) > 2 && Date.now() - started < 1500) {
          frame = window.requestAnimationFrame(restore);
        }
      };
      restore();
    } else {
      window.scrollTo(0, 0);
    }
    const remember = () => {
      try { window.sessionStorage.setItem(key, String(Math.round(window.scrollY))); } catch {}
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', remember);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // The Gateway is a fullscreen orbit-arrival screen with its own chrome; the
  // global top bar (the original MANDALA CODES nav) belongs on every other
  // oracle page, including the card reading. LED host never shows it.
  /* The card reading draws the site bar inside its own frame, so the global one
     would be a second copy sitting on top of it. */
  /* Only a real card (1 to 64) draws its own bar. A wrong number shows the
     "not yet arrived" note, which needs the site bar to offer a way out. */
  const cardMatch = /^\/universal-language\/(\d+)$/.exec(location.pathname);
  const isRealCard = !!cardMatch && Number(cardMatch[1]) >= 1 && Number(cardMatch[1]) <= 64;
  const chromeless = location.pathname === '/gateway' || isRealCard;
  const showNav = !ledHost && !chromeless;
  /* Every page ends with somewhere to go. The deck has its own foot, and the
     admin is a tool rather than a page to wander from. */
  const showFooter = showNav && location.pathname !== '/universal-language' && location.pathname !== '/'
    && !location.pathname.startsWith('/admin') && !import.meta.env.VITE_ORACLE_APP;

  return (
    <Suspense fallback={<div className="min-h-screen bg-page-paper" />}>
      <div
        data-site-shell
        className="min-h-screen bg-page-paper text-ink selection:bg-bronze-200 transition-colors duration-500"
      >
        {showNav && <Navigation />}
        <main id="main-content">
          <div
            key={/^\/universal-language\/\d+$/.test(location.pathname) ? '/universal-language/:n' : location.pathname}
            className="route-fade-in"
          >
            <ChunkErrorBoundary>
            {ledHost ? (
              <Routes>
                {/* led.mandalacodes.com — Studio/install entry. The card is
                    the runtime. */}
                <Route path="/" element={<LightweaverLanding />} />
                <Route path="/local" element={<LightweaverLanding />} />
                <Route path="/control/:host" element={<Navigate to="/" replace />} />
                {/* Legacy /lightweaver/* paths from before the subdomain move */}
                <Route path="/lightweaver" element={<Navigate to="/" replace />} />
                <Route path="/lightweaver/control/:host" element={<Navigate to="/" replace />} />
                {/* Designer is served as a static bundle from /design/ */}
                <Route path="/design" element={<DesignerRedirect />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            ) : (
              <Routes>
                {/* Home — defaults to the Universal Language deck while the rest
                    of the oracle is in development. Restore <OracleGateway /> here
                    to bring the QR-arrival gateway back as the landing. */}
                <Route path="/" element={<Navigate to="/universal-language" replace />} />

                {/* Gateway — the QR-arrival orbit screen, still reachable directly */}
                <Route path="/gateway" element={<OracleGateway />} />
                <Route path="/family" element={<FamilyReveal />} />

                {/* The Systems — educational page about I Ching / Gene Keys / Human Design */}
                <Route path="/the-systems" element={<OracleSystems />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/artists" element={<ArtistsHubPage />} />
                <Route path="/artists/:slug" element={<ArtistFeaturePage />} />
                <Route path="/light-codes" element={<LightCodesPage />} />
                <Route path="/light-codes/:number" element={<LightCodePage />} />

                {/* Universal Language deck */}
                <Route path="/universal-language" element={<UniversalLanguageIndex />} />
                <Route path="/universal-language/:number" element={<UniversalLanguageCard />} />

                {/* Atlas — globe of placed Universal Language pieces with kinship arcs */}
                <Route path="/atlas" element={<AtlasPage />} />
                <Route path="/atlas/claim" element={<CollectorBoundaryPage />} />
                {/* The Homecoming, the way home for a piece the atlas has no
                    record of (Phase 2.5). */}
                <Route path="/atlas/homecoming" element={<CollectorBoundaryPage />} />
                {/* The registry — the ledger's companion: the whole record as
                    one quiet table, no globe. */}
                <Route path="/atlas/registry" element={<TheRegistry />} />

                {/* Public piece page — the QR-arrival surface. Pre-auth; shows
                    the artwork, story, edition, Founding Lights ordinal, and
                    the public history spine. `/piece/:pieceId` resolves via the
                    `:0` no-edition fallback; `/piece/:pieceId/:edition` pins one. */}
                <Route path="/make" element={<CollectorBoundaryPage />} />
                <Route path="/piece/:pieceId" element={<PiecePage />} />
                <Route path="/piece/:pieceId/:edition" element={<PiecePage />} />
                <Route path="/wall" element={<IntentionWall />} />
                <Route path="/wall/:pieceId" element={<IntentionWall />} />
                <Route path="/atlas/edit" element={<CollectorBoundaryPage />} />

                {/* Admin — hiding words on the wall. Emails already sent link to
                    /admin/atlas, so it leads here for good. */}
                <Route path="/admin" element={<Navigate to="/admin/wall" replace />} />
                <Route path="/admin/atlas" element={<Navigate to="/admin/wall" replace />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin/wall" element={<AdminWall />} />
                <Route path="/admin/piece-content" element={<AdminPieceContent />} />

                {/* Hologenetic Profile (local-first, optionally synced when signed in) */}
                <Route path="/profile" element={<OracleProfile />} />
                <Route path="/profile/shared/:data" element={<SharedProfile />} />

                {/* Account dashboard + collections (only reachable when accounts flag is on) */}
                <Route path="/account" element={<AccountDashboard />} />
                <Route path="/account/pieces" element={<AccountPieces />} />
                <Route path="/account/collections" element={<CollectionsManager />} />

                {/* Lightweaver — kept for backward compatibility; the live home
                    is led.mandalacodes.com root. */}
                <Route path="/lightweaver" element={<LightweaverLanding />} />
                <Route path="/lightweaver/control/:host" element={<LightweaverLanding />} />

                {/* Legacy /oracle/* paths — redirect to the new flat structure. */}
                <Route path="/oracle" element={<Navigate to="/" replace />} />
                <Route path="/oracle/the-systems" element={<Navigate to="/the-systems" replace />} />
                <Route path="/oracle/universal-language" element={<Navigate to="/universal-language" replace />} />
                <Route path="/oracle/universal-language/:number" element={<RedirectToFlatCard />} />

                <Route path="*" element={<NotFound />} />
              </Routes>
            )}
            </ChunkErrorBoundary>
          </div>
        </main>
        {showFooter && <SiteFooter LinkComponent={Link} />}
      </div>
    </Suspense>
  );
};

// Designer is a static bundle under /design/index.html. Cloudflare Pages
// serves that path directly. If the React router gets here, redirect via
// a full page load so the static bundle takes over.
const DesignerRedirect: React.FC = () => {
  useEffect(() => {
    if (typeof window !== 'undefined') window.location.replace('/design/');
  }, []);
  return <div className="min-h-screen bg-page-paper" />;
};

// Preserve the :number param — and the navigation state (the ritual-entrance
// flag rides on it) — when redirecting from the legacy
// /oracle/universal-language/:n path.
const RedirectToFlatCard: React.FC = () => {
  const location = useLocation();
  const num = location.pathname.split('/').pop();
  return <Navigate to={`/universal-language/${num}${location.search}`} state={location.state} replace />;
};

const App: React.FC = () => (
  <DarkModeProvider>
    <AccountProvider>
      <ProfileProvider>
        <CollectionsProvider>
          <AppInner />
        </CollectionsProvider>
      </ProfileProvider>
    </AccountProvider>
  </DarkModeProvider>
);

export default App;
