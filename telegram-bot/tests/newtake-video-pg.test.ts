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
  const preparedModels: string[] = [];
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
    async prepare(_auth: any, value: any, key: string) {
      const proposal = newtakeProposal(value, [], key); preparedModels.push(proposal.model); return proposal;
    },
    async quote(_auth: any, proposal: any) {
      return proposal.model === 'magi-2' ? 360 : proposal.model === 'star-video2.5' ? 600 : 390;
    },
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
    assert.deepEqual(store.decodeInput(saved), { ...input, duration: 30 });
    assert.equal(store.decodeInput({ ...saved,
      input_cipher: store.crypto.encrypt(JSON.stringify({ ...input, model: 'magi' })),
    }).duration, 30, 'Legacy MAGI jobs retain 30 seconds during recovery');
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
    // Test slot distribution without coupling it to auth-refresh contention.
    for (let i = 0; i < 6; i++) {
      const queued = await store.claim();
      if (queued) await store.reserve(queued);
    }
    const reserved = (await db.query("SELECT * FROM newtake_video_jobs WHERE stage='preparing'")).rows;
    for (const job of reserved) await worker().process(job);
    const distribution = (await db.query(`SELECT account_id,COUNT(*)::int AS n
      FROM newtake_account_slots WHERE released_at IS NULL GROUP BY account_id ORDER BY account_id`)).rows;
    assert.equal(distribution.length, 2);
    assert.deepEqual(distribution.map(row => row.n), [2, 2]);
    assert.equal((await db.query("SELECT COUNT(*)::int n FROM newtake_video_jobs WHERE stage='polling'")).rows[0].n, 4);
    assert.equal(ids.length, 4);
    await reset();

    // Both models share two account slots, but prices and reserved power remain independent.
    const magi: NewtakeVideoInput = { ...input, model: 'magi' };
    const mk = randomUUID(), fk = randomUUID();
    await assert.rejects(() => store.create(randomUUID(), 1, 1001, 20000, magi), /NEWTAKE_PRICE_REQUIRED/);
    await assert.rejects(() => store.create(randomUUID(), 1, 1001, 4000, input), /NEWTAKE_PRICE_REQUIRED/);
    await assert.rejects(() => store.create(randomUUID(), 1, 1001, 15000, magi), /NEWTAKE_PRICE_REQUIRED/);
    await db.query('UPDATE newtake_account_pool SET enabled=FALSE WHERE id=$1', [second.ids[0]]);
    const magiCreates = await Promise.all(Array.from({ length: 4 }, () => store.create(mk, 1, 1001, 4000, magi)));
    assert.equal(magiCreates.filter(result => result === 'created').length, 1);
    assert.equal(await charged(1), 96000);
    await store.create(fk, 2, 1002, 20000, input);
    // Reserve both models deterministically, independent of auth-refresh lock timing.
    for (const key of [mk, fk]) {
      const queued = (await store.claim())!;
      assert.equal(queued.id, key);
      await store.reserve(queued);
    }
    for (const key of [mk, fk]) await worker().process((await store.get(key))!);
    const pairedSlots = (await db.query('SELECT reserved_power FROM newtake_account_slots ORDER BY reserved_power')).rows;
    assert.deepEqual(pairedSlots.map(row => Number(row.reserved_power)), [360, 390]);
    assert.equal(store.decodeInput((await store.get(mk))!).model, 'magi');
    assert.equal(store.decodeInput((await store.get(mk))!).duration, 15);
    assert.ok(preparedModels.includes('magi-2'));
    assert.equal((await store.get(mk))!.price, 4000);
    assert.equal((await store.get(fk))!.price, 20000);
    const beforeMagiRecovery = submits;
    providerComplete = true;
    await settleTime(); await worker().tick();
    assert.equal((await store.get(mk))!.stage, 'delivered');
    assert.equal(submits, beforeMagiRecovery, 'Recovery polls the accepted MAGI job, not a new paid submit');
    assert.equal(await charged(1), 96000);
    await reset();

    // An increased MAGI quote must stop before paid submit, even below Flash's 390 cap.
    const highQuote = randomUUID();
    await store.create(highQuote, 1, 1001, 4000, magi);
    const hq = (await store.claim())!;
    await store.reserve(hq);
    const preparedHighQuote = (await store.get(highQuote))!;
    await assert.rejects(() => store.beginSubmit(preparedHighQuote, 5000, 361), /NEWTAKE_QUOTE_LIMIT/);
    await store.refund((await store.get(highQuote))!);
    await store.refund((await store.get(highQuote))!);
    assert.equal(await charged(1), 100000);
    await reset();

    // A conversion/delivery exception refunds exactly MAGI's 4k, once.
    const failedMagi = randomUUID();
    await store.create(failedMagi, 1, 1001, 4000, magi);
    const throwingWorker = () => new NewtakeVideoWorker({
      store, accounts, api, deliver: async () => { throw Error('NEWTAKE_MAGI_FINISHING_FAILED'); },
      refunded: async () => {}, settled: () => {}, log: () => {},
    });
    await throwingWorker().tick();
    providerComplete = true;
    await settleTime(); await throwingWorker().tick();
    assert.equal((await store.get(failedMagi))!.stage, 'refunded');
    await store.refund((await store.get(failedMagi))!);
    assert.equal(await charged(1), 100000);
    await reset();
    await db.query('UPDATE users SET saldo=3999 WHERE id=1');
    assert.equal(await store.create(randomUUID(), 1, 1001, 4000, magi), 'insufficient');
    assert.equal(await charged(1), 3999);
    await reset();
    // Old 15k orders still refund their recorded charge, not today's 4k tariff.
    const legacyMagi = randomUUID();
    await store.create(legacyMagi, 1, 1001, 4000, magi);
    await db.query('UPDATE newtake_video_jobs SET price=15000 WHERE id=$1', [legacyMagi]);
    await db.query('UPDATE users SET saldo=85000 WHERE id=1');
    await store.refund((await store.get(legacyMagi))!);
    await store.refund((await store.get(legacyMagi))!);
    assert.equal(await charged(1), 100000);
    await reset();

    // Standard remains a separate encrypted model with its own tariff and power reservation.
    const standard: NewtakeVideoInput = { ...input, model: 'standard' };
    const standardKey = randomUUID(), flashKey = randomUUID(), waitingMagi = randomUUID();
    await assert.rejects(() => store.create(randomUUID(), 1, 1001, 20000, standard), /NEWTAKE_PRICE_REQUIRED/);
    await db.query('UPDATE newtake_account_pool SET enabled=FALSE WHERE id=$1', [second.ids[0]]);
    const standardCreates = await Promise.all(Array.from({ length: 4 }, () =>
      store.create(standardKey, 1, 1001, 23000, standard)));
    assert.equal(standardCreates.filter(v => v === 'created').length, 1);
    assert.equal(await charged(1), 77000);
    assert.equal(store.decodeInput((await store.get(standardKey))!).model, 'standard');
    await store.create(flashKey, 2, 1002, 20000, input);
    // Reserve each queued order before polling; this tests mixed-model capacity
    // without making its result depend on unrelated auth-refresh lock timing.
    const standardSlot = (await store.claim())!;
    assert.equal(standardSlot.id, standardKey);
    await store.reserve(standardSlot);
    const flashSlot = (await store.claim())!;
    assert.equal(flashSlot.id, flashKey);
    await store.reserve(flashSlot);
    assert.deepEqual((await db.query('SELECT reserved_power FROM newtake_account_slots WHERE released_at IS NULL ORDER BY reserved_power'))
      .rows.map(row => Number(row.reserved_power)), [390, 600]);
    for (const key of [standardKey, flashKey]) await worker().process((await store.get(key))!);
    assert.equal((await store.get(standardKey))!.stage, 'polling');
    assert.equal((await store.get(flashKey))!.stage, 'polling');
    assert.ok(preparedModels.includes('star-video2.5'));
    await store.create(waitingMagi, 3, 1003, 4000, magi);
    await worker().tick();
    assert.equal((await store.get(waitingMagi))!.stage, 'queued', 'A third model cannot bypass two-slot account limits');
    const beforeStandardRecovery = submits;
    providerComplete = true;
    await settleTime();
    await db.query("UPDATE newtake_video_jobs SET next_check=NOW()+INTERVAL '1 day' WHERE stage='queued'");
    await worker().tick();
    assert.equal((await store.get(standardKey))!.stage, 'delivered');
    assert.equal((await store.get(standardKey))!.price, 23000);
    assert.equal(await charged(1), 77000);
    assert.equal(await store.refund((await store.get(standardKey))!), false);
    assert.equal(submits, beforeStandardRecovery, 'Recovery polls the original standard task instead of paying again');
    await reset();

    for (const failure of ['provider', 'delivery', 'ambiguous'] as const) {
      const key = randomUUID();
      await store.create(key, 1, 1001, 23000, standard);
      providerFail = failure === 'provider';
      providerComplete = failure === 'delivery';
      deliverOK = failure !== 'delivery';
      createMode = failure === 'ambiguous' ? 'ambiguous' : 'accepted';
      const count = submits;
      await worker().tick();
      await settleTime(); await worker().tick();
      assert.equal((await store.get(key))!.stage, 'refunded', failure);
      assert.equal(await charged(1), 100000, `${failure}: refund full Rp23.000`);
      await store.refund((await store.get(key))!);
      assert.equal(await charged(1), 100000, `${failure}: never double refund`);
      assert.equal(submits, count + 1, `${failure}: never replay paid submission`);
      await reset();
    }
    const expensiveStandard = randomUUID();
    await store.create(expensiveStandard, 1, 1001, 23000, standard);
    const standardClaim = (await store.claim())!;
    await store.reserve(standardClaim);
    const preparedStandard = (await store.get(expensiveStandard))!;
    await assert.rejects(() => store.beginSubmit(preparedStandard, 5000, 601), /NEWTAKE_QUOTE_LIMIT/);
    await store.refund((await store.get(expensiveStandard))!);
    assert.equal(await charged(1), 100000);
    await reset();
    await db.query('UPDATE users SET saldo=22999 WHERE id=1');
    const noStandard = randomUUID();
    assert.equal(await store.create(noStandard, 1, 1001, 23000, standard), 'insufficient');
    assert.equal(await store.get(noStandard), undefined);
    assert.equal(await charged(1), 22999);
    console.log('Newtake isolated PostgreSQL tests passed: atomic charge/dedup, two-slot cap, restart recovery, no paid replay, delivery success/failure and idempotent full refunds.');
    console.log('MAGI PostgreSQL passed: Rp4.000 idempotent charge/refund, legacy Rp15.000 refunds, 360-power versus Flash 390-power slots, persisted model recovery, higher-quote refusal, and conversion failure refund.');
    console.log('Standard PostgreSQL passed: Rp23.000 idempotent charge/refund, 600-power shared slots, encrypted model recovery without replay, higher-quote refusal, insufficient balance and provider/delivery/ambiguous-submit refunds.');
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
