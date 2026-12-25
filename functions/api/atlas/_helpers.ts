/**
 * Shared helpers for the Atlas piece-content routes: the Pages context, the
 * JSON response, and the answer given when the art site's table is missing.
 *
 * No HTTP handlers live here. The keeper record itself belongs to the art
 * site; this one only reads it (see _middleware.ts and _canonical.ts).
 */
import type { AuthEnv } from '../_lib/auth';

export interface AtlasEnv extends AuthEnv {
  /** Shared `adrian-website` D1 database (see wrangler.toml). */
  DB?: AtlasD1Database;
}

// Minimal D1 shapes — just what we call, so we don't depend on @cloudflare/workers-types here.
export interface AtlasD1PreparedStatement {
  bind(...values: unknown[]): AtlasD1PreparedStatement;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
  all<T = unknown>(): Promise<{ results: T[] }>;
}
export interface AtlasD1Database {
  prepare(query: string): AtlasD1PreparedStatement;
}

/** True when a D1 error means the 003_atlas_legacy tables don't exist yet
 *  (migration not applied on the shared database). */
export function isMissingTableError(err: unknown): boolean {
  return err instanceof Error && /no such table/i.test(err.message);
}

/** The graceful-degradation response for every legacy endpoint until the
 *  D1 migration lands (it ships via todo/handoff/adrian-website/). */
export function migrationNotApplied(): Response {
  return json(
    {
      ok: false,
      error:
        'The legacy archive is not available yet — D1 migration 003_atlas_legacy has not been applied to the shared database.',
    },
    503,
  );
}

export interface PagesContext<E = AtlasEnv> {
  request: Request;
  env: E;
}

// ---------- JSON responses ----------

export function json(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}
