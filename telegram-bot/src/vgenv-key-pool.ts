import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomUUID } from 'node:crypto';

export interface VgenvPoolDb {
  query(sql: string, values?: any[]): Promise<{ rows: any[]; rowCount: number | null }>;
}
export interface VgenvLease { id: number; owner: string; apiKey: string }
export type VgenvKeyState = 'available' | 'invalid' | 'low_credit' | 'cooldown' | 'unavailable';
export interface VgenvKeySource {
  acquire(skip?: number[]): Promise<VgenvLease | null>;
  beginSubmit(lease: VgenvLease, requestKey: string): Promise<void>;
  pin(lease: VgenvLease, taskId: string): Promise<void>;
  releaseBeforeRequest(lease: VgenvLease): Promise<void>;
  finish(lease: VgenvLease): Promise<void>;
  mark(lease: VgenvLease, status: VgenvKeyState, credit?: number | null): Promise<void>;
}

export function parseVgenvKeys(raw: string | undefined): string[] {
  if (!raw || raw.length > 250_000) throw Error('VGENV_KEYS_JSON_REQUIRED');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw Error('VGENV_KEYS_JSON_INVALID'); }
  if (!Array.isArray(value) || !value.length || value.length > 100
    || value.some(k => typeof k !== 'string')) throw Error('VGENV_KEYS_JSON_INVALID');
  return value as string[];
}

