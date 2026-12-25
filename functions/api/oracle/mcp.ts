/**
 * POST /api/oracle/mcp — the hosted oracle MCP server.
 *
 * A stateless Streamable-HTTP MCP endpoint: each request is one JSON-RPC
 * message, answered with application/json. The tools are stateless reads, so no
 * sessions and no Durable Objects are needed — it drops straight into Pages.
 *
 * Exposes the read-only PUBLIC tools only; authoring tools stay in the local
 * stdio server. Optionally gated by a shared bearer token (ORACLE_MCP_TOKEN);
 * leave the env var unset for public read-only access.
 *
 * Register in Claude as a custom connector at
 *   https://mandalacodes.com/api/oracle/mcp
 */
import { sameSecret } from '../_lib/sameSecret';
import { dispatch, ToolError, type HostedData } from '../../../lib/oracle/hosted';
import { PUBLIC_TOOL_DEFS } from '../../../lib/oracle/tool-defs';
import type { SearchDoc } from '../../../lib/oracle/ranker';
import type { CanonicalCard } from '../../../lib/oracle/types';
import index from '../../../data/oracle-search-index.json';
import corpusData from '../../../data/oracle-corpus.json';

interface Env { ORACLE_MCP_TOKEN?: string }

const DATA: HostedData = {
  cards: (corpusData as { cards: CanonicalCard[] }).cards,
  docs: index as unknown as SearchDoc[],
};

// Newest first. The client asks for one; we answer with it when we speak it,
// otherwise with the newest we do (the client then decides).
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const rpcResult = (id: unknown, result: unknown) => json({ jsonrpc: '2.0', id, result });
const rpcError = (id: unknown, code: number, message: string) =>
  json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  // optional shared-secret gate
  const required = env.ORACLE_MCP_TOKEN;
  if (required) {
    const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!(await sameSecret(tok, required))) return json({ error: 'unauthorized' }, 401);
  }

  let msg: any;
  try {
    msg = await request.json();
  } catch {
    return rpcError(null, -32700, 'parse error');
  }

  if (Array.isArray(msg)) return rpcError(null, -32600, 'batch requests are not supported');

  // A notification (no id) or a response from the client needs no answer.
  if (msg?.id === undefined || msg?.id === null) return new Response(null, { status: 202 });

  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return rpcResult(msg.id, {
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'oracle', version: '0.2.0' },
      });
    }

    case 'ping':
      return rpcResult(msg.id, {});

    case 'tools/list':
      return rpcResult(msg.id, { tools: PUBLIC_TOOL_DEFS });

    case 'tools/call': {
      const name = msg.params?.name;
      try {
        const value = dispatch(name, msg.params?.arguments ?? {}, DATA);
        return rpcResult(msg.id, { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });
      } catch (e) {
        const text = e instanceof ToolError ? e.message : `internal error: ${(e as Error).message}`;
        return rpcResult(msg.id, { content: [{ type: 'text', text: `Error: ${text}` }], isError: true });
      }
    }

    default:
      return rpcError(msg.id, -32601, `method not found: ${msg.method}`);
  }
};

// A connector client opens a GET asking for an event stream; this server keeps
// no stream, so it says so with 405 as the MCP spec asks. A person opening the
// URL in a browser still gets a short description.
export const onRequestGet = async (context?: { request: Request }) => {
  if ((context?.request.headers.get('accept') || '').includes('text/event-stream')) {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  }
  return json({ server: 'oracle', transport: 'streamable-http (stateless)', tools: PUBLIC_TOOL_DEFS.map((t) => t.name) });
};

// No sessions to end.
export const onRequestDelete = async () => new Response(null, { status: 405, headers: { Allow: 'POST' } });
