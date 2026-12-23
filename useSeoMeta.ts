import { useEffect } from 'react';
import { artistBySlug } from './data/featuredArtists';
import { lightCodeByNumber, lightCodeImagePath, lightCodeTitle } from './data/lightCodes';

const SITE_ORIGIN = 'https://mandalacodes.com';
const DEFAULT_SEO_IMAGE = `${SITE_ORIGIN}/media/image/48_ttflpq?w=1200&h=630`;

const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Mandala Codes · Universal Language Oracle',
    description: 'A reading deck of 64 mandalas. Each card connects to a hexagram from the I Ching, a Gene Key, and a Human Design gate.',
  },
  '/universal-language': {
    title: 'The Deck · Universal Language · Mandala Codes',
    description: 'Sixty-four mandalas. Open one and receive what it holds.',
  },
  '/the-systems': {
    title: 'The Systems · I Ching, Gene Keys, Human Design · Mandala Codes',
    description: 'The three traditions woven into the Universal Language deck.',
  },
  '/about': {
    title: 'About Mandala Codes · Mandala Art and the Universal Language Oracle',
    description: 'Meet Mandala Codes, an editorial home for mandala art and the Universal Language Oracle, edited by artist Adrian Rasmussen.',
  },
  '/artists': {
    title: 'Featured Mandala Artists · Mandala Codes',
    description: 'Explore editorial features on contemporary mandala artists, their practice, and selected work.',
  },
  '/wall': {
    title: 'The Intention Wall · Mandala Codes',
    description: "Words people have left in Adrian Rasmussen's artworks, wherever they hang.",
  },
  '/atlas': {
    title: 'The Atlas · Mandala Codes',
    description: 'A map of where the artworks have found homes around the world.',
  },
  '/atlas/registry': {
    title: 'The Registry · Atlas · Mandala Codes',
    description: 'The whole record of the artworks, one line per work.',
  },
  '/family': {
    title: 'The Family · Mandala Codes',
    description: 'One universal language, spoken through many traditions and many people at once.',
  },
  '/account': {
    title: 'Your Account · Mandala Codes',
    description: 'Your chart, your pieces and your saved cards in one place.',
  },
  '/account/pieces': {
    title: 'Your Pieces · Mandala Codes',
    description: 'The artwork you hold, where it rests and the intention it carries.',
  },
  '/account/collections': {
    title: 'Your Collections · Mandala Codes',
    description: 'Cards you have saved, gathered into groups you can return to.',
  },
  '/privacy': {
    title: 'Privacy · Mandala Codes',
    description: 'What Mandala Codes collects, why, where it is kept, and how to ask for access or deletion.',
  },
  '/terms': {
    title: 'Terms · Mandala Codes',
    description: 'Plain terms for using Mandala Codes, the oracle, accounts and the intention wall.',
  },
  '/make': {
    title: 'Have a Piece Made · Mandala Codes',
    description: 'Artwork details and inquiries are handled on the artist site.',
  },
  '/atlas/claim': {
    title: 'Your Physical Piece · Mandala Codes',
    description: 'Collector registration is not open here yet.',
  },
  '/light-codes': {
    title: 'Light Codes Artwork · Mandala Codes',
    description: 'Browse the artwork of 68 numbered Light Codes.',
  },
};

/** Paths whose page sets its own title and description with useMetaTags. The
 *  parent must write nothing there, or it overwrites the child after a client
 *  navigation (card 1 to card 2 would end on the default title). */
export function isChildOwnedPath(pathname: string): boolean {
  return /^\/universal-language\/\d+\/?$/.test(pathname) || pathname === '/profile' || pathname.startsWith('/profile/shared/');
}

// Pages that claim the title at runtime (the 404 page, whose path is unknowable).
let runtimeClaims = 0;
/** Call from a page that sets its own title; returns the release function. */
export function claimSeoTitle(): () => void {
  runtimeClaims += 1;
  return () => { runtimeClaims = Math.max(0, runtimeClaims - 1); };
}

export function resolveSeoConfig(pathname: string) {
  if (/^\/wall\/[^/]+\/?$/.test(pathname)) return { ...ROUTE_META['/wall'], title: 'Intention wall · Mandala Codes', image: DEFAULT_SEO_IMAGE };
  const lightCodeMatch = /^\/light-codes\/([1-9]\d*)$/.exec(pathname);
  const lightCode = lightCodeMatch ? lightCodeByNumber(lightCodeMatch[1]) : undefined;
  if (lightCode) return { title: `${lightCodeTitle(lightCode.number)} · Light Codes Artwork · Mandala Codes`, description: `View the artwork for ${lightCodeTitle(lightCode.number)} in the 68-work Light Codes archive.`, image: `${SITE_ORIGIN}${lightCodeImagePath(lightCode.number)}`, imageWidth: lightCode.number === 51 ? 1059 : 1200, imageHeight: 1200 };
  if (pathname === '/light-codes') return { ...ROUTE_META[pathname], image: `${SITE_ORIGIN}${lightCodeImagePath(1)}`, imageWidth: 1200, imageHeight: 1200 };
  const artist = pathname.startsWith('/artists/') ? artistBySlug(pathname.split('/')[2]) : undefined;
  if (artist) return { title: `${artist.name} · Featured Mandala Artist · Mandala Codes`, description: artist.summary, image: `${SITE_ORIGIN}/media/image/${artist.hero.image}?w=1200&h=630` };
  if (pathname === '/artists') return { ...ROUTE_META[pathname], image: `${SITE_ORIGIN}/media/image/adrian-website/creations/mandala/midnight-sunrise-black-gold?w=1200&h=630` };
  if (ROUTE_META[pathname]) return { ...ROUTE_META[pathname], image: DEFAULT_SEO_IMAGE };
  if (pathname.startsWith('/account/')) return { ...ROUTE_META['/account'], image: DEFAULT_SEO_IMAGE };
  if (pathname.startsWith('/admin')) return { ...ROUTE_META['/'], title: 'Admin · Mandala Codes', image: DEFAULT_SEO_IMAGE };
  return { ...ROUTE_META['/'], image: DEFAULT_SEO_IMAGE };
}

export function resolveCanonicalUrl(pathname: string) {
  return `${SITE_ORIGIN}${pathname === '/' ? '' : pathname}`;
}

function setMeta(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) {
    el.content = content;
  }
}

function setCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = url;
}

function setOgUrl(url: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('property', 'og:url');
    document.head.appendChild(meta);
  }
  meta.content = url;
}

export function useSeoMeta(pathname: string) {
  useEffect(() => {
    const path = /^\/(?:about|artists(?:\/.*)?|light-codes(?:\/.*)?)\/$/.test(pathname) ? pathname.slice(0, -1) : pathname;
    const config = resolveSeoConfig(path);
    const canonicalUrl = resolveCanonicalUrl(path);
    const image = config.image || DEFAULT_SEO_IMAGE;

    if (!isChildOwnedPath(path) && runtimeClaims === 0) {
      document.title = config.title;
      setMeta('meta[name="description"]', config.description);
      setMeta('meta[property="og:title"]', config.title);
      setMeta('meta[property="og:description"]', config.description);
      setMeta('meta[property="og:image"]', image);
      setMeta('meta[name="twitter:title"]', config.title);
      setMeta('meta[name="twitter:description"]', config.description);
      setMeta('meta[name="twitter:image"]', image);
    }
    setCanonical(canonicalUrl);
    setOgUrl(canonicalUrl);
  }, [pathname]);
}
