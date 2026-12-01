import { VGENV_PRICE, type VgenvEvent } from './vgenv';
import { randomUUID } from 'node:crypto';
interface Db { query(sql: string, values?: any[]): Promise<any> }
/** No credentials or signed URLs in the journal. No automatic paid replay. */
export class VgenvStore {
  constructor(private readonly db: Db) {}
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS vgenv_video_jobs (
      request_key UUID PRIMARY KEY, user_id INTEGER NOT NULL, chat_id BIGINT NOT NULL,
      provider_id TEXT UNIQUE, stage TEXT NOT NULL, request JSONB,
      refunded_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.db.query('ALTER TABLE vgenv_video_jobs ADD COLUMN IF NOT EXISTS pool_key_id INTEGER');
    await this.db.query(`ALTER TABLE vgenv_video_jobs
      ADD COLUMN IF NOT EXISTS charged_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS work_owner UUID,
      ADD COLUMN IF NOT EXISTS work_until TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS next_check TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS ratio TEXT`);
  }
  async start(key: string, ratio: string): Promise<string> {
    const owner = randomUUID();
    const r = await this.db.query(`UPDATE vgenv_video_jobs
      SET work_owner=$2,work_until=NOW()+INTERVAL '2 minutes',ratio=$3
      WHERE request_key=$1 AND stage='prepared' AND charged_at IS NULL
        AND (work_until IS NULL OR work_until<NOW()) RETURNING request_key`, [key, owner, ratio]);
    if (r.rowCount !== 1) throw Error('VGENV_WORKER_LOST');
    return owner;
  }
  async touch(key: string, owner: string) {
    const r = await this.db.query(`UPDATE vgenv_video_jobs SET work_until=NOW()+INTERVAL '2 minutes'
      WHERE request_key=$1 AND work_owner=$2 RETURNING request_key`, [key, owner]);
    if (r.rowCount !== 1) throw Error('VGENV_WORKER_LOST');
  }
  /** Debit and durable charged marker commit together; retries cannot debit twice. */
  async charge(key: string, userId: number, owner: string): Promise<boolean> {
    await this.db.query(`WITH locked_user AS (
      SELECT id,saldo FROM users WHERE id=$2 FOR UPDATE
    ), charged AS (
      UPDATE vgenv_video_jobs SET charged_at=NOW(),stage='charged',updated_at=NOW()
      WHERE request_key=$1 AND user_id=$2 AND work_owner=$3 AND stage='prepared'
        AND charged_at IS NULL AND EXISTS(SELECT 1 FROM locked_user WHERE saldo>=$4)
      RETURNING user_id
    ) UPDATE users SET saldo=saldo-$4 FROM charged WHERE users.id=charged.user_id`,
    [key, userId, owner, VGENV_PRICE]);
    const row = (await this.db.query(`SELECT charged_at FROM vgenv_video_jobs
      WHERE request_key=$1 AND user_id=$2 AND work_owner=$3`, [key, userId, owner])).rows[0];
    return !!row?.charged_at;
  }
  async recoverableUsers() {
    return (await this.db.query(`SELECT request_key,user_id FROM vgenv_video_jobs
      WHERE charged_at IS NOT NULL AND stage NOT IN ('delivered','refunded')`)).rows;
  }
  async claimRecovery() {
    return (await this.db.query(`UPDATE vgenv_video_jobs SET work_owner=$1,work_until=NOW()+INTERVAL '2 minutes'
      WHERE request_key=(SELECT request_key FROM vgenv_video_jobs
        WHERE charged_at IS NOT NULL AND stage NOT IN ('delivered','refunded')
        AND next_check<=NOW() AND (work_until IS NULL OR work_until<NOW())
        ORDER BY next_check,created_at FOR UPDATE SKIP LOCKED LIMIT 1)
      RETURNING request_key,user_id,chat_id,provider_id,pool_key_id,stage,ratio,created_at,work_owner`,
    [randomUUID()])).rows[0];
  }
  async deferRecovery(key: string, owner: string) {
    await this.db.query(`UPDATE vgenv_video_jobs SET work_until=NULL,
      next_check=NOW()+INTERVAL '30 seconds' WHERE request_key=$1 AND work_owner=$2`, [key, owner]);
  }
  async refund(key: string, owner?: string) {
    // One atomic statement, safe even when dbq retries an ambiguous DB response.
    const r = await this.db.query(`WITH marked AS (
      UPDATE vgenv_video_jobs SET refunded_at=NOW(),stage='refunded',updated_at=NOW()
      WHERE request_key=$1 AND refunded_at IS NULL AND stage<>'delivered'
        AND ($3::uuid IS NULL OR work_owner=$3)
      RETURNING user_id
    ) UPDATE users SET saldo=saldo+$2 FROM marked WHERE users.id=marked.user_id RETURNING users.id`,
    [key, VGENV_PRICE, owner ?? null]);
    if (!r.rowCount) {
      const current = await this.db.query('SELECT refunded_at FROM vgenv_video_jobs WHERE request_key=$1', [key]);
      if (!current.rows[0]?.refunded_at) throw Error('VGENV_REFUND_UNCONFIRMED');
    }
  }
  async persist(event: VgenvEvent, userId: number, chatId: number, owner?: string) {
    const r = await this.db.query(`INSERT INTO vgenv_video_jobs(request_key,user_id,chat_id,provider_id,stage,request,pool_key_id)
      VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)
      ON CONFLICT(request_key) DO UPDATE SET
        provider_id=COALESCE(EXCLUDED.provider_id,vgenv_video_jobs.provider_id),
        request=COALESCE(EXCLUDED.request,vgenv_video_jobs.request),
        pool_key_id=COALESCE(EXCLUDED.pool_key_id,vgenv_video_jobs.pool_key_id),
        stage=EXCLUDED.stage,updated_at=NOW()
      WHERE ($8::uuid IS NULL OR vgenv_video_jobs.work_owner=$8)
        AND vgenv_video_jobs.stage NOT IN ('delivered','refunded')
      RETURNING request_key`,
    [event.key, userId, chatId, event.id ?? null, event.stage, event.request ? JSON.stringify(event.request) : null,
      event.poolKeyId ?? null, owner ?? null]);
    if (r.rowCount !== 1) throw Error('VGENV_JOURNAL_STATE_CHANGED');
  }
}
