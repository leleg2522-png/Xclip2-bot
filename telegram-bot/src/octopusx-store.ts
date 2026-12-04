import { randomBytes, randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import { OctopusxKeyPool, octopusxKeyHash, octopusxKeyBusySql, parseOctopusxKeys, type OctopusxKeyStatus } from './octopusx-key-pool';
import { OCTOPUSX_PRICE } from './octopusx';
import { validateNewtakeVideo, type NewtakeVideoInput } from './newtake-video';

export interface OctopusxJob {
  id: string; user_id: number; chat_id: string; price: number; stage: string;
  input_cipher: string; result_cipher: string | null; reference_token: string;
  api_key_hash: string; attempted_key_hashes: string[]; provider_id: string | null;
  provider_terminal: boolean; worker: string; submit_started_at: Date | null;
  refunded_at: Date | null; created_at: Date; completion_tokens: number | null;
}
export class OctopusxStore {
  readonly crypto: OctopusxCrypto;
  readonly keys: OctopusxKeyPool;
  constructor(readonly db: Pool, secret: string | undefined,
    getApiKey?: () => string) {
    this.crypto = new OctopusxCrypto(secret);
    this.keys = new OctopusxKeyPool(db, this.crypto, getApiKey ? () => parseOctopusxKeys(getApiKey()) : undefined);
  }
  credential(job?: OctopusxJob) {
    // Polling ignores new-order health/enable flags and always resolves the original fingerprint.
    return this.keys.credential(job?.api_key_hash);
  }
  async configured() {
    try { await this.credential(); this.crypto.fingerprint('configuration-check'); return true; }
    catch { return false; }
  }
  async verifyConfiguration() {
    // An empty pool is valid: admins must be able to add the first DB key without restarting.
    await this.keys.verifyEncryption();
    const rows = (await this.db.query(`SELECT input_cipher FROM octopusx_video_jobs
      WHERE stage NOT IN ('delivered','refunded')`)).rows;
    for (const row of rows) this.crypto.decrypt(row.input_cipher);
  }
  private async transaction<T>(fn: (db: PoolClient) => Promise<T>) {
    const client = await this.db.connect();
    try { await client.query('BEGIN'); const value = await fn(client); await client.query('COMMIT'); return value; }
    catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
  }
  async ensureSchema() {
    await this.keys.ensureSchema();
    await this.db.query(`CREATE TABLE IF NOT EXISTS octopusx_video_jobs (
      id UUID PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), chat_id BIGINT NOT NULL,
      price INTEGER NOT NULL CHECK(price>0), stage TEXT NOT NULL,
      input_cipher TEXT NOT NULL, result_cipher TEXT, reference_token TEXT NOT NULL UNIQUE,
      api_key_hash TEXT NOT NULL,
      provider_id TEXT UNIQUE, provider_terminal BOOLEAN NOT NULL DEFAULT FALSE, completion_tokens BIGINT,
      submit_started_at TIMESTAMPTZ, refunded_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ,
      worker UUID, work_until TIMESTAMPTZ, next_check TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query(`ALTER TABLE octopusx_video_jobs ADD COLUMN IF NOT EXISTS
      attempted_key_hashes TEXT[] NOT NULL DEFAULT '{}'`);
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
    return (await this.db.query(`SELECT id,stage,provider_terminal,completion_tokens,
      delivered_at IS NOT NULL AS delivered,refunded_at IS NOT NULL AS refunded
      FROM octopusx_video_jobs ORDER BY created_at DESC LIMIT 15`)).rows;
  }
  async decodeInput(job: OctopusxJob): Promise<NewtakeVideoInput> {
    const input = JSON.parse(this.crypto.decrypt(job.input_cipher)) as NewtakeVideoInput;
    if (input.images.length) {
      const rows = (await this.db.query(`SELECT image_index,image_cipher FROM octopusx_video_references
        WHERE job_id=$1 ORDER BY image_index`, [job.id])).rows;
      if (rows.length !== input.images.length) throw Error('OCTOPUSX_REFERENCE_MISSING');
      for (const row of rows) input.images[row.image_index].bytes = this.crypto.decrypt(row.image_cipher);
    }
    return input;
  }
  decodeResult(job: OctopusxJob): { url: string } { return JSON.parse(this.crypto.decrypt(job.result_cipher!)); }
  async reference(token: string, index: number): Promise<Buffer | null> {
    if (!/^[a-f0-9]{64}$/.test(token) || !Number.isInteger(index) || index < 0 || index > 9) return null;
    const row = (await this.db.query(`SELECT r.image_cipher FROM octopusx_video_references r
      JOIN octopusx_video_jobs j ON j.id=r.job_id WHERE j.reference_token=$1 AND r.image_index=$2
      AND j.created_at>NOW()-INTERVAL '24 hours'`, [token, index])).rows[0];
    return row ? Buffer.from(this.crypto.decrypt(row.image_cipher), 'base64') : null;
  }
  async create(id: string, userId: number, chatId: number, input: NewtakeVideoInput) {
    validateNewtakeVideo(input);
    if (input.model !== 'standard') throw Error('OCTOPUSX_INVALID_MODEL');
    const initialKeyHash = octopusxKeyHash(await this.credential());
    // Keep each image separate: ten concurrent provider fetches must not decrypt the whole album.
    const cipher = this.crypto.encrypt(JSON.stringify({
      ...input, images: input.images.map(({ width, height }) => ({ bytes: '', width, height })),
    }));
    const images = input.images.map((image, index) => ({ image_index: index, image_cipher: this.crypto.encrypt(image.bytes) }));
    return this.transaction(async client => {
      const user = (await client.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [userId])).rows[0];
      const existing = (await client.query('SELECT user_id FROM octopusx_video_jobs WHERE id=$1', [id])).rows[0];
      if (existing) return existing.user_id === userId ? 'existing' as const : 'error' as const;
      const busy = (await client.query(`SELECT COUNT(*)::int AS n FROM octopusx_video_jobs
        WHERE user_id=$1 AND stage NOT IN ('delivered','refunded')`, [userId])).rows[0].n;
      if (busy >= 3) return 'busy' as const;
      if (!user || Number(user.saldo) < OCTOPUSX_PRICE) return 'insufficient' as const;
      await client.query(`INSERT INTO octopusx_video_jobs(id,user_id,chat_id,price,stage,input_cipher,reference_token,api_key_hash)
        VALUES($1,$2,$3,$4,'queued',$5,$6,$7)`, [id, userId, chatId, OCTOPUSX_PRICE, cipher,
        randomBytes(32).toString('hex'), initialKeyHash]);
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
        (stage NOT IN ('delivered','refunded') OR (stage='refunded' AND provider_id IS NOT NULL
          AND NOT provider_terminal AND EXISTS(SELECT 1 FROM octopusx_key_pool p
            WHERE p.key_hash=octopusx_video_jobs.api_key_hash AND p.key_cipher IS NOT NULL)))
        ORDER BY next_check,created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`,
    [randomUUID()])).rows[0];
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
      const row = (await client.query(`SELECT p.key_hash FROM octopusx_key_pool p WHERE enabled
        AND consumed_at IS NULL AND key_cipher IS NOT NULL AND NOT(key_hash=ANY($1::text[]))
        AND (status='available' OR (status='cooldown' AND cooldown_until<=NOW()))
        AND NOT EXISTS (${octopusxKeyBusySql})
        AND NOT EXISTS (SELECT 1 FROM octopusx_video_jobs done
          WHERE done.api_key_hash=p.key_hash AND done.result_cipher IS NOT NULL)
        ORDER BY last_used_at ASC NULLS FIRST,id FOR UPDATE SKIP LOCKED LIMIT 1`,
      [job.attempted_key_hashes])).rows[0];
      if (!row) return false;
      // Fresh READ COMMITTED snapshot after locking the pool row closes the reservation race.
      const busy = (await client.query(`SELECT EXISTS (${octopusxKeyBusySql}) AS busy
        FROM octopusx_key_pool p WHERE p.key_hash=$1`, [row.key_hash])).rows[0]?.busy;
      if (busy) return false;
      const changed = await client.query(`UPDATE octopusx_video_jobs SET api_key_hash=$3,stage='preparing',updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage='queued' AND submit_started_at IS NULL RETURNING id`,
      [job.id, job.worker, row.key_hash]);
      if (!changed.rowCount) throw Error('OCTOPUSX_RESERVATION_LOST');
      await client.query(`UPDATE octopusx_key_pool SET last_used_at=NOW(),status='available',cooldown_until=NULL
        WHERE key_hash=$1`, [row.key_hash]);
      return true;
    });
  }
  /** Only after a proven rejection before acceptance, never on an ambiguous submit. */
  async rejected(job: OctopusxJob, status: OctopusxKeyStatus) {
    if (!['invalid', 'low_credit', 'cooldown'].includes(status)) throw Error('OCTOPUSX_INVALID_KEY_STATUS');
    await this.transaction(async client => {
      const changed = await client.query(`UPDATE octopusx_video_jobs SET stage='queued',
        attempted_key_hashes=array_append(attempted_key_hashes,api_key_hash),submit_started_at=NULL,updated_at=NOW()
        WHERE id=$1 AND worker=$2 AND stage IN ('preparing','submitting') AND provider_id IS NULL RETURNING id`,
      [job.id, job.worker]);
      if (!changed.rowCount) throw Error('OCTOPUSX_REQUEUE_BLOCKED');
      await client.query(`UPDATE octopusx_key_pool SET status=$2,checked_at=NOW(),
        cooldown_until=CASE WHEN $2='cooldown' THEN NOW()+INTERVAL '2 minutes' ELSE NULL END WHERE key_hash=$1`,
      [job.api_key_hash, status]);
    });
  }
  async beginSubmit(job: OctopusxJob) {
    await this.credential(job);
    const result = await this.db.query(`UPDATE octopusx_video_jobs SET stage='submitting',submit_started_at=NOW(),updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='preparing' AND submit_started_at IS NULL
      AND EXISTS(SELECT 1 FROM octopusx_key_pool p WHERE p.key_hash=octopusx_video_jobs.api_key_hash
        AND p.key_cipher IS NOT NULL AND p.enabled AND p.consumed_at IS NULL AND p.status='available') RETURNING id`, [job.id, job.worker]);
    if (!result.rowCount) throw Error('OCTOPUSX_ALREADY_SUBMITTED');
  }
  async accepted(job: OctopusxJob, id: string) {
    const result = await this.db.query(`UPDATE octopusx_video_jobs SET provider_id=$3,stage='polling',updated_at=NOW()
      WHERE id=$1 AND worker=$2 AND stage='submitting' RETURNING id`, [job.id, job.worker, id]);
    if (!result.rowCount) throw Error('OCTOPUSX_ACCEPTANCE_NOT_SAVED');
  }
  async completed(job: OctopusxJob, result: { url: string; tokens?: number }) {
    const cipher = this.crypto.encrypt(JSON.stringify({ url: result.url }));
    await this.transaction(async client => {
      const r = await client.query(`UPDATE octopusx_video_jobs SET result_cipher=$3,completion_tokens=$4,
        provider_terminal=TRUE,stage=CASE WHEN refunded_at IS NULL THEN 'ready' ELSE 'refunded' END,updated_at=NOW()
        WHERE id=$1 AND worker=$2 RETURNING api_key_hash`, [job.id, job.worker, cipher, result.tokens ?? null]);
      if (!r.rowCount) throw Error('OCTOPUSX_COMPLETION_LOST');
      await this.keys.consume(r.rows[0].api_key_hash, client);
    });
  }
  async retireSuccessfulKeys() {
    // Upgrade/restart recovery also retires successes recorded before the single-use policy.
    await this.db.query(`UPDATE octopusx_key_pool p SET consumed_at=NOW(),enabled=FALSE,cooldown_until=NULL
      WHERE consumed_at IS NULL AND EXISTS (SELECT 1 FROM octopusx_video_jobs j
        WHERE j.api_key_hash=p.key_hash AND j.result_cipher IS NOT NULL)`);
    await this.keys.purgeConsumed();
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
    if (r.rowCount) {
      await this.keys.purgeConsumed();
      return true;
    }
    const current = await this.get(job.id);
    if (!current?.refunded_at && current?.stage !== 'delivered') throw Error('OCTOPUSX_REFUND_UNCONFIRMED');
    if (terminal) await this.db.query('UPDATE octopusx_video_jobs SET provider_terminal=TRUE WHERE id=$1 AND worker=$2', [job.id, job.worker]);
    await this.keys.purgeConsumed();
    return false;
  }
}
