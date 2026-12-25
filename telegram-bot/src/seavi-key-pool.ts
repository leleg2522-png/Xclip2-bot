import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import { SeaviError } from './seavi-client';

export type SeaviKeyStatus = 'available' | 'invalid' | 'low_credit' | 'rate_limited';
export type SeaviCredential = { id: number; hash: string; key: string };

export function parseSeaviKeys(raw: string): string[] {
  const values = raw.split(/[\r\n,]+/).map(value => value.trim()).filter(Boolean);
  if (values.length > 100 || values.some(value =>
    !value.startsWith('sea-') || value.length > 2_048 || /[\s"'`<>\\]/.test(value))) {
    throw new Error('SEAVI_KEYS_INVALID');
  }
  return [...new Set(values)];
}

export class SeaviKeyPool {
  private readonly crypto: OctopusxCrypto;

  constructor(private readonly db: Pool, secret: string | undefined) {
    this.crypto = new OctopusxCrypto(secret, 'seavi');
  }

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS seavi_key_pool (
      id BIGSERIAL UNIQUE NOT NULL,
      key_hash TEXT PRIMARY KEY,
      key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','invalid','low_credit','rate_limited')),
      checked_at TIMESTAMPTZ,
      cooldown_until TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
  }

  async addKeys(values: string[]) {
    const keys = parseSeaviKeys(values.join('\n'));
    if (!keys.length) throw new Error('SEAVI_KEYS_REQUIRED');
    const rows = keys.map(key => ({
      hash: this.crypto.fingerprint(key),
      cipher: this.crypto.encrypt(key),
    }));
    return (await this.db.query(`INSERT INTO seavi_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }

  private decode(row: any): SeaviCredential {
    if (!row) throw new Error('SEAVI_KEY_NOT_FOUND');
    let key: string;
    try { key = this.crypto.decrypt(row.key_cipher); }
    catch { throw new Error('SEAVI_KEY_DECRYPT_FAILED'); }
    if (this.crypto.fingerprint(key) !== row.key_hash) throw new Error('SEAVI_KEY_INTEGRITY_FAILED');
    return { id: Number(row.id), hash: row.key_hash, key };
  }

  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const row of (await this.db.query(
      'SELECT id,key_hash,key_cipher FROM seavi_key_pool ORDER BY id',
    )).rows) this.decode(row);
  }

  async entry(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('SEAVI_KEY_ID_INVALID');
    return this.decode((await this.db.query(
      'SELECT id,key_hash,key_cipher FROM seavi_key_pool WHERE id=$1', [id],
    )).rows[0]);
  }

  async reserve(excluded: string[] = []): Promise<SeaviCredential | undefined> {
    const row = (await this.db.query(`UPDATE seavi_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM seavi_key_pool
        WHERE enabled AND NOT(key_hash=ANY($1::text[]))
          AND (status='available' OR (status='rate_limited' AND cooldown_until<=NOW()))
        ORDER BY last_used_at ASC NULLS FIRST,id
        FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded])).rows[0];
    return row ? this.decode(row) : undefined;
  }

  async availableCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM seavi_key_pool
      WHERE enabled AND (status='available' OR (status='rate_limited' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }

  async list() {
    return (await this.db.query(`SELECT id,enabled,status,checked_at,last_used_at
      FROM seavi_key_pool ORDER BY id LIMIT 50`)).rows;
  }

  async mark(hash: string, status: SeaviKeyStatus) {
    if (!['available', 'invalid', 'low_credit', 'rate_limited'].includes(status)) {
      throw new Error('SEAVI_KEY_STATUS_INVALID');
    }
    await this.db.query(`UPDATE seavi_key_pool SET status=$2,checked_at=NOW(),
      cooldown_until=CASE WHEN $2='rate_limited' THEN NOW()+INTERVAL '60 seconds' ELSE NULL END
      WHERE key_hash=$1`, [hash, status]);
  }

  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('SEAVI_KEY_ID_INVALID');
    return !!(await this.db.query(`UPDATE seavi_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL
      WHERE id=$1 RETURNING id`, [id, enabled])).rowCount;
  }
}

function retryableRejection(error: unknown): SeaviKeyStatus | undefined {
  if (!(error instanceof SeaviError)) return undefined;
  if (error.httpStatus === 401 || error.httpStatus === 403) return 'invalid';
  if (error.httpStatus === 429) return 'rate_limited';
  return undefined;
}

export async function withSeaviCredential<T>(
  pool: SeaviKeyPool,
  run: (credential: SeaviCredential, accepted: () => void) => Promise<T>,
): Promise<T> {
  const excluded: string[] = [];
  let lastError: unknown;
  while (true) {
    const credential = await pool.reserve(excluded);
    if (!credential) {
      if (lastError) throw lastError;
      throw new Error('SEAVI_KEY_POOL_EMPTY');
    }
    excluded.push(credential.hash);
    let accepted = false;
    try {
      return await run(credential, () => { accepted = true; });
    } catch (error) {
      if (accepted) throw error;
      const status = retryableRejection(error);
      if (!status) {
        if (error instanceof SeaviError && error.httpStatus === 402) {
          await pool.mark(credential.hash, 'low_credit').catch(() => {});
        }
        throw error;
      }
      await pool.mark(credential.hash, status).catch(() => {});
      lastError = error;
    }
  }
}
