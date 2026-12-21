import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';

export type MagePixverse7Order = {
  id: string;
  user_id: number;
  chat_id: string;
  status_message_id: number;
  price: number;
  stage: string;
  provider_id: string | null;
  key_hash: string;
};

export class MagePixverse7Orders {
  constructor(private readonly db: Pool) {}
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS mage_pixverse7_orders (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      chat_id BIGINT NOT NULL, status_message_id BIGINT NOT NULL,
      price INTEGER NOT NULL CHECK(price>0), stage TEXT NOT NULL, key_hash TEXT NOT NULL,
      provider_id TEXT, quote_gems NUMERIC, idempotency_key UUID NOT NULL UNIQUE,
      refunded_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query('CREATE INDEX IF NOT EXISTS mage_pixverse7_pending ON mage_pixverse7_orders(stage)');
  }
  async get(id: string): Promise<MagePixverse7Order | undefined> {
    return (await this.db.query('SELECT * FROM mage_pixverse7_orders WHERE id=$1', [id])).rows[0];
  }
  async lock<T>(id: string, run: (order: MagePixverse7Session) => Promise<T>): Promise<T | undefined> {
    const client = await this.db.connect();
    let locked = false;
    try {
      locked = (await client.query('SELECT pg_try_advisory_lock(52808,hashtext($1)) AS ok', [id])).rows[0].ok;
      if (locked) return await run(new MagePixverse7Session(client, id));
    } finally {
      let broken = false;
      if (locked) {
        try { await client.query('SELECT pg_advisory_unlock_all()'); }
        catch { broken = true; }
      }
      client.release(broken);
    }
  }
  async recover(notify: (order: MagePixverse7Order) => Promise<void>) {
    const rows = (await this.db.query(`SELECT id FROM mage_pixverse7_orders
      WHERE stage NOT IN ('delivered','refunded') ORDER BY created_at LIMIT 20`)).rows;
    for (const row of rows) await this.lock(row.id, async order => {
      const refunded = await order.refund();
      if (refunded) await notify(refunded).catch(() => {});
    });
  }
}

export class MagePixverse7Session {
  constructor(private readonly client: PoolClient, readonly id: string) {}
  async create(order: { user_id: number; chat_id: number; status_message_id: number; price: number; key_hash: string }) {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const user = (await c.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [order.user_id])).rows[0];
      if ((await c.query('SELECT id FROM mage_pixverse7_orders WHERE id=$1', [this.id])).rowCount) {
        await c.query('COMMIT'); return false;
      }
      const active = (await c.query(`SELECT COUNT(*)::int AS n FROM mage_pixverse7_orders
        WHERE user_id=$1 AND stage NOT IN ('delivered','refunded')`, [order.user_id])).rows[0].n;
      if (!user || Number(user.saldo) < order.price || active >= 3) { await c.query('COMMIT'); return false; }
      await c.query(`INSERT INTO mage_pixverse7_orders
        (id,user_id,chat_id,status_message_id,price,stage,key_hash,idempotency_key)
        VALUES($1,$2,$3,$4,$5,'preparing',$6,$7)`,
      [this.id, order.user_id, order.chat_id, order.status_message_id, order.price, order.key_hash, randomUUID()]);
      const debit = await c.query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo>=$2 RETURNING id',
        [order.user_id, order.price]);
      if (debit.rowCount !== 1) throw Error('MAGE_PIXVERSE7_DEBIT_FAILED');
      await c.query('COMMIT'); return true;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }
  async accountLock<T>(run: () => Promise<T>) {
    await this.client.query('SELECT pg_advisory_lock(52806,0)');
    try { return await run(); }
    finally { await this.client.query('SELECT pg_advisory_unlock(52806,0)'); }
  }
  async submitting(quote: number) {
    const result = await this.client.query(`UPDATE mage_pixverse7_orders SET stage='submitting',quote_gems=$2,updated_at=NOW()
      WHERE id=$1 AND stage='preparing' RETURNING idempotency_key`, [this.id, quote]);
    if (result.rowCount !== 1) throw Error('MAGE_PIXVERSE7_ORDER_ALREADY_SUBMITTED');
    return result.rows[0].idempotency_key as string;
  }
  async selectKey(hash: string) {
    if (!(await this.client.query(`UPDATE mage_pixverse7_orders SET key_hash=$2,updated_at=NOW()
      WHERE id=$1 AND stage='preparing' AND provider_id IS NULL RETURNING id`, [this.id, hash])).rowCount) {
      throw Error('MAGE_PIXVERSE7_KEY_CHANGE_AFTER_SUBMIT_REFUSED');
    }
  }
  async accepted(providerId: string) {
    if (!(await this.client.query(`UPDATE mage_pixverse7_orders SET stage='accepted',provider_id=$2,updated_at=NOW()
      WHERE id=$1 AND stage='submitting' RETURNING id`, [this.id, providerId])).rowCount) {
      throw Error('MAGE_PIXVERSE7_ACCEPTANCE_NOT_SAVED');
    }
  }
  async stage(stage: 'delivering' | 'delivered') {
    const prior = stage === 'delivering' ? 'accepted' : 'delivering';
    if (!(await this.client.query(`UPDATE mage_pixverse7_orders SET stage=$2,updated_at=NOW(),
      delivered_at=CASE WHEN $2='delivered' THEN NOW() ELSE delivered_at END
      WHERE id=$1 AND stage=$3 RETURNING id`, [this.id, stage, prior])).rowCount) {
      throw Error('MAGE_PIXVERSE7_ORDER_STATE_LOST');
    }
  }
  async refund(): Promise<MagePixverse7Order | undefined> {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const row = (await c.query(`UPDATE mage_pixverse7_orders SET stage='refunded',refunded_at=NOW(),updated_at=NOW()
        WHERE id=$1 AND stage NOT IN ('refunded','delivered') RETURNING *`, [this.id])).rows[0];
      if (row && (await c.query('UPDATE users SET saldo=saldo+$2 WHERE id=$1 RETURNING id',
        [row.user_id, row.price])).rowCount !== 1) throw Error('MAGE_PIXVERSE7_REFUND_USER_MISSING');
      await c.query('COMMIT'); return row;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }
}
