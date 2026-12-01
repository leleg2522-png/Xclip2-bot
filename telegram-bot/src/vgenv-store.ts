import { VGENV_PRICE, type VgenvEvent } from './vgenv';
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
  }
  async refund(key: string) {
    // One atomic statement, safe even when dbq retries an ambiguous DB response.
    const r = await this.db.query(`WITH marked AS (
      UPDATE vgenv_video_jobs SET refunded_at=NOW(),stage='refunded',updated_at=NOW()
      WHERE request_key=$1 AND refunded_at IS NULL AND stage<>'delivered'
      RETURNING user_id
    ) UPDATE users SET saldo=saldo+$2 FROM marked WHERE users.id=marked.user_id RETURNING users.id`, [key, VGENV_PRICE]);
    if (!r.rowCount) {
      const current = await this.db.query('SELECT refunded_at FROM vgenv_video_jobs WHERE request_key=$1', [key]);
      if (!current.rows[0]?.refunded_at) throw Error('VGENV_REFUND_UNCONFIRMED');
    }
  }
  async persist(event: VgenvEvent, userId: number, chatId: number) {
    await this.db.query(`INSERT INTO vgenv_video_jobs(request_key,user_id,chat_id,provider_id,stage,request,pool_key_id)
      VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)
      ON CONFLICT(request_key) DO UPDATE SET
        provider_id=COALESCE(EXCLUDED.provider_id,vgenv_video_jobs.provider_id),
        request=COALESCE(EXCLUDED.request,vgenv_video_jobs.request),
        pool_key_id=COALESCE(EXCLUDED.pool_key_id,vgenv_video_jobs.pool_key_id),
        stage=EXCLUDED.stage,updated_at=NOW()`,
    [event.key, userId, chatId, event.id ?? null, event.stage, event.request ? JSON.stringify(event.request) : null,
      event.poolKeyId ?? null]);
  }
}
