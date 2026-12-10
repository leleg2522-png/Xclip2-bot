import { randomUUID } from 'node:crypto';
import { NewtakeCrypto } from './newtake-crypto';
import {
  NewtakeSessionApi, NewtakeSessionError, validateNewtakeInput,
  type NewtakeAccountInput, type NewtakeSessionSource,
} from './newtake-session';

export interface NewtakeDb {
  query(sql: string, params?: any[]): Promise<{ rows: any[]; rowCount: number | null }>;
}
export interface NewtakeLease {
  accountId: number; owner: string; requiredPower: number;
}
export interface NewtakePublicAccount {
  id: number; label: string | null; status: string; enabled: boolean;
  usable_power: number | null; checked_at: string | null;
  access_expires_at: string | null; busy: boolean; pinned: boolean;
  slots_in_use?: number;
}
const publicColumns = `id,label,status,enabled,usable_power,checked_at,access_expires_at,
  ((lease_owner IS NOT NULL AND (submit_started_at IS NOT NULL OR lease_until>NOW()))
    OR EXISTS(SELECT 1 FROM newtake_account_slots s WHERE s.account_id=newtake_account_pool.id
      AND s.released_at IS NULL AND (s.submitting_at IS NOT NULL OR s.expires_at>NOW()))) AS busy,
  (submit_started_at IS NOT NULL OR EXISTS(SELECT 1 FROM newtake_account_slots s
    WHERE s.account_id=newtake_account_pool.id AND s.released_at IS NULL AND s.submitting_at IS NOT NULL)) AS pinned,
  (SELECT COUNT(*)::int FROM newtake_account_slots s WHERE s.account_id=newtake_account_pool.id
    AND s.released_at IS NULL AND (s.submitting_at IS NOT NULL OR s.expires_at>NOW())) AS slots_in_use`;

