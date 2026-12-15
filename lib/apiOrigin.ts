/* Where the public record lives. On the website the pages and their API share
   an origin, so a path is enough. The Oracle phone app is bundled onto the
   phone and has no server of its own, so its public reads (the Atlas, a
   piece's page, the wall) go to mandalacodes.com by name. */
export const SITE_ORIGIN = 'https://mandalacodes.com';

export function apiUrl(path: string): string {
  return import.meta.env.VITE_ORACLE_APP === 'true' && !import.meta.env.DEV ? `${SITE_ORIGIN}${path}` : path;
}
