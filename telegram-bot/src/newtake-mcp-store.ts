import { createHash, hkdfSync, randomUUID } from 'node:crypto';
import { NewtakeCrypto } from './newtake-crypto';
import type { McpTokens } from './newtake-mcp-http';

export const mcpHash = (value: string) => createHash('sha256').update(value).digest('hex');
interface Db { query(sql: string, params?: any[]): Promise<any> }
export interface McpFlow { owner: string; attempt: string; verifier: string; clientId: string; redirectUri: string }

/** Independent encrypted OAuth store; never imports or mutates browser pool credentials. */
export class NewtakeMcpStore {
  constructor(private readonly db: Db, private readonly secret: string | undefined) {}
  private crypto() {
    if (!this.secret || this.secret.length < 16) throw Error('MCP_ENCRYPTION_UNCONFIGURED');
    const purpose = Buffer.from(hkdfSync('sha256', this.secret, 'newtake-mcp-oauth', 'v1', 32)).toString('base64url');
    return new NewtakeCrypto(purpose);
  }
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS newtake_mcp_connections(
      owner_id BIGINT PRIMARY KEY, attempt UUID NOT NULL, status TEXT NOT NULL,
      tokens_cipher TEXT, expires_at TIMESTAMPTZ, refresh_lock UUID, refresh_started_at TIMESTAMPTZ,
      report JSONB, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.db.query(`CREATE TABLE IF NOT EXISTS newtake_mcp_launches(
      ticket_hash TEXT PRIMARY KEY, owner_id BIGINT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ
    )`);
    await this.db.query(`CREATE TABLE IF NOT EXISTS newtake_mcp_flows(
      state_hash TEXT PRIMARY KEY, owner_id BIGINT NOT NULL, attempt UUID NOT NULL,
      browser_hash TEXT NOT NULL, flow_cipher TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ
    )`);
  }
  async launch(ticket: string, owner: string) {
    this.crypto(); // Fail before issuing any link if encryption is not configured.
    await this.db.query(`INSERT INTO newtake_mcp_launches(ticket_hash,owner_id,expires_at)
      VALUES($1,$2,NOW()+INTERVAL '10 minutes')`, [mcpHash(ticket), owner]);
    await this.db.query('DELETE FROM newtake_mcp_launches WHERE expires_at<NOW()');
    await this.db.query('DELETE FROM newtake_mcp_flows WHERE expires_at<NOW()');
  }
  async launchOwner(ticket: string) {
    const r = await this.db.query(`SELECT owner_id FROM newtake_mcp_launches
      WHERE ticket_hash=$1 AND expires_at>NOW() AND used_at IS NULL`, [mcpHash(ticket)]);
    return r.rows[0] ? String(r.rows[0].owner_id) : null;
  }
  async consumeLaunch(ticket: string) {
    const r = await this.db.query(`UPDATE newtake_mcp_launches SET used_at=NOW()
      WHERE ticket_hash=$1 AND expires_at>NOW() AND used_at IS NULL RETURNING owner_id`, [mcpHash(ticket)]);
    return r.rows[0] ? String(r.rows[0].owner_id) : null;
  }
  async createFlow(state: string, browser: string, input: Omit<McpFlow, 'attempt'>) {
    const flow: McpFlow = { ...input, attempt: randomUUID() };
    await this.db.query(`WITH connection AS (
      INSERT INTO newtake_mcp_connections(owner_id,attempt,status) VALUES($1,$2,'authorizing')
      ON CONFLICT(owner_id) DO UPDATE SET attempt=EXCLUDED.attempt,status='authorizing',tokens_cipher=NULL,
        expires_at=NULL,refresh_lock=NULL,refresh_started_at=NULL,report=NULL,updated_at=NOW()
      RETURNING owner_id
    ) INSERT INTO newtake_mcp_flows(state_hash,owner_id,attempt,browser_hash,flow_cipher,expires_at)
      SELECT $3,owner_id,$2,$4,$5,NOW()+INTERVAL '10 minutes' FROM connection`,
    [flow.owner, flow.attempt, mcpHash(state), mcpHash(browser), this.crypto().encrypt(JSON.stringify(flow))]);
    return flow;
  }
  async flowOwner(state: string, browser: string) {
    const r = await this.db.query(`SELECT f.owner_id FROM newtake_mcp_flows f
      JOIN newtake_mcp_connections c ON c.owner_id=f.owner_id AND c.attempt=f.attempt
      WHERE f.state_hash=$1 AND f.browser_hash=$2 AND f.expires_at>NOW() AND f.used_at IS NULL
        AND c.status='authorizing'`, [mcpHash(state), mcpHash(browser)]);
    return r.rows[0] ? String(r.rows[0].owner_id) : null;
  }
  async consumeFlow(state: string, browser: string): Promise<McpFlow | null> {
    const r = await this.db.query(`UPDATE newtake_mcp_flows f SET used_at=NOW()
      FROM newtake_mcp_connections c WHERE c.owner_id=f.owner_id AND c.attempt=f.attempt
        AND c.status='authorizing' AND f.state_hash=$1 AND f.browser_hash=$2
        AND f.expires_at>NOW() AND f.used_at IS NULL RETURNING f.flow_cipher`,
    [mcpHash(state), mcpHash(browser)]);
    return r.rows[0] ? JSON.parse(this.crypto().decrypt(r.rows[0].flow_cipher)) as McpFlow : null;
  }
  async saveTokens(owner: string, attempt: string, tokens: McpTokens, lock?: string) {
    const r = await this.db.query(`UPDATE newtake_mcp_connections SET status='connected',tokens_cipher=$3,
      expires_at=$4,refresh_lock=NULL,refresh_started_at=NULL,updated_at=NOW()
      WHERE owner_id=$1 AND attempt=$2 AND (
        ($5::uuid IS NULL AND status='authorizing') OR (status='connected' AND refresh_lock=$5::uuid)
      ) RETURNING owner_id`,
    [owner, attempt, this.crypto().encrypt(JSON.stringify(tokens)), tokens.expires, lock ?? null]);
    if (!r.rowCount) throw Error('MCP_CONNECTION_SUPERSEDED');
  }
  async status(owner: string) {
    const r = await this.db.query(`SELECT attempt,status,expires_at,report FROM newtake_mcp_connections WHERE owner_id=$1`, [owner]);
    return r.rows[0] ?? null;
  }
  async session(owner: string) {
    const r = await this.db.query(`SELECT attempt,status,tokens_cipher,expires_at,refresh_lock,refresh_started_at
      FROM newtake_mcp_connections WHERE owner_id=$1`, [owner]);
    const row = r.rows[0];
    if (!row || row.status !== 'connected' || !row.tokens_cipher) throw Error('MCP_AUTH_REQUIRED');
    return { ...row, tokens: JSON.parse(this.crypto().decrypt(row.tokens_cipher)) as McpTokens };
  }
  async lockRefresh(owner: string, attempt: string, lock: string, expectedCipher: string) {
    const r = await this.db.query(`UPDATE newtake_mcp_connections SET refresh_lock=$3,refresh_started_at=NOW()
      WHERE owner_id=$1 AND attempt=$2 AND status='connected' AND refresh_lock IS NULL AND tokens_cipher=$4
      RETURNING owner_id`, [owner, attempt, lock, expectedCipher]);
    return !!r.rowCount;
  }
  async reconnectRequired(owner: string, attempt: string, expected: { lock?: string; cipher?: string } = {}) {
    await this.db.query(`UPDATE newtake_mcp_connections SET status='reconnect',tokens_cipher=NULL,expires_at=NULL,
      refresh_lock=NULL,refresh_started_at=NULL,report=NULL,updated_at=NOW()
      WHERE owner_id=$1 AND attempt=$2 AND (
        ($3::uuid IS NOT NULL AND refresh_lock=$3::uuid) OR
        ($3::uuid IS NULL AND $4::text IS NOT NULL AND status='connected' AND tokens_cipher=$4) OR
        ($3::uuid IS NULL AND $4::text IS NULL AND status='authorizing')
      )`, [owner, attempt, expected.lock ?? null, expected.cipher ?? null]);
  }
  async saveReport(owner: string, attempt: string, report: unknown) {
    const r = await this.db.query(`UPDATE newtake_mcp_connections SET report=$3::jsonb,updated_at=NOW()
      WHERE owner_id=$1 AND attempt=$2 AND status='connected' RETURNING owner_id`, [owner, attempt, JSON.stringify(report)]);
    if (!r.rowCount) throw Error('MCP_CONNECTION_SUPERSEDED');
  }
  async disconnect(owner: string, attempt: string) {
    const r = await this.db.query(`WITH disconnected AS (
      UPDATE newtake_mcp_connections SET status='disconnected',tokens_cipher=NULL,expires_at=NULL,
      refresh_lock=NULL,refresh_started_at=NULL,report=NULL,attempt=$3,updated_at=NOW()
      WHERE owner_id=$1 AND attempt=$2 RETURNING owner_id
    ) DELETE FROM newtake_mcp_launches WHERE owner_id IN(SELECT owner_id FROM disconnected) RETURNING owner_id`,
    [owner, attempt, randomUUID()]);
    // Status is authoritative even if this owner no longer had a launch ticket.
    return (await this.status(owner))?.status === 'disconnected';
  }
}
