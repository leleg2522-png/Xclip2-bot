import https from 'node:https';

export const NEWTAKE_MCP_ORIGIN = 'https://mcp.newtake.ai';
export const NEWTAKE_MCP_RESOURCE = `${NEWTAKE_MCP_ORIGIN}/mcp`;
export const NEWTAKE_MCP_SCOPE = 'newtake:account:read newtake:project:read';
export interface McpResponse { status: number; headers: Record<string, string | undefined>; body: string }
export type McpTransport = (path: string, init?: {
  method?: string; headers?: Record<string, string>; body?: string;
}) => Promise<McpResponse>;

export function mcpSseReply(body: string, id: number): any {
  const events = body.replace(/\r\n/g, '\n').split('\n\n');
  events.pop(); // An SSE event is complete only after its terminating blank line.
  for (const event of events) {
    const data = event.split('\n').filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).trimStart()).join('\n');
    if (!data) continue;
    try { const value = JSON.parse(data); if (value.id === id) return value; } catch {}
  }
}

/** Pinned TLS transport: do not inherit the legacy bot's insecure global TLS/proxy settings. */
export const newtakeMcpTransport: McpTransport = (path, init = {}) => new Promise((resolve, reject) => {
  if (!path.startsWith('/') || path.startsWith('//')) return reject(Error('MCP_INVALID_PATH'));
  const url = new URL(path, NEWTAKE_MCP_ORIGIN);
  if (url.origin !== NEWTAKE_MCP_ORIGIN) return reject(Error('MCP_INVALID_PATH'));
  let expectedId: number | undefined;
  if (path === '/mcp' && init.body) {
    try { const rpc = JSON.parse(init.body); if (typeof rpc.id === 'number') expectedId = rpc.id; } catch {}
  }
  const request = https.request(url, {
    method: init.method ?? 'GET', headers: init.headers,
    rejectUnauthorized: true, minVersion: 'TLSv1.2', timeout: 30000,
  }, response => {
    const chunks: Buffer[] = [];
    let bytes = 0, settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      const headers: Record<string, string | undefined> = {};
      for (const key of ['content-type', 'mcp-session-id']) {
        const value = response.headers[key];
        if (typeof value === 'string') headers[key] = value;
      }
      resolve({ status: response.statusCode ?? 0, headers, body: Buffer.concat(chunks).toString('utf8') });
    };
    response.on('data', (chunk: Buffer) => {
      if (settled) return;
      bytes += chunk.length;
      if (bytes > 1024 * 1024) { response.destroy(); request.destroy(); reject(Error('MCP_RESPONSE_TOO_LARGE')); }
      else {
        chunks.push(chunk);
        if (expectedId !== undefined && response.headers['content-type']?.includes('text/event-stream')
          && mcpSseReply(Buffer.concat(chunks).toString('utf8'), expectedId)) {
          finish(); response.destroy(); // Do not wait for a long-lived SSE connection to close.
        }
      }
    });
    response.on('error', () => reject(Error('MCP_NETWORK_ERROR')));
    response.on('end', finish);
  });
  request.on('timeout', () => request.destroy());
  request.on('error', () => reject(Error('MCP_NETWORK_ERROR')));
  if (init.body) request.write(init.body);
  request.end();
});

export function mcpJson(response: McpResponse): any {
  if (response.status === 401 || response.status === 403) throw Error('MCP_AUTH_REQUIRED');
  if (response.status < 200 || response.status > 299) throw Error('MCP_UPSTREAM_REJECTED');
  try {
    const value = JSON.parse(response.body);
    if (!value || typeof value !== 'object') throw Error();
    return value;
  } catch { throw Error('MCP_INVALID_RESPONSE'); }
}

export interface McpTokens { access: string; refresh: string; expires: string; clientId: string; redirectUri: string }
export class NewtakeMcpRemote {
  constructor(private readonly send: McpTransport = newtakeMcpTransport) {}
  async register(redirectUri: string) {
    const metadata = mcpJson(await this.send('/.well-known/oauth-authorization-server'));
    const expected = { issuer: `${NEWTAKE_MCP_ORIGIN}/`, authorization_endpoint: `${NEWTAKE_MCP_ORIGIN}/authorize`,
      token_endpoint: `${NEWTAKE_MCP_ORIGIN}/token`, registration_endpoint: `${NEWTAKE_MCP_ORIGIN}/register` };
    if (Object.entries(expected).some(([k, v]) => metadata[k] !== v)
      || !metadata.grant_types_supported?.includes('refresh_token')
      || !metadata.code_challenge_methods_supported?.includes('S256')
      || !metadata.token_endpoint_auth_methods_supported?.includes('none')) throw Error('MCP_OAUTH_UNSUPPORTED');
    const registration = mcpJson(await this.send('/register', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        client_name: 'Xclip bot — Newtake inspection', redirect_uris: [redirectUri],
        grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
        token_endpoint_auth_method: 'none', scope: NEWTAKE_MCP_SCOPE,
      }) }));
    if (typeof registration.client_id !== 'string' || !registration.client_id.length
      || registration.client_id.length > 2000 || /[\r\n]/.test(registration.client_id)
      || (registration.token_endpoint_auth_method && registration.token_endpoint_auth_method !== 'none')) {
      throw Error('MCP_REGISTRATION_UNSUPPORTED');
    }
    return registration.client_id as string;
  }
  private async token(params: Record<string, string>, clientId: string, redirectUri: string): Promise<McpTokens> {
    // Authorization code and refresh exchanges are each attempted ONCE, never replayed on a timeout.
    const data = mcpJson(await this.send('/token', { method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...params, client_id: clientId, resource: NEWTAKE_MCP_RESOURCE }).toString() }));
    if (String(data.token_type).toLowerCase() !== 'bearer' || typeof data.access_token !== 'string'
      || !data.access_token.length || data.access_token.length > 32000 || /[\r\n]/.test(data.access_token)
      || !Number.isFinite(data.expires_in) || data.expires_in <= 0 || data.expires_in > 366 * 86400) {
      throw Error('MCP_TOKEN_RESPONSE_UNSUPPORTED');
    }
    if (data.scope !== undefined && (typeof data.scope !== 'string'
      || data.scope.split(/\s+/).filter(Boolean).some((scope: string) => !NEWTAKE_MCP_SCOPE.split(' ').includes(scope)))) {
      throw Error('MCP_SCOPE_UNEXPECTED');
    }
    const refresh = data.refresh_token ?? params.refresh_token;
    if (typeof refresh !== 'string' || !refresh.length || refresh.length > 32000) throw Error('MCP_REFRESH_TOKEN_REQUIRED');
    return { access: data.access_token, refresh, expires: new Date(Date.now() + data.expires_in * 1000).toISOString(),
      clientId, redirectUri };
  }
  exchange(code: string, verifier: string, clientId: string, redirectUri: string) {
    return this.token({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri },
      clientId, redirectUri);
  }
  refresh(tokens: McpTokens) {
    return this.token({ grant_type: 'refresh_token', refresh_token: tokens.refresh }, tokens.clientId, tokens.redirectUri);
  }
}
