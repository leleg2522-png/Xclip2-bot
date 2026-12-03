import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { SmlP4Orders } from '../src/sml-p4-orders';
import { SmlKeyPool } from '../src/sml-key-pool';
import { OctopusxCrypto } from '../src/octopusx-crypto';

async function main() {
  const value = process.env.DATABASE_URL;
  if (!value) throw Error('Development DATABASE_URL required; production tests forbidden');
  const url = new URL(value);
  if (value === process.env.RAILWAY_DATABASE_URL
    || !['helium', 'localhost', '127.0.0.1'].includes(url.hostname)) {
    throw Error('Refusing non-local/development database');
  }
  const schema = `test_sml_p4_${randomBytes(6).toString('hex')}`;
  const connection = { host: url.hostname, port: Number(url.port || 5432),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)), connectionTimeoutMillis: 5000 };
  const admin = new Pool(connection);
  let db: Pool | undefined;
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    db = new Pool({ ...connection, max: 6, options: `-c search_path=${schema} -c statement_timeout=8000` });
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    await db.query('INSERT INTO users VALUES(1,100000),(2,18000)');
    const store = new SmlP4Orders(db);
    await store.ensureSchema(); await store.ensureSchema();
    const secret = 'local-test-railway-runtime-secret';
    const pool = new SmlKeyPool(db, secret);
    await pool.ensureSchema(); await pool.ensureSchema();
    assert.equal(await pool.addKeys(['sml-local-test-key-A', 'sml-local-test-key-B']), 2);
    assert.equal(await pool.addKeys(['sml-local-test-key-A']), 0);
    await pool.verifyEncryption();
    const rows = await pool.list();
    assert.equal(rows.length, 2);
    assert.ok(!JSON.stringify(rows).includes('local-test-key'));
    assert.ok(rows.every(row => !('key_cipher' in row) && !('key_hash' in row)));
    const first = await pool.reserve(); assert.ok(first);
    const encrypted = (await db.query('SELECT key_cipher FROM sml_key_pool WHERE key_hash=$1', [first.hash])).rows[0].key_cipher;
    assert.ok(!encrypted.includes(first.key));
    assert.equal(new OctopusxCrypto(secret, 'sml').decrypt(encrypted), first.key);
    await assert.rejects(new SmlKeyPool(db, 'different-session-secret').verifyEncryption(), /SML_KEY_DECRYPT_FAILED/);
    const second = await pool.reserve([first.hash]); assert.ok(second);
    assert.notEqual(second.hash, first.hash);
    await pool.setEnabled(first.id, false);
    assert.equal((await pool.credential(first.hash)).key, first.key, 'Disable cannot unpin accepted job key');
    assert.equal(await pool.availableCount(), 1);
    await pool.mark(second.hash, 'low_credit', 0);
    assert.equal(await pool.availableCount(), 0);
    await pool.setEnabled(second.id, true);
    await pool.mark(second.hash, 'cooldown');
    assert.equal(await pool.availableCount(), 0);
    await db.query("UPDATE sml_key_pool SET cooldown_until=NOW()-INTERVAL '1 second' WHERE key_hash=$1", [second.hash]);
    assert.equal(await pool.availableCount(), 1);
    await pool.setEnabled(first.id, true);
    assert.equal(await pool.availableCount(), 2);
    const saldo = async (id = 1) => (await db!.query('SELECT saldo FROM users WHERE id=$1', [id])).rows[0].saldo;
    await store.lock('refund', async session => {
      assert.equal(await session.create({ user_id: 1, chat_id: '5', price: 18000 }), true);
      assert.equal(await session.create({ user_id: 1, chat_id: '5', price: 18000 }), false);
      assert.equal(await saldo(), 82000);
      const token = await session.submitting(10000, first.hash); assert.ok(token);
      assert.equal((await db!.query('SELECT key_hash FROM sml_p4_orders WHERE id=$1', ['refund'])).rows[0].key_hash, first.hash);
      await assert.rejects(session.submitting(10000), /SML_ALREADY_SUBMITTED/);
      await session.accepted('job_original');
      let notifications = 0;
      await store.recover(async () => { notifications++; });
      assert.equal(notifications, 0, 'Live job advisory lock prevents recovery refund');
      assert.equal(await saldo(), 82000);
      const refunded = await session.refund();
      assert.equal(refunded?.price, 18000);
      assert.equal(await session.refund(), undefined);
      assert.equal(await saldo(), 100000);
    });
    await store.lock('delivered', async session => {
      await session.create({ user_id: 1, chat_id: '5', price: 18000 });
      await session.submitting(10000); await session.accepted('job_done');
      await session.stage('delivering'); await session.stage('delivered');
      assert.equal(await session.refund(), undefined);
    });
    assert.equal(await saldo(), 82000);
    await store.lock('interrupted', async session => {
      await session.create({ user_id: 1, chat_id: '5', price: 18000 });
      await session.submitting(10000);
    });
    assert.equal(await saldo(), 64000);
    let recoveries = 0;
    await store.recover(async order => { recoveries++; assert.equal(order.price, 18000); });
    await store.recover(async () => { recoveries++; });
    assert.equal(recoveries, 1); assert.equal(await saldo(), 82000);
    const attempts = await Promise.all(['race-a', 'race-b'].map(id => store.lock(id,
      session => session.create({ user_id: 2, chat_id: '5', price: 18000 }))));
    assert.equal(attempts.filter(Boolean).length, 1, 'Concurrent orders cannot overspend saldo');
    assert.equal(await saldo(2), 0);
    await store.recover(async () => {});
    assert.equal(await saldo(2), 18000);
    console.log('SD P4 PostgreSQL atomic charge/refund, duplicate, live-lock and crash recovery tests passed');
  } finally {
    if (db) await db.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin.end();
  }
}
main().catch(() => { console.error('SD P4 PostgreSQL checks failed; production connection details withheld'); process.exitCode = 1; });