/** Keys support concurrent jobs. Each paid request retains its own durable lease. */
export class VgenvKeyPool implements VgenvKeySource {
  constructor(private readonly db: VgenvPoolDb, private readonly secret: string | undefined) {}
  private key() {
    if (!this.secret || this.secret.length < 16) throw Error('VGENV_POOL_SECRET_REQUIRED');
    return Buffer.from(hkdfSync('sha256', this.secret, 'vgenv-key-pool', 'api-keys-v1', 32));
  }
  private encrypt(value: string) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', this.key(), iv);
    cipher.setAAD(Buffer.from('vgenv-key-v1'));
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
  }
  private decrypt(value: string) {
    try {
      const parts = value.split('.');
      if (parts.length !== 4 || parts[0] !== 'v1') throw Error();
      const decipher = createDecipheriv('aes-256-gcm', this.key(), Buffer.from(parts[1], 'base64url'));
      decipher.setAAD(Buffer.from('vgenv-key-v1'));
      decipher.setAuthTag(Buffer.from(parts[2], 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64url')), decipher.final()]).toString('utf8');
    } catch { throw Error('VGENV_POOL_DECRYPT_FAILED'); }
  }
  private async q(sql: string, values: any[] = []) {
    try { return await this.db.query(sql, values); }
    catch { throw Error('VGENV_POOL_DATABASE_FAILED'); }
  }
  private id(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('VGENV_POOL_INVALID_ID');
  }
  async ensureSchema() {
    await this.q(`CREATE TABLE IF NOT EXISTS vgenv_key_pool (
      id SERIAL PRIMARY KEY, key_hash TEXT NOT NULL UNIQUE, key_cipher TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE, status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','invalid','low_credit','cooldown','unavailable')),
      credit_micros BIGINT, checked_at TIMESTAMPTZ, cooldown_until TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ, lease_owner UUID, lease_until TIMESTAMPTZ,
      submit_started_at TIMESTAMPTZ, request_key UUID UNIQUE, pinned_task_id TEXT UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.q(`CREATE TABLE IF NOT EXISTS vgenv_key_leases (
      owner UUID PRIMARY KEY, key_id INTEGER NOT NULL REFERENCES vgenv_key_pool(id),
      request_key UUID UNIQUE, pinned_task_id TEXT UNIQUE, submit_started_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '15 minutes',
      released_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    // Preserve legacy accepted/ambiguous jobs during the concurrency migration.
    await this.q(`INSERT INTO vgenv_key_leases(owner,key_id,request_key,pinned_task_id,submit_started_at,expires_at)
      SELECT lease_owner,id,request_key,pinned_task_id,submit_started_at,COALESCE(lease_until,NOW())
      FROM vgenv_key_pool WHERE lease_owner IS NOT NULL
      ON CONFLICT(owner) DO NOTHING`);
  }
  async addKeys(keys: string[]) {
    if (!Array.isArray(keys) || !keys.length || keys.length > 100
      || keys.some(k => typeof k !== 'string' || k.trim().length < 8 || k.trim().length > 2048 || /[\s"'`<>\\]/.test(k.trim()))) {
      throw Error('VGENV_POOL_INVALID_KEY_FORMAT');
    }
    const rows = [...new Set(keys.map(k => k.trim()))].map(k => ({
      hash: createHmac('sha256', this.key()).update('key-fingerprint-v1|' + k).digest('hex'),
      cipher: this.encrypt(k),
    }));
    return (await this.q(`INSERT INTO vgenv_key_pool(key_hash,key_cipher)
      SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
      ON CONFLICT(key_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)])).rowCount ?? 0;
  }
  async stats() {
    return (await this.q(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER(WHERE enabled AND status<>'invalid')::int AS enabled,
      COUNT(*) FILTER(WHERE enabled AND (status='available' OR
        (status IN ('low_credit','cooldown','unavailable') AND cooldown_until<=NOW())))::int AS available,
      COUNT(*) FILTER(WHERE EXISTS(SELECT 1 FROM vgenv_key_leases l WHERE l.key_id=p.id
        AND l.released_at IS NULL AND (l.submit_started_at IS NOT NULL OR l.expires_at>NOW())))::int AS busy,
      (SELECT COUNT(*)::int FROM vgenv_key_leases WHERE released_at IS NULL
        AND (submit_started_at IS NOT NULL OR expires_at>NOW())) AS active_jobs
      FROM vgenv_key_pool p`)).rows[0];
  }
  async list() {
    return (await this.q(`SELECT id,enabled,status,credit_micros,checked_at,last_used_at,
      EXISTS(SELECT 1 FROM vgenv_key_leases l WHERE l.key_id=p.id AND l.released_at IS NULL
        AND (l.submit_started_at IS NOT NULL OR l.expires_at>NOW())) AS busy,
      EXISTS(SELECT 1 FROM vgenv_key_leases l WHERE l.key_id=p.id AND l.released_at IS NULL
        AND l.submit_started_at IS NOT NULL) AS pinned,
      (SELECT COUNT(*)::int FROM vgenv_key_leases l WHERE l.key_id=p.id AND l.released_at IS NULL
        AND (l.submit_started_at IS NOT NULL OR l.expires_at>NOW())) AS active_jobs
      FROM vgenv_key_pool p ORDER BY id LIMIT 100`)).rows;
  }
  /** Read-only startup check: detect a mismatched deployment secret before taking orders. */
  async verifyEncryption() {
    const rows = (await this.q('SELECT key_cipher FROM vgenv_key_pool WHERE enabled')).rows;
    for (const row of rows) this.decrypt(row.key_cipher);
    return rows.length;
  }
  async setEnabled(id: number, enabled: boolean) {
    this.id(id);
    return !!(await this.q(`UPDATE vgenv_key_pool SET enabled=$2,
      status=CASE WHEN $2 THEN 'available' ELSE status END,
      cooldown_until=CASE WHEN $2 THEN NULL ELSE cooldown_until END,updated_at=NOW()
      WHERE id=$1 RETURNING id`, [id, enabled])).rowCount;
  }
  async acquire(skip: number[] = []): Promise<VgenvLease | null> {
    if (skip.some(id => !Number.isSafeInteger(id) || id < 1)) throw Error('VGENV_POOL_INVALID_ID');
    const owner = randomUUID();
    const row = (await this.q(`WITH candidate AS (
      SELECT id FROM vgenv_key_pool WHERE enabled AND
        (status='available' OR (status IN ('low_credit','cooldown','unavailable') AND cooldown_until<=NOW()))
        AND NOT(id=ANY($2::int[])) ORDER BY last_used_at ASC NULLS FIRST,id
        LIMIT 1 FOR UPDATE
      ), leased AS (
        INSERT INTO vgenv_key_leases(owner,key_id) SELECT $1,id FROM candidate RETURNING key_id
      ) UPDATE vgenv_key_pool p SET last_used_at=clock_timestamp(),updated_at=NOW()
      FROM leased WHERE p.id=leased.key_id RETURNING p.id,p.key_cipher`, [owner, skip])).rows[0];
    if (!row) return null;
    const lease = { id: Number(row.id), owner, apiKey: '' };
    try { lease.apiKey = this.decrypt(row.key_cipher); return lease; }
    catch (error) { await this.releaseBeforeRequest(lease); throw error; }
  }
  async acquireForCheck(id: number): Promise<VgenvLease | null> {
    this.id(id);
    const owner = randomUUID();
    const row = (await this.q(`WITH leased AS (
      INSERT INTO vgenv_key_leases(owner,key_id)
      SELECT $2,id FROM vgenv_key_pool WHERE id=$1 RETURNING key_id
    ) SELECT key_cipher FROM vgenv_key_pool WHERE id IN (SELECT key_id FROM leased)`, [id, owner])).rows[0];
    if (!row) return null;
    const lease = { id, owner, apiKey: '' };
    try { lease.apiKey = this.decrypt(row.key_cipher); return lease; }
    catch (error) { await this.releaseBeforeRequest(lease); throw error; }
  }
  async pinned(id: number): Promise<{ lease: VgenvLease; taskId: string } | null> {
    return (await this.pinnedJobs(id))[0] ?? null;
  }
  async pinnedJobs(id: number): Promise<{ lease: VgenvLease; taskId: string }[]> {
    this.id(id);
    const rows = (await this.q(`SELECT p.key_cipher,l.owner,l.pinned_task_id
      FROM vgenv_key_leases l JOIN vgenv_key_pool p ON p.id=l.key_id
      WHERE p.id=$1 AND l.released_at IS NULL AND l.submit_started_at IS NOT NULL
      AND l.pinned_task_id IS NOT NULL ORDER BY l.created_at LIMIT 100`, [id])).rows;
    return rows.map(row => ({ lease: { id, owner: row.owner, apiKey: this.decrypt(row.key_cipher) },
      taskId: row.pinned_task_id }));
  }
  async forRequest(key: string): Promise<{ lease: VgenvLease; taskId: string | null; submitted: boolean } | null> {
    const row = (await this.q(`SELECT p.id,p.key_cipher,l.owner,l.pinned_task_id,l.submit_started_at
      FROM vgenv_key_leases l JOIN vgenv_key_pool p ON p.id=l.key_id WHERE l.request_key=$1`, [key])).rows[0];
    return row ? { lease: { id: row.id, owner: row.owner, apiKey: this.decrypt(row.key_cipher) },
      taskId: row.pinned_task_id, submitted: !!row.submit_started_at } : null;
  }
  async beginSubmit(lease: VgenvLease, requestKey: string) {
    if (!/^[0-9a-f-]{36}$/i.test(requestKey)) throw Error('VGENV_POOL_INVALID_REQUEST_KEY');
    const r = await this.q(`UPDATE vgenv_key_leases SET submit_started_at=NOW(),request_key=$3
      WHERE key_id=$1 AND owner=$2 AND expires_at>NOW() AND released_at IS NULL
        AND EXISTS(SELECT 1 FROM vgenv_key_pool WHERE id=$1 AND enabled AND status='available')
        AND submit_started_at IS NULL RETURNING owner`, [lease.id, lease.owner, requestKey]);
    if (!r.rowCount) throw Error('VGENV_POOL_LEASE_LOST_OR_ALREADY_SUBMITTED');
  }
  async pin(lease: VgenvLease, taskId: string) {
    if (!/^job_[a-zA-Z0-9_-]{1,160}$/.test(taskId)) throw Error('VGENV_INVALID_JOB');
    if (!(await this.q(`UPDATE vgenv_key_leases SET pinned_task_id=$3
      WHERE key_id=$1 AND owner=$2 AND released_at IS NULL AND submit_started_at IS NOT NULL
        AND (pinned_task_id IS NULL OR pinned_task_id=$3) RETURNING owner`, [lease.id, lease.owner, taskId])).rowCount) {
      throw Error('VGENV_POOL_LEASE_LOST');
    }
  }
  /** Caller proves no paid request was made, or an explicit 4xx rejected it. */
  async releaseBeforeRequest(lease: VgenvLease) {
    if (!(await this.q(`UPDATE vgenv_key_leases SET released_at=COALESCE(released_at,NOW())
      WHERE key_id=$1 AND owner=$2 AND pinned_task_id IS NULL RETURNING owner`, [lease.id, lease.owner])).rowCount) {
      throw Error('VGENV_POOL_LEASE_LOST_OR_PINNED');
    }
  }
  /** Only after the provider's terminal outcome has been observed. */
  async finish(lease: VgenvLease) {
    if (!(await this.q(`UPDATE vgenv_key_leases SET released_at=COALESCE(released_at,NOW())
      WHERE key_id=$1 AND owner=$2 RETURNING owner`, [lease.id, lease.owner])).rowCount) throw Error('VGENV_POOL_LEASE_LOST');
    // Clear only this job's legacy pin; never affect other concurrent leases.
    await this.q(`UPDATE vgenv_key_pool SET lease_owner=NULL,lease_until=NULL,submit_started_at=NULL,
      request_key=NULL,pinned_task_id=NULL,credit_micros=NULL,updated_at=NOW()
      WHERE id=$1 AND lease_owner=$2`, [lease.id, lease.owner]);
  }
  async mark(lease: VgenvLease, status: VgenvKeyState, credit: number | null = null) {
    if (!['available', 'invalid', 'low_credit', 'cooldown', 'unavailable'].includes(status)
      || (credit !== null && (!Number.isSafeInteger(credit) || credit < 0))) throw Error('VGENV_POOL_INVALID_STATE');
    if (!(await this.q(`UPDATE vgenv_key_pool SET status=$3,credit_micros=$4,checked_at=NOW(),
      cooldown_until=CASE WHEN $3 IN ('low_credit','cooldown','unavailable') THEN NOW()+INTERVAL '5 minutes' ELSE NULL END,
      updated_at=NOW() WHERE id=$1 AND EXISTS(SELECT 1 FROM vgenv_key_leases
        WHERE key_id=$1 AND owner=$2 AND released_at IS NULL)
        AND ($3<>'available' OR vgenv_key_pool.status<>'invalid') RETURNING id`, [lease.id, lease.owner, status, credit])).rowCount) {
      throw Error('VGENV_POOL_LEASE_LOST');
    }
  }
}
