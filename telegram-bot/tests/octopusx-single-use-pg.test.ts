import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { OctopusxStore } from '../src/octopusx-store';
import { OctopusxWorker } from '../src/octopusx-worker';
import { octopusxKeyHash } from '../src/octopusx-key-pool';
import { ensureOctopusxImportSchema, stageOctopusxKeys, consumeOctopusxImports } from '../src/octopusx-key-import';
import type { NewtakeVideoInput } from '../src/newtake-video';

async function main() {
  const value = process.env.DATABASE_URL;
  if (!value || value === process.env.RAILWAY_DATABASE_URL) throw Error('DEV_DATABASE_REQUIRED');
  const url = new URL(value);
  if (!['helium', 'localhost', '127.0.0.1'].includes(url.hostname)) throw Error('LOCAL_DATABASE_REQUIRED');
  const connection = { host: url.hostname, port: Number(url.port || 5432),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)), connectionTimeoutMillis: 10000 };
  const schema = `octopusx_single_use_${randomUUID().replace(/-/g, '')}`;
  const control = new Pool(connection);
  const db = new Pool({ ...connection, max: 10, options: `-c search_path=${schema} -c statement_timeout=10000` });
  const key = 'synthetic-single-use-api-key';
  const hash = octopusxKeyHash(key);
  const secret = 'synthetic-session-secret-at-least-32-chars';
  const input: NewtakeVideoInput = { model: 'standard', prompt: 'A lighthouse.', ratio: '16:9', images: [] };
  const result = { url: 'https://media.volces.com/test.mp4' };
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    const store = new OctopusxStore(db, secret, () => key);
    await store.ensureSchema();
    await ensureOctopusxImportSchema(db);
    const row = async () => (await db.query('SELECT * FROM octopusx_key_pool WHERE key_hash=$1', [hash])).rows[0];
    const reset = async () => {
      await db.query('TRUNCATE octopusx_video_jobs,octopusx_key_pool,users RESTART IDENTITY CASCADE');
      await db.query('INSERT INTO users VALUES(1,200000)');
      await store.keys.sync();
    };
    const claim = async () => {
      const id = randomUUID();
      await store.create(id, 1, 42, input);
      const job = (await store.claim())!;
      assert.equal(job.id, id);
      return job;
    };

    // Parallel reservations on separate connections must not lease the same key twice.
    await reset();
    await store.create(randomUUID(), 1, 42, input);
    await store.create(randomUUID(), 1, 42, input);
    const jobs = await Promise.all([store.claim(), store.claim()]);
    assert.ok(jobs[0] && jobs[1]);
    const reserved = await Promise.all(jobs.map(job => store.reserve(job!)));
    assert.equal(reserved.filter(Boolean).length, 1);
    const first = (await store.get(jobs[reserved.indexOf(true)]!.id))!;
    const second = (await store.get(jobs[reserved.indexOf(false)]!.id))!;
    await store.beginSubmit(first);
    await store.accepted(first, 'task_single_use');
    await store.completed(first, result);
    assert.ok((await row()).consumed_at);
    assert.equal((await row()).key_cipher, null);
    assert.equal(await store.reserve(second), false);
    assert.equal(await store.keys.availableCount(), 0);
    assert.equal(await store.keys.setEnabled(Number((await row()).id), true), false);
    await store.keys.mark(hash, 'available');
    assert.equal((await row()).enabled, false);
    assert.equal(await store.keys.sync(), 0);
    assert.equal(await store.keys.addKeys([key]), 0);
    const transportUrl = 'postgresql://user:synthetic-password-at-least-32chars@public.example/railway';
    assert.equal((await stageOctopusxKeys(db, [key], transportUrl)).staged, 0);
    assert.equal(await consumeOctopusxImports(db, store.crypto, transportUrl), 0);
    await store.ensureSchema();
    const restarted = new OctopusxStore(db, secret, () => key);
    await restarted.verifyConfiguration();
    assert.equal(await restarted.configured(), false);
    assert.equal((await restarted.keys.stats()).awaiting_import, 0);
    assert.equal((await restarted.keys.stats()).consumed, 1);

    // A confirmed failed generation is reusable; an uncertain paid submission is not.
    await reset();
    const failed = await claim();
    await store.reserve(failed);
    await store.beginSubmit(failed);
    await store.accepted(failed, 'task_failed');
    assert.equal(await store.refund(failed, true), true);
    assert.equal((await row()).consumed_at, null);
    const retry = await claim();
    assert.equal(await store.reserve(retry), true);
    await store.beginSubmit(retry);
    await store.refund(retry, false);
    const waiting = await claim();
    assert.equal(await store.reserve(waiting), false);
    assert.equal(await store.credential(retry), key);
    assert.equal((await row()).consumed_at, null);

    // Pre-policy parallel jobs keep their original credential until every provider task is terminal.
    await reset();
    const oldA = await claim();
    await store.reserve(oldA);
    await store.beginSubmit(oldA);
    await store.accepted(oldA, 'task_legacy_a');
    const oldB = await claim();
    await db.query(`UPDATE octopusx_video_jobs SET stage='polling',provider_id='task_legacy_b',
      submit_started_at=NOW() WHERE id=$1`, [oldB.id]);
    await store.completed(oldA, result);
    assert.ok((await row()).consumed_at);
    assert.ok((await row()).key_cipher);
    assert.equal(await restarted.credential(oldB), key);
    assert.equal(await store.keys.setEnabled(Number((await row()).id), true), false);
    await store.refund(oldB, true);
    assert.equal((await row()).key_cipher, null);
    // A partial pre-upgrade success is recovered durably before reservations.
    await db.query(`UPDATE octopusx_key_pool SET consumed_at=NULL,enabled=TRUE,key_cipher=$1`, [store.crypto.encrypt(key)]);
    await store.retireSuccessfulKeys();
    assert.ok((await row()).consumed_at);
    assert.equal((await row()).key_cipher, null);

    // Completion and consumption roll back together on a database failure.
    await reset();
    const atomic = await claim();
    await store.reserve(atomic);
    await store.beginSubmit(atomic);
    await store.accepted(atomic, 'task_atomic');
    const consume = store.keys.consume.bind(store.keys);
    store.keys.consume = async () => { throw Error('synthetic retirement failure'); };
    await assert.rejects(store.completed(atomic, result));
    assert.equal((await store.get(atomic.id))!.result_cipher, null);
    assert.equal((await store.get(atomic.id))!.stage, 'polling');
    assert.equal((await row()).consumed_at, null);
    store.keys.consume = consume;

    // A waiting order uses another key or is refunded after the only key succeeds.
    // The completed video survives a worker restart after credential erasure.
    await reset();
    let submits = 0, deliveries = 0;
    let pending = true;
    const worker = () => new OctopusxWorker({ store, baseUrl: () => 'https://bot.example',
      client: () => ({ check: async () => ({}), submit: async () => `task_wait_${++submits}`,
        progress: async () => pending ? { status: 'pending' } : { status: 'completed', url: result.url } }) as any,
      deliver: async () => { deliveries++; return true; }, refunded: async () => {},
      settled: () => {}, log: () => {} });
    const a = randomUUID(), b = randomUUID();
    await store.create(a, 1, 42, input);
    await worker().tick();
    await store.create(b, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(b))!.stage, 'queued');
    assert.equal(submits, 1);
    pending = false;
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW(),work_until=NULL');
    await worker().tick();
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW(),work_until=NULL');
    await worker().tick();
    assert.equal((await store.get(a))!.stage, 'delivered');
    assert.equal((await store.get(b))!.stage, 'refunded');
    assert.equal(submits, 1);
    assert.equal(deliveries, 1);
    assert.equal(Number((await db.query('SELECT saldo FROM users')).rows[0].saldo), 185000);

    await reset();
    const ready = await claim();
    await store.reserve(ready);
    await store.beginSubmit(ready);
    await store.accepted(ready, 'task_ready_restart');
    await store.completed(ready, result);
    await store.defer(ready);
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal((await store.get(ready.id))!.stage, 'delivered');
    console.log('OctopusX single-use PG: concurrent exclusivity, success-only retirement, credential purge, tombstones, restart delivery, pending quarantine, late-job preservation and atomic rollback passed.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
