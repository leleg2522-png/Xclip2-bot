import { createHash } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';

export type OctopusxKeyStatus = 'available' | 'invalid' | 'low_credit' | 'cooldown';
// Includes uncertain submissions after refund: they must not free a key for another paid job.
export const octopusxKeyBusySql = `SELECT 1 FROM octopusx_video_jobs j
  WHERE j.api_key_hash=p.key_hash AND NOT j.provider_terminal
    AND (j.stage NOT IN ('queued','delivered','refunded')
      OR (j.stage='refunded' AND j.submit_started_at IS NOT NULL))`;
export function parseOctopusxKeys(primary = '', extraJson = ''): string[] {
  let extra: unknown = [];
  try { if (extraJson.trim()) extra = JSON.parse(extraJson); }
  catch { throw Error('OCTOPUSX_KEYS_INVALID'); }
  if (!Array.isArray(extra)) throw Error('OCTOPUSX_KEYS_INVALID');
  const values: unknown[] = [...primary.split(/[\r\n,]+/).map(value => value.trim()).filter(Boolean), ...extra];
  if (values.length > 100 || values.some(value => typeof value !== 'string' || value.trim().length < 8 ||
    value.trim().length > 2048 || /[\s"'`<>\\]/.test(value.trim()))) throw Error('OCTOPUSX_KEYS_INVALID');
  return [...new Set((values as string[]).map(value => value.trim()))];
}
export function octopusxKeyHash(key: string) { return createHash('sha256').update(key).digest('hex'); }
export class OctopusxKeyPool {
  constructor(readonly db: Pool, private readonly crypto: OctopusxCrypto, private readonly source: () => string[] =
    () => parseOctopusxKeys(process.env.OCTOPUSX_API_KEY, process.env.OCTOPUSX_API_KEYS_JSON)) {}
  async hashes(): Promise<string[]> {
    return (await this.db.query('SELECT key_hash FROM octopusx_key_pool WHERE key_cipher IS NOT NULL ORDER BY id'))
      .rows.map(row => row.key_hash);
  }
  async credential(hash?: string) {
    const row = hash
      ? (await this.db.query('SELECT key_hash,key_cipher FROM octopusx_key_pool WHERE key_hash=$1', [hash])).rows[0]
      : (await this.db.query(`SELECT key_hash,key_cipher FROM octopusx_key_pool WHERE key_cipher IS NOT NULL
          AND enabled AND consumed_at IS NULL
          AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))
          ORDER BY last_used_at ASC NULLS FIRST,id LIMIT 1`)).rows[0];
    if (!row?.key_cipher) throw Error('OCTOPUSX_KEY_NOT_FOUND');
    const key = this.crypto.decrypt(row.key_cipher);
    if (octopusxKeyHash(key) !== row.key_hash) throw Error('OCTOPUSX_KEY_INTEGRITY_FAILED');
    return key;
  }
  async ensureSchema() {
    // Actual API keys are encrypted with the existing bot secret, not stored as plaintext.
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_key_pool (
      id BIGSERIAL UNIQUE NOT NULL, key_hash TEXT PRIMARY KEY, key_cipher TEXT,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','invalid','low_credit','cooldown')),
      cooldown_until TIMESTAMPTZ, last_used_at TIMESTAMPTZ, checked_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query('ALTER TABLE octopusx_key_pool ADD COLUMN IF NOT EXISTS key_cipher TEXT');
    await this.db.query('ALTER TABLE octopusx_key_pool ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ');
  }
  async addKeys(values: string[]) {
    const keys = parseOctopusxKeys('', JSON.stringify(values));
    if (!keys.length) throw Error('OCTOPUSX_KEYS_REQUIRED');
    const rows = keys.map(key => ({ hash: octopusxKeyHash(key), cipher: this.crypto.encrypt(key) }));
    return (await this.db.query(`INSERT INTO octopusx_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO UPDATE SET key_cipher=EXCLUDED.key_cipher
        WHERE octopusx_key_pool.key_cipher IS NULL AND octopusx_key_pool.consumed_at IS NULL
      RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }
  async sync() {
    // Optional first-boot import runs in Railway with Railway's SESSION_SECRET.
    const keys = parseOctopusxKeys('', JSON.stringify(this.source()));
    return keys.length ? this.addKeys(keys) : 0;
  }
  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const hash of await this.hashes()) await this.credential(hash);
  }
  async availableCount(excluded: string[] = []) {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM octopusx_key_pool
      WHERE key_cipher IS NOT NULL AND consumed_at IS NULL AND NOT(key_hash=ANY($1::text[])) AND enabled
      AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))`,
    [excluded])).rows[0].n as number;
  }
  async list() {
    return (await this.db.query(`SELECT id,enabled,status,checked_at,last_used_at,consumed_at,key_cipher IS NOT NULL AS has_key,
      (SELECT COUNT(*)::int FROM octopusx_video_jobs j WHERE j.api_key_hash=p.key_hash
        AND NOT j.provider_terminal AND
          (j.stage NOT IN ('queued','refunded') OR (j.stage='refunded' AND j.submit_started_at IS NOT NULL))) AS active_jobs
      FROM octopusx_key_pool p ORDER BY (consumed_at IS NOT NULL),id LIMIT 50`)).rows;
  }
  async stats() {
    return (await this.db.query(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER(WHERE key_cipher IS NOT NULL)::int AS stored,
      COUNT(*) FILTER(WHERE key_cipher IS NULL AND consumed_at IS NULL)::int AS awaiting_import,
      COUNT(*) FILTER(WHERE consumed_at IS NOT NULL)::int AS consumed
      FROM octopusx_key_pool`)).rows[0];
  }
  async entry(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    const row = (await this.db.query(`SELECT key_hash FROM octopusx_key_pool
      WHERE id=$1 AND key_cipher IS NOT NULL`, [id])).rows[0];
    if (!row) throw Error('OCTOPUSX_KEY_NOT_FOUND');
    return { hash: row.key_hash as string, key: await this.credential(row.key_hash) };
  }
  async mark(hash: string, status: OctopusxKeyStatus) {
    if (!['available', 'invalid', 'low_credit', 'cooldown'].includes(status)) throw Error('OCTOPUSX_INVALID_KEY_STATUS');
    await this.db.query(`UPDATE octopusx_key_pool SET status=$2,checked_at=NOW(),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END
      WHERE key_hash=$1 AND consumed_at IS NULL`, [hash, status]);
  }
  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    return !!(await this.db.query(`UPDATE octopusx_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL
      WHERE id=$1 AND key_cipher IS NOT NULL AND consumed_at IS NULL RETURNING id`, [id, enabled])).rowCount;
  }
  async consume(hash: string, db: Pool | PoolClient = this.db) {
    await db.query(`UPDATE octopusx_key_pool SET consumed_at=COALESCE(consumed_at,NOW()),
      enabled=FALSE,cooldown_until=NULL WHERE key_hash=$1`, [hash]);
    await this.purgeConsumed(db);
  }
  async purgeConsumed(db: Pool | PoolClient = this.db) {
    // Keep the fingerprint tombstone to prevent environment sync/admin import from resurrecting it.
    // Existing parallel/uncertain jobs retain their pinned encrypted credential until terminal.
    await db.query(`UPDATE octopusx_key_pool p SET key_cipher=NULL
      WHERE consumed_at IS NOT NULL AND key_cipher IS NOT NULL
        AND NOT EXISTS (${octopusxKeyBusySql})`);
  }
}
