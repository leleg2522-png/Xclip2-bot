import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { NewtakeCrypto } from './newtake-crypto';
import { newtakeModel, type NewtakeVideoInput, validateNewtakeVideo } from './newtake-video';

export interface NewtakeVideoJob {
  id: string; user_id: number; chat_id: string; price: number; stage: string;
  input_cipher: string; result_cipher: string | null; submit_response_cipher: string | null;
  provider_id: string | null; account_id: number | null; worker: string | null;
  refunded_at: Date | null; provider_terminal: boolean; created_at: Date; submit_started_at: Date | null;
}
/** Raw transactions only: never replay an ambiguous charge, reservation, or submit transition. */
export class NewtakeVideoStore {
  readonly crypto: NewtakeCrypto;
  constructor(private readonly db: Pool, secret: string | undefined) { this.crypto = new NewtakeCrypto(secret); }
  async transaction<T>(fn: (db: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.db.connect();
    try { await c.query('BEGIN'); const result = await fn(c); await c.query('COMMIT'); return result; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
    finally { c.release(); }
  }
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS newtake_video_jobs (
      id UUID PRIMARY KEY, user_id INTEGER NOT NULL, chat_id BIGINT NOT NULL, price INTEGER NOT NULL CHECK(price>0),
      stage TEXT NOT NULL, input_cipher TEXT NOT NULL, result_cipher TEXT, submit_response_cipher TEXT,
      provider_id TEXT UNIQUE, account_id INTEGER REFERENCES newtake_account_pool(id),
      submit_started_at TIMESTAMPTZ, provider_terminal BOOLEAN NOT NULL DEFAULT FALSE,
      delivered_at TIMESTAMPTZ, refunded_at TIMESTAMPTZ, delivery_message_id BIGINT,
      worker UUID, work_until TIMESTAMPTZ, next_check TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.db.query('CREATE INDEX IF NOT EXISTS newtake_video_pending ON newtake_video_jobs(next_check)');
  }
  async get(id: string): Promise<NewtakeVideoJob | undefined> {
    return (await this.db.query('SELECT * FROM newtake_video_jobs WHERE id=$1', [id])).rows[0];
  }
  async active() {
    return (await this.db.query(`SELECT id,user_id FROM newtake_video_jobs WHERE stage NOT IN ('delivered','refunded')`)).rows;
  }
  async recent() {
    return (await this.db.query(`SELECT id,stage,account_id,provider_terminal,
      delivered_at IS NOT NULL AS delivered,refunded_at IS NOT NULL AS refunded
      FROM newtake_video_jobs ORDER BY created_at DESC LIMIT 15`)).rows;
  }
  async verifyEncryption() {
    const rows = await this.db.query(`SELECT refresh_cipher,webid_cipher,access_cipher,fp_cipher
      FROM newtake_account_pool WHERE enabled`);
    for (const row of rows.rows) {
      this.crypto.decrypt(row.refresh_cipher); this.crypto.decrypt(row.webid_cipher);
      if (row.access_cipher) this.crypto.decrypt(row.access_cipher);
      if (row.fp_cipher) this.crypto.decrypt(row.fp_cipher);
    }
    return rows.rowCount ?? 0;
  }
  async create(id: string, userId: number, chatId: number, price: number, input: NewtakeVideoInput) {
    validateNewtakeVideo(input);
    if (!Number.isSafeInteger(price) || price !== newtakeModel(input.model).price) throw Error('NEWTAKE_PRICE_REQUIRED');
    const encrypted = this.crypto.encrypt(JSON.stringify({ ...input, duration: newtakeModel(input.model).duration }));
    return this.transaction(async c => {
      const user = (await c.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
      const prior = (await c.query('SELECT user_id,stage FROM newtake_video_jobs WHERE id=$1', [id])).rows[0];
      if (prior) return prior.user_id === userId ? 'existing' as const : 'error' as const;
      const busy = await c.query(`SELECT COUNT(*)::int AS n FROM newtake_video_jobs
        WHERE user_id=$1 AND stage NOT IN ('delivered','refunded')`, [userId]);
      if (busy.rows[0].n >= 3) return 'busy' as const;
      if (!user || Number(user.saldo) < price) return 'insufficient' as const;
      await c.query(`INSERT INTO newtake_video_jobs(id,user_id,chat_id,price,stage,input_cipher)
        VALUES($1,$2,$3,$4,'queued',$5)`, [id, userId, chatId, price, encrypted]);
      const charged = await c.query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo >= $2 RETURNING id', [userId, price]);
      if (charged.rowCount !== 1) throw Error('NEWTAKE_CHARGE_FAILED');
      return 'created' as const;
    });
  }
  async claim(): Promise<NewtakeVideoJob | undefined> {
    return (await this.db.query(`UPDATE newtake_video_jobs SET worker=$1,work_until=NOW()+INTERVAL '2 minutes'
      WHERE id=(SELECT id FROM newtake_video_jobs
        WHERE next_check<=NOW() AND (work_until IS NULL OR work_until<NOW())
        AND (stage NOT IN ('delivered','refunded')
          OR (stage='refunded' AND (provider_id IS NOT NULL OR submit_response_cipher IS NOT NULL) AND NOT provider_terminal))
        ORDER BY next_check,created_at FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING *`, [randomUUID()])).rows[0];
  }
  async heartbeat(job: NewtakeVideoJob) {
    const r = await this.db.query(`UPDATE newtake_video_jobs SET work_until=NOW()+INTERVAL '2 minutes'
      WHERE id=$1 AND worker=$2 RETURNING id`, [job.id, job.worker]);
    if (!r.rowCount) throw Error('NEWTAKE_WORKER_LOST');
  }
  async defer(job: NewtakeVideoJob, seconds = 15) {
    await this.db.query(`UPDATE newtake_video_jobs SET worker=NULL,work_until=NULL,
      next_check=NOW()+$3*INTERVAL '1 second' WHERE id=$1 AND worker=$2`, [job.id, job.worker, seconds]);
  }
  async reserve(job: NewtakeVideoJob) {
    const { maxPower } = newtakeModel(this.decodeInput(job).model);
    return this.transaction(async c => {
      const current = (await c.query('SELECT * FROM newtake_account_slots WHERE id=$1', [job.id])).rows[0];
      if (current) return current.released_at ? null : Number(current.account_id);
      const accounts = await c.query(`SELECT id,usable_power FROM newtake_account_pool a
        WHERE enabled AND status IN ('ready','unverified','low_power','cooldown')
          AND (cooldown_until IS NULL OR cooldown_until<NOW())
          AND submit_started_at IS NULL AND (lease_owner IS NULL OR lease_until<NOW())
        ORDER BY checked_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 100`);
      for (const a of accounts.rows) {
        const active = (await c.query(`SELECT COUNT(*)::int AS n,
          COALESCE(SUM(reserved_power) FILTER(WHERE submitting_at IS NULL),0)::numeric AS pending_power
          FROM newtake_account_slots WHERE account_id=$1 AND released_at IS NULL
            AND (submitting_at IS NOT NULL OR expires_at>NOW())`, [a.id])).rows[0];
        if (active.n >= 2 || (a.usable_power !== null && Number(a.usable_power) < Number(active.pending_power) + maxPower)) continue;
        await c.query(`INSERT INTO newtake_account_slots(id,account_id,reserved_power) VALUES($1,$2,$3)`,
          [job.id, a.id, maxPower]);
        const updated = await c.query(`UPDATE newtake_video_jobs SET account_id=$3,stage='preparing'
          WHERE id=$1 AND worker=$2 AND stage='queued' RETURNING id`, [job.id, job.worker, a.id]);
        if (updated.rowCount !== 1) throw Error('NEWTAKE_RESERVATION_LOST');
        return Number(a.id);
      }
      return null;
    });
  }
  async beginSubmit(job: NewtakeVideoJob, availablePower: number, quote: number) {
    const { maxPower } = newtakeModel(this.decodeInput(job).model);
    if (!Number.isFinite(quote) || quote <= 0 || quote > maxPower) throw Error('NEWTAKE_QUOTE_LIMIT');
    await this.transaction(async c => {
      const account = (await c.query('SELECT enabled FROM newtake_account_pool WHERE id=$1 FOR UPDATE', [job.account_id])).rows[0];
      if (!account?.enabled) throw Error('NEWTAKE_ACCOUNT_DISABLED');
      const slot = (await c.query(`SELECT * FROM newtake_account_slots WHERE id=$1
        AND released_at IS NULL AND expires_at>NOW() AND submitting_at IS NULL FOR UPDATE`, [job.id])).rows[0];
      if (!slot) throw Error('NEWTAKE_SLOT_NOT_READY');
      const pending = (await c.query(`SELECT COALESCE(SUM(reserved_power),0) AS power
        FROM newtake_account_slots WHERE account_id=$1 AND id<>$2 AND released_at IS NULL
        AND (submitting_at IS NOT NULL OR expires_at>NOW())`, [job.account_id, job.id])).rows[0];
      if (availablePower < quote + Number(pending.power)) throw Error('NEWTAKE_LOW_POWER');
      const r = await c.query(`UPDATE newtake_video_jobs SET submit_started_at=NOW(),stage='submitting',updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage='preparing' AND submit_started_at IS NULL RETURNING id`, [job.id, job.worker]);
      if (r.rowCount !== 1) throw Error('NEWTAKE_SUBMIT_ALREADY_STARTED');
      await c.query('UPDATE newtake_account_slots SET submitting_at=NOW(),reserved_power=$2 WHERE id=$1', [job.id, quote]);
    });
  }
  async requeueBeforeSubmit(job: NewtakeVideoJob) {
    return this.transaction(async c => {
      const r = await c.query(`UPDATE newtake_video_jobs SET stage='queued',account_id=NULL,updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage='preparing' AND submit_started_at IS NULL RETURNING id`, [job.id, job.worker]);
      if (r.rowCount !== 1) throw Error('NEWTAKE_REQUEUE_AFTER_SUBMIT_BLOCKED');
      await c.query('DELETE FROM newtake_account_slots WHERE id=$1 AND submitting_at IS NULL', [job.id]);
    });
  }
  async submitResponse(job: NewtakeVideoJob, response: unknown) {
    const r = await this.db.query(`UPDATE newtake_video_jobs SET submit_response_cipher=$3,updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='submitting' RETURNING id`,
    [job.id, job.worker, this.crypto.encrypt(JSON.stringify(response))]);
    if (r.rowCount !== 1) throw Error('NEWTAKE_RESPONSE_NOT_SAVED');
  }
  async accepted(job: NewtakeVideoJob, providerId: string) {
    await this.transaction(async c => {
      const r = await c.query(`UPDATE newtake_video_jobs SET provider_id=$3,
        stage=CASE WHEN refunded_at IS NULL THEN 'polling' ELSE 'refunded' END,updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage IN ('submitting','refunded') RETURNING id`, [job.id, job.worker, providerId]);
      if (r.rowCount !== 1) throw Error('NEWTAKE_ACCEPTANCE_NOT_SAVED');
      await c.query('UPDATE newtake_account_slots SET provider_id=$2 WHERE id=$1', [job.id, providerId]);
      // Force a fresh wallet check before assigning another slot; cached power predates the paid submit.
      await c.query("UPDATE newtake_account_pool SET usable_power=NULL WHERE id=$1", [job.account_id]);
    });
  }
  async completed(job: NewtakeVideoJob, result: unknown) {
    await this.transaction(async c => {
      const r = await c.query(`UPDATE newtake_video_jobs SET provider_terminal=TRUE,result_cipher=$3,
        stage=CASE WHEN refunded_at IS NULL THEN 'ready' ELSE stage END,updated_at=NOW()
        WHERE id=$1 AND worker=$2 RETURNING id`, [job.id, job.worker, this.crypto.encrypt(JSON.stringify(result))]);
      if (r.rowCount !== 1) throw Error('NEWTAKE_COMPLETION_LOST');
      await c.query('UPDATE newtake_account_slots SET released_at=NOW() WHERE id=$1', [job.id]);
    });
  }
  async releaseSlot(job: NewtakeVideoJob, terminal = false) {
    await this.db.query(`UPDATE newtake_account_slots SET released_at=NOW() WHERE id=$1
      AND (submitting_at IS NULL OR $2)`, [job.id, terminal]);
    if (terminal) await this.db.query('UPDATE newtake_video_jobs SET provider_terminal=TRUE WHERE id=$1', [job.id]);
  }
  async delivering(job: NewtakeVideoJob) {
    const r = await this.db.query(`UPDATE newtake_video_jobs SET stage='delivering',updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='ready' AND refunded_at IS NULL RETURNING id`, [job.id, job.worker]);
    if (!r.rowCount) throw Error('NEWTAKE_DELIVERY_NOT_CLAIMED');
  }
  async delivered(job: NewtakeVideoJob) {
    const r = await this.db.query(`UPDATE newtake_video_jobs SET stage='delivered',delivered_at=NOW(),updated_at=NOW()
      WHERE id=$1 AND stage='delivering' AND refunded_at IS NULL RETURNING id`, [job.id]);
    if (!r.rowCount && (await this.get(job.id))?.stage !== 'delivered') throw Error('NEWTAKE_DELIVERY_ACK_PENDING');
  }
  async refund(job: NewtakeVideoJob) {
    const result = await this.db.query(`WITH marked AS (
      UPDATE newtake_video_jobs SET stage='refunded',refunded_at=NOW(),updated_at=NOW()
      WHERE id=$1 AND refunded_at IS NULL AND delivered_at IS NULL RETURNING user_id,price
    ) UPDATE users SET saldo=saldo+marked.price FROM marked WHERE users.id=marked.user_id RETURNING users.id`, [job.id]);
    if (result.rowCount) return true;
    const current = await this.get(job.id);
    if (!current?.refunded_at && current?.stage !== 'delivered') throw Error('NEWTAKE_REFUND_UNCONFIRMED');
    return false;
  }
  decodeInput(job: NewtakeVideoJob): NewtakeVideoInput {
    const input = JSON.parse(this.crypto.decrypt(job.input_cipher));
    // Orders stored before per-model durations were always 30 seconds.
    return { ...input, duration: input.duration ?? 30 };
  }
  decodeResult(job: NewtakeVideoJob): any { return JSON.parse(this.crypto.decrypt(job.result_cipher!)); }
}
