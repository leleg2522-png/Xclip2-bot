import assert from 'node:assert/strict';
import { MageKeyError } from '../src/mage-seedance25';
import { MageSeedance26FlashRunner } from '../src/mage-seedance26-flash-runner';

const job: any = {
  userId: 1, dbUserId: 2, chatId: 3, statusMsgId: 4,
  prompt: 'A cinematic city', ratio: '16:9', imageFileIds: [],
};

function makeOrder() {
  let stage = 'new';
  let createdOrder: any;
  return {
    get currentStage() { return stage; },
    get createdOrder() { return createdOrder; },
    create: async (input: any) => { createdOrder = input; stage = 'preparing'; return true; },
    accountLock: async (run: any) => run(),
    submitting: async () => { stage = 'submitting'; return 'idempotency'; },
    accepted: async () => { stage = 'accepted'; },
    stage: async (next: string) => { stage = next; },
    refund: async () => { stage = 'refunded'; return { chat_id: 3, price: 10_000 }; },
    selectKey: async () => {},
  };
}

function dependencies(options: any = {}) {
  const order = options.order ?? makeOrder();
  const calls: any = {
    reserve: 0, marked: [], uploads: 0, quotes: 0, quotedConfigs: [],
    submits: 0, refunds: 0, delivered: undefined, released: 0,
  };
  const clients = options.clients ?? [{
    check: async () => 5365,
    fingerprint: () => 'key-hash',
    upload: async () => {
      calls.uploads++;
      return `https://mage.space/uploads/ref-${calls.uploads}.png`;
    },
    quoteSeedance26Flash: async (config: any) => {
      calls.quotes++;
      calls.quotedConfigs.push(config);
      assert.equal(config.model_id, 'seedance-2.6-flash');
      assert.equal(config.duration, '30');
      assert.equal(config.resolution, '720p');
      return 1800;
    },
    submitSeedance26Flash: async () => {
      calls.submits++;
      return '12345678-1234-4234-9234-123456789abc';
    },
    progress: async () => ({ status: 'completed', url: 'https://mage.space/results/video.mp4' }),
    download: async () => Buffer.from('video'),
  }];
  const runner = new MageSeedance26FlashRunner({
    orders: { lock: async (_id: string, run: any) => run(order), get: async () => undefined } as any,
    pool: {
      reserveFlash: async () => { calls.reserve++; return { id: calls.reserve, hash: `hash-${calls.reserve}`, key: 'test-key' }; },
      reserve: async () => { calls.reserve++; return { id: calls.reserve, hash: `hash-${calls.reserve}`, key: 'test-key' }; },
      mark: async (...args: any[]) => { calls.marked.push(args); },
    } as any,
    clientFor: () => clients[Math.min(calls.reserve - 1, clients.length - 1)],
    charge: async (_job, price, debit) => {
      assert.equal(price, options.price ?? 10_000);
      return { ok: await debit() };
    },
    release: () => { calls.released++; },
    downloadInput: async () => Buffer.from('image'),
    inspectInput: async () => 'image/png',
    deliver: async (_job, bytes) => { calls.delivered = bytes; return options.delivery ?? true; },
    status: async () => {},
    refunded: async () => { calls.refunds++; },
    success: async () => {},
    log: () => {},
    sleep: async () => {},
    now: () => 1,
  });
  return { runner, order, calls };
}

