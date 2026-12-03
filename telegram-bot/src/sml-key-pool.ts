import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import { octopusxKeyHash, parseOctopusxKeys } from './octopusx-key-pool';
import { SmlError } from './sml-seedance25';

export type SmlCredential = { id: number; hash: string; key: string };
export type SmlKeyStatus = 'available' | 'invalid' | 'low_credit' | 'unavailable' | 'cooldown';
export function parseSmlKeys(raw: string) {
  try { return parseOctopusxKeys(raw); } catch { throw Error('SML_KEYS_INVALID'); }
}
export function smlKeyRejection(error: unknown): SmlKeyStatus | undefined {
  if (!(error instanceof SmlError)) return undefined;
  if (error.httpStatus === 401) return 'invalid';
  if (error.httpStatus === 402 || error.code === 'SML_INSUFFICIENT_BALANCE') return 'low_credit';
  if (error.httpStatus === 403 || error.code === 'SML_PRICE_OR_ACCESS_INVALID') return 'unavailable';
  if (error.httpStatus === 429) return 'cooldown';
  return undefined;
}
export class SmlKeyPool {
  private readonly crypto: OctopusxCrypto;
  constructor(private readonly db: Pool, secret: string | undefined) {
    this.crypto = new OctopusxCrypto(secret, 'sml');
  }
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS sml_key_pool (
      id BIGSERIAL UNIQUE NOT NULL, key_hash TEXT PRIMARY KEY, key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','invalid','low_credit','unavailable','cooldown')),
      balance NUMERIC, price NUMERIC, checked_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ,
      cooldown_until TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  async addKeys(values: string[]) {
    let keys: string[];
    try { keys = parseOctopusxKeys('', JSON.stringify(values)); } catch { throw Error('SML_KEYS_INVALID'); }
    if (!keys.length) throw Error('SML_KEYS_REQUIRED');
    const rows = keys.map(key => ({ hash: octopusxKeyHash(key), cipher: this.crypto.encrypt(key) }));
    return (await this.db.query(`INSERT INTO sml_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }
  private decode(row: any): SmlCredential {
    if (!row) throw Error('SML_KEY_NOT_FOUND');
    let key: string;
    try { key = this.crypto.decrypt(row.key_cipher); } catch { throw Error('SML_KEY_DECRYPT_FAILED'); }
    if (octopusxKeyHash(key) !== row.key_hash) throw Error('SML_KEY_INTEGRITY_FAILED');
    return { id: Number(row.id), hash: row.key_hash, key };
  }
  async verifyEncryption() {
    this.crypto.fingerprint('configuration-check');
    for (const row of (await this.db.query('SELECT id,key_hash,key_cipher FROM sml_key_pool')).rows) this.decode(row);
  }
  async credential(hash: string) {
    // Disabled credentials remain accessible for an already accepted job.
    return this.decode((await this.db.query('SELECT id,key_hash,key_cipher FROM sml_key_pool WHERE key_hash=$1', [hash])).rows[0]);
  }
  async entry(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('SML_KEY_ID_INVALID');
    return this.decode((await this.db.query('SELECT id,key_hash,key_cipher FROM sml_key_pool WHERE id=$1', [id])).rows[0]);
  }
  async reserve(excluded: string[] = []): Promise<SmlCredential | undefined> {
    const row = (await this.db.query(`UPDATE sml_key_pool SET last_used_at=NOW()
      WHERE key_hash=(SELECT key_hash FROM sml_key_pool WHERE enabled AND NOT(key_hash=ANY($1::text[]))
        AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))
        ORDER BY last_used_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING id,key_hash,key_cipher`, [excluded])).rows[0];
    return row ? this.decode(row) : undefined;
  }
  async availableCount() {
    return (await this.db.query(`SELECT COUNT(*)::int AS n FROM sml_key_pool WHERE enabled
      AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))`)).rows[0].n as number;
  }
  async list() {
    return (await this.db.query(`SELECT id,enabled,status,balance,price,checked_at,last_used_at
      FROM sml_key_pool ORDER BY id LIMIT 50`)).rows;
  }
  async mark(hash: string, status: SmlKeyStatus, balance?: number, price?: number) {
    if (!['available', 'invalid', 'low_credit', 'unavailable', 'cooldown'].includes(status)
      || [balance, price].some(v => v !== undefined && (!Number.isFinite(v) || v < 0))) throw Error('SML_KEY_STATUS_INVALID');
    await this.db.query(`UPDATE sml_key_pool SET status=$2,checked_at=NOW(),
      balance=COALESCE($3::numeric,balance),price=COALESCE($4::numeric,price),
      cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END
      WHERE key_hash=$1`, [hash, status, balance ?? null, price ?? null]);
  }
  async setEnabled(id: number, enabled: boolean) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('SML_KEY_ID_INVALID');
    return !!(await this.db.query(`UPDATE sml_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,cooldown_until=NULL WHERE id=$1 RETURNING id`,
    [id, enabled])).rowCount;
  }
}