/** Account storage and leases only. Never submits a generation or charges saldo. */
export class NewtakeAccountPool {
  constructor(
    private readonly db: NewtakeDb,
    private readonly secret: string | undefined,
    private readonly api: NewtakeSessionSource = new NewtakeSessionApi(),
  ) {}
  private cipher() { return new NewtakeCrypto(this.secret); }
  private async q(sql: string, params: any[] = []) {
    try { return await this.db.query(sql, params); }
    catch (error: any) {
      if (error?.code === '23505') throw Error('NEWTAKE_DUPLICATE_ACCOUNT');
      throw Error('NEWTAKE_POOL_DATABASE_FAILED');
    }
  }
  private id(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('NEWTAKE_INVALID_ACCOUNT_ID');
  }
  async ensureSchema() {
    await this.q(`CREATE TABLE IF NOT EXISTS newtake_account_pool (
      id SERIAL PRIMARY KEY,
      credential_hash TEXT NOT NULL UNIQUE, label TEXT,
      refresh_cipher TEXT NOT NULL, webid_cipher TEXT NOT NULL, access_cipher TEXT, fp_cipher TEXT,
      access_expires_at TIMESTAMPTZ, refresh_expires_at TIMESTAMPTZ,
      provider_account_id TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'unverified'
        CHECK(status IN ('unverified','ready','low_power','session_expired','challenge','cooldown','duplicate')),
      enabled BOOLEAN NOT NULL DEFAULT TRUE, usable_power NUMERIC,
      checked_at TIMESTAMPTZ, cooldown_until TIMESTAMPTZ, last_error TEXT,
      session_lock UUID, session_lock_until TIMESTAMPTZ,
      lease_owner UUID, lease_until TIMESTAMPTZ, reserved_power NUMERIC,
      submit_started_at TIMESTAMPTZ, pinned_task_id TEXT UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.q('ALTER TABLE newtake_account_pool ADD COLUMN IF NOT EXISTS fp_cipher TEXT');
    await this.q(`CREATE INDEX IF NOT EXISTS newtake_pool_selection
      ON newtake_account_pool(status,enabled,usable_power)`);
    await this.q(`CREATE TABLE IF NOT EXISTS newtake_account_slots (
      id UUID PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES newtake_account_pool(id),
      reserved_power NUMERIC NOT NULL CHECK(reserved_power>0),
      submitting_at TIMESTAMPTZ, provider_id TEXT UNIQUE, released_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW()+INTERVAL '15 minutes',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.q('CREATE INDEX IF NOT EXISTS newtake_slots_account ON newtake_account_slots(account_id) WHERE released_at IS NULL');
  }
  async addAccounts(inputs: NewtakeAccountInput[]) {
    if (!Array.isArray(inputs) || !inputs.length || inputs.length > 100) throw Error('NEWTAKE_INVALID_ACCOUNT_COUNT');
    inputs.forEach(validateNewtakeInput);
    const c = this.cipher();
    // Validate/encrypt the entire batch before any write.
    const rows = inputs.map(input => ({
      hash: c.fingerprint(input.refreshToken, input.webid),
      refresh: c.encrypt(input.refreshToken), webid: c.encrypt(input.webid), label: input.label ?? null,
      fp: input.fpRequestId ? c.encrypt(input.fpRequestId) : null,
    }));
    const result = await this.q(`INSERT INTO newtake_account_pool(credential_hash,refresh_cipher,webid_cipher,label,fp_cipher)
      SELECT x.hash,x.refresh,x.webid,x.label,x.fp
      FROM jsonb_to_recordset($1::jsonb) AS x(hash text,refresh text,webid text,label text,fp text)
      ON CONFLICT(credential_hash) DO NOTHING RETURNING id`, [JSON.stringify(rows)]);
    return { added: result.rowCount ?? 0, duplicate: inputs.length - (result.rowCount ?? 0), ids: result.rows.map(r => Number(r.id)) };
  }
  async list(): Promise<NewtakePublicAccount[]> {
    const result = await this.q(`SELECT ${publicColumns} FROM newtake_account_pool ORDER BY id LIMIT 100`);
    return result.rows.map(r => ({ ...r, id: Number(r.id), usable_power: r.usable_power === null ? null : Number(r.usable_power) }));
  }
  async stats(): Promise<{ total: number; enabled: number; ready: number; busy: number; power: number }> {
    const result = await this.q(`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER(WHERE enabled)::int AS enabled,
      COUNT(*) FILTER(WHERE enabled AND status='ready')::int AS ready,
      COUNT(*) FILTER(WHERE (lease_owner IS NOT NULL AND (submit_started_at IS NOT NULL OR lease_until>NOW()))
        OR EXISTS(SELECT 1 FROM newtake_account_slots s WHERE s.account_id=newtake_account_pool.id
          AND s.released_at IS NULL AND (s.submitting_at IS NOT NULL OR s.expires_at>NOW())))::int AS busy,
      COALESCE(SUM(usable_power) FILTER(WHERE enabled AND status='ready'),0)::float8 AS power
      FROM newtake_account_pool`);
    return result.rows[0];
  }
  async hasPower(requiredPower: number): Promise<boolean> {
    if (!Number.isFinite(requiredPower) || requiredPower <= 0) throw Error('NEWTAKE_INVALID_POWER');
    const result = await this.q(`SELECT EXISTS(SELECT 1 FROM newtake_account_pool
      WHERE enabled AND status='ready' AND usable_power >= $1
        AND (cooldown_until IS NULL OR cooldown_until<=NOW())
        AND submit_started_at IS NULL
        AND (lease_owner IS NULL OR lease_until<=NOW())) AS available`, [requiredPower]);
    return result.rows[0]?.available === true;
  }
  async setEnabled(id: number, enabled: boolean) {
    this.id(id);
    const r = await this.q(`UPDATE newtake_account_pool SET enabled=$2,updated_at=NOW()
      WHERE id=$1 RETURNING id`, [id, enabled]);
    return !!r.rowCount;
  }
  /** Safe credential replacement: no identity swap or changes to an active job. */
  async replace(id: number, input: NewtakeAccountInput) {
    this.id(id); validateNewtakeInput(input);
    const c = this.cipher();
    const r = await this.q(`UPDATE newtake_account_pool
      SET credential_hash=$2,refresh_cipher=$3,webid_cipher=$4,fp_cipher=$5,access_cipher=NULL,
      access_expires_at=NULL,refresh_expires_at=NULL,usable_power=NULL,
      status='unverified',last_error=NULL,cooldown_until=NULL,updated_at=NOW()
      WHERE id=$1 AND submit_started_at IS NULL
        AND (lease_owner IS NULL OR lease_until<=NOW())
        AND (session_lock IS NULL OR session_lock_until<=NOW())
        AND NOT EXISTS (SELECT 1 FROM newtake_account_slots s WHERE s.account_id=newtake_account_pool.id
          AND s.released_at IS NULL AND (s.submitting_at IS NOT NULL OR s.expires_at>NOW()))
      RETURNING id`,
    [id, c.fingerprint(input.refreshToken, input.webid), c.encrypt(input.refreshToken), c.encrypt(input.webid),
      input.fpRequestId ? c.encrypt(input.fpRequestId) : null]);
    if (!r.rowCount) throw Error('NEWTAKE_ACCOUNT_MISSING_OR_BUSY');
  }
  private async inspect(id: number, leaseOwner?: string) {
    this.id(id);
    const lock = randomUUID(), c = this.cipher();
    const found = await this.q(`UPDATE newtake_account_pool SET session_lock=$2,
      session_lock_until=NOW()+INTERVAL '90 seconds'
      WHERE id=$1 AND (session_lock IS NULL OR session_lock_until<=NOW())
        AND (($3::uuid IS NOT NULL AND lease_owner=$3::uuid)
          OR ($3::uuid IS NULL AND submit_started_at IS NULL AND
            (lease_owner IS NULL OR lease_until<=NOW())))
      RETURNING refresh_cipher,webid_cipher,fp_cipher,access_cipher,access_expires_at,provider_account_id`,
    [id, lock, leaseOwner ?? null]);
    const row = found.rows[0];
    if (!row) throw Error('NEWTAKE_ACCOUNT_MISSING_OR_BUSY');
    try {
      const webid = c.decrypt(row.webid_cipher);
      const fpRequestId = row.fp_cipher ? c.decrypt(row.fp_cipher) : undefined;
      let accessToken = row.access_cipher ? c.decrypt(row.access_cipher) : '';
      if (!accessToken || !row.access_expires_at || new Date(row.access_expires_at).getTime() <= Date.now() + 60000) {
        const session = await this.api.refresh(c.decrypt(row.refresh_cipher), webid, fpRequestId);
        // Save rotated refresh credentials before doing any additional requests.
        const saved = await this.q(`UPDATE newtake_account_pool SET refresh_cipher=$3,access_cipher=$4,
          access_expires_at=$5,refresh_expires_at=$6,updated_at=NOW()
          WHERE id=$1 AND session_lock=$2 RETURNING id`,
        [id, lock, c.encrypt(session.refreshToken), c.encrypt(session.accessToken), session.accessExpiresAt, session.refreshExpiresAt]);
        if (!saved.rowCount) throw Error('NEWTAKE_SESSION_LOCK_LOST');
        accessToken = session.accessToken;
      }
      let wallet;
      try { wallet = await this.api.wallet(accessToken, webid); }
      catch (e) {
        if (!(e instanceof NewtakeSessionError) || e.code !== 'SESSION_EXPIRED') throw e;
        // One safe session refresh, never a repeat of a paid generation.
        const session = await this.api.refresh(c.decrypt((await this.q(
          'SELECT refresh_cipher FROM newtake_account_pool WHERE id=$1 AND session_lock=$2', [id, lock],
        )).rows[0]?.refresh_cipher ?? ''), webid, fpRequestId);
        const saved = await this.q(`UPDATE newtake_account_pool SET refresh_cipher=$3,access_cipher=$4,
          access_expires_at=$5,refresh_expires_at=$6,updated_at=NOW()
          WHERE id=$1 AND session_lock=$2 RETURNING id`,
        [id, lock, c.encrypt(session.refreshToken), c.encrypt(session.accessToken), session.accessExpiresAt, session.refreshExpiresAt]);
        if (!saved.rowCount) throw Error('NEWTAKE_SESSION_LOCK_LOST');
        accessToken = session.accessToken;
        wallet = await this.api.wallet(accessToken, webid);
      }
      if (row.provider_account_id && row.provider_account_id !== wallet.accountId) throw Error('NEWTAKE_ACCOUNT_IDENTITY_CHANGED');
      const saved = await this.q(`UPDATE newtake_account_pool SET provider_account_id=$3,usable_power=$4,
        status=CASE WHEN $4::numeric>0 THEN 'ready' ELSE 'low_power' END,
        checked_at=NOW(),cooldown_until=NULL,last_error=NULL,updated_at=NOW()
        WHERE id=$1 AND session_lock=$2 RETURNING id`, [id, lock, wallet.accountId, wallet.power]);
      if (!saved.rowCount) throw Error('NEWTAKE_SESSION_LOCK_LOST');
      return { accessToken, webid, providerAccountId: wallet.accountId, power: wallet.power };
    } catch (error) {
      const code = error instanceof NewtakeSessionError ? error.code
        : error instanceof Error && error.message === 'NEWTAKE_DUPLICATE_ACCOUNT' ? 'DUPLICATE' : 'CHECK_FAILED';
      const status = code === 'SESSION_EXPIRED' ? 'session_expired'
        : code === 'AUTH_CHALLENGE' || code === 'DEVICE_VERIFICATION_REQUIRED' ? 'challenge' : code === 'LOW_POWER' ? 'low_power'
        : code === 'DUPLICATE' ? 'duplicate' : 'cooldown';
      await this.q(`UPDATE newtake_account_pool SET status=$3,last_error=$4,
        cooldown_until=CASE WHEN $3='cooldown' THEN NOW()+INTERVAL '90 seconds' ELSE NULL END,
        updated_at=NOW() WHERE id=$1 AND session_lock=$2`, [id, lock, status, code]);
      throw Error(`NEWTAKE_${code}`);
    } finally {
      await this.q('UPDATE newtake_account_pool SET session_lock=NULL,session_lock_until=NULL WHERE id=$1 AND session_lock=$2', [id, lock]);
    }
  }
  async check(id: number) {
    const result = await this.inspect(id);
    // Never return access/refresh tokens or webid to admin handlers.
    return { id, power: result.power, status: result.power > 0 ? 'ready' : 'low_power' };
  }
  async checkAll() {
    const ids = (await this.q(`SELECT id FROM newtake_account_pool WHERE enabled
      AND (cooldown_until IS NULL OR cooldown_until<=NOW())
      AND submit_started_at IS NULL AND (lease_owner IS NULL OR lease_until<=NOW())
      ORDER BY checked_at ASC NULLS FIRST,id LIMIT 100`)).rows;
    let checked = 0, failed = 0;
    for (const row of ids) {
      try { await this.check(Number(row.id)); checked++; } catch { failed++; }
    }
    return { checked, failed };
  }
  /** One account per task across replicas; unsubmitted leases expire after 15m. */
  async acquire(requiredPower: number) {
    if (!Number.isFinite(requiredPower) || requiredPower <= 0) throw Error('NEWTAKE_INVALID_POWER');
    this.cipher();
    const skipped: number[] = [];
    for (let n = 0; n < 100; n++) {
      const owner = randomUUID();
      const r = await this.q(`UPDATE newtake_account_pool SET lease_owner=$2,
        lease_until=NOW()+INTERVAL '15 minutes',reserved_power=$1,updated_at=NOW()
        WHERE id=(SELECT id FROM newtake_account_pool
          WHERE enabled AND status IN ('ready','unverified','low_power','cooldown')
          AND (cooldown_until IS NULL OR cooldown_until<=NOW())
          AND submit_started_at IS NULL
          AND (lease_owner IS NULL OR lease_until<=NOW())
          AND (session_lock IS NULL OR session_lock_until<=NOW())
          AND NOT EXISTS (SELECT 1 FROM newtake_account_slots s WHERE s.account_id=newtake_account_pool.id
            AND s.released_at IS NULL AND (s.submitting_at IS NOT NULL OR s.expires_at>NOW()))
          AND NOT(id=ANY($3::int[]))
          ORDER BY checked_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1)
        RETURNING id`, [requiredPower, owner, skipped]);
      if (!r.rows.length) return null;
      const lease = { accountId: Number(r.rows[0].id), owner, requiredPower };
      try {
        const session = await this.inspect(lease.accountId, owner);
        if (session.power >= requiredPower) return { lease, session };
      } catch { /* Invalid/unavailable accounts remain classified by inspect. */ }
      await this.release(lease);
      skipped.push(lease.accountId);
    }
    return null;
  }
  async renew(lease: NewtakeLease) {
    const r = await this.q(`UPDATE newtake_account_pool SET lease_until=NOW()+INTERVAL '15 minutes'
      WHERE id=$1 AND lease_owner=$2 AND (lease_until>NOW() OR submit_started_at IS NOT NULL) RETURNING id`,
    [lease.accountId, lease.owner]);
    if (!r.rowCount) throw Error('NEWTAKE_LEASE_LOST');
  }
  /** Persist BEFORE any paid POST. Ambiguous submits remain pinned without expiry. */
  async beginSubmit(lease: NewtakeLease) {
    const r = await this.q(`UPDATE newtake_account_pool SET submit_started_at=NOW(),updated_at=NOW()
      WHERE id=$1 AND lease_owner=$2 AND lease_until>NOW() AND enabled
        AND submit_started_at IS NULL RETURNING id`, [lease.accountId, lease.owner]);
    if (!r.rowCount) throw Error('NEWTAKE_LEASE_LOST_OR_SUBMIT_ALREADY_STARTED');
  }
  async markAccepted(lease: NewtakeLease, taskId: string) {
    if (!taskId || taskId.length > 256 || /[\s\u0000-\u001f]/.test(taskId)) throw Error('NEWTAKE_INVALID_TASK_ID');
    const r = await this.q(`UPDATE newtake_account_pool SET pinned_task_id=$3,updated_at=NOW()
      WHERE id=$1 AND lease_owner=$2 AND submit_started_at IS NOT NULL
        AND (pinned_task_id IS NULL OR pinned_task_id=$3) RETURNING id`,
    [lease.accountId, lease.owner, taskId]);
    if (!r.rowCount) throw Error('NEWTAKE_LEASE_LOST');
  }
  /** Only after an explicit provider rejection proving no task was accepted. */
  async rejectSubmit(lease: NewtakeLease, reason: 'low_power' | 'session_expired' | 'validation_rejected') {
    if (!['low_power', 'session_expired', 'validation_rejected'].includes(reason)) throw Error('NEWTAKE_REJECTION_PROOF_REQUIRED');
    const status = reason === 'validation_rejected' ? 'unverified' : reason;
    const r = await this.q(`UPDATE newtake_account_pool SET lease_owner=NULL,lease_until=NULL,
      reserved_power=NULL,submit_started_at=NULL,usable_power=NULL,status=$3,updated_at=NOW()
      WHERE id=$1 AND lease_owner=$2 AND submit_started_at IS NOT NULL
        AND pinned_task_id IS NULL RETURNING id`, [lease.accountId, lease.owner, status]);
    if (!r.rowCount) throw Error('NEWTAKE_LEASE_LOST_OR_TASK_ALREADY_ACCEPTED');
  }
  async credentialsForTask(taskId: string) {
    const r = await this.q('SELECT id,lease_owner FROM newtake_account_pool WHERE pinned_task_id=$1', [taskId]);
    if (!r.rows[0]) throw Error('NEWTAKE_TASK_ACCOUNT_NOT_FOUND');
    return this.inspect(Number(r.rows[0].id), r.rows[0].lease_owner);
  }
  /** Slots share the account's serialized refresh lock, never copied HAR tokens. */
  async credentialsForSlot(slotId: string) {
    const r = await this.q(`SELECT account_id FROM newtake_account_slots
      WHERE id=$1 AND released_at IS NULL AND (submitting_at IS NOT NULL OR expires_at>NOW())`, [slotId]);
    if (!r.rows[0]) throw Error('NEWTAKE_SLOT_NOT_FOUND');
    for (let attempt = 0; attempt < 10; attempt++) {
      try { return await this.inspect(Number(r.rows[0].account_id)); }
      catch (error) {
        if (!(error instanceof Error) || error.message !== 'NEWTAKE_ACCOUNT_MISSING_OR_BUSY' || attempt === 9) throw error;
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    }
    throw Error('NEWTAKE_ACCOUNT_MISSING_OR_BUSY');
  }
  async release(lease: NewtakeLease) {
    const r = await this.q(`UPDATE newtake_account_pool SET lease_owner=NULL,lease_until=NULL,reserved_power=NULL
      WHERE id=$1 AND lease_owner=$2 AND submit_started_at IS NULL RETURNING id`, [lease.accountId, lease.owner]);
    if (!r.rowCount) throw Error('NEWTAKE_LEASE_LOST_OR_SUBMIT_PINNED');
  }
  /** Caller must have confirmed the existing task's terminal outcome first. */
  async finishTask(taskId: string) {
    const r = await this.q(`UPDATE newtake_account_pool SET lease_owner=NULL,lease_until=NULL,
      reserved_power=NULL,submit_started_at=NULL,pinned_task_id=NULL,
      usable_power=NULL,status='unverified',updated_at=NOW()
      WHERE pinned_task_id=$1 RETURNING id`, [taskId]);
    if (!r.rowCount) throw Error('NEWTAKE_TASK_ACCOUNT_NOT_FOUND');
    return Number(r.rows[0].id);
  }
}
