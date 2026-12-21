import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';

export type ApiFinderKeyStatus = 'available' | 'invalid' | 'low_credit';
export type ApiFinderCredential = { id: number; hash: string; key: string };
export type ApiFinderKeyFailure = 'invalid' | 'low_credit';

export function parseApiFinderKeys(raw: string): string[] {
  const values = raw.split(/[\r\n,]+/).map(value => value.trim()).filter(Boolean);
  if (values.length > 100 || values.some(value => value.length < 8 || value.length > 2048
    || /[\s"'`<>\\]/.test(value))) {
    throw Error('API_FINDER_KEYS_INVALID');
  }
  return [...new Set(values)];
}

export class ApiFinderKeyPool {
  private readonly crypto: OctopusxCrypto;

  constructor(
    private readonly db: Pool,
    secret: string | undefined,
    private readonly source: () => string = () => process.env.API_FINDER_API_KEY ?? '',
  ) {
    this.crypto = new OctopusxCrypto(secret, 'api-finder');
  }

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS api_finder_key_pool (
      id BIGSERIAL UNIQUE NOT NULL,
      key_hash TEXT PRIMARY KEY,
      key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','invalid','low_credit')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      checked_at TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ
    )`);
  }

  async addKeys(values: string[]) {
    const keys = parseApiFinderKeys(values.join('\n'));
    if (!keys.length) throw Error('API_FINDER_KEYS_REQUIRED');
    const rows = keys.map(key => ({
      hash: this.crypto.fingerprint(key),
      cipher: this.crypto.encrypt(key),
    }));
    return (await this.db.query(`INSERT INTO api_finder_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }

  async sync() {
    const keys = parseApiFinderKeys(this.source());
    return keys.length ? this.addKeys(keys) : 0;
  }

  private decode(row: any): ApiFinderCredential {
    if (!row) throw Error('API_FINDER_KEY_NOT_FOUND');
    let key: string;
    try { key = this.crypto.decrypt(row.key_cipher); }
    catch { throw Error('API_FINDER_KEY_DECRYPT_FAILED'); }
    if (this.crypto.fingerprint(key) !== row.key_hash) throw Error('API_FINDER_KEY_INTEGRITY_FAILED');
    return { id: Number(row.id), hash: row.key_hash, key };
  }

  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const row of (await this.db.query(
      'SELECT id,key_hash,key_cipher FROM api_finder_key_pool ORDER BY id',
    )).rows) this.decode(row);
  }

  async reserve(excluded: string[] = []): Promise<ApiFinderCredential | undefined> {
    const row = (await this.db.query(`UPDATE api_finder_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM api_finder_key_pool WHERE enabled AND status='available'
        AND NOT(key_hash=ANY($1::text[]))
        ORDER BY last_used_at ASC NULLS FIRST,id
        FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded])).rows[0];
    return row ? this.decode(row) : undefined;
  }

  async availableCount(excluded: string[] = []) {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM api_finder_key_pool
      WHERE enabled AND status='available' AND NOT(key_hash=ANY($1::text[]))`, [excluded])).rows[0].n as number;
  }

  async stats() {
    return (await this.db.query(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER(WHERE enabled AND status='available')::int AS available,
      COUNT(*) FILTER(WHERE status='low_credit')::int AS low_credit,
      COUNT(*) FILTER(WHERE status='invalid')::int AS invalid
      FROM api_finder_key_pool`)).rows[0];
  }

  async list() {
    return (await this.db.query(`SELECT id,enabled,status,created_at,checked_at,last_used_at
      FROM api_finder_key_pool ORDER BY id LIMIT 50`)).rows;
  }

  async mark(hash: string, status: ApiFinderKeyFailure) {
    if (!['invalid', 'low_credit'].includes(status)) throw Error('API_FINDER_KEY_STATUS_INVALID');
    await this.db.query(`UPDATE api_finder_key_pool SET status=$2,checked_at=NOW()
      WHERE key_hash=$1`, [hash, status]);
  }

  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('API_FINDER_KEY_ID_INVALID');
    return !!(await this.db.query(`UPDATE api_finder_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END
      WHERE id=$1 RETURNING id`, [id, enabled])).rowCount;
  }
}

function retryableFailure(error: unknown): ApiFinderKeyFailure | undefined {
  const code = error instanceof Error ? error.message : '';
  if (code === 'API_FINDER_KEY_INVALID' || code === 'API_FINDER_KLING45_KEY_INVALID') return 'invalid';
  if (code === 'API_FINDER_INSUFFICIENT_BALANCE'
    || code === 'API_FINDER_KLING45_INSUFFICIENT_BALANCE') return 'low_credit';
  return undefined;
}

export async function withApiFinderCredential<T>(
  pool: ApiFinderKeyPool,
  generate: (credential: ApiFinderCredential, accepted: () => void) => Promise<T>,
): Promise<T> {
  const excluded: string[] = [];
  let lastError: unknown;
  while (true) {
    const credential = await pool.reserve(excluded);
    if (!credential) {
      if (lastError) throw lastError;
      throw Error('API_FINDER_KEY_POOL_EMPTY');
    }
    excluded.push(credential.hash);
    let accepted = false;
    try {
      return await generate(credential, () => { accepted = true; });
    } catch (error) {
      const status = accepted ? undefined : retryableFailure(error);
      if (!status) throw error;
      await pool.mark(credential.hash, status).catch(() => {});
      lastError = error;
    }
  }
}
