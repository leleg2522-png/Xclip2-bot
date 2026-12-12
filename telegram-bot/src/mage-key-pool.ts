import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import { octopusxKeyHash, parseOctopusxKeys } from './octopusx-key-pool';

export type MageKeyStatus = 'available' | 'invalid' | 'low_credit' | 'cooldown';
export type MageCredential = { id: number; hash: string; key: string };
export function parseMageKeys(raw = '') {
  try { return parseOctopusxKeys(raw); }
  catch { throw Error('MAGE_KEYS_INVALID'); }
}
export class MageKeyPool {
  private readonly crypto: OctopusxCrypto;
  constructor(private readonly db: Pool, secret: string | undefined,
    private readonly source: () => string = () => process.env.MAGE_API_KEY ?? '') {
    this.crypto = new OctopusxCrypto(secret, 'mage');
  }
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS mage_key_pool (
      id BIGSERIAL UNIQUE NOT NULL, key_hash TEXT PRIMARY KEY, key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','invalid','low_credit','cooldown')),
      gems NUMERIC, checked_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ, cooldown_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  async addKeys(values: string[]) {
    let keys: string[];
    try { keys = parseOctopusxKeys('', JSON.stringify(values)); } catch { throw Error('MAGE_KEYS_INVALID'); }
    if (!keys.length) throw Error('MAGE_KEYS_REQUIRED');
    const rows = keys.map(key => ({ hash: octopusxKeyHash(key), cipher: this.crypto.encrypt(key) }));
    return (await this.db.query(`INSERT INTO mage_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }
  async sync() {
    const keys = parseMageKeys(this.source());
    return keys.length ? this.addKeys(keys) : 0;
  }
  private decode(row: any): MageCredential {
    if (!row) throw Error('MAGE_KEY_NOT_FOUND');
    const key = this.crypto.decrypt(row.key_cipher);
    if (octopusxKeyHash(key) !== row.key_hash) throw Error('MAGE_KEY_INTEGRITY_FAILED');
    return { id: Number(row.id), hash: row.key_hash, key };
  }
  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const row of (await this.db.query('SELECT id,key_hash,key_cipher FROM mage_key_pool')).rows) this.decode(row);
  }
  async credential(hash: string) {
    // Disabled keys remain readable for already accepted orders.
    return this.decode((await this.db.query('SELECT id,key_hash,key_cipher FROM mage_key_pool WHERE key_hash=$1', [hash])).rows[0]);
  }
  async entry(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('MAGE_KEY_ID_INVALID');
    return this.decode((await this.db.query('SELECT id,key_hash,key_cipher FROM mage_key_pool WHERE id=$1', [id])).rows[0]);
  }
  private async reserveEligible(excluded: string[], includeLowCredit: boolean): Promise<MageCredential | undefined> {
    const row = (await this.db.query(`UPDATE mage_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM mage_key_pool WHERE enabled
        AND NOT(key_hash=ANY($1::text[]))
        AND (status='available' OR ($2::boolean AND status='low_credit')
          OR (status='cooldown' AND cooldown_until<=NOW()))
        ORDER BY (status='available') DESC,last_used_at ASC NULLS FIRST,id
        FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded, includeLowCredit])).rows[0];
    return row ? this.decode(row) : undefined;
  }
  async reserve(excluded: string[] = []): Promise<MageCredential | undefined> {
    return this.reserveEligible(excluded, false);
  }
  async reserveFlash(excluded: string[] = []): Promise<MageCredential | undefined> {
    return this.reserveEligible(excluded, true);
  }
  async reserveImage(excluded: string[] = []): Promise<MageCredential | undefined> {
    const row = (await this.db.query(`UPDATE mage_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM mage_key_pool WHERE enabled
        AND NOT(key_hash=ANY($1::text[]))
        AND (status IN ('available','low_credit') OR (status='cooldown' AND cooldown_until<=NOW()))
        ORDER BY last_used_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded])).rows[0];
    return row ? this.decode(row) : undefined;
  }
  async availableCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM mage_key_pool WHERE enabled
      AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }
  async availableFlashCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM mage_key_pool WHERE enabled
      AND (status IN ('available','low_credit') OR (status='cooldown' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }
  async availableImageCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM mage_key_pool WHERE enabled
      AND (status IN ('available','low_credit') OR (status='cooldown' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }
  async stats() {
    return (await this.db.query('SELECT COUNT(*)::int AS stored FROM mage_key_pool')).rows[0];
  }
  async list() {
    return (await this.db.query(`SELECT id,enabled,status,gems,checked_at,last_used_at,
      (SELECT COUNT(*)::int FROM mage_p2_orders j WHERE j.key_hash=p.key_hash
        AND j.stage NOT IN ('delivered','refunded')) AS active_jobs
      FROM mage_key_pool p ORDER BY id LIMIT 50`)).rows;
  }
  async mark(hash: string, status: MageKeyStatus, gems?: number) {
    if (!['available', 'invalid', 'low_credit', 'cooldown'].includes(status)
      || (gems !== undefined && (!Number.isFinite(gems) || gems < 0))) throw Error('MAGE_KEY_STATUS_INVALID');
    await this.db.query(`UPDATE mage_key_pool SET status=$2,checked_at=NOW(),gems=COALESCE($3::numeric,gems),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END
      WHERE key_hash=$1`, [hash, status, gems ?? null]);
  }
  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('MAGE_KEY_ID_INVALID');
    return !!(await this.db.query(`UPDATE mage_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL WHERE id=$1 RETURNING id`,
    [id, enabled])).rowCount;
  }
}
