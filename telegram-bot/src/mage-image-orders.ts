import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';

export type MageImageOrder = {
  id: string;
  user_id: number;
  chat_id: string;
  status_message_id: number;
  price: number;
  model: string;
  stage: string;
  provider_id: string | null;
  key_hash: string;
};

export class MageImageOrders {
  constructor(private readonly db: Pool) {}

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS mage_image_orders (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
      chat_id BIGINT NOT NULL, status_message_id BIGINT NOT NULL,
      price INTEGER NOT NULL CHECK(price>0), model TEXT NOT NULL,
      stage TEXT NOT NULL, key_hash TEXT NOT NULL, provider_id TEXT,
      quote_gems NUMERIC, idempotency_key UUID NOT NULL UNIQUE,
      refunded_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await this.db.query('CREATE INDEX IF NOT EXISTS mage_image_pending ON mage_image_orders(stage)');
  }

  async get(id: string): Promise<MageImageOrder | undefined> {
    return (await this.db.query('SELECT * FROM mage_image_orders WHERE id=$1', [id])).rows[0];
  }

  async lock<T>(id: string, run: (order: MageImageSession) => Promise<T>): Promise<T | undefined> {
    const client = await this.db.connect();
    let locked = false;
    try {
      locked = (await client.query('SELECT pg_try_advisory_lock(52807,hashtext($1)) AS ok', [id])).rows[0].ok;
      if (locked) return await run(new MageImageSession(client, id));
    } finally {
      let broken = false;
      if (locked) {
        try { await client.query('SELECT pg_advisory_unlock_all()'); }
        catch { broken = true; }
      }
      client.release(broken);
    }
  }

  async recover(notify: (order: MageImageOrder) => Promise<void>) {
    const rows = (await this.db.query(`SELECT id FROM mage_image_orders
      WHERE stage NOT IN ('delivered','refunded') ORDER BY created_at LIMIT 20`)).rows;
    for (const row of rows) await this.lock(row.id, async order => {
      const refunded = await order.refund();
      if (refunded) await notify(refunded).catch(() => {});
    });
  }
}

export class MageImageSession {
  constructor(private readonly client: PoolClient, readonly id: string) {}

  async create(order: {
    user_id: number; chat_id: number; status_message_id: number;
    price: number; model: string; key_hash: string;
  }) {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const user = (await c.query('SELECT saldo FROM users WHERE id=$1 FOR UPDATE', [order.user_id])).rows[0];
      const prior = await c.query('SELECT id FROM mage_image_orders WHERE id=$1', [this.id]);
      if (prior.rowCount) { await c.query('COMMIT'); return false; }
      const active = (await c.query(`SELECT COUNT(*)::int AS n FROM mage_image_orders
        WHERE user_id=$1 AND stage NOT IN ('delivered','refunded')`, [order.user_id])).rows[0].n;
      if (!user || Number(user.saldo) < order.price || active >= 3) { await c.query('COMMIT'); return false; }
      await c.query(`INSERT INTO mage_image_orders
        (id,user_id,chat_id,status_message_id,price,model,stage,key_hash,idempotency_key)
        VALUES($1,$2,$3,$4,$5,$6,'preparing',$7,$8)`,
      [this.id, order.user_id, order.chat_id, order.status_message_id, order.price,
        order.model, order.key_hash, randomUUID()]);
      const debit = await c.query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo>=$2 RETURNING id',
        [order.user_id, order.price]);
      if (debit.rowCount !== 1) throw Error('MAGE_IMAGE_DEBIT_FAILED');
      await c.query('COMMIT');
      return true;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }

  async accountLock<T>(run: () => Promise<T>) {
    await this.client.query('SELECT pg_advisory_lock(52806,0)');
    try { return await run(); }
    finally { await this.client.query('SELECT pg_advisory_unlock(52806,0)'); }
  }

  async submitting(quote: number) {
    const result = await this.client.query(`UPDATE mage_image_orders SET stage='submitting',quote_gems=$2,updated_at=NOW()
      WHERE id=$1 AND stage='preparing' RETURNING idempotency_key`, [this.id, quote]);
    if (result.rowCount !== 1) throw Error('MAGE_IMAGE_ORDER_ALREADY_SUBMITTED');
    return result.rows[0].idempotency_key as string;
  }

  async selectKey(hash: string) {
    if (!(await this.client.query(`UPDATE mage_image_orders SET key_hash=$2,updated_at=NOW()
      WHERE id=$1 AND stage='preparing' AND provider_id IS NULL RETURNING id`,
    [this.id, hash])).rowCount) throw Error('MAGE_IMAGE_KEY_CHANGE_AFTER_SUBMIT_REFUSED');
  }

  async accepted(providerId: string) {
    if (!(await this.client.query(`UPDATE mage_image_orders SET stage='accepted',provider_id=$2,updated_at=NOW()
      WHERE id=$1 AND stage='submitting' RETURNING id`, [this.id, providerId])).rowCount) {
      throw Error('MAGE_IMAGE_ACCEPTANCE_NOT_SAVED');
    }
  }

  async stage(stage: 'delivering' | 'delivered') {
    const prior = stage === 'delivering' ? 'accepted' : 'delivering';
    if (!(await this.client.query(`UPDATE mage_image_orders SET stage=$2,updated_at=NOW(),
      delivered_at=CASE WHEN $2='delivered' THEN NOW() ELSE delivered_at END
      WHERE id=$1 AND stage=$3 RETURNING id`, [this.id, stage, prior])).rowCount) {
      throw Error('MAGE_IMAGE_ORDER_STATE_LOST');
    }
  }

  async refund(): Promise<MageImageOrder | undefined> {
    const c = this.client;
    try {
      await c.query('BEGIN');
      const row = (await c.query(`UPDATE mage_image_orders SET stage='refunded',refunded_at=NOW(),updated_at=NOW()
        WHERE id=$1 AND stage NOT IN ('refunded','delivered') RETURNING *`, [this.id])).rows[0];
      if (row) {
        const refunded = await c.query('UPDATE users SET saldo=saldo+$2 WHERE id=$1 RETURNING id',
          [row.user_id, row.price]);
        if (refunded.rowCount !== 1) throw Error('MAGE_IMAGE_REFUND_USER_MISSING');
      }
      await c.query('COMMIT');
      return row;
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
  }
}
