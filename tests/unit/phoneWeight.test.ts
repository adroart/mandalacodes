import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { img } from '../../utils/media';
import { MEDIA_SIZE_PAIRS, MEDIA_WIDTHS } from '../../utils/mediaSizes';

/* What a slow phone downloads. Measured 2026-12-26 at 1.6 Mbps: the full deck
   text added about 1.2 s to every page that imported it, and each Learn
   picture asked for a size the media worker does not serve, so it came back as
   the full-size original. */

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});

describe('what a phone downloads', () => {
  it('no visitor page imports the text of all sixty-four cards', () => {
    const offenders = [...files('components'), ...files('lib'), 'App.tsx']
      // The writing tools are Adrian's own and open only when signed in.
      .filter((path) => !path.includes('authoring'))
      .filter((path) => /^import (?!type).*data\/oracleData'/m.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('Learn asks only for picture sizes the media worker serves', () => {
    const source = readFileSync('content-site/src/lib/articles.ts', 'utf8');
    expect(source).toContain("from '../../../utils/media'");
    expect(source).not.toContain('`/media/image/');
    const widths = [...source.matchAll(/cloud(?:Set)?\(coverId, \[?([\d, ]+)\]?/g)]
      .flatMap((match) => match[1].split(',').map(Number).filter(Boolean));
    expect(widths.length).toBeGreaterThan(0);
    for (const width of widths) {
      expect(MEDIA_WIDTHS).toContain(width);
      expect(img('x', { w: width })).toBe(`/media/image/x?w=${width}`);
    }
    for (const width of [280, 400, 560]) expect(MEDIA_SIZE_PAIRS.has(`${width}x${width}`)).toBe(true);
  });

  it('the birth-place list is not part of every first visit', () => {
    const config = readFileSync('vite.config.ts', 'utf8');
    const precached = config.slice(config.indexOf('globPatterns'), config.indexOf('],', config.indexOf('globPatterns')));
    expect(precached).not.toContain('cities-index');
    expect(config).toContain("cacheName: 'oracle-places'");
  });
});
