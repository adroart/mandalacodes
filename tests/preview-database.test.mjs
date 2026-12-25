import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

// A preview must never be bound to the live shared database. Pages uses the
// top-level bindings for previews unless [env.preview] repeats them, so this
// guards both that the section exists and that it names a different database.
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const ids = (text) => [...text.matchAll(/^database_id\s*=\s*"([^"]+)"/gm)].map((m) => m[1]);

test('previews use their own database, never the live one', () => {
  const at = toml.indexOf('\n[env.preview]');
  assert.ok(at > 0, 'wrangler.toml needs an [env.preview] section');
  const [live] = ids(toml.slice(0, at));
  const preview = ids(toml.slice(at));
  assert.ok(live, 'the live database id is declared');
  assert.equal(preview.length, 1, 'the preview declares exactly one database');
  assert.notEqual(preview[0], live);
});

test('the preview repeats every live binding except the private recordings and wall', () => {
  const at = toml.indexOf('\n[env.preview]');
  const names = (text) => [...text.matchAll(/^(?:binding|name)\s*=\s*"([^"]+)"/gm)].map((m) => m[1]).filter((n) => n !== 'mandalacodes').sort();
  assert.ok(names(toml.slice(0, at)).includes('ORACLE_PRIVATE'));
  assert.deepEqual(names(toml.slice(at)), names(toml.slice(0, at)).filter((n) => n !== 'ORACLE_PRIVATE'));
});
