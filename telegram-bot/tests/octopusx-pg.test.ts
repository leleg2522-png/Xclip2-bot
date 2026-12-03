import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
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
    let apiKey = 'test-api-key-first';
    const store = new OctopusxStore(db, 'test-only-session-secret-at-least-32-chars', () => apiKey);
    await store.ensureSchema();
    let submits = 0, delivered = 0, notices = 0, behavior = 'complete';
    const factory = (key: string): any => ({
      check: async () => ({ modelVisible: true }),
      submit: async () => {
        submits++;
        if (behavior === 'ambiguous') throw new OctopusxError('ambiguous');
        if (behavior === 'quota') throw new OctopusxError('low_credit', true);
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
    async function reset() {
      await db.query('TRUNCATE octopusx_video_jobs,users RESTART IDENTITY CASCADE');
      await db.query('INSERT INTO users VALUES(1,100000)');
      apiKey = 'test-api-key-first';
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
    const stored = (await store.get(id))!;
    assert.ok(!JSON.stringify(stored).includes(apiKey), 'API key is not stored in job rows');
    assert.match(stored.api_key_hash, /^[a-f0-9]{64}$/);
    await store.verifyConfiguration();
    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname=current_schema()")).rows.map(row => row.tablename);
    assert.ok(!tables.includes('octopusx_key_pool'), 'Direct API needs no credential table');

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
    const quotaId = randomUUID();
    behavior = 'quota';
    await store.create(quotaId, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(quotaId))!.stage, 'refunded');
    await worker().tick();
    assert.equal(submits, 1, 'Quota failure refunds without any submit replay');
    assert.equal(delivered, 0);
    assert.equal(await saldo(), 100000);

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
    assert.ok(ambiguous.submit_started_at, 'Ambiguous submit keeps its durable submission marker');

    await reset();
    const savedSubmit = randomUUID();
    await store.create(savedSubmit, 1, 42, input);
    const interrupted = (await store.claim())!;
    await store.beginSubmit(interrupted);
    await store.defer(interrupted);
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal(submits, 0, 'Recovered submitting state must not replay a paid POST');
    assert.equal((await store.get(savedSubmit))!.stage, 'refunded');
    assert.equal(await saldo(), 100000);
    assert.ok((await store.get(savedSubmit))!.submit_started_at);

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

    await reset();
    const changedKeyId = randomUUID();
    behavior = 'pending';
    await store.create(changedKeyId, 1, 42, input);
    await worker().tick();
    const originalTask = (await store.get(changedKeyId))!.provider_id;
    apiKey = 'test-api-key-replaced';
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal((await store.get(changedKeyId))!.stage, 'refunded');
    assert.equal((await store.get(changedKeyId))!.provider_id, originalTask);
    assert.equal(await saldo(), 100000);
    assert.equal(submits, 1, 'Changing the configured key cannot resubmit an accepted job');
    await worker().tick();
    assert.equal(submits, 1);
    apiKey = '';
    assert.equal(store.configured(), false);
    await assert.rejects(store.create(randomUUID(), 1, 42, input));
    assert.equal(await saldo(), 100000, 'Missing key fails before charging');

    await reset();
    const refsId = randomUUID();
    const refs: NewtakeVideoInput = { ...input, images: [{ bytes: 'aGVsbG8=', width: 10, height: 10 }] };
    await store.create(refsId, 1, 42, refs);
    const refsJob = (await store.get(refsId))!;
    const restartedStore = new OctopusxStore(db, 'test-only-session-secret-at-least-32-chars', () => apiKey);
    assert.equal((await restartedStore.reference(refsJob.reference_token, 0))!.toString(), 'hello');
    assert.equal(await restartedStore.reference(refsJob.reference_token, 10), null);
    assert.equal(await restartedStore.reference('bad-token', 0), null);
    await db.query("UPDATE octopusx_video_jobs SET created_at=NOW()-INTERVAL '25 hours'");
    assert.equal(await restartedStore.reference(refsJob.reference_token, 0), null);
    await store.create(randomUUID(), 1, 42, input);
    const claims = (await Promise.all([store.claim(), store.claim()])).filter(Boolean) as OctopusxJob[];
    assert.equal(new Set(claims.map(job => job.id)).size, 2, 'Concurrent workers claim different orders');
    await store.beginSubmit(claims[0]);
    await assert.rejects(store.beginSubmit(claims[0]), /ALREADY_SUBMITTED/);
    console.log('OctopusX direct API PostgreSQL: debit/refund, no replay, restart, key replacement and durable references passed.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
