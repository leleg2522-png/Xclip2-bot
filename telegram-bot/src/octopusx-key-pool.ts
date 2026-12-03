import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';

export type OctopusxKeyState = 'available' | 'invalid' | 'low_credit' | 'cooldown';
export function parseOctopusxKeys(raw: string | undefined): string[] {
  let values: unknown;
  try { values = JSON.parse(raw ?? ''); } catch { throw Error('OCTOPUSX_KEYS_JSON_REQUIRED'); }
  if (!Array.isArray(values) || !values.length || values.length > 100 || values.some(k =>
    typeof k !== 'string' || k.trim().length < 8 || k.trim().length > 2048 || /[\s"'`<>\\]/.test(k.trim()))) {
    throw Error('OCTOPUSX_KEYS_INVALID');
  }
  return [...new Set(values.map(k => (k as string).trim()))];
}

export class OctopusxKeyPool {
  readonly crypto: OctopusxCrypto;
  constructor(readonly db: Pool, secret: string | undefined) { this.crypto = new OctopusxCrypto(secret); }
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_key_pool (
      id SERIAL PRIMARY KEY, key_hash TEXT UNIQUE NOT NULL, key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','invalid','low_credit','cooldown')),
      cooldown_until TIMESTAMPTZ, checked_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  async addKeys(values: string[]) {
    const keys = parseOctopusxKeys(JSON.stringify(values));
    const rows = keys.map(key => ({ hash: this.crypto.fingerprint(key), cipher: this.crypto.encrypt(key) }));
    return (await this.db.query(`INSERT INTO octopusx_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }
  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    // Disabled keys can still own accepted/ambiguous jobs; verify them too.
    const rows = (await this.db.query('SELECT key_cipher FROM octopusx_key_pool')).rows;
    for (const row of rows) this.crypto.decrypt(row.key_cipher);
    return rows.length;
  }
  async credential(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    // Accepted jobs retain access to their original key even if an admin disables new usage.
    const row = (await this.db.query('SELECT key_cipher FROM octopusx_key_pool WHERE id=$1', [id])).rows[0];
    if (!row) throw Error('OCTOPUSX_KEY_NOT_FOUND');
    return this.crypto.decrypt(row.key_cipher);
  }
  async list() {
    return (await this.db.query(`SELECT p.id,p.enabled,p.status,p.checked_at,
      (SELECT COUNT(*)::int FROM octopusx_video_jobs j WHERE j.key_id=p.id AND NOT j.provider_terminal
        AND j.stage NOT IN ('delivered') AND (j.stage<>'refunded' OR j.submit_started_at IS NOT NULL)) AS active_jobs
      FROM octopusx_key_pool p ORDER BY p.id LIMIT 100`)).rows;
  }
  async stats() {
    return (await this.db.query(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER(WHERE enabled)::int AS enabled,
      COUNT(*) FILTER(WHERE enabled AND (status='available' OR
        (status='cooldown' AND cooldown_until<=NOW())) AND NOT EXISTS(
          SELECT 1 FROM octopusx_video_jobs j WHERE j.key_id=p.id AND NOT j.provider_terminal
            AND (j.stage<>'refunded' OR j.submit_started_at IS NOT NULL)))::int AS available
      FROM octopusx_key_pool p`)).rows[0];
  }
  async mark(id: number, status: OctopusxKeyState) {
    if (!['available', 'invalid', 'low_credit', 'cooldown'].includes(status)) throw Error('OCTOPUSX_INVALID_STATUS');
    await this.db.query(`UPDATE octopusx_key_pool SET status=$2,checked_at=NOW(),updated_at=NOW(),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END WHERE id=$1`, [id, status]);
  }
  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('OCTOPUSX_INVALID_KEY_ID');
    return !!(await this.db.query(`UPDATE octopusx_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL,updated_at=NOW()
      WHERE id=$1 RETURNING id`, [id, enabled])).rowCount;
  }
}
