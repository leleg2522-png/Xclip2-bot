import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';

type Order = { id: string; user_id: number; chat_id: string; price: number };
export class SmlP4Orders {
  constructor(private readonly db: Pool) {}
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS sml_p4_orders (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), chat_id BIGINT NOT NULL,
      price INTEGER NOT NULL CHECK(price>0), stage TEXT NOT NULL,
      idempotency_key UUID NOT NULL UNIQUE, provider_id TEXT, provider_cost INTEGER,
      refunded_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query(`CREATE INDEX IF NOT EXISTS sml_p4_pending ON sml_p4_orders(stage)`);
    await this.db.query('ALTER TABLE sml_p4_orders ADD COLUMN IF NOT EXISTS key_hash TEXT');
  }
  async lock<T>(id: string, run: (session: SmlP4Session) => Promise<T>): Promise<T | undefined> {
    const client = await this.db.connect();
    let locked = false;
    try {
      locked = (await client.query('SELECT pg_try_advisory_lock(52814,hashtext($1)) AS ok', [id])).rows[0].ok;
      if (locked) return await run(new SmlP4Session(client, id));
    } finally {
      let broken = false;
      if (locked) { try { await client.query('SELECT pg_advisory_unlock_all()'); } catch { broken = true; } }
      client.release(broken);
    }
  }
  async recover(notify: (order: Order) => Promise<void>) {
    const rows = (await this.db.query(`SELECT id FROM sml_p4_orders
      WHERE stage NOT IN ('delivered','refunded') ORDER BY created_at LIMIT 20`)).rows;
    for (const row of rows) await this.lock(row.id, async session => {
      // No replay of a paid request or an uncertain Telegram send after a crash.
      const order = await session.refund();
      if (order) await notify(order).catch(() => {});
    });
  }
}
export class SmlP4Session {
  constructor(private readonly client: PoolClient, readonly id: string) {}
  async create(order: Omit<Order, 'id'>) {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const user = (await c.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [order.user_id])).rows[0];
      const prior = await c.query('SELECT id FROM sml_p4_orders WHERE id=$1', [this.id]);
      if (prior.rowCount || !user || Number(user.saldo) < order.price) { await c.query('COMMIT'); return false; }
      await c.query(`INSERT INTO sml_p4_orders(id,user_id,chat_id,price,stage,idempotency_key)
        VALUES($1,$2,$3,$4,'preparing',$5)`, [this.id, order.user_id, order.chat_id, order.price, randomUUID()]);
      const debit = await c.query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo>=$2 RETURNING id', [order.user_id, order.price]);
      if (debit.rowCount !== 1) throw Error('SML_DEBIT_FAILED');
      await c.query('COMMIT');
      return true;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }
  async accountLock<T>(run: () => Promise<T>) {
    await this.client.query('SELECT pg_advisory_lock(52815,0)');
    try { return await run(); }
    finally { await this.client.query('SELECT pg_advisory_unlock(52815,0)'); }
  }
  async submitting(cost: number, keyHash?: string) {
    const result = await this.client.query(`UPDATE sml_p4_orders SET stage='submitting',provider_cost=$2,key_hash=$3,updated_at=NOW()
      WHERE id=$1 AND stage='preparing' RETURNING idempotency_key`, [this.id, cost, keyHash ?? null]);
    if (result.rowCount !== 1) throw Error('SML_ALREADY_SUBMITTED');
    return result.rows[0].idempotency_key as string;
  }
  async accepted(id: string) {
    if (!(await this.client.query(`UPDATE sml_p4_orders SET stage='accepted',provider_id=$2,updated_at=NOW()
      WHERE id=$1 AND stage='submitting' RETURNING id`, [this.id, id])).rowCount) throw Error('SML_ACCEPTANCE_NOT_SAVED');
  }
  async stage(stage: 'delivering' | 'delivered') {
    if (!(await this.client.query(`UPDATE sml_p4_orders SET stage=$2,updated_at=NOW(),
      delivered_at=CASE WHEN $2='delivered' THEN NOW() ELSE delivered_at END
      WHERE id=$1 AND stage=$3 RETURNING id`, [this.id, stage, stage === 'delivering' ? 'accepted' : 'delivering'])).rowCount) {
      throw Error('SML_ORDER_STATE_LOST');
    }
  }
  async refund(): Promise<Order | undefined> {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const order = (await c.query(`UPDATE sml_p4_orders SET stage='refunded',refunded_at=NOW(),updated_at=NOW()
        WHERE id=$1 AND stage NOT IN ('delivered','refunded') RETURNING id,user_id,chat_id,price`, [this.id])).rows[0];
      if (order && (await c.query('UPDATE users SET saldo=saldo+$2 WHERE id=$1 RETURNING id', [order.user_id, order.price])).rowCount !== 1) {
        throw Error('SML_REFUND_USER_MISSING');
      }
      await c.query('COMMIT');
      return order;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }
}
