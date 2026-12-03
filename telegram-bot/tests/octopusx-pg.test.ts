import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { OctopusxKeyPool } from '../src/octopusx-key-pool';
import { OctopusxStore, type OctopusxJob } from '../src/octopusx-store';
import { OctopusxWorker } from '../src/octopusx-worker';
import { OctopusxError } from '../src/octopusx';
import type { NewtakeVideoInput } from '../src/newtake-video';

const input: NewtakeVideoInput = { model: 'standard', prompt: 'A lighthouse at dusk.', ratio: '16:9', images: [] };
const resultUrl = 'https://ark-acg-ap-southeast-1.tos-ap-southeast-1.volces.com/test.mp4';
async function main() {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL === process.env.RAILWAY_DATABASE_URL) throw Error('PRODUCTION_TEST_REFUSED');
  const schema = 'octopusx_test_' + randomUUID().replace(/-/g, '');
  const control = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  const db = new Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}`, max: 10, connectionTimeoutMillis: 10000 });
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY, saldo INTEGER NOT NULL)');
    const pool = new OctopusxKeyPool(db, 'test-only-secret-at-least-32-chars');
    const store = new OctopusxStore(pool);
    await store.ensureSchema();
    let submits = 0, delivered = 0, notices = 0, behavior = 'complete';
    const factory = (key: string): any => ({
      check: async () => ({ modelVisible: true }),
      submit: async () => {
        submits++;
        if (behavior === 'ambiguous') throw new OctopusxError('ambiguous');
        if (behavior === 'rotate' && key === 'test-key-first') throw new OctopusxError('low_credit', true);
        return `task_test_${submits}`;
      },
      progress: async () => {
        if (behavior === 'auth-loss') throw new OctopusxError('invalid', true);
        if (behavior === 'pending') return { status: 'pending' };
        if (behavior === 'failed') return { status: 'failed' };
        return { status: 'completed', url: resultUrl, tokens: 288625 };
      },
    });
    const worker = () => new OctopusxWorker({
      store, baseUrl: () => 'https://bot.example',
      client: factory,
      deliver: async () => { if (behavior === 'delivery-failed') throw Error('send timeout'); delivered++; return true; },
      refunded: async () => { notices++; }, settled: () => {}, log: () => {},
    });
    const saldo = async () => Number((await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo);
    async function reset(keys = ['test-key-first', 'test-key-second']) {
      await db.query('TRUNCATE octopusx_video_jobs,octopusx_key_pool,users RESTART IDENTITY CASCADE');
      await db.query('INSERT INTO users VALUES(1,100000)');
      await pool.addKeys(keys);
      submits = delivered = notices = 0; behavior = 'complete';
    }
    await reset();
    const id = randomUUID();
    const created = await Promise.all([store.create(id, 1, 42, input), store.create(id, 1, 42, input)]);
    assert.deepEqual(created.sort(), ['created', 'existing']);
    assert.equal(await saldo(), 82000, 'One debit for concurrent duplicate requests');
    await worker().tick();
    assert.equal((await store.get(id))!.stage, 'delivered');
    assert.equal(delivered, 1);
    assert.equal(submits, 1);
    assert.equal(await store.refund((await store.get(id))!), false);
    assert.equal(await saldo(), 82000);
    assert.equal(await pool.addKeys(['test-key-first']), 0);
    const raw = (await db.query('SELECT key_cipher FROM octopusx_key_pool LIMIT 1')).rows[0].key_cipher;
    assert.ok(!raw.includes('test-key'));
    assert.equal(await pool.verifyEncryption(), 2);

    await reset();
    const pendingId = randomUUID();
    behavior = 'pending';
    await store.create(pendingId, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(pendingId))!.stage, 'polling');
    assert.equal(submits, 1);
    await db.query("UPDATE octopusx_video_jobs SET next_check=NOW(),work_until=NULL");
    behavior = 'complete';
    await worker().tick(); // Fresh worker instance proves restart recovery, not another submit.
    assert.equal(submits, 1);
    assert.equal(delivered, 1);

    await reset();
    const rotateId = randomUUID();
    behavior = 'rotate';
    await store.create(rotateId, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(rotateId))!.stage, 'queued');
    assert.equal((await pool.list())[0].status, 'low_credit');
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal(submits, 2, 'Only the explicitly rejected submit permits key rotation');
    assert.equal(delivered, 1);
    assert.equal(await saldo(), 82000);
    assert.equal((await store.get(rotateId))!.key_id, 2);

    await reset();
    const ambiguousId = randomUUID();
    behavior = 'ambiguous';
    await store.create(ambiguousId, 1, 42, input);
    await worker().tick();
    const ambiguous = (await store.get(ambiguousId))!;
    assert.equal(ambiguous.stage, 'refunded');
    assert.equal(ambiguous.provider_terminal, false);
    assert.equal(await saldo(), 100000);
    await worker().tick();
    assert.equal(submits, 1, 'Ambiguous submit never replays or rotates');
    assert.equal(notices, 1);
    assert.equal((await pool.list())[0].active_jobs, 1, 'Uncertain paid job retains its key pin');

    await reset();
    const savedSubmit = randomUUID();
    await store.create(savedSubmit, 1, 42, input);
    const interrupted = (await store.claim())!;
    assert.equal(await store.reserve(interrupted), true);
    const reserved = (await store.get(savedSubmit))!;
    await store.beginSubmit(reserved);
    await store.defer(reserved);
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal(submits, 0, 'Recovered submitting state must not replay a paid POST');
    assert.equal((await store.get(savedSubmit))!.stage, 'refunded');
    assert.equal(await saldo(), 100000);
    assert.equal((await pool.list())[0].active_jobs, 1);

    await reset();
    const ackId = randomUUID(), ackWorker = worker();
    const originalAck = store.delivered.bind(store);
    let ackFailure = true;
    store.delivered = async job => { if (ackFailure) throw Error('DB ack unavailable'); await originalAck(job); };
    await store.create(ackId, 1, 42, input);
    await ackWorker.tick();
    assert.equal(delivered, 1);
    assert.equal((await store.get(ackId))!.stage, 'delivering');
    assert.equal(await saldo(), 82000, 'Known successful delivery is not refunded on ACK failure');
    ackFailure = false;
    await ackWorker.tick();
    assert.equal(delivered, 1, 'ACK retry must not send again');
    assert.equal((await store.get(ackId))!.stage, 'delivered');
    store.delivered = originalAck;

    await reset();
    const lostId = randomUUID();
    const originalAccept = store.accepted.bind(store);
    store.accepted = async () => { throw Error('DB acceptance could not be persisted'); };
    await store.create(lostId, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(lostId))!.stage, 'refunded');
    assert.equal(await saldo(), 100000);
    await worker().tick();
    assert.equal(submits, 1, 'Lost accepted-ID persistence must not create another paid task');
    assert.equal((await pool.list())[0].active_jobs, 1);
    store.accepted = originalAccept;

    await reset();
    const authId = randomUUID();
    behavior = 'pending';
    await store.create(authId, 1, 42, input);
    await worker().tick();
    const acceptedId = (await store.get(authId))!.provider_id;
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    behavior = 'auth-loss';
    await worker().tick();
    assert.equal((await store.get(authId))!.stage, 'refunded');
    assert.equal((await store.get(authId))!.provider_id, acceptedId);
    assert.equal((await pool.list())[0].status, 'invalid');
    assert.equal(submits, 1);
    assert.equal(await saldo(), 100000);
    behavior = 'complete';
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal((await store.get(authId))!.provider_terminal, true);
    assert.equal(delivered, 0, 'Late result after refund is not delivered or charged again');
    assert.equal(submits, 1);

    for (const failure of ['failed', 'delivery-failed']) {
      await reset();
      const order = randomUUID();
      behavior = failure;
      await store.create(order, 1, 42, input);
      await worker().tick();
      assert.equal((await store.get(order))!.stage, 'refunded');
      assert.equal(await saldo(), 100000);
      await worker().tick();
      assert.equal(notices, 1, 'Refund notification is idempotent');
    }

    await reset(['test-key-first']);
    const refsId = randomUUID();
    const refs: NewtakeVideoInput = { ...input, images: [{ bytes: 'aGVsbG8=', width: 10, height: 10 }] };
    await store.create(refsId, 1, 42, refs);
    const refsJob = (await store.get(refsId))!;
    const restartedStore = new OctopusxStore(new OctopusxKeyPool(db, 'test-only-secret-at-least-32-chars'));
    assert.equal((await restartedStore.reference(refsJob.reference_token, 0))!.toString(), 'hello');
    assert.equal(await restartedStore.reference(refsJob.reference_token, 10), null);
    assert.equal(await restartedStore.reference('bad-token', 0), null);
    await db.query("UPDATE octopusx_video_jobs SET created_at=NOW()-INTERVAL '25 hours'");
    assert.equal(await restartedStore.reference(refsJob.reference_token, 0), null);
    await store.create(randomUUID(), 1, 42, input);
    const claims = (await Promise.all([store.claim(), store.claim()])).filter(Boolean) as OctopusxJob[];
    const reservations = await Promise.all(claims.map(job => store.reserve(job)));
    assert.equal(reservations.filter(Boolean).length, 1, 'A key cannot be reserved by two concurrent orders');
    console.log('OctopusX isolated PostgreSQL: debit/refund, rotation, ambiguous submit, restart, key lease and durable references passed.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
