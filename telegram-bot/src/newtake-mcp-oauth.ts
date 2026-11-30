import { randomBytes, randomUUID } from 'node:crypto';
import { NEWTAKE_MCP_ORIGIN, NEWTAKE_MCP_RESOURCE, NEWTAKE_MCP_SCOPE, NewtakeMcpRemote,
  newtakeMcpTransport, type McpTransport } from './newtake-mcp-http';
import { NewtakeMcpStore, mcpHash } from './newtake-mcp-store';
import { inspectNewtakeMcp, NewtakeMcpReadClient } from './newtake-mcp-client';

const nonce = () => randomBytes(32).toString('base64url');
export function newtakeMcpPublicBase(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw Error('MCP_PUBLIC_HTTPS_REQUIRED'); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash
    || (url.pathname !== '/' && url.pathname !== '') || url.port
    || !host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':') || host.startsWith('[')
    || /(^|\.)(localhost|local|internal|test|invalid)$/.test(host)) throw Error('MCP_PUBLIC_HTTPS_REQUIRED');
  return url.origin;
}
export class NewtakeMcpOAuth {
  private readonly remote: NewtakeMcpRemote;
  constructor(
    readonly store: NewtakeMcpStore, private readonly base: () => string,
    private readonly admin: (owner: string) => Promise<boolean>,
    private readonly send: McpTransport = newtakeMcpTransport,
  ) { this.remote = new NewtakeMcpRemote(send); }
  async createLink(owner: string) {
    if (!await this.admin(owner)) throw Error('MCP_ADMIN_REQUIRED');
    const base = newtakeMcpPublicBase(this.base()), ticket = nonce();
    await this.store.launch(ticket, owner);
    return `${base}/admin/newtake-mcp/connect/${ticket}`;
  }
  async validLink(ticket: string) {
    if (!/^[a-zA-Z0-9_-]{43}$/.test(ticket)) return false;
    const owner = await this.store.launchOwner(ticket);
    return !!owner && await this.admin(owner);
  }
  async begin(ticket: string, browser: string) {
    if (!await this.validLink(ticket) || !/^[a-zA-Z0-9_-]{43}$/.test(browser)) throw Error('MCP_LINK_EXPIRED');
    const owner = await this.store.consumeLaunch(ticket);
    if (!owner || !await this.admin(owner)) throw Error('MCP_ADMIN_REQUIRED');
    const redirectUri = `${newtakeMcpPublicBase(this.base())}/admin/newtake-mcp/callback`;
    const clientId = await this.remote.register(redirectUri), state = nonce(), verifier = nonce();
    await this.store.createFlow(state, browser, { owner, verifier, clientId, redirectUri });
    const url = new URL('/authorize', NEWTAKE_MCP_ORIGIN);
    url.search = new URLSearchParams({
      response_type: 'code', client_id: clientId, redirect_uri: redirectUri, scope: NEWTAKE_MCP_SCOPE,
      resource: NEWTAKE_MCP_RESOURCE, state,
      code_challenge: Buffer.from(mcpHash(verifier), 'hex').toString('base64url'), code_challenge_method: 'S256',
    }).toString();
    return url.href;
  }
  async callback(input: { state: string; code?: string; error?: string; issuer?: string }, browser: string) {
    if (!/^[a-zA-Z0-9_-]{43}$/.test(input.state) || !/^[a-zA-Z0-9_-]{43}$/.test(browser)
      || (input.issuer && input.issuer !== `${NEWTAKE_MCP_ORIGIN}/`)) throw Error('MCP_CALLBACK_INVALID');
    const owner = await this.store.flowOwner(input.state, browser);
    if (!owner || !await this.admin(owner)) throw Error('MCP_CALLBACK_INVALID');
    const flow = await this.store.consumeFlow(input.state, browser);
    if (!flow) throw Error('MCP_CALLBACK_INVALID');
    try {
      if (input.error) throw Error('MCP_AUTH_CANCELLED');
      if (!input.code || input.code.length > 8000 || /[\r\n]/.test(input.code)) throw Error('MCP_CALLBACK_INVALID');
      const tokens = await this.remote.exchange(input.code, flow.verifier, flow.clientId, flow.redirectUri);
      if (!await this.admin(owner)) throw Error('MCP_ADMIN_REQUIRED');
      await this.store.saveTokens(owner, flow.attempt, tokens);
    } catch {
      await this.store.reconnectRequired(owner, flow.attempt);
      throw Error('MCP_AUTH_NOT_COMPLETED');
    }
  }
  private async access(owner: string) {
    const session = await this.store.session(owner);
    if (session.refresh_lock) {
      if (Date.now() - new Date(session.refresh_started_at).getTime() > 90000) {
        await this.store.reconnectRequired(owner, session.attempt, { lock: session.refresh_lock });
        throw Error('MCP_AUTH_REQUIRED');
      }
      throw Error('MCP_REFRESH_BUSY');
    }
    if (new Date(session.tokens.expires).getTime() > Date.now() + 60000) return session;
    const lock = randomUUID();
    // Fence against the exact token revision read above, not just an unlocked row.
    // Another worker may have already rotated the token and released its lock.
    if (!await this.store.lockRefresh(owner, session.attempt, lock, session.tokens_cipher)) throw Error('MCP_REFRESH_BUSY');
    try {
      const tokens = await this.remote.refresh(session.tokens);
      await this.store.saveTokens(owner, session.attempt, tokens, lock);
      return await this.store.session(owner);
    } catch {
      // A rotated token lost on an ambiguous response is NOT replayed. Require fresh authorization.
      await this.store.reconnectRequired(owner, session.attempt, { lock });
      throw Error('MCP_AUTH_REQUIRED');
    }
  }
  async inspect(owner: string) {
    if (!await this.admin(owner)) throw Error('MCP_ADMIN_REQUIRED');
    const session = await this.access(owner);
    try {
      const report = await inspectNewtakeMcp(new NewtakeMcpReadClient(session.tokens.access, this.send));
      if (!await this.admin(owner)) throw Error('MCP_ADMIN_REQUIRED');
      await this.store.saveReport(owner, session.attempt, report);
      return report;
    } catch (error) {
      if ((error as Error).message === 'MCP_AUTH_REQUIRED') {
        await this.store.reconnectRequired(owner, session.attempt, { cipher: session.tokens_cipher });
      }
      throw error;
    }
  }
}
