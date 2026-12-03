import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { MageP2Orders } from '../src/mage-p2-orders';
import { MageP2Runner } from '../src/mage-p2-runner';
import type { P2Job } from '../src/seedance25-edan-bot';

async function main() {
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL === process.env.RAILWAY_DATABASE_URL) throw Error('DEV_DATABASE_REQUIRED');
  const schema = 'mage_p2_test_' + randomUUID().replace(/-/g, '');
  const control = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = new Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}`, max: 8 });
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    const orders = new MageP2Orders(db);
    await orders.ensureSchema();
    let behavior = 'success', submits = 0, sends = 0, refunds = 0, released = 0, charges = 0;
    let settleCommitFails = false;
    const uploaded: string[] = [], events: string[] = [], statuses: string[] = [];
    let submitGate: (() => Promise<void>) | undefined;
    const client = {
      fingerprint: () => 'test-key-hash',
      upload: async (bytes: Buffer) => { uploaded.push(bytes.toString()); return `https://cdn3.mage.space/${uploaded.length}.png`; },
      quote: async () => { if (behavior === 'quote') throw Error('quota'); return 4635; },
      submit: async (_config: any, token: string) => {
        submits++; assert.match(token, /^[a-f0-9-]{36}$/);
        if (submitGate) await submitGate();
        if (behavior === 'submit') throw Error('ambiguous paid timeout');
        return randomUUID();
      },
      progress: async () => behavior === 'poll' ? { status: 'failed' as const }
        : { status: 'completed' as const, url: 'https://cdn3.mage.space/result.mp4' },
    };
    const wrapped = {
      lock: (id: string, callback: any) => orders.lock(id, async session => {
        const stage = session.stage.bind(session);
        session.stage = async value => {
          if (settleCommitFails && value === 'delivered') throw Error('ack unavailable');
          return stage(value);
        };
        return callback(session);
      }),
    };
    const runner = new MageP2Runner({
      orders: wrapped as any, client,
      charge: async (_job, _price, debit) => { charges++; return { ok: await debit() }; },
      release: () => { released++; },
      download: async id => { if (behavior === 'download') throw Error('download'); return Buffer.from(id); },
      inspect: async () => 'image/png',
      finish: async () => { events.push('finish'); return { url: 'https://bot.example/final.mp4', upscaled: behavior !== 'finish' }; },
      deliver: async () => { sends++; if (behavior === 'delivery-throw') throw Error('Telegram timeout'); return behavior !== 'delivery'; },
      status: async (_job, text) => { statuses.push(text); },
      refunded: async () => { refunds++; },
      success: async () => { events.push('success'); },
      log: value => { logs.push(value); if (failLogger) throw Error('logger unavailable'); },
    });
    const logs: string[] = [];
    let failLogger = false;
    const job: P2Job = {
      userId: 10, dbUserId: 1, chatId: 42, statusMsgId: 99, prompt: 'Move @1 with @10', ratio: '9:16',
      refs: Array.from({ length: 10 }, (_, i) => ({ kind: 'image' as const, fileId: `image-${i}`, size: 5, order: i + 1 })).reverse(),
    };
    const saldo = async () => Number((await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo);
    const state = async () => (await db.query('SELECT * FROM mage_p2_orders')).rows[0];
    const reset = async () => {
      await db.query('TRUNCATE mage_p2_orders,users CASCADE');
      await db.query('INSERT INTO users VALUES(1,100000)');
      submits = sends = refunds = released = charges = 0;
      uploaded.length = events.length = statuses.length = 0;
      behavior = 'success'; settleCommitFails = false; submitGate = undefined;
      logs.length = 0; failLogger = false;
    };
    await reset();
    await Promise.all([runner.run(job, 20000), runner.run(job, 20000)]);
    assert.equal(await saldo(), 80000); assert.equal(submits, 1); assert.equal(sends, 1);
    assert.equal(released, 1); assert.equal((await state()).stage, 'delivered');
    assert.equal((await state()).quote_gems, 4635);
    assert.deepEqual(uploaded, Array.from({ length: 10 }, (_, i) => `image-${i}`));
    await runner.run(job, 20000);
    await orders.recover(async () => { refunds++; });
    assert.equal(await saldo(), 80000); assert.equal(submits, 1); assert.equal(refunds, 0);

    for (const failure of ['download', 'quote', 'submit', 'poll', 'finish', 'delivery', 'delivery-throw']) {
      await reset(); behavior = failure;
      await runner.run(job, 20000);
      assert.equal(await saldo(), 100000, failure + ' must refund in full');
      assert.equal((await state()).stage, 'refunded');
      assert.equal(refunds, 1); assert.equal(released, 1);
      const expected: Record<string, string> = { download: 'reference_download', quote: 'quote',
        submit: 'submit', poll: 'poll', finish: 'finishing', delivery: 'delivery', 'delivery-throw': 'delivery' };
      const entry = JSON.parse(logs[0].slice('P2 failed '.length));
      assert.equal(entry.stage, expected[failure]);
      assert.equal(entry.charged, true); assert.equal(entry.delivered, false);
      assert.equal(entry.providerAccepted, ['poll', 'finish', 'delivery', 'delivery-throw'].includes(failure));
      assert.match(entry.trace, /^[a-f0-9-]{36}$/);
      const previous = submits;
      await orders.recover(async () => { refunds++; });
      await runner.run(job, 20000);
      assert.equal(await saldo(), 100000); assert.equal(refunds, 1);
      assert.equal(submits, previous, 'Never replay a failed paid request');
      if (failure === 'submit') assert.equal(submits, 1);
      if (failure.startsWith('delivery')) assert.equal(sends, 1);
    }
    await reset();
    await db.query('UPDATE users SET saldo=100 WHERE id=1');
    await runner.run(job, 20000);
    assert.equal(await saldo(), 100); assert.equal(submits, 0); assert.equal(uploaded.length, 0);
    await reset();
    await runner.run({ ...job, refs: [] }, 20000); assert.equal(charges, 0);
    await runner.run({ ...job, refs: [{ kind: 'audio', fileId: 'audio', size: 1, order: 1 }] }, 20000);
    assert.equal(charges, 0); assert.equal(await saldo(), 100000);

    // A still-running old process keeps its advisory lock during rolling deploy.
    await reset();
    let entered!: () => void, continueSubmit!: () => void;
    const entering = new Promise<void>(resolve => { entered = resolve; });
    const continuing = new Promise<void>(resolve => { continueSubmit = resolve; });
    submitGate = async () => { entered(); await continuing; };
    const live = runner.run(job, 20000); await entering;
    await orders.recover(async () => { refunds++; });
    assert.equal(await saldo(), 80000); assert.equal(refunds, 0);
    continueSubmit(); await live; assert.equal((await state()).stage, 'delivered');

    // Simulate a dead process after acceptance: original price refunded once,
    // with the accepted ID preserved and without another paid request.
    for (const stage of ['preparing', 'submitting', 'accepted', 'finishing', 'delivering'] as const) {
      await reset();
      await orders.lock('crashed', async session => {
        await session.create({ user_id: 1, chat_id: '42', status_message_id: 101, price: 6500, key_hash: 'test-key-hash' });
        if (stage !== 'preparing') await session.submitting(4635);
        if (['accepted', 'finishing', 'delivering'].includes(stage)) await session.accepted('original-accepted-id');
        if (['finishing', 'delivering'].includes(stage)) await session.stage('finishing');
        if (stage === 'delivering') await session.stage('delivering');
      });
      assert.equal(await saldo(), 93500);
      await orders.recover(async order => { assert.equal(order.price, 6500); refunds++; });
      await orders.recover(async () => { refunds++; });
      assert.equal(await saldo(), 100000); assert.equal(refunds, 1); assert.equal(submits, 0);
      if (stage === 'accepted') assert.equal((await state()).provider_id, 'original-accepted-id');
    }
    await reset(); behavior = 'poll'; failLogger = true;
    await runner.run(job, 20000);
    assert.equal(await saldo(), 100000); assert.equal(refunds, 1); assert.equal(released, 1);
    await reset(); settleCommitFails = true;
    await runner.run(job, 20000);
    assert.equal(await saldo(), 80000); assert.equal(sends, 1);
    await orders.recover(async () => { refunds++; });
    assert.equal(await saldo(), 100000); assert.equal(sends, 1);
    console.log('Mage P2 PostgreSQL passed: single debit/submit, ten-image order, all failure refunds, original price, crash/rolling-deploy safety and no ambiguous delivery replay.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
