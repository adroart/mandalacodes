/**
 * The holder's own hidden light on GET /api/account/pieces, and how the note
 * renders. The hide switch lives on the art site; this site only reads.
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getSession = vi.fn();
vi.mock('../../lib/account/auth.server.js', () => ({
  createAuth: () => ({ api: { getSession } }),
}));

const { onRequestGet } = await import('../../functions/api/account/pieces.js');
const { default: PieceLightLine } = await import('../../components/atlas/PieceLightLine');
const { HIDDEN_LIGHT_NOTE } = await import('../../components/account/AccountPieces');

const KEEPER_SCHEMA = `
CREATE TABLE keeper_pieces (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL,
  edition_number INTEGER NOT NULL DEFAULT 0,
  keeper_user_id TEXT,
  recovery_code_hash TEXT NOT NULL UNIQUE,
  current_display_location TEXT,
  registered_at TEXT,
  claimed_at TEXT,
  released_at TEXT,
  public_code TEXT,
  plate_status TEXT NOT NULL DEFAULT 'legacy'
);
CREATE TABLE keeper_intentions (
  id TEXT PRIMARY KEY,
  piece_id TEXT NOT NULL,
  edition_number INTEGER NOT NULL DEFAULT 0,
  author_user_id TEXT,
  kind TEXT NOT NULL,
  body TEXT,
  confirmed_at TEXT,
  created_at TEXT NOT NULL,
  erased_at TEXT
);
`;
const LIGHTS_SCHEMA = `
CREATE TABLE piece_lights (
  public_code TEXT PRIMARY KEY,
  look_name TEXT NOT NULL,
  colors TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  hidden_at INTEGER
);
`;

function d1(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      let values: SQLInputValue[] = [];
      return {
        bind(...args: SQLInputValue[]) {
          values = args;
          return this;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...values) };
        },
      };
    },
  };
}

function piece(db: DatabaseSync, id: string, user: string, code: string | null) {
  db.prepare(
    `INSERT INTO keeper_pieces (id, piece_id, edition_number, keeper_user_id, recovery_code_hash, claimed_at, public_code)
     VALUES (?, 'UL-100', 0, ?, ?, '2026-06-01T00:00:00.000Z', ?)`,
  ).run(id, user, `hash-${id}`, code);
}

function light(db: DatabaseSync, code: string, name: string, colors: string[], hiddenAt: number | null) {
  db.prepare('INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, 1, ?)').run(
    code,
    name,
    JSON.stringify(colors),
    hiddenAt,
  );
}

async function call(db: DatabaseSync) {
  const response = await onRequestGet({
    request: new Request('https://mandalacodes.com/api/account/pieces'),
    env: { DB: d1(db) },
  } as any);
  return { status: response.status, data: await response.json() };
}

describe('hidden light on /api/account/pieces', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = new DatabaseSync(':memory:');
    db.exec(KEEPER_SCHEMA + LIGHTS_SCHEMA);
    getSession.mockReset();
    getSession.mockResolvedValue({
      user: { id: 'user-A', email: 'a@example.com', emailVerified: true },
      session: { id: 's' },
    });
  });

  afterEach(() => db.close());

  it("returns the holder's own hidden light", async () => {
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    light(db, 'AR-AAAAAAAA', 'Slow dawn', ['#ffaa00', '#00ff00'], 123);
    const { status, data } = await call(db);
    expect(status).toBe(200);
    expect(data.pieces[0].hiddenLight).toEqual({
      name: 'Slow dawn',
      colors: ['#ffaa00', '#00ff00'],
      updatedAt: 1,
    });
  });

  it("never returns someone else's hidden light", async () => {
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    piece(db, 'kp-2', 'user-B', 'AR-BBBBBBBB');
    light(db, 'AR-BBBBBBBB', 'Private ember', ['#112233'], 5);
    const { data } = await call(db);
    expect(data.pieces).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain('Private ember');
    expect(data.pieces[0].hiddenLight).toBeUndefined();
  });

  it('leaves a visible light to the public feed', async () => {
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    light(db, 'AR-AAAAAAAA', 'Open look', ['#ffffff'], null);
    const { data } = await call(db);
    expect(data.pieces[0].hiddenLight).toBeUndefined();
    expect(JSON.stringify(data)).not.toContain('Open look');
  });

  it('returns the plate public code for the lights link', async () => {
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    piece(db, 'kp-2', 'user-A', null);
    const { data } = await call(db);
    const codes = data.pieces.map((p: { publicCode: string | null }) => p.publicCode).sort((a: string | null, b: string | null) => String(a).localeCompare(String(b)));
    expect(codes).toEqual(['AR-AAAAAAAA', null]);
  });

  it('ignores a piece with no public code', async () => {
    piece(db, 'kp-1', 'user-A', null);
    light(db, 'AR-AAAAAAAA', 'Orphan', [], 5);
    const { data } = await call(db);
    expect(data.pieces[0].hiddenLight).toBeUndefined();
  });

  it('tolerates a missing piece_lights table', async () => {
    db.exec('DROP TABLE piece_lights');
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    const { status, data } = await call(db);
    expect(status).toBe(200);
    expect(data.pieces).toHaveLength(1);
    expect(data.pieces[0].hiddenLight).toBeUndefined();
  });

  it('tolerates malformed stored colours', async () => {
    piece(db, 'kp-1', 'user-A', 'AR-AAAAAAAA');
    db.prepare("INSERT INTO piece_lights VALUES ('AR-AAAAAAAA', 'Odd', 'not json', 1, 9)").run();
    const { data } = await call(db);
    expect(data.pieces[0].hiddenLight).toEqual({ name: 'Odd', colors: [], updatedAt: 1 });
  });
});

describe('hidden light note rendering', () => {
  const lightValue = { name: 'Slow dawn', colors: ['#ffaa00'], updatedAt: 1 };

  it('shows the look, swatches and the exact note', () => {
    const html = renderToStaticMarkup(
      React.createElement(PieceLightLine, { light: lightValue, note: HIDDEN_LIGHT_NOTE }),
    );
    expect(HIDDEN_LIGHT_NOTE).toBe('Kept off the public record.');
    expect(html).toContain('Slow dawn');
    expect(html).toContain('background-color:#ffaa00');
    expect(html).toContain('Kept off the public record.');
  });

  it('shows no note on an ordinary light', () => {
    const html = renderToStaticMarkup(React.createElement(PieceLightLine, { light: lightValue }));
    expect(html).not.toContain('Kept off');
  });
});
