import type { Pool } from 'pg';

export type OneOverSeedance25OrderStage =
  | 'charged' | 'accepted' | 'polling' | 'finishing' | 'delivery'
  | 'delivered' | 'refunded' | 'refund_failed';

export class OneOverSeedance25Orders {
  constructor(private readonly db: Pool) {}

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS oneover_seedance25_jobs (
      id UUID PRIMARY KEY,
      db_user_id INTEGER NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN ('charged','accepted','polling','finishing','delivery','delivered','refunded','refund_failed')),
      request_id TEXT,
      credits_estimate NUMERIC,
      credits_charged NUMERIC,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await this.db.query(`CREATE INDEX IF NOT EXISTS oneover_seedance25_jobs_user_created_idx
      ON oneover_seedance25_jobs(db_user_id,created_at DESC)`);
  }

  async createCharged(id: string, dbUserId: number) {
    await this.db.query(
      `INSERT INTO oneover_seedance25_jobs(id,db_user_id,stage)
       VALUES($1,$2,'charged')`,
      [id, dbUserId],
    );
  }

  async update(
    id: string,
    stage: OneOverSeedance25OrderStage,
    details: { requestId?: string; creditsEstimate?: number; creditsCharged?: number } = {},
  ) {
    const result = await this.db.query(
      `UPDATE oneover_seedance25_jobs SET
         stage=$2,
         request_id=COALESCE($3,request_id),
         credits_estimate=COALESCE($4,credits_estimate),
         credits_charged=COALESCE($5,credits_charged),
         updated_at=NOW()
       WHERE id=$1`,
      [id, stage, details.requestId ?? null, details.creditsEstimate ?? null, details.creditsCharged ?? null],
    );
    if (!result.rowCount) throw Error('ONEOVER_SEEDANCE25_ORDER_NOT_FOUND');
  }
}
