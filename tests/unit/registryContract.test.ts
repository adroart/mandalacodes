/**
 * Registry contract: this site reads and writes tables that the art site owns,
 * in the same D1 database. The art site's migrations define those tables, and
 * the hand-made schemas in other tests had drifted from them (a keeper_pieces
 * with no public_code or plate_status, for one). This file runs the real
 * handlers and query helpers, unmodified, against the real shape.
 *
 * - fixtures/registry-contract/registry.schema.sql is generated from the art
 *   site's migrations by scripts/registry-schema-snapshot.mjs. Refresh it
 *   there; never edit it by hand. Nothing here needs the other repo.
 * - fixtures/registry-contract/art-site-atlas-feed.json is what the art site's
 *   own feed builder produced from synthetic rows in that same real schema.
 *
 * Foreign keys stay off (the snapshot leaves out the tables they point at).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CITIES_BY_ID } from '../../data/cities';
import { onRequestGet as atlasGet } from '../../functions/api/atlas/index';
import { readCanonicalAtlasState } from '../../functions/api/atlas/_canonical';
import {
  deleteInscription,
  insertInscription,
  selectInscription,
  selectInscriptionsForPiece,
} from '../../functions/api/atlas/_inscriptions';

const getSession = vi.fn();
vi.mock('../../lib/account/auth.server.js', () => ({
  createAuth: () => ({ api: { getSession } }),
}));
const { onRequestGet: piecesGet } = await import('../../functions/api/account/pieces.js');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES = path.join(__dirname, 'fixtures', 'registry-contract');
const SCHEMA = fs.readFileSync(path.join(FIXTURES, 'registry.schema.sql'), 'utf8');
const FEED = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'art-site-atlas-feed.json'), 'utf8'));

const OWNED_TABLES = [
  'keeper_pieces',
  'keeper_intentions',
  'piece_lights',
  'atlas_inscriptions',
  'atlas_sale_events',
  'atlas_piece_content',
];

function realDatabase(options: { without?: string[] } = {}) {
  const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  db.exec(SCHEMA);
  for (const table of options.without ?? []) db.exec(`DROP TABLE ${table}`);
  return db;
}

/** A D1-shaped wrapper over node:sqlite: prepare, bind, all, first, run. */
function d1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      let values: SQLInputValue[] = [];
      const statement = {
        bind(...args: SQLInputValue[]) {
          values = args;
          return statement;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...values), success: true };
        },
        async first() {
          return sqlite.prepare(sql).get(...values) ?? null;
        },
        async run() {
          const info = sqlite.prepare(sql).run(...values);
          return { success: true, meta: { changes: Number(info.changes) } };
        },
      };
      return statement;
    },
  };
}

describe('the snapshot is the art site schema', () => {
  it('names its source and date, and carries the columns the old test schemas lacked', () => {
    expect(SCHEMA).toMatch(/migrations 001 to \d{3}/);
    expect(SCHEMA).toMatch(/Generated: 2026-12-15/);
    const db = realDatabase();
    const columns = (table: string) =>
      (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name);
    expect(columns('keeper_pieces')).toEqual(
      expect.arrayContaining(['public_code', 'plate_status', 'registration_status', 'steward_version']),
    );
    expect(columns('piece_lights')).toEqual(
      expect.arrayContaining(['public_code', 'look_name', 'colors', 'updated_at', 'hidden_at']),
    );
    expect(columns('atlas_inscriptions')).toContain('author_user_id');
    db.close();
  });
});

/* Every SQL literal in functions/ that names one of the art site's tables must
 * compile against the real schema: right table, right columns. */
