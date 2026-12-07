import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import {
  OneOverWan3Client,
  OneOverWan3Error,
  type OneOverWan3Input,
  type OneOverWan3Result,
} from './oneover-wan3';

export type OneOverWan3KeyStatus = 'available' | 'invalid' | 'unavailable' | 'cooldown';
export type OneOverWan3Credential = { id: number; hash: string; key: string };
const MAX_PRE_SUBMIT_KEY_ATTEMPTS = 5;

export function parseOneOverWan3Keys(raw: string): string[] {
  const keys = raw.split(/[\r\n,]+/).map(value => value.trim()).filter(Boolean);
  if (keys.length > 50 || keys.some(key =>
    key.length > 2048 || !/^oo_live_[^\s"'`<>\\]+$/.test(key))) {
    throw Error('ONEOVER_WAN3_KEYS_INVALID');
  }
  return [...new Set(keys)];
}

export function oneOverWan3KeyRejection(error: unknown): OneOverWan3KeyStatus | undefined {
  const code = error instanceof OneOverWan3Error ? error.code : '';
  if (code === 'ONEOVER_WAN3_UNCONFIGURED' || code === 'ONEOVER_WAN3_SUBMIT_HTTP_401') return 'invalid';
  if (code === 'ONEOVER_WAN3_SUBMIT_HTTP_403') return 'unavailable';
  if (code === 'ONEOVER_WAN3_SUBMIT_HTTP_429') return 'cooldown';
  return undefined;
}

export class OneOverWan3KeyPool {
  private readonly crypto: OctopusxCrypto;

  constructor(private readonly db: Pool, secret: string | undefined) {
    this.crypto = new OctopusxCrypto(secret, 'oneover-wan3');
  }

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS oneover_wan3_key_pool (
      id BIGSERIAL UNIQUE NOT NULL,
      key_hash TEXT PRIMARY KEY,
      key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','invalid','unavailable','cooldown')),
      cooldown_until TIMESTAMPTZ,
      checked_at TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query(`CREATE INDEX IF NOT EXISTS oneover_wan3_key_pool_available_idx
      ON oneover_wan3_key_pool(enabled,status,last_used_at,id)`);
  }

  async addKeys(values: string[]) {
    const keys = parseOneOverWan3Keys(values.join('\n'));
    if (!keys.length) throw Error('ONEOVER_WAN3_KEYS_REQUIRED');
    const rows = keys.map(key => ({
      hash: this.crypto.fingerprint(key),
      cipher: this.crypto.encrypt(key),
    }));
    return (await this.db.query(`INSERT INTO oneover_wan3_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }

  private decode(row: any): OneOverWan3Credential {
    if (!row) throw Error('ONEOVER_WAN3_KEY_NOT_FOUND');
    let key: string;
    try { key = this.crypto.decrypt(row.key_cipher); }
    catch { throw Error('ONEOVER_WAN3_KEY_DECRYPT_FAILED'); }
    if (this.crypto.fingerprint(key) !== row.key_hash) throw Error('ONEOVER_WAN3_KEY_INTEGRITY_FAILED');
    return { id: Number(row.id), hash: row.key_hash, key };
  }

  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const row of (await this.db.query(
      'SELECT id,key_hash,key_cipher FROM oneover_wan3_key_pool',
    )).rows) this.decode(row);
  }

  async reserve(excluded: string[] = []): Promise<OneOverWan3Credential | undefined> {
    const row = (await this.db.query(`UPDATE oneover_wan3_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM oneover_wan3_key_pool WHERE enabled
        AND NOT(key_hash=ANY($1::text[]))
        AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))
        ORDER BY last_used_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded])).rows[0];
    return row ? this.decode(row) : undefined;
  }

  async availableCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM oneover_wan3_key_pool WHERE enabled
      AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }

  async list() {
    return (await this.db.query(`SELECT id,enabled,status,checked_at,last_used_at
      FROM oneover_wan3_key_pool ORDER BY id LIMIT 50`)).rows;
  }

  async mark(hash: string, status: OneOverWan3KeyStatus) {
    if (!['available', 'invalid', 'unavailable', 'cooldown'].includes(status)) {
      throw Error('ONEOVER_WAN3_KEY_STATUS_INVALID');
    }
    await this.db.query(`UPDATE oneover_wan3_key_pool SET status=$2,checked_at=NOW(),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END
      WHERE key_hash=$1`, [hash, status]);
  }

  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('ONEOVER_WAN3_KEY_ID_INVALID');
    return !!(await this.db.query(`UPDATE oneover_wan3_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL
      WHERE id=$1 RETURNING id`, [id, enabled])).rowCount;
  }
}

export async function generateOneOverWan3FromPool(
  input: OneOverWan3Input,
  pool: Pick<OneOverWan3KeyPool, 'reserve' | 'mark'>,
  createClient: (key: string) => Pick<OneOverWan3Client, 'generate'> =
    key => new OneOverWan3Client(key),
): Promise<OneOverWan3Result> {
  const excluded: string[] = [];
  while (excluded.length < MAX_PRE_SUBMIT_KEY_ATTEMPTS) {
    const credential = await pool.reserve(excluded);
    if (!credential) throw new OneOverWan3Error('ONEOVER_WAN3_NO_AVAILABLE_KEY');
    try {
      return await createClient(credential.key).generate(input);
    } catch (error) {
      const status = oneOverWan3KeyRejection(error);
      if (status) {
        await pool.mark(credential.hash, status);
        excluded.push(credential.hash);
        continue;
      }
      const code = error instanceof OneOverWan3Error ? error.code : '';
      const postSubmitStatus: OneOverWan3KeyStatus | undefined =
        code === 'ONEOVER_WAN3_POLL_HTTP_401' ? 'invalid'
          : code === 'ONEOVER_WAN3_POLL_HTTP_403' ? 'unavailable'
            : code === 'ONEOVER_WAN3_POLL_HTTP_429' ? 'cooldown' : undefined;
      if (postSubmitStatus) await pool.mark(credential.hash, postSubmitStatus);
      // Once submit may have been accepted, never rotate or replay the generation.
      throw error;
    }
  }
  throw new OneOverWan3Error('ONEOVER_WAN3_NO_AVAILABLE_KEY');
}
