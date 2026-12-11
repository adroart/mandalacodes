import { describe, expect, it } from 'vitest';

import { onRequestGet, onRequestPost } from '../../functions/api/oracle/mcp';
import { noOauthDiscovery as wellKnown } from '../../functions/_lib/noOauthDiscovery';

const URL_ = 'https://example.test/api/oracle/mcp';

const post = (body: unknown) =>
  onRequestPost({
    request: new Request(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify(body),
    }),
    env: {},
  });

describe('Oracle MCP as a Claude custom connector', () => {
  it('answers initialize in the protocol version the client asks for', async () => {
    const res = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    const body = await res.json() as { result: { protocolVersion: string } };
    expect(body.result.protocolVersion).toBe('2025-06-18');
  });

  it('falls back to its newest version for an unknown one', async () => {
    const res = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } });
    const body = await res.json() as { result: { protocolVersion: string } };
    expect(body.result.protocolVersion).toBe('2025-06-18');
  });

  it('accepts any notification with 202 and no body', async () => {
    for (const method of ['notifications/initialized', 'notifications/cancelled']) {
      const res = await post({ jsonrpc: '2.0', method });
      expect(res.status).toBe(202);
      expect(await res.text()).toBe('');
    }
  });

  it('answers ping', async () => {
    const body = await (await post({ jsonrpc: '2.0', id: 7, method: 'ping' })).json() as { result: unknown };
    expect(body.result).toEqual({});
  });

  it('refuses the event-stream GET with 405 but still describes itself to a browser', async () => {
    const sse = await onRequestGet({ request: new Request(URL_, { headers: { Accept: 'text/event-stream' } }) });
    expect(sse.status).toBe(405);
    const page = await onRequestGet({ request: new Request(URL_) });
    expect(page.status).toBe(200);
  });

  it('says there is no sign-in to discover', async () => {
    for (const p of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-authorization-server', '/.well-known/oauth-protected-resource/api/oracle/mcp']) {
      const res = await wellKnown({ request: new Request(`https://example.test${p}`) });
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('application/json');
    }
  });
});