async function main() {
  const success = dependencies();
  await success.runner.run(job, 10_000);
  assert.equal(success.order.currentStage, 'delivered');
  assert.equal(success.calls.submits, 1);
  assert.equal(success.calls.refunds, 0);
  assert.equal(success.calls.released, 1);
  assert.deepEqual(success.calls.delivered, Buffer.from('video'));
  assert.equal(success.order.createdOrder.product_code, 'seedance26_flash');

  const p3Job = {
    ...job,
    prompt: 'Animate the character in @image1',
    ratio: '16:9',
    imageFileIds: ['reference-1'],
    product: 'seedance25_p3_i2v',
  } as any;
  const p3 = dependencies({ price: 8_500 });
  await p3.runner.run(p3Job, 8_500);
  assert.equal(p3.order.currentStage, 'delivered');
  assert.equal(p3.order.createdOrder.product_code, 'seedance25_p3_i2v');
  assert.equal(p3.calls.submits, 1);
  assert.equal(p3.calls.refunds, 0);
  assert.equal(p3.calls.quotedConfigs[0].aspect_ratio, '16:9');
  assert.equal(p3.calls.quotedConfigs[0].image, 'https://mage.space/uploads/ref-1.png');
  assert.equal(p3.calls.quotedConfigs[0].prompt, 'Animate the character in @image1');
  const p3TenImages = dependencies({ price: 8_500 });
  await p3TenImages.runner.run({
    ...p3Job,
    prompt: 'Use @image1 through @image10 as references',
    imageFileIds: Array.from({ length: 10 }, (_, index) => `reference-${index + 1}`),
  }, 8_500);
  assert.equal(p3TenImages.order.currentStage, 'delivered');
  assert.equal(p3TenImages.calls.quotedConfigs[0].additional_images.length, 9);
  assert.equal(p3TenImages.calls.quotedConfigs[0].prompt, 'Use @image1 through @image10 as references');

  const invalidP3Job = { ...p3Job, imageFileIds: [] };
  const invalidP3 = dependencies({ price: 8_500 });
  await invalidP3.runner.run(invalidP3Job, 8_500);
  assert.equal(invalidP3.calls.submits, 0, 'P3 without an image is rejected before submit');
  assert.equal(invalidP3.calls.reserve, 0, 'invalid P3 is rejected before account selection');
  assert.equal(invalidP3.order.currentStage, 'new', 'invalid P3 does not debit/create an order');
  const elevenImagesP3 = dependencies({ price: 8_500 });
  await elevenImagesP3.runner.run({
    ...p3Job,
    imageFileIds: Array.from({ length: 11 }, (_, index) => `reference-${index + 1}`),
  }, 8_500);
  assert.equal(elevenImagesP3.calls.submits, 0, 'P3 over ten images is rejected before submit');
  assert.equal(elevenImagesP3.calls.reserve, 0, 'over-limit P3 is rejected before account selection');

  const rotatedOrder = makeOrder();
  const goodClient = {
    check: async () => 5365,
    fingerprint: () => 'good-hash',
    upload: async () => 'https://mage.space/uploads/ref.png',
    quoteSeedance26Flash: async () => 1800,
    submitSeedance26Flash: async () => '12345678-1234-4234-9234-123456789abc',
    progress: async () => ({ status: 'completed', url: 'https://mage.space/results/video.mp4' }),
    download: async () => Buffer.from('video'),
  };
  const rotationWithGoodKey = new MageSeedance26FlashRunner({
    orders: { lock: async (_id: string, run: any) => run(rotatedOrder), get: async () => undefined } as any,
    pool: {
      reserveFlash: async () => {
        const n = ++firstQuoteKey;
        return { id: n, hash: `rotation-${n}`, key: `key-${n}` };
      },
      mark: async () => {},
    } as any,
    clientFor: (key: string) => {
      if (key === 'key-1') {
        return {
          ...goodClient,
          check: async () => 100,
          quoteSeedance26Flash: async () => { throw new MageKeyError('low_credit', true); },
        } as any;
      }
      return goodClient as any;
    },
    charge: async (_job, _price, debit) => ({ ok: await debit() }),
    release: () => {},
    downloadInput: async () => Buffer.from('image'),
    inspectInput: async () => 'image/png',
    deliver: async () => true,
    status: async () => {},
    refunded: async () => {},
    success: async () => {},
    log: () => {},
    sleep: async () => {},
    now: () => 1,
  });
  let firstQuoteKey = 0;
  await rotationWithGoodKey.run(job, 10_000);
  assert.equal(rotatedOrder.currentStage, 'delivered');
  assert.equal(firstQuoteKey, 2);

  const failed = dependencies({
    clients: [{
      check: async () => 5365,
      fingerprint: () => 'hash',
      upload: async () => 'https://mage.space/uploads/ref.png',
      quoteSeedance26Flash: async () => 1800,
      submitSeedance26Flash: async () => {
        ambiguousSubmits++;
        throw new MageKeyError('unavailable', false);
      },
      progress: async () => ({ status: 'completed', url: 'https://mage.space/results/video.mp4' }),
      download: async () => Buffer.from('video'),
    }],
  });
  await failed.runner.run(job, 10_000);
  assert.equal(ambiguousSubmits, 1);
  assert.equal(failed.calls.refunds, 1);
  assert.equal(failed.calls.released, 1);
  console.log('Mage Seedance runner passed: 2.6 Flash and P3 product tagging, P3 1–10-image validation, quote-before-submit, safe key rotation, delivery, and refund without replay.');
}

let firstQuoteKey = 0;
let ambiguousSubmits = 0;
main().catch(error => { console.error(error); process.exitCode = 1; });
