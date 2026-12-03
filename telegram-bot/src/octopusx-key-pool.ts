import { createHash } from 'node:crypto';
import type { Pool } from 'pg';

export type OctopusxKeyStatus = 'available' | 'invalid' | 'low_credit' | 'cooldown';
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
  constructor(readonly db: Pool, private readonly source: () => string[] =
    () => parseOctopusxKeys(process.env.OCTOPUSX_API_KEY, process.env.OCTOPUSX_API_KEYS_JSON)) {}
  entries() { return parseOctopusxKeys('', JSON.stringify(this.source())).map(key => ({ hash: octopusxKeyHash(key), key })); }
  hashes() { return this.entries().map(entry => entry.hash); }
  credential(hash?: string) {
    const entries = this.entries();
    const entry = hash ? entries.find(value => value.hash === hash) : entries[0];
    if (!entry) throw Error('OCTOPUSX_API_KEY_REQUIRED');
    return entry.key;
  }
  async ensureSchema() {
    // Only fingerprints and health metadata. API keys never enter PostgreSQL.
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_key_pool (
      id BIGSERIAL UNIQUE NOT NULL, key_hash TEXT PRIMARY KEY,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','invalid','low_credit','cooldown')),
      cooldown_until TIMESTAMPTZ, last_used_at TIMESTAMPTZ, checked_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  async sync() {
    const hashes = this.hashes();
    if (!hashes.length) return 0;
    return (await this.db.query(`INSERT INTO octopusx_key_pool(key_hash)
      SELECT value FROM unnest($1::text[]) WITH ORDINALITY AS k(value,n) ORDER BY n
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [hashes])).rowCount ?? 0;
  }
  async availableCount(excluded: string[] = []) {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM octopusx_key_pool
      WHERE key_hash=ANY($1::text[]) AND NOT(key_hash=ANY($2::text[])) AND enabled
      AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))`,
    [this.hashes(), excluded])).rows[0].n as number;
  }
  async list() {
    return (await this.db.query(`SELECT id,enabled,status,checked_at,last_used_at,
      (SELECT COUNT(*)::int FROM octopusx_video_jobs j WHERE j.api_key_hash=p.key_hash
        AND NOT j.provider_terminal AND
          (j.stage NOT IN ('queued','refunded') OR (j.stage='refunded' AND j.submit_started_at IS NOT NULL))) AS active_jobs
      FROM octopusx_key_pool p WHERE key_hash=ANY($1::text[]) ORDER BY id`, [this.hashes()])).rows;
  }
  async entry(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    const row = (await this.db.query(`SELECT key_hash FROM octopusx_key_pool
      WHERE id=$1 AND key_hash=ANY($2::text[])`, [id, this.hashes()])).rows[0];
    if (!row) throw Error('OCTOPUSX_KEY_NOT_FOUND');
    return { hash: row.key_hash as string, key: this.credential(row.key_hash) };
  }
  async mark(hash: string, status: OctopusxKeyStatus) {
    if (!['available', 'invalid', 'low_credit', 'cooldown'].includes(status)) throw Error('OCTOPUSX_INVALID_KEY_STATUS');
    await this.db.query(`UPDATE octopusx_key_pool SET status=$2,checked_at=NOW(),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END WHERE key_hash=$1`, [hash, status]);
  }
  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    return !!(await this.db.query(`UPDATE octopusx_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL
      WHERE id=$1 AND key_hash=ANY($3::text[]) RETURNING id`, [id, enabled, this.hashes()])).rowCount;
  }
}
