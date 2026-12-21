import assert from 'node:assert/strict';
import { MageKeyError } from '../src/mage-seedance25';
import { MagePixverse7Runner } from '../src/mage-pixverse7-runner';

async function main() {
  let orderStage = 'new', submits = 0, refunds = 0, released = 0, delivered: Buffer | undefined;
  const order: any = {
    create: async () => { orderStage = 'preparing'; return true; },
    accountLock: async (run: any) => run(),
    submitting: async () => { orderStage = 'submitting'; return 'idempotency'; },
    accepted: async () => { orderStage = 'accepted'; },
    stage: async (stage: string) => { orderStage = stage; },
    refund: async () => { refunds++; orderStage = 'refunded'; return undefined; },
    selectKey: async () => {},
  };
  const client: any = {
    check: async () => 5000, fingerprint: () => 'hash',
    upload: async () => 'https://mage.space/uploads/first.png',
    quotePixverse7: async (config: any) => { assert.equal(config.duration, '60'); return 3200; },
    submitPixverse7: async () => { submits++; return '12345678-1234-4234-9234-123456789abc'; },
    progress: async () => ({ status: 'completed', url: 'https://mage.space/results/video.mp4' }),
    download: async () => Buffer.from('video'),
  };
  const runner = new MagePixverse7Runner({
    orders: { lock: async (_id: string, run: any) => run(order), get: async () => undefined } as any,
    pool: { reserve: async () => ({ id: 1, hash: 'hash', key: 'test-key' }), mark: async () => {} } as any,
    clientFor: () => client,
    charge: async (_job, _price, debit) => ({ ok: await debit() }),
    release: () => { released++; },
    downloadInput: async () => Buffer.from('image'), inspectInput: async () => 'image/png',
    deliver: async (_job, bytes) => { delivered = bytes; return true; },
    status: async () => {}, refunded: async () => {}, success: async () => {},
    log: () => {}, sleep: async () => {}, now: () => 1,
  });
  await runner.run({
    userId: 1, dbUserId: 2, chatId: 3, statusMsgId: 4, prompt: 'test',
    ratio: '16:9', imageFileId: 'first-frame',
  }, 12_000);
  assert.equal(orderStage, 'delivered');
  assert.equal(submits, 1);
  assert.equal(refunds, 0);
  assert.equal(released, 1);
  assert.deepEqual(delivered, Buffer.from('video'));

  let unsafeSubmits = 0, unsafeRefunds = 0, unsafeMarks = 0;
  const unsafeOrder = { ...order, create: async () => true, refund: async () => { unsafeRefunds++; return undefined; } };
  const unsafeRunner = new MagePixverse7Runner({
    orders: { lock: async (_id: string, run: any) => run(unsafeOrder), get: async () => undefined } as any,
    pool: {
      reserve: async () => ({ id: 1, hash: 'hash', key: 'test-key' }),
      mark: async () => { unsafeMarks++; },
    } as any,
    clientFor: () => ({ ...client, submitPixverse7: async () => {
      unsafeSubmits++;
      throw new MageKeyError('unavailable', false);
    } }) as any,
    charge: async (_job, _price, debit) => ({ ok: await debit() }),
    release: () => {}, downloadInput: async () => Buffer.from('image'), inspectInput: async () => 'image/png',
    deliver: async () => false, status: async () => {}, refunded: async () => {}, success: async () => {},
    log: () => {}, sleep: async () => {}, now: () => 1,
  });
  await unsafeRunner.run({ userId: 1, dbUserId: 2, chatId: 3, statusMsgId: 5, prompt: 'test', ratio: '16:9' }, 12_000);
  assert.equal(unsafeSubmits, 1, 'an ambiguous submit must never replay');
  assert.equal(unsafeRefunds, 1);
  assert.equal(unsafeMarks, 0);
  console.log('Mage PixVerse 7 runner passed: successful delivery/refund flow and no replay after an ambiguous submit.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
