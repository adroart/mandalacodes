import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PublicAtlasState } from '../../types';
import { FULL_ARCHIVE } from '../../data/mockData';

vi.mock('workers-og', () => ({
  ImageResponse: class extends Response {
    constructor() {
      super(new Uint8Array([137, 80, 78, 71]), {
        headers: { 'Content-Type': 'image/png' },
      });
    }
  },
}));

import { onRequestGet as getCard } from '../../functions/api/atlas/card/[[path]]';
import { onRequestGet as getPieceContent } from '../../functions/api/atlas/piece-content';

const PIECE_ID = FULL_ARCHIVE[0].id;

function readonlyBucket(seed: Record<string, unknown>) {
  const put = vi.fn(async () => {
    throw new Error('GET attempted an R2 write');
  });
  const get = vi.fn(async (key: string) => {
    if (!(key in seed)) return null;
    return {
      etag: `etag-${key}`,
      text: async () => JSON.stringify(seed[key]),
    };
  });
  return { get, put };
}

function readOnlyDb() {
  const writes: string[] = [];
  return {
    writes,
    prepare(sql: string) {
      const isWrite = /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(sql);
      if (isWrite) writes.push(sql);
      return {
        bind() {
          return this;
        },
        async all() {
          return { results: [] };
        },
        async first() {
          return null;
        },
        async run() {
          throw new Error(`GET attempted a D1 write: ${sql}`);
        },
      };
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('surviving Atlas GET routes are side-effect-free', () => {
  it.each(['piece-content.ts'])(
    '%s does not mutate D1 through rate-limit bookkeeping',
    (filename) => {
      const source = readFileSync(
        resolve(process.cwd(), 'functions/api/atlas', filename),
        'utf8',
      );

      expect(source).not.toContain('checkRateLimit');
    },
  );

  it('protects the surviving public D1 metadata read with shared edge-cache headers', async () => {
    const db = readOnlyDb();

    const response = await getPieceContent({
      request: new Request(
        `https://mandalacodes.com/api/atlas/piece-content?pieceId=${PIECE_ID}`,
      ),
      env: { DB: db },
    } as never);

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=300');
    expect(response.headers.get('CDN-Cache-Control')).toContain('max-age=300');
    expect(db.writes).toEqual([]);
  });

  it('serves a Cloudflare edge-cache hit without querying D1', async () => {
    const cached = Response.json(
      { ok: true, content: { pieceId: PIECE_ID, story: 'Cached at the edge.' } },
      { headers: { 'Cache-Control': 'public, max-age=60' } },
    );
    const cache = {
      match: vi.fn(async () => cached),
      put: vi.fn(async () => undefined),
    };
    vi.stubGlobal('caches', { default: cache });
    const prepare = vi.fn(() => {
      throw new Error('edge-cache hit queried D1');
    });

    const response = await getPieceContent({
      request: new Request(
        `https://mandalacodes.com/api/atlas/piece-content?pieceId=${PIECE_ID}`,
      ),
      env: { DB: { prepare } },
    } as never);

    expect(response).toBe(cached);
    expect(cache.match).toHaveBeenCalledOnce();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('renders a card from canonical public state without touching historical R2', async () => {
    const canonical: PublicAtlasState = {
      generatedAt: '2026-08-09T00:00:00.000Z',
      schemaVersion: 2,
      pieces: [],
      cities: [],
    };
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === 'https://adrianrasmussen.com/api/atlas') {
        return Response.json({ ok: true, state: canonical });
      }
      return new Response(new Uint8Array([1]), { status: 200 });
    });
    vi.stubGlobal('fetch', fetch);
    const bucket = readonlyBucket({});

    const response = await getCard({
      request: new Request(`https://mandalacodes.com/api/atlas/card/${PIECE_ID}`),
      params: { path: [PIECE_ID] },
      env: {
        ATLAS_BUCKET: bucket,
        ASSETS: { fetch: vi.fn(async () => new Response(new Uint8Array([1]))) },
      },
    } as never);

    expect(response.status).toBe(200);
    expect(bucket.get).not.toHaveBeenCalled();
    expect(bucket.put).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://adrianrasmussen.com/api/atlas',
        method: 'GET',
      }),
    );
  });

  it('degrades to an uncached archive-only card when canonical state is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })));
    const bucket = readonlyBucket({});

    const response = await getCard({
      request: new Request(`https://mandalacodes.com/api/atlas/card/${PIECE_ID}`),
      params: { path: [PIECE_ID] },
      env: {
        ATLAS_BUCKET: bucket,
        ASSETS: { fetch: vi.fn(async () => new Response(new Uint8Array([1]))) },
      },
    } as never);

    // Fail-soft: the certificate still renders (null piece, archive data
    // only), but is never cached so a recovered upstream restores the full
    // card on the next fetch.
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('image/png');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(bucket.get).not.toHaveBeenCalled();
    expect(bucket.put).not.toHaveBeenCalled();
  });

  it('keeps an unknown piece a 404 even when canonical state is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('unavailable', { status: 503 })));
    const bucket = readonlyBucket({});

    const response = await getCard({
      request: new Request('https://mandalacodes.com/api/atlas/card/NOT-A-PIECE'),
      params: { path: ['NOT-A-PIECE'] },
      env: {
        ATLAS_BUCKET: bucket,
        ASSETS: { fetch: vi.fn(async () => new Response(new Uint8Array([1]))) },
      },
    } as never);

    expect(response.status).toBe(404);
  });
});