function sqlLiterals(dir: string): Array<{ file: string; line: number; sql: string }> {
  const found: Array<{ file: string; line: number; sql: string }> = [];
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|ts)$/.test(entry.name)) {
        const source = fs.readFileSync(full, 'utf8');
        const pattern = /\.prepare\(\s*(`[^`]*`|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g;
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(source))) {
          const sql = match[1]
            .slice(1, -1)
            // The inscription column list is built by a helper; spell out what
            // it builds for the current author column.
            .replace(
              /\$\{inscriptionSelect\([^)]*\)\}/g,
              'id, piece_id, edition_number, author_user_id AS author_user_id, kind, body, body_hash, content_salt, sealed_until, created_at, erased_at, erase_reason',
            )
            .replace(/IN \(\$\{[^}]*\}\)/g, 'IN ((?,?))')
            .replace(/\$\{[^}]*\}/g, 'x');
          found.push({
            file: path.relative(ROOT, full),
            line: source.slice(0, match.index).split('\n').length,
            sql,
          });
        }
      }
    }
  };
  walk(dir);
  return found;
}

describe('every query on an art-site table compiles against the real schema', () => {
  const db = realDatabase();
  const queries = sqlLiterals(path.join(ROOT, 'functions')).filter(({ sql }) =>
    OWNED_TABLES.some((table) => new RegExp(`\\b${table}\\b`).test(sql)),
  );

  it('finds the queries it is meant to check', () => {
    const files = new Set(queries.map((q) => q.file));
    for (const expected of [
      'functions/api/account/pieces.js',
      'functions/api/atlas/_inscriptions.ts',
      'functions/api/atlas/piece-content.ts',
      'functions/api/atlas/admin/piece-content.ts',
      'functions/api/atlas/sale.ts',
      'functions/api/atlas/sales/index.ts',
      'functions/api/atlas/sales/confirm.ts',
      'functions/api/atlas/sales/dismiss.ts',
      'functions/api/atlas/inscriptions/erase.ts',
      'functions/api/atlas/steward/certificate.ts',
      'functions/api/atlas/steward/export.ts',
    ]) {
      expect(files, expected).toContain(expected);
    }
  });

  for (const { file, line, sql } of queries) {
    it(`${file}:${line}`, () => {
      // Interpolated parts are replaced by what the code builds there (see
      // sqlLiterals); the helper round trip below runs the same statements.
      expect(() => db.prepare(sql)).not.toThrow();
    });
  }
});

describe('GET /api/account/pieces on the real schema', () => {
  let db: DatabaseSync;
  const T = '2026-06-01T00:00:00.000Z';

  function signedInAs(userId: string) {
    getSession.mockResolvedValue({
      user: { id: userId, email: `${userId}@example.com`, emailVerified: true },
      session: { id: 'sess' },
    });
  }

  function addPiece(
    id: string,
    pieceId: string,
    holder: string | null,
    code: string | null,
    extra: { releasedAt?: string | null; plateStatus?: string; edition?: number; claimedAt?: string | null } = {},
  ) {
    db.prepare(
      `INSERT INTO keeper_pieces
         (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at,
          released_at, public_code, plate_status, registration_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'registered')`,
    ).run(
      id,
      pieceId,
      extra.edition ?? 0,
      holder,
      `hash-${id}`,
      extra.claimedAt === undefined ? (holder ? T : null) : extra.claimedAt,
      extra.releasedAt ?? null,
      code,
      extra.plateStatus ?? 'active',
    );
  }

  function addLight(code: string, name: string, colors: string[], hiddenAt: number | null) {
    db.prepare(
      'INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, ?, ?)',
    ).run(code, name, JSON.stringify(colors), 1765000000000, hiddenAt);
  }

  function addIntention(id: string, pieceId: string, author: string | null, body: string, extra: Partial<{ confirmedAt: string | null; erasedAt: string | null; createdAt: string; edition: number }> = {}) {
    db.prepare(
      `INSERT INTO keeper_intentions
         (id, piece_id, edition_number, author_user_id, kind, body, body_hash, confirmed_at, created_at, erased_at)
       VALUES (?, ?, ?, ?, 'journal', ?, 'hash', ?, ?, ?)`,
    ).run(
      id,
      pieceId,
      extra.edition ?? 0,
      author,
      body,
      extra.confirmedAt === undefined ? T : extra.confirmedAt,
      extra.createdAt ?? T,
      extra.erasedAt ?? null,
    );
  }

  async function call(database: DatabaseSync = db) {
    const response = await piecesGet({
      request: new Request('https://mandalacodes.com/api/account/pieces'),
      env: { DB: d1(database) },
    } as never);
    return { status: response.status, data: (await response.json()) as any };
  }

  beforeEach(() => {
    db = realDatabase();
    getSession.mockReset();
  });
  afterEach(() => db.close());

  it("lists the holder's own pieces and nobody else's", async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addPiece('kp-b', 'UL-101', 'user-B', 'AR-BBBBBBB2');
    addPiece('kp-open', 'UL-102', null, 'AR-CCCCCCC2', { claimedAt: null });
    signedInAs('user-A');
    const { status, data } = await call();
    expect(status).toBe(200);
    expect(data.pieces.map((p: { id: string }) => p.id)).toEqual(['kp-a']);
  });

  it("shows the holder's own hidden light, and a public light is not a hidden one", async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addPiece('kp-pub', 'UL-101', 'user-A', 'AR-BBBBBBB2', { claimedAt: '2026-05-01T00:00:00.000Z' });
    addLight('AR-AAAAAAA2', 'Quiet Ember', ['#ff8800', '#112233'], 1765100000000);
    addLight('AR-BBBBBBB2', 'Open Ember', ['#00ff00'], null);
    signedInAs('user-A');
    const { data } = await call();
    const byId = Object.fromEntries(data.pieces.map((p: any) => [p.id, p]));
    expect(byId['kp-a'].hiddenLight).toEqual({
      name: 'Quiet Ember',
      colors: ['#ff8800', '#112233'],
      updatedAt: 1765000000000,
    });
    expect(byId['kp-pub'].hiddenLight).toBeUndefined();
  });

  it("never returns another person's hidden light, by code or by edition", async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addPiece('kp-b', 'UL-100', 'user-B', 'AR-BBBBBBB2', { edition: 1 });
    addLight('AR-BBBBBBB2', 'Not Yours', ['#abcdef'], 1765100000000);
    signedInAs('user-A');
    const { data } = await call();
    expect(data.pieces).toHaveLength(1);
    expect(data.pieces[0].hiddenLight).toBeUndefined();
    expect(JSON.stringify(data)).not.toContain('Not Yours');
  });

  it('lists a piece with no plate code, and shows no light for it', async () => {
    addPiece('kp-old', 'UL-100', 'user-A', null, { plateStatus: 'legacy' });
    addLight('AR-AAAAAAA2', 'Orphan', ['#ffffff'], 1765100000000);
    signedInAs('user-A');
    const { status, data } = await call();
    expect(status).toBe(200);
    expect(data.pieces).toHaveLength(1);
    expect(data.pieces[0].hiddenLight).toBeUndefined();
  });

  it('no longer lists a released piece for the old holder, nor its hidden light', async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2', { releasedAt: '2026-07-01T00:00:00.000Z' });
    addLight('AR-AAAAAAA2', 'Let Go', ['#ffffff'], 1765100000000);
    signedInAs('user-A');
    const { data } = await call();
    expect(data.pieces).toEqual([]);
  });

  it("after a transfer the old holder lists nothing and the new holder never reads the old holder's words", async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addIntention('int-a', 'UL-100', 'user-A', 'PRIVATE WORDS OF THE FIRST KEEPER');
    addIntention('int-b', 'UL-100', 'user-B', 'The second keeper writes this.', {
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    // What the art site's transfer commit does to the row (migration 024): the
    // same row, a new keeper, a new claimed_at, released_at cleared.
    db.prepare(
      `UPDATE keeper_pieces SET keeper_user_id = 'user-B', claimed_at = '2026-09-01T00:00:00.000Z',
              released_at = NULL, current_display_location = NULL, steward_version = steward_version + 1
        WHERE id = 'kp-a'`,
    ).run();

    signedInAs('user-A');
    const before = await call();
    expect(before.data.pieces).toEqual([]);

    signedInAs('user-B');
    const after = await call();
    expect(after.data.pieces).toHaveLength(1);
    expect(after.data.pieces[0].intention).toBe('The second keeper writes this.');
    expect(JSON.stringify(after.data)).not.toContain('FIRST KEEPER');
  });

  it("shows no intention when only someone else wrote one for the piece", async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addIntention('int-x', 'UL-100', 'user-X', 'someone else');
    addIntention('int-null', 'UL-100', null, 'author account gone');
    signedInAs('user-A');
    const { data } = await call();
    expect(data.pieces[0].intention).toBeNull();
  });

  it('keeps the latest confirmed, unerased intention of the holder, per edition', async () => {
    addPiece('kp-0', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    addPiece('kp-1', 'UL-100', 'user-A', 'AR-BBBBBBB2', { edition: 1, claimedAt: '2026-05-01T00:00:00.000Z' });
    addIntention('i-old', 'UL-100', 'user-A', 'older', { createdAt: '2026-02-01T00:00:00.000Z' });
    addIntention('i-new', 'UL-100', 'user-A', 'newer', { createdAt: '2026-03-01T00:00:00.000Z' });
    addIntention('i-draft', 'UL-100', 'user-A', 'draft', { confirmedAt: null, createdAt: '2026-04-01T00:00:00.000Z' });
    addIntention('i-gone', 'UL-100', 'user-A', 'erased', { erasedAt: T, createdAt: '2026-05-01T00:00:00.000Z' });
    addIntention('i-ed1', 'UL-100', 'user-A', 'edition one', { edition: 1 });
    signedInAs('user-A');
    const { data } = await call();
    const byId = Object.fromEntries(data.pieces.map((p: any) => [p.id, p.intention]));
    expect(byId).toEqual({ 'kp-0': 'newer', 'kp-1': 'edition one' });
  });

  it.each(['superseded', 'void'])('does not list a %s plate row that still carries the keeper', async (status) => {
    // The art site's own readers skip these rows; a replaced plate must not
    // appear beside the one that replaced it. The row is built to satisfy the
    // table's CHECK constraints for that status.
    db.prepare(
      `INSERT INTO keeper_pieces
         (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code,
          plate_status, physical_disposition, superseded_by_keeper_piece_id, replaced_at, registration_status)
       VALUES ('kp-old', 'UL-100', 0, 'user-A', 'hash-old', ?, 'AR-OLDOLDO2', ?, 'returned to studio',
               ?, ?, 'registered')`,
    ).run(T, status, status === 'superseded' ? 'kp-new' : null, status === 'superseded' ? T : null);
    addPiece('kp-new', 'UL-100', 'user-A', 'AR-NEWNEWN2');
    addLight('AR-OLDOLDO2', 'Old Plate Light', ['#010203'], 1765100000000);
    signedInAs('user-A');
    const { data } = await call();
    expect(data.pieces.map((p: any) => p.id)).toEqual(['kp-new']);
    expect(JSON.stringify(data)).not.toContain('Old Plate Light');
  });

  it('degrades to no light, not an error, when piece_lights does not exist', async () => {
    const bare = realDatabase({ without: ['piece_lights'] });
    bare
      .prepare(
        `INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code, plate_status)
         VALUES ('kp-a', 'UL-100', 0, 'user-A', 'h', ?, 'AR-AAAAAAA2', 'active')`,
      )
      .run(T);
    signedInAs('user-A');
    const { status, data } = await call(bare);
    expect(status).toBe(200);
    expect(data.pieces).toHaveLength(1);
    bare.close();
  });

  it('keeps a stored light that is malformed out of the answer', async () => {
    addPiece('kp-a', 'UL-100', 'user-A', 'AR-AAAAAAA2');
    db.prepare(
      "INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES ('AR-AAAAAAA2', 'Odd', 'not json', 1, 5)",
    ).run();
    signedInAs('user-A');
    const { status, data } = await call();
    expect(status).toBe(200);
    expect(data.pieces[0].hiddenLight).toEqual({ name: 'Odd', colors: [], updatedAt: 1 });
  });
});

describe('inscription helpers on the real atlas_inscriptions', () => {
  it('insert, read, list and delete round-trip, and the author column is the real one', async () => {
    const db = realDatabase();
    const d = d1(db) as never;
    await insertInscription(d, {
      id: 'ins-1',
      pieceId: 'UL-100',
      editionNumber: 0,
      authorUserId: 'user-A',
      kind: 'intention',
      body: 'hello',
      bodyHash: 'a'.repeat(64),
      contentSalt: 'b'.repeat(32),
      createdAt: '2026-06-01T00:00:00.000Z',
    });
    const one = await selectInscription(d, 'ins-1');
    expect(one).toMatchObject({ id: 'ins-1', author_user_id: 'user-A', kind: 'intention', body: 'hello' });
    expect((await selectInscriptionsForPiece(d, 'UL-100', 0)).map((r) => r.id)).toEqual(['ins-1']);
    expect(await selectInscriptionsForPiece(d, 'UL-100', 1)).toEqual([]);
    await deleteInscription(d, 'ins-1');
    expect(await selectInscription(d, 'ins-1')).toBeNull();
    db.close();
  });
});

describe('the Atlas feed that carries the art site light', () => {
  const FORBIDDEN: string[] = FEED.recordedFrom.privateValuesInThatDatabase;

  function stubFeed(body: unknown = FEED.response, status = 200) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })),
    );
  }
  afterEach(() => vi.unstubAllGlobals());

  async function handlerState(body: unknown = FEED.response) {
    stubFeed(body);
    const response = await atlasGet({
      request: new Request('https://mandalacodes.com/api/atlas'),
      env: { ATLAS_CANONICAL_URL: 'https://adrianrasmussen.com/api/atlas' },
    });
    const text = await response.text();
    return { text, state: JSON.parse(text).state as any };
  }

  it('the recorded feed really is the art site output: hidden lights are already absent', () => {
    const lights = FEED.response.state.lights as Array<{ artworkId: string; identity: Array<{ light?: unknown }> }>;
    const withLight = lights.filter((l) => l.identity.some((i) => i.light)).map((l) => l.artworkId);
    expect(withLight).toEqual(['UL-001', 'UL-003']);
  });

  it('carries public lights through the real handler and nothing hidden or private', async () => {
    const { text, state } = await handlerState();
    const byPiece = Object.fromEntries(state.pieces.map((p: any) => [p.pieceId, p]));
    expect(byPiece['UL-001'].light.name).toBe('Public Ember');
    expect(byPiece['UL-003'].light.name).toBe('Private City Light');
    for (const hidden of ['UL-002', 'UL-004', 'UL-005']) expect(byPiece[hidden].light).toBeUndefined();
    for (const value of FORBIDDEN) expect(text, value).not.toContain(value);
  });

  it('shows a name only where the keeper shared it with a city', async () => {
    const { state } = await handlerState();
    const names = state.pieces.filter((p: any) => p.placedBy).map((p: any) => [p.pieceId, p.placedBy]);
    expect(names).toEqual([['UL-001', 'Public Person']]);
  });

  it('does not apply the previous holder\'s city consent to a piece that passed on', async () => {
    const { state } = await handlerState();
    const passed = state.pieces.find((p: any) => p.pieceId === 'UL-005');
    expect(passed.cityId).toBeNull();
    expect(passed.status).toBe('seeking');
  });

  it('places pieces only at public city centroids, never at a keeper coordinate', async () => {
    const { text, state } = await handlerState();
    expect(state.cities.length).toBeGreaterThan(0);
    for (const city of state.cities) {
      const known = CITIES_BY_ID.get(city.id);
      expect(known, city.id).toBeDefined();
      expect({ lat: city.lat, lng: city.lng }).toEqual({ lat: known!.lat, lng: known!.lng });
    }
    expect(text).not.toContain('8.123456');
    expect(text).not.toContain('115.654321');
  });

  it('keeps unregistered works at the studio, with no holder', async () => {
    const { state } = await handlerState();
    const open = state.pieces.find((p: any) => p.pieceId === 'UL-006');
    expect(open).toMatchObject({ atStudio: true, status: 'unawakened' });
    expect(open.placedBy).toBeUndefined();
    expect(open.light).toBeUndefined();
  });

  it('drops anything a feed adds that this site does not project', async () => {
    const hostile = JSON.parse(JSON.stringify(FEED.response));
    for (const light of hostile.state.lights) {
      for (const identity of light.identity) {
        identity.email = 'keeper@example.com';
        identity.hiddenLight = { name: 'Secret Look', colors: ['#000000'], updatedAt: 1 };
        identity.privateText = 'PRIVATE_INTENTION_TEXT';
        identity.birthPlace = { lat: -8.123456, lng: 115.654321 };
        identity.hidden_at = 1765100000000;
      }
    }
    const { text } = await handlerState(hostile);
    for (const needle of ['keeper@example.com', 'Secret Look', 'PRIVATE_INTENTION_TEXT', '8.123456', 'hidden_at']) {
      expect(text, needle).not.toContain(needle);
    }
  });

  it('drops a malformed light in either shape, through the handler and the internal reader', async () => {
    const collector = JSON.parse(JSON.stringify(FEED.response));
    collector.state.lights[0].identity[0].light = { name: '<script>', colors: 'red', updatedAt: 'x' };
    collector.state.lights[2].identity[0].light = { name: 'x'.repeat(200), colors: [] };
    const first = await handlerState(collector);
    const lights = first.state.pieces.filter((p: any) => p.light).map((p: any) => p.light);
    for (const light of lights) {
      expect(light.name.length).toBeLessThanOrEqual(80);
      expect(Array.isArray(light.colors)).toBe(true);
    }
    expect(first.state.pieces.find((p: any) => p.pieceId === 'UL-003').light).toBeUndefined();

    const legacy = {
      ok: true,
      state: {
        generatedAt: '2026-12-15T00:00:00.000Z',
        schemaVersion: 2,
        pieces: [
          { pieceId: 'UL-001', cityId: null, status: 'seeking', light: { name: 42, colors: ['#fff'] } },
          { pieceId: 'UL-002', cityId: null, status: 'seeking', light: { name: 'Fine', colors: ['#00ff00', 'nope'] } },
        ],
        cities: [],
      },
    };
    const passed = await handlerState(legacy);
    expect(passed.state.pieces[0].light).toBeUndefined();
    expect(passed.state.pieces[1].light).toEqual({ name: 'Fine', colors: ['#00ff00'], updatedAt: 0 });

    stubFeed(legacy);
    const internal = await readCanonicalAtlasState(new Request('https://mandalacodes.com/x'), {
      ATLAS_CANONICAL_URL: 'https://adrianrasmussen.com/api/atlas',
    });
    expect(internal?.pieces[0].light).toBeUndefined();
  });

  it('reads the recorded feed the same way through the internal reader', async () => {
    stubFeed();
    const state = await readCanonicalAtlasState(new Request('https://mandalacodes.com/x'), {
      ATLAS_CANONICAL_URL: 'https://adrianrasmussen.com/api/atlas',
    });
    expect(state?.pieces.filter((p) => p.light).map((p) => p.pieceId)).toEqual(['UL-001', 'UL-003']);
    for (const value of FORBIDDEN) expect(JSON.stringify(state), value).not.toContain(value);
  });
});
