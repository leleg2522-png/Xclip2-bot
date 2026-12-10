import assert from 'node:assert/strict';
import { MageImageApi, mageImageConfig } from '../src/mage-image';
import { MageImageRunner } from '../src/mage-image-runner';
import { MageKeyError } from '../src/mage-seedance25';

const UUID = '123e4567-e89b-42d3-a456-426614174000';
const IMAGE_URL = 'https://uploads.mage.space/reference.jpg';

async function testConfigAndApiContracts() {
  const banana = mageImageConfig({
    model: 'banana3_8k', prompt: 'a poster', ratio: '1:1',
    imageUrls: [IMAGE_URL, IMAGE_URL],
  });
  assert.equal(banana.architecture, 'nano_banana_v2');
  assert.deepEqual(banana.config, {
    prompt: 'a poster', model_id: 'nano-banana-v3', resolution: '8K',
    aspect_ratio: '1:1', image: IMAGE_URL, additional_images: [IMAGE_URL],
  });
  const seedream = mageImageConfig({
    model: 'seedream55_4k', prompt: 'a landscape', ratio: '16:9', imageUrls: [],
  });
  assert.equal(seedream.architecture, 'seedream');
  assert.equal(seedream.config.model_id, 'seedream-5.5');
  assert.equal(seedream.config.resolution, '4K');
  assert.throws(() => mageImageConfig({
    model: 'banana3_8k', prompt: 'a', ratio: '4:3' as any, imageUrls: [],
  }), /MAGE_IMAGE_INPUT_INVALID/);

  const calls: any[] = [];
  const http = { request: async (config: any) => {
    calls.push(config);
    if (config.url === 'https://mcp.mage.space/mcp') return {
      data: { result: { structuredContent: { estimate: {
        status: 'priced', gems: 51, balance: 500, enough_gems: true,
      } } } },
    };
    if (config.url === 'https://api.mage.space/v1/seedream/generate') return { data: { request_id: UUID } };
    if (config.url.endsWith(`/requests/${UUID}/status`)) return {
      data: { status: 'completed', result: { url: 'https://cdn.mage.space/result.png' } },
    };
    if (config.url === 'https://cdn.mage.space/result.png') return { data: Buffer.from('image') };
    throw Error(`Unexpected Mage request: ${config.url}`);
  } };
  const api = new MageImageApi('test-key', http as any);
  assert.equal(await api.quote(seedream), 51);
  const id = await api.submit(seedream, UUID);
  assert.equal(id, UUID);
  assert.equal(calls.find(call => call.url.endsWith('/seedream/generate')).headers['Idempotency-Key'], UUID);
  assert.deepEqual(await api.progress(id), {
    status: 'completed', url: 'https://cdn.mage.space/result.png',
  });
  assert.equal((await api.download('https://cdn.mage.space/result.png')).toString(), 'image');
}

async function testRunnerDeliversAndNeverReplaysSubmit() {
  const counters = { submit: 0, refund: 0, deliver: 0, release: 0, debit: 0 };
  const order: any = {
    create: async () => true,
    accountLock: async (run: () => Promise<any>) => run(),
    submitting: async () => UUID,
    accepted: async () => {},
    stage: async () => {},
    selectKey: async () => {},
    refund: async () => { counters.refund++; return { chat_id: '55', price: 800 }; },
  };
  const orders: any = {
    lock: async (_id: string, run: (session: any) => Promise<any>) => run(order),
    get: async () => undefined,
  };
  const pool: any = {
    reserveImage: async () => ({ id: 1, hash: 'key-hash', key: 'mage-key' }),
    mark: async () => {},
  };
  const statuses: string[] = [];
  const client: any = {
    fingerprint: () => 'key-hash',
    check: async () => 500,
    upload: async () => IMAGE_URL,
    quote: async () => 51,
    submit: async () => { counters.submit++; return UUID; },
    progress: async () => ({ status: 'completed', url: 'https://cdn.mage.space/result.png' }),
    download: async () => Buffer.from('result'),
  };
  const runner = new MageImageRunner({
    orders, pool, clientFor: () => client,
    charge: async (_job: any, _price: number, debit: () => Promise<boolean>) => {
      counters.debit++;
      return { ok: await debit() };
    },
    release: () => { counters.release++; },
    downloadInput: async () => Buffer.from('reference'),
    inspectInput: async () => 'image/jpeg',
    inspectOutput: async () => {},
    deliver: async () => { counters.deliver++; return true; },
    status: async (_job: any, status: string) => { statuses.push(status); },
    refunded: async () => {},
    success: async () => {},
    log: () => {},
    sleep: async () => {},
  } as any);
  await runner.run({
    userId: 1, dbUserId: 1, chatId: 55, statusMsgId: 10,
    model: 'banana3_8k', prompt: 'test', ratio: '1:1', referenceUrls: [IMAGE_URL],
  }, 800);
  assert.deepEqual(counters, { submit: 1, refund: 0, deliver: 1, release: 1, debit: 1 });
  assert.equal(statuses.at(-1), 'Gambar sedang dibuat di Mage. Hasil resolusi penuh dikirim otomatis.');

  const failedCounters = { submit: 0, refund: 0, release: 0 };
  const failedOrder = { ...order, refund: async () => {
    failedCounters.refund++;
    return { chat_id: '55', price: 800 };
  } };
  const failedClient = {
    ...client,
    submit: async () => {
      failedCounters.submit++;
      throw new MageKeyError('unavailable', false);
    },
  };
  const failedRunner = new MageImageRunner({
    orders: { ...orders, lock: async (_id: string, run: (session: any) => Promise<any>) => run(failedOrder) },
    pool, clientFor: () => failedClient,
    charge: async (_job: any, _price: number, debit: () => Promise<boolean>) => ({ ok: await debit() }),
    release: () => { failedCounters.release++; },
    downloadInput: async () => Buffer.from('reference'),
    inspectInput: async () => 'image/jpeg',
    inspectOutput: async () => {},
    deliver: async () => false,
    status: async () => {},
    refunded: async () => {},
    success: async () => {},
    log: () => {},
  } as any);
  await failedRunner.run({
    userId: 1, dbUserId: 1, chatId: 55, statusMsgId: 11,
    model: 'seedream55_4k', prompt: 'test', ratio: '16:9', referenceUrls: [],
  }, 500);
  assert.deepEqual(failedCounters, { submit: 1, refund: 1, release: 1 });
}

async function main() {
  await testConfigAndApiContracts();
  await testRunnerDeliversAndNeverReplaysSubmit();
  console.log('mage-image tests passed');
}

void main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
