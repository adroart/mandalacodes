/**
 * Answers every /.well-known/* request with a plain JSON 404.
 *
 * Without it, Pages serves the app shell (HTTP 200, text/html) for any
 * unknown path. A connector client such as Claude checks
 * /.well-known/oauth-protected-resource and /.well-known/oauth-authorization-server
 * to learn whether the Oracle MCP server (/api/oracle/mcp) needs a sign-in.
 * An HTML page there reads as a broken sign-in setup; a 404 says the server
 * needs none, which is the truth: the Oracle's tools are public.
 *
 * Wired in by functions/.well-known/[[path]].ts (kept apart because the test
 * runner will not load files from a dot folder).
 */
export const noOauthDiscovery = async ({ request }: { request: Request }) =>
  new Response(JSON.stringify({ error: 'not_found', path: new URL(request.url).pathname }), {
    status: 404,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
