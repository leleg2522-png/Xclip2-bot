import { randomBytes, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { OctopusxKeyPool, type OctopusxKeyState } from './octopusx-key-pool';
import { OCTOPUSX_PRICE } from './octopusx';
import { validateNewtakeVideo, type NewtakeVideoInput } from './newtake-video';

export interface OctopusxJob {
  id: string; user_id: number; chat_id: string; price: number; stage: string;
  input_cipher: string; result_cipher: string | null; reference_token: string;
  key_id: number | null; tried_keys: number[]; provider_id: string | null;
  provider_terminal: boolean; worker: string; submit_started_at: Date | null;
  refunded_at: Date | null; created_at: Date; completion_tokens: number | null;
}
export class OctopusxStore {
  constructor(readonly pool: OctopusxKeyPool) {}
  private get db() { return this.pool.db; }
  private async transaction<T>(fn: (db: PoolClient) => Promise<T>) {
    const client = await this.db.connect();
    try { await client.query('BEGIN'); const value = await fn(client); await client.query('COMMIT'); return value; }
    catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
  }
  async ensureSchema() {
    await this.pool.ensureSchema();
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_video_jobs (
      id UUID PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), chat_id BIGINT NOT NULL,
      price INTEGER NOT NULL CHECK(price>0), stage TEXT NOT NULL,
      input_cipher TEXT NOT NULL, result_cipher TEXT, reference_token TEXT NOT NULL UNIQUE,
      key_id INTEGER REFERENCES octopusx_key_pool(id), tried_keys INTEGER[] NOT NULL DEFAULT '{}',
      provider_id TEXT UNIQUE, provider_terminal BOOLEAN NOT NULL DEFAULT FALSE, completion_tokens BIGINT,
      submit_started_at TIMESTAMPTZ, refunded_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ,
      worker UUID, work_until TIMESTAMPTZ, next_check TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query('CREATE INDEX IF NOT EXISTS octopusx_jobs_pending ON octopusx_video_jobs(next_check)');
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_video_references (
      job_id UUID NOT NULL REFERENCES octopusx_video_jobs(id) ON DELETE CASCADE,
      image_index INTEGER NOT NULL CHECK(image_index BETWEEN 0 AND 9), image_cipher TEXT NOT NULL,
      PRIMARY KEY(job_id,image_index))`);
  }
  async get(id: string): Promise<OctopusxJob | undefined> {
    return (await this.db.query('SELECT * FROM octopusx_video_jobs WHERE id=$1', [id])).rows[0];
  }
  async active() {
    return (await this.db.query(`SELECT id,user_id FROM octopusx_video_jobs WHERE stage NOT IN ('delivered','refunded')`)).rows;
  }
  async recent() {
    return (await this.db.query(`SELECT id,stage,key_id,provider_terminal,completion_tokens,
      delivered_at IS NOT NULL AS delivered,refunded_at IS NOT NULL AS refunded
      FROM octopusx_video_jobs ORDER BY created_at DESC LIMIT 15`)).rows;
  }
  async decodeInput(job: OctopusxJob): Promise<NewtakeVideoInput> {
    const input = JSON.parse(this.pool.crypto.decrypt(job.input_cipher)) as NewtakeVideoInput;
    if (input.images.length) {
      const rows = (await this.db.query(`SELECT image_index,image_cipher FROM octopusx_video_references
        WHERE job_id=$1 ORDER BY image_index`, [job.id])).rows;
      if (rows.length !== input.images.length) throw Error('OCTOPUSX_REFERENCE_MISSING');
      for (const row of rows) input.images[row.image_index].bytes = this.pool.crypto.decrypt(row.image_cipher);
    }
    return input;
  }
  decodeResult(job: OctopusxJob): { url: string } { return JSON.parse(this.pool.crypto.decrypt(job.result_cipher!)); }
  async reference(token: string, index: number): Promise<Buffer | null> {
    if (!/^[a-f0-9]{64}$/.test(token) || !Number.isInteger(index) || index < 0 || index > 9) return null;
    const row = (await this.db.query(`SELECT r.image_cipher FROM octopusx_video_references r
      JOIN octopusx_video_jobs j ON j.id=r.job_id WHERE j.reference_token=$1 AND r.image_index=$2
      AND j.created_at>NOW()-INTERVAL '24 hours'`, [token, index])).rows[0];
    return row ? Buffer.from(this.pool.crypto.decrypt(row.image_cipher), 'base64') : null;
  }
  async create(id: string, userId: number, chatId: number, input: NewtakeVideoInput) {
    validateNewtakeVideo(input);
    if (input.model !== 'standard') throw Error('OCTOPUSX_INVALID_MODEL');
    // Keep each image separate: ten concurrent provider fetches must not decrypt the whole album.
    const cipher = this.pool.crypto.encrypt(JSON.stringify({
      ...input, images: input.images.map(({ width, height }) => ({ bytes: '', width, height })),
    }));
    const images = input.images.map((image, index) => ({ image_index: index, image_cipher: this.pool.crypto.encrypt(image.bytes) }));
    return this.transaction(async client => {
      const user = (await client.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
      const existing = (await client.query('SELECT user_id FROM octopusx_video_jobs WHERE id=$1', [id])).rows[0];
      if (existing) return existing.user_id === userId ? 'existing' as const : 'error' as const;
      const busy = (await client.query(`SELECT COUNT(*)::int AS n FROM octopusx_video_jobs
        WHERE user_id=$1 AND stage NOT IN ('delivered','refunded')`, [userId])).rows[0].n;
      if (busy >= 3) return 'busy' as const;
      if (!user || Number(user.saldo) < OCTOPUSX_PRICE) return 'insufficient' as const;
      await client.query(`INSERT INTO octopusx_video_jobs(id,user_id,chat_id,price,stage,input_cipher,reference_token)
        VALUES($1,$2,$3,$4,'queued',$5,$6)`, [id, userId, chatId, OCTOPUSX_PRICE, cipher, randomBytes(32).toString('hex')]);
      if (images.length) await client.query(`INSERT INTO octopusx_video_references(job_id,image_index,image_cipher)
        SELECT $1,x.image_index,x.image_cipher FROM jsonb_to_recordset($2::jsonb)
          AS x(image_index integer,image_cipher text)`, [id, JSON.stringify(images)]);
      const charged = await client.query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo>=$2 RETURNING id', [userId, OCTOPUSX_PRICE]);
      if (charged.rowCount !== 1) throw Error('OCTOPUSX_CHARGE_FAILED');
      return 'created' as const;
    });
  }
  async claim(): Promise<OctopusxJob | undefined> {
    return (await this.db.query(`UPDATE octopusx_video_jobs SET worker=$1,work_until=NOW()+INTERVAL '2 minutes'
      WHERE id=(SELECT id FROM octopusx_video_jobs WHERE next_check<=NOW()
        AND (work_until IS NULL OR work_until<NOW()) AND
        (stage NOT IN ('delivered','refunded') OR (stage='refunded' AND provider_id IS NOT NULL AND NOT provider_terminal))
        ORDER BY next_check,created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`, [randomUUID()])).rows[0];
  }
  async heartbeat(job: OctopusxJob) {
    if (!(await this.db.query(`UPDATE octopusx_video_jobs SET work_until=NOW()+INTERVAL '2 minutes'
      WHERE id=$1 AND worker=$2 RETURNING id`, [job.id, job.worker])).rowCount) throw Error('OCTOPUSX_WORKER_LOST');
  }
  async defer(job: OctopusxJob) {
    await this.db.query(`UPDATE octopusx_video_jobs SET worker=NULL,work_until=NULL,
      next_check=NOW()+INTERVAL '15 seconds' WHERE id=$1 AND worker=$2`, [job.id, job.worker]);
  }
  async reserve(job: OctopusxJob) {
    return this.transaction(async client => {
      const key = (await client.query(`SELECT p.id FROM octopusx_key_pool p WHERE enabled
        AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))
        AND NOT (id=ANY($1::int[])) AND NOT EXISTS(SELECT 1 FROM octopusx_video_jobs j
          WHERE j.key_id=p.id AND NOT j.provider_terminal AND
            (j.stage<>'refunded' OR j.submit_started_at IS NOT NULL))
        ORDER BY last_used_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1`, [job.tried_keys])).rows[0];
      if (!key) return false;
      const changed = await client.query(`UPDATE octopusx_video_jobs SET key_id=$3,stage='preparing',updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage='queued' RETURNING id`, [job.id, job.worker, key.id]);
      if (!changed.rowCount) throw Error('OCTOPUSX_RESERVATION_LOST');
      await client.query(`UPDATE octopusx_key_pool SET last_used_at=NOW(),status='available',updated_at=NOW() WHERE id=$1`, [key.id]);
      return true;
    });
  }
  async beginSubmit(job: OctopusxJob) {
    return this.transaction(async client => {
      const key = (await client.query('SELECT enabled,status FROM octopusx_key_pool WHERE id=$1 FOR UPDATE', [job.key_id])).rows[0];
      if (!key?.enabled || key.status !== 'available') throw Error('OCTOPUSX_KEY_DISABLED');
      const result = await client.query(`UPDATE octopusx_video_jobs SET stage='submitting',submit_started_at=NOW(),updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage='preparing' AND submit_started_at IS NULL RETURNING id`, [job.id, job.worker]);
      if (!result.rowCount) throw Error('OCTOPUSX_ALREADY_SUBMITTED');
    });
  }
  /** Only after an explicit upstream rejection; never call for network/parse/5xx failures. */
  async rejected(job: OctopusxJob, status: OctopusxKeyState) {
    await this.transaction(async client => {
      await client.query(`UPDATE octopusx_key_pool SET status=$2,checked_at=NOW(),updated_at=NOW(),
        cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END WHERE id=$1`, [job.key_id, status]);
      const result = await client.query(`UPDATE octopusx_video_jobs SET stage='queued',key_id=NULL,
        tried_keys=array_append(tried_keys,key_id),submit_started_at=NULL,updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage IN ('preparing','submitting') AND provider_id IS NULL RETURNING id`, [job.id, job.worker]);
      if (!result.rowCount) throw Error('OCTOPUSX_REQUEUE_BLOCKED');
    });
  }
  async accepted(job: OctopusxJob, id: string) {
    const result = await this.db.query(`UPDATE octopusx_video_jobs SET provider_id=$3,stage='polling',updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='submitting' RETURNING id`, [job.id, job.worker, id]);
    if (!result.rowCount) throw Error('OCTOPUSX_ACCEPTANCE_NOT_SAVED');
  }
  async completed(job: OctopusxJob, result: { url: string; tokens?: number }) {
    const cipher = this.pool.crypto.encrypt(JSON.stringify({ url: result.url }));
    const r = await this.db.query(`UPDATE octopusx_video_jobs SET result_cipher=$3,completion_tokens=$4,
      provider_terminal=TRUE,stage=CASE WHEN refunded_at IS NULL THEN 'ready' ELSE 'refunded' END,updated_at=NOW()
      WHERE id=$1 AND worker=$2 RETURNING id`, [job.id, job.worker, cipher, result.tokens ?? null]);
    if (!r.rowCount) throw Error('OCTOPUSX_COMPLETION_LOST');
  }
  async delivering(job: OctopusxJob) {
    const r = await this.db.query(`UPDATE octopusx_video_jobs SET stage='delivering',updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='ready' AND refunded_at IS NULL RETURNING id`, [job.id, job.worker]);
    if (!r.rowCount) throw Error('OCTOPUSX_DELIVERY_NOT_CLAIMED');
  }
  async delivered(job: OctopusxJob) {
    const r = await this.db.query(`UPDATE octopusx_video_jobs SET stage='delivered',delivered_at=NOW(),updated_at=NOW()
      WHERE id=$1 AND stage='delivering' AND refunded_at IS NULL RETURNING id`, [job.id]);
    if (!r.rowCount && (await this.get(job.id))?.stage !== 'delivered') throw Error('OCTOPUSX_DELIVERY_ACK_PENDING');
  }
  async refund(job: OctopusxJob, terminal = false) {
    const r = await this.db.query(`WITH marked AS (
      UPDATE octopusx_video_jobs SET stage='refunded',refunded_at=NOW(),
        provider_terminal=provider_terminal OR $2 OR submit_started_at IS NULL,updated_at=NOW()
      WHERE id=$1 AND worker=$3 AND refunded_at IS NULL AND delivered_at IS NULL RETURNING user_id,price
    ) UPDATE users SET saldo=saldo+marked.price FROM marked WHERE users.id=marked.user_id RETURNING users.id`,
    [job.id, terminal, job.worker]);
    if (r.rowCount) return true;
    const current = await this.get(job.id);
    if (!current?.refunded_at && current?.stage !== 'delivered') throw Error('OCTOPUSX_REFUND_UNCONFIRMED');
    if (terminal) await this.db.query('UPDATE octopusx_video_jobs SET provider_terminal=TRUE WHERE id=$1 AND worker=$2', [job.id, job.worker]);
    return false;
  }
}
