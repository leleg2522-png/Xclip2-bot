import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client, Pool } from 'pg';
import { NewtakeAccountPool } from '../src/newtake-account-pool';
import { NewtakeVideoStore } from '../src/newtake-video-store';
import { NewtakeVideoWorker } from '../src/newtake-video-worker';
import { NewtakeVideoApi } from '../src/newtake-video-api';
import { newtakeProposal, type NewtakeVideoInput } from '../src/newtake-video';

const secret = 'isolated-newtake-video-test-secret';
const input: NewtakeVideoInput = { prompt: 'A lake at dawn', ratio: '16:9', images: [] };
async function main() {
  if (!process.env.DATABASE_URL) throw Error('DEVELOPMENT_DATABASE_REQUIRED');
  const connectionString = process.env.DATABASE_URL;
  const ssl = ['localhost', '127.0.0.1', '::1'].includes(new URL(connectionString).hostname)
    ? undefined : { rejectUnauthorized: false };
  const schema = `newtake_video_test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const root = new Client({ connectionString, ssl, connectionTimeoutMillis: 10000 });
  await root.connect(); await root.query(`CREATE SCHEMA "${schema}"`);
  const db = new Pool({ connectionString, ssl, options: `-c search_path=${schema}`, max: 12, connectionTimeoutMillis: 10000 });
  let submits = 0, sends = 0, notifications = 0, createMode = 'accepted', deliverOK = true;
  let providerComplete = false, providerFail = false;
  const logs: string[] = [];
  const sessionApi = {
    async refresh(token: string) { const suffix = token.includes('two') ? 'two' : 'one';
      return { accessToken: `mock-access-${suffix}`, refreshToken: `mock-refresh-${suffix}-rotated`,
      accessExpiresAt: new Date(Date.now() + 3600000).toISOString(), refreshExpiresAt: null }; },
    async wallet(access: string) { await new Promise(r => setTimeout(r, 5));
      return { accountId: access.includes('two') ? 'provider-two' : 'provider-one', power: 5000 }; },
  };
  const accounts = new NewtakeAccountPool(db, secret, sessionApi);
  const store = new NewtakeVideoStore(db, secret);
  const api = {
    async prepare(_auth: any, value: any, key: string) { return newtakeProposal(value, [], key); },
    async quote() { return 390; },
    async submit() {
      submits++;
      if (createMode === 'ambiguous') throw Error('TIMEOUT');
      return { http: 200, raw: JSON.stringify(createMode === 'rejected' ? { code: 1200000136 } : { code: 0, data: { taskId: `task-${submits}` } }) };
    },
    async progress() {
      return providerFail ? { status: 3 } : providerComplete
        ? { status: 2, taskResult: JSON.stringify({ videos: [{ previewPath: 'https://assets.newtake.cloud/result.mp4' }] }) }
        : { status: 1, progressPercent: 10 };
    },
  } as unknown as NewtakeVideoApi;
  const worker = () => new NewtakeVideoWorker({
    store, accounts, api, deliver: async () => { sends++; return deliverOK; },
    refunded: async () => { notifications++; }, settled: () => {}, log: (_key, kind) => { logs.push(kind); },
  });
  const settleTime = () => db.query("UPDATE newtake_video_jobs SET next_check=NOW(),work_until=NULL,worker=NULL");
  const reset = async () => {
    await db.query('TRUNCATE newtake_video_jobs,newtake_account_slots');
    await db.query('UPDATE users SET saldo=100000');
    await db.query("UPDATE newtake_account_pool SET usable_power=5000,status='ready',enabled=TRUE");
    createMode = 'accepted'; deliverOK = true; providerComplete = false; providerFail = false;
  };
  const create = (user: number) => { const id = randomUUID(); return store.create(id, user, user + 1000, 20000, input).then(() => id); };
  const charged = async (user: number) => Number((await db.query('SELECT saldo FROM users WHERE id=$1', [user])).rows[0].saldo);
  try {
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    await db.query('INSERT INTO users SELECT generate_series(1,8),100000');
    await accounts.ensureSchema(); await store.ensureSchema();
    const added = await accounts.addAccounts([{ refreshToken: 'mock-refresh-one', webid: '', fpRequestId: 'mock-proof-one' }]);
    await accounts.check(added.ids[0]);
    assert.equal(await store.verifyEncryption(), 1);
    const duplicate = randomUUID();
    const result = await Promise.all(Array.from({ length: 5 }, () => store.create(duplicate, 1, 1001, 20000, input)));
    assert.equal(result.filter(x => x === 'created').length, 1);
    assert.equal(await charged(1), 80000);
    const saved = (await store.get(duplicate))!;
    assert.ok(!saved.input_cipher.includes(input.prompt));
    assert.deepEqual(store.decodeInput(saved), input);
    await reset();

    // Four different orders compete for one account: two independent jobs only.
    const ids = await Promise.all([1, 2, 3, 4].map(create));
    const w = worker();
    for (let i = 0; i < 4; i++) { await settleTime(); await w.tick(); }
    const accepted = (await db.query("SELECT * FROM newtake_video_jobs WHERE stage='polling'")).rows;
    assert.equal(accepted.length, 2, JSON.stringify({ stages: (await db.query('SELECT stage FROM newtake_video_jobs')).rows, logs }));
    assert.equal(new Set(accepted.map(x => x.provider_id)).size, 2);
    assert.equal((await db.query('SELECT COUNT(*)::int n FROM newtake_account_slots WHERE released_at IS NULL')).rows[0].n, 2);
    assert.equal((await accounts.list())[0].slots_in_use, 2);
    assert.equal((await accounts.stats()).busy, 1);
    await assert.rejects(() => accounts.replace(added.ids[0],
      { refreshToken: 'mock-replacement-credential', webid: '' }), /MISSING_OR_BUSY/,
    'Cannot replace an account identity while either slot is active');
    assert.equal(await accounts.acquire(100), null, 'Legacy one-slot acquisition cannot bypass live two-slot jobs');
    const beforeRestart = submits;
    await settleTime(); await worker().tick();
    assert.equal(submits, beforeRestart, 'Restart resumes existing IDs, never resubmits');
    providerComplete = true;
    // Finish only the accepted orders while leaving other orders parked.
    await db.query("UPDATE newtake_video_jobs SET next_check=NOW()+INTERVAL '1 day' WHERE stage='queued'");
    await db.query("UPDATE newtake_video_jobs SET next_check=NOW() WHERE stage='polling'");
    await worker().tick();
    assert.equal(sends, 2, JSON.stringify({ stages: (await db.query('SELECT stage FROM newtake_video_jobs')).rows, logs }));
    for (const job of accepted) {
      assert.equal((await store.get(job.id))!.stage, 'delivered');
      assert.equal(await charged(job.user_id), 80000);
      assert.equal(await store.refund(job), false, 'Delivered orders cannot be refunded by a retry');
    }
    assert.equal((await db.query('SELECT COUNT(*)::int n FROM newtake_account_slots WHERE released_at IS NULL')).rows[0].n, 0);
    await reset();

    // Delivery failure returns exactly the original price, once.
    const failedDelivery = await create(1);
    providerComplete = true; deliverOK = false;
    await worker().tick();
    const failed = (await store.get(failedDelivery))!;
    assert.equal(failed.stage, 'refunded'); assert.equal(await charged(1), 100000);
    assert.equal(await store.refund(failed), false);
    assert.equal(await charged(1), 100000);
    await reset();

    // Unknown paid result is refunded, pinned, and never submitted again.
    const ambiguous = await create(1); createMode = 'ambiguous';
    const startCount = submits;
    await worker().tick();
    assert.equal((await store.get(ambiguous))!.stage, 'refunded');
    assert.equal(await charged(1), 100000);
    assert.equal((await db.query('SELECT released_at,submitting_at FROM newtake_account_slots WHERE id=$1', [ambiguous])).rows[0].released_at, null);
    await settleTime(); await worker().tick();
    assert.equal(submits, startCount + 1);
    await reset();

    // Crash after the submit response was saved: recover its task ID.
    const crash = await create(1);
    const claim = (await store.claim())!;
    const accountId = await store.reserve(claim);
    const preparing = (await store.get(crash))!;
    assert.ok(accountId);
    await store.beginSubmit(preparing, 5000, 390);
    const submitting = (await store.get(crash))!;
    await store.submitResponse(submitting, { http: 200, raw: JSON.stringify({ code: 0, data: { taskId: 'saved-before-restart' } }) });
    const noReplayCount = submits;
    providerComplete = true;
    await settleTime(); await worker().tick();
    assert.equal((await store.get(crash))!.stage, 'delivered');
    assert.equal(submits, noReplayCount);
    await reset();

    // Crash around Telegram send: no second send; user gets a full refund.
    const interrupted = await create(1);
    await db.query("UPDATE newtake_video_jobs SET stage='delivering',provider_terminal=TRUE WHERE id=$1", [interrupted]);
    const beforeSend = sends;
    await worker().tick();
    assert.equal(sends, beforeSend);
    assert.equal((await store.get(interrupted))!.stage, 'refunded');
    assert.equal(await charged(1), 100000);
    await reset();

    // Explicit upstream rejection is not retried and releases its slot.
    const rejected = await create(1); createMode = 'rejected';
    await worker().tick();
    assert.equal((await store.get(rejected))!.stage, 'refunded');
    assert.equal((await db.query('SELECT released_at IS NOT NULL AS released FROM newtake_account_slots WHERE id=$1', [rejected])).rows[0].released, true);
    assert.ok(notifications >= 4);
    await reset();

    // A known Telegram acknowledgment is retried only in the database.
    const ack = await create(1); providerComplete = true;
    const originalDelivered = store.delivered.bind(store);
    let ackFails = true;
    store.delivered = async job => { if (ackFails) throw Error('DATABASE_TEMPORARILY_DOWN'); return originalDelivered(job); };
    const ackWorker = worker(), sendsBeforeAck = sends;
    await ackWorker.tick();
    assert.equal((await store.get(ack))!.stage, 'delivering');
    assert.equal(await charged(1), 80000);
    ackFails = false;
    await settleTime(); await ackWorker.tick();
    assert.equal((await store.get(ack))!.stage, 'delivered');
    assert.equal(sends, sendsBeforeAck + 1);
    assert.equal(await charged(1), 80000);
    store.delivered = originalDelivered;
    await reset();

    // Provider failure releases the slot and refunds without delivery.
    const generatedFailure = await create(1); providerFail = true;
    const sendsBeforeFail = sends;
    await worker().tick();
    assert.equal((await store.get(generatedFailure))!.stage, 'refunded');
    assert.equal(await charged(1), 100000);
    assert.equal(sends, sendsBeforeFail);
    await reset();

    // Crash after marking submitting but before any response must not create a second paid POST.
    const unknown = await create(1);
    const u = (await store.claim())!; await store.reserve(u);
    const up = (await store.get(unknown))!;
    await store.beginSubmit(up, 5000, 390);
    const submitsBeforeUnknown = submits;
    await settleTime(); await worker().tick();
    assert.equal((await store.get(unknown))!.stage, 'refunded');
    assert.equal(submits, submitsBeforeUnknown);
    assert.equal((await db.query('SELECT released_at FROM newtake_account_slots WHERE id=$1', [unknown])).rows[0].released_at, null);
    await reset();

    // A pre-submit failure can be requeued, but not a possibly paid operation.
    const safe = await create(1), sc = (await store.claim())!;
    await store.reserve(sc);
    const sp = (await store.get(safe))!;
    await store.requeueBeforeSubmit(sp);
    assert.equal((await store.get(safe))!.stage, 'queued');
    await store.reserve(sc);
    const submittingSafe = (await store.get(safe))!;
    await store.beginSubmit(submittingSafe, 5000, 390);
    await assert.rejects(() => store.requeueBeforeSubmit(submittingSafe), /AFTER_SUBMIT_BLOCKED/);
    await reset();

    // Insufficient saldo does not create an order or debit anything.
    await db.query('UPDATE users SET saldo=19999 WHERE id=1');
    const insufficient = randomUUID();
    assert.equal(await store.create(insufficient, 1, 1001, 20000, input), 'insufficient');
    assert.equal(await store.get(insufficient), undefined);
    assert.equal(await charged(1), 19999);
    await reset();
    const sameUserKeys = Array.from({ length: 4 }, () => randomUUID());
    const sameUser = await Promise.all(sameUserKeys.map(key => store.create(key, 1, 1001, 20000, input)));
    assert.equal(sameUser.filter(x => x === 'created').length, 3);
    assert.equal(sameUser.filter(x => x === 'busy').length, 1);
    assert.equal(await charged(1), 40000);
    await reset();
    const second = await accounts.addAccounts([{ refreshToken: 'mock-refresh-two', webid: '' }]);
    await accounts.check(second.ids[0]);
    await Promise.all([1, 2, 3, 4, 5, 6].map(create));
    for (let i = 0; i < 5; i++) { await settleTime(); await worker().tick(); }
    const distribution = (await db.query(`SELECT account_id,COUNT(*)::int AS n
      FROM newtake_account_slots WHERE released_at IS NULL GROUP BY account_id ORDER BY account_id`)).rows;
    assert.equal(distribution.length, 2);
    assert.deepEqual(distribution.map(row => row.n), [2, 2]);
    assert.equal((await db.query("SELECT COUNT(*)::int n FROM newtake_video_jobs WHERE stage='polling'")).rows[0].n, 4);
    assert.equal(ids.length, 4);
    console.log('Newtake isolated PostgreSQL tests passed: atomic charge/dedup, two-slot cap, restart recovery, no paid replay, delivery success/failure and idempotent full refunds.');
  } finally {
    await db.end();
    await root.query(`DROP SCHEMA "${schema}" CASCADE`);
    await root.end();
  }
}
main().catch(e => {
  console.error('Newtake video PostgreSQL test failed:', e instanceof Error ? e.message : 'ERROR');
  process.exitCode = 1;
});
