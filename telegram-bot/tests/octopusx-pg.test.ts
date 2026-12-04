import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { OctopusxStore, type OctopusxJob } from '../src/octopusx-store';
import { OctopusxWorker } from '../src/octopusx-worker';
import { OctopusxError } from '../src/octopusx';
import { octopusxKeyHash } from '../src/octopusx-key-pool';
import { registerOctopusxAdmin } from '../src/octopusx-admin';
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
    const submittedKeys: string[] = [], polledKeys: string[] = [];
    const factory = (key: string): any => ({
      check: async () => {
        if (behavior === 'preflight-invalid' && key === 'test-api-key-first') throw new OctopusxError('invalid', true);
        return { modelVisible: true };
      },
      submit: async () => {
        submits++;
        submittedKeys.push(key);
        if (behavior === 'ambiguous') throw new OctopusxError('ambiguous');
        if (behavior === 'quota' || (behavior === 'rotate' && key === 'test-api-key-first')) throw new OctopusxError('low_credit', true);
        return `task_test_${submits}`;
      },
      progress: async () => {
        polledKeys.push(key);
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
    async function reset(keys = 'test-api-key-first') {
      await db.query('TRUNCATE octopusx_video_jobs,octopusx_key_pool,users RESTART IDENTITY CASCADE');
      await db.query('INSERT INTO users VALUES(1,100000)');
      apiKey = keys;
      await store.keys.sync();
      submittedKeys.length = polledKeys.length = 0;
      submits = delivered = notices = 0; behavior = 'complete';
    }
    await reset();
    const id = randomUUID();
    const created = await Promise.all([store.create(id, 1, 42, input), store.create(id, 1, 42, input)]);
    assert.deepEqual(created.sort(), ['created', 'existing']);
    assert.equal(await saldo(), 85000, 'One Rp15,000 debit for concurrent duplicate requests');
    assert.equal((await store.get(id))!.price, 15000);
    const encryptedPoolRow = (await db.query('SELECT * FROM octopusx_key_pool LIMIT 1')).rows[0];
    await worker().tick();
    assert.equal((await store.get(id))!.stage, 'delivered');
    assert.equal(delivered, 1);
    assert.equal(submits, 1);
    assert.equal(await store.refund((await store.get(id))!), false);
    assert.equal(await saldo(), 85000);
    const stored = (await store.get(id))!;
    assert.ok(!JSON.stringify(stored).includes(apiKey), 'API key is not stored in job rows');
    assert.match(stored.api_key_hash, /^[a-f0-9]{64}$/);
    await store.verifyConfiguration();
    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname=current_schema()")).rows.map(row => row.tablename);
    assert.ok(tables.includes('octopusx_key_pool'), 'Real pool metadata is persisted');
    const poolRow = (await db.query('SELECT * FROM octopusx_key_pool LIMIT 1')).rows[0];
    assert.ok(!JSON.stringify(poolRow).includes(apiKey), 'Pool never stores plaintext API keys');
    assert.ok(encryptedPoolRow.key_cipher.startsWith('v1.') && !('api_key' in poolRow));
    assert.equal(store.crypto.decrypt(encryptedPoolRow.key_cipher), apiKey, 'Before use the actual key is recoverable from encrypted DB storage');
    assert.equal(poolRow.key_cipher, null, 'Successful generation deletes the unneeded credential');
    assert.ok(poolRow.consumed_at);
    assert.equal(await store.keys.sync(), 0, 'Re-sync does not duplicate configured keys');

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
    assert.equal((await store.get(quotaId))!.stage, 'queued');
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal((await store.get(quotaId))!.stage, 'refunded');
    await worker().tick();
    assert.equal(submits, 1, 'Quota failure refunds without any submit replay');
    assert.equal(delivered, 0);
    assert.equal(await saldo(), 100000);

    await reset('test-api-key-first\ntest-api-key-second');
    for (let i = 0; i < 2; i++) {
      await store.create(randomUUID(), 1, 42, input);
      await worker().tick();
    }
    assert.deepEqual(submittedKeys, ['test-api-key-first', 'test-api-key-second'],
      'Each key produces only one successful video across fresh worker instances');
    await assert.rejects(store.create(randomUUID(), 1, 42, input), /KEY_NOT_FOUND/);
    assert.equal(await saldo(), 70000, 'Exhausted keys cannot cause another debit');

    for (const rejection of ['rotate', 'preflight-invalid']) {
      await reset('test-api-key-first\ntest-api-key-second');
      const rotatedId = randomUUID();
      behavior = rejection;
      await store.create(rotatedId, 1, 42, input);
      await worker().tick();
      assert.equal((await store.get(rotatedId))!.stage, 'queued');
      assert.equal((await store.keys.list())[0].status, rejection === 'rotate' ? 'low_credit' : 'invalid');
      await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
      await worker().tick();
      assert.equal((await store.get(rotatedId))!.stage, 'delivered');
      assert.equal((await store.get(rotatedId))!.api_key_hash, octopusxKeyHash('test-api-key-second'));
      assert.equal(await saldo(), 85000, 'Failover never debits the customer twice');
      assert.equal(delivered, 1);
      assert.equal(submits, rejection === 'rotate' ? 2 : 1);
      assert.equal(await store.keys.availableCount(), 0);
      await store.keys.sync();
      assert.equal((await store.keys.list())[0].status, rejection === 'rotate' ? 'low_credit' : 'invalid',
        'Restart/sync must not silently reactivate bad keys');
      await store.keys.setEnabled(1, true);
      assert.equal(await store.keys.availableCount(), 1);
    }

    await reset('test-api-key-first\ntest-api-key-second');
    behavior = 'pending';
    const disabledId = randomUUID();
    await store.create(disabledId, 1, 42, input);
    await worker().tick();
    await store.keys.setEnabled(1, false);
    assert.equal(await store.keys.availableCount(), 1);
    assert.ok(!JSON.stringify(await store.keys.list()).includes('test-api-key'));
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    behavior = 'complete';
    await worker().tick();
    assert.equal((await store.get(disabledId))!.stage, 'delivered');
    assert.equal(polledKeys.at(-1), 'test-api-key-first', 'Disabled key still polls its original accepted task');
    assert.equal(submits, 1);

    await reset('test-api-key-first\ntest-api-key-second');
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

    await reset('test-api-key-first\ntest-api-key-second');
    const savedSubmit = randomUUID();
    await store.create(savedSubmit, 1, 42, input);
    const interrupted = (await store.claim())!;
    await store.reserve(interrupted);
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
    assert.equal(await saldo(), 85000, 'Known successful delivery is not refunded on ACK failure');
    ackFailure = false;
    await ackWorker.tick();
    assert.equal(delivered, 1, 'ACK retry must not send again');
    assert.equal((await store.get(ackId))!.stage, 'delivered');
    store.delivered = originalAck;

    await reset('test-api-key-first\ntest-api-key-second');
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

    await reset('test-api-key-first\ntest-api-key-second');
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
    assert.equal(await store.keys.availableCount(), 1, 'A healthy spare key must not trigger post-acceptance failover');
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
      const spent = (await db.query('SELECT consumed_at,key_cipher FROM octopusx_key_pool LIMIT 1')).rows[0];
      if (failure === 'failed') {
        assert.equal(spent.consumed_at, null, 'Failed provider generation does not consume the key');
        assert.ok(spent.key_cipher);
      } else {
        assert.ok(spent.consumed_at, 'Successful video consumes the key even if Telegram delivery fails');
        assert.equal(spent.key_cipher, null);
      }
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
    assert.equal((await store.get(changedKeyId))!.stage, 'polling');
    assert.equal((await store.get(changedKeyId))!.provider_id, originalTask);
    assert.equal(await saldo(), 85000);
    assert.equal(submits, 1, 'Changing environment keys cannot resubmit an accepted job');
    apiKey = '';
    assert.equal(await store.configured(), true, 'Database keys work without environment credentials');
    const dbOnly = new OctopusxStore(db, 'test-only-session-secret-at-least-32-chars', () => '');
    await dbOnly.verifyConfiguration();
    assert.equal(await dbOnly.credential((await store.get(changedKeyId))!), 'test-api-key-first');
    behavior = 'complete';
    await db.query('UPDATE octopusx_video_jobs SET next_check=NOW()');
    await worker().tick();
    assert.equal((await store.get(changedKeyId))!.stage, 'delivered');
    assert.equal(delivered, 1);
    assert.equal(submits, 1);
    await db.query('DELETE FROM octopusx_key_pool');
    assert.equal(await store.configured(), false);
    await store.verifyConfiguration(); // Empty pool must not prevent bot startup or adding the first key.
    await assert.rejects(store.create(randomUUID(), 1, 42, input));
    assert.equal(await saldo(), 85000, 'Missing DB key fails before charging');
    const commands = new Map<string, (ctx: any) => Promise<any>>();
    registerOctopusxAdmin({ command: (name: string, fn: any) => { commands.set(name, fn); } } as any, store, async () => true);
    let commandDeleted = false;
    await commands.get('addoctopuskey')!({
      chat: { type: 'private' }, message: { text: '/addoctopuskey test-key-added-via-bot' },
      deleteMessage: async () => { commandDeleted = true; },
      reply: async (text: string) => { assert.ok(!text.includes('test-key-added-via-bot')); },
    });
    assert.equal(commandDeleted, true);
    assert.equal(await store.configured(), true, 'Admin-added DB key is usable immediately without restart');
    assert.equal(await dbOnly.credential(), 'test-key-added-via-bot', 'A separate runtime sees the database key immediately');
    const wrongSecret = new OctopusxStore(db, 'wrong-session-secret-at-least-32-chars', () => '');
    await assert.rejects(wrongSecret.verifyConfiguration(), /DECRYPT_FAILED/);
    const addedOrder = randomUUID();
    await store.create(addedOrder, 1, 42, input);
    await worker().tick();
    assert.equal((await store.get(addedOrder))!.stage, 'delivered');
    assert.equal(submittedKeys.at(-1), 'test-key-added-via-bot', 'Bot-added key reaches the real worker without any environment key');

    for (const historicalPrice of [8000, 18000, 23000]) {
      await reset();
      const legacyId = randomUUID();
      await store.create(legacyId, 1, 42, input);
      // Reproduce an already-charged historical order, not a new-price order.
      await db.query('UPDATE octopusx_video_jobs SET price=$2 WHERE id=$1', [legacyId, historicalPrice]);
      await db.query('UPDATE users SET saldo=100000-$1 WHERE id=1', [historicalPrice]);
      behavior = 'failed';
      await worker().tick();
      assert.equal((await store.get(legacyId))!.price, historicalPrice);
      assert.equal(await saldo(), 100000, 'Legacy refund returns the recorded original price, not Rp15,000');
      await worker().tick();
      assert.equal(await saldo(), 100000, 'Legacy refund remains idempotent');
    }
    await reset();
    await db.query('UPDATE users SET saldo=14999 WHERE id=1');
    assert.equal(await store.create(randomUUID(), 1, 42, input), 'insufficient');
    assert.equal(await saldo(), 14999, 'Insufficient balance is not charged');
    await db.query('UPDATE users SET saldo=15000 WHERE id=1');
    const exactPriceId = randomUUID();
    assert.equal(await store.create(exactPriceId, 1, 42, input), 'created');
    assert.equal(await saldo(), 0, 'Exactly Rp15,000 can start a new regular order');
    behavior = 'failed';
    await worker().tick();
    assert.equal(await saldo(), 15000, 'A failed new-price order refunds exactly Rp15,000');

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
    await store.reserve(claims[0]);
    await store.beginSubmit(claims[0]);
    await assert.rejects(store.beginSubmit(claims[0]), /ALREADY_SUBMITTED/);
    console.log('OctopusX pool PostgreSQL: single-use success, explicit-rejection failover, original-key recovery, one charge/refund and no ambiguous replay passed.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
