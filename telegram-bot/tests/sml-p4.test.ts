import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SML_P4, SmlSeedance25, SmlError, smlConfig } from '../src/sml-seedance25';
import { createSmlP4Bot, type SmlP4Job } from '../src/sml-p4-bot';
import { SmlP4Runner } from '../src/sml-p4-runner';
import { MODEL_CONTROL_ITEMS, modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

async function clientTests() {
  assert.equal(SML_P4.price, 18000);
  const config = smlConfig('A calm fantasy scene', '16:9', ['https://our-bot.example/dl/reference.png']);
  assert.deepEqual([config.type, config.duration, config.resolution], ['seedance-2.5-vip', 30, '720p']);
  assert.equal(smlConfig('text only', '9:16', []).images.length, 0);
  for (const images of [
    Array(31).fill('https://bot.example/a.jpg'), ['https://api.telegram.org/file/botSECRET/a.jpg'],
    ['http://bot.example/a.jpg'], ['https://127.0.0.1/a.jpg'],
  ]) assert.throws(() => smlConfig('test', '16:9', images));
  assert.throws(() => smlConfig('x'.repeat(14001), '16:9', []));
  assert.throws(() => smlConfig('abc', 'bad' as any, []));
  let balance = 20000, cost = 10000, submitCount = 0, timeout = false, state = 'processing';
  const calls: Array<{ url: string; input: any }> = [];
  const fakeFetch = async (url: any, input: any) => {
    calls.push({ url: String(url), input });
    if (String(url).endsWith('/balance')) return Response.json({ ok: true, key: 'SECRET', balance });
    if (String(url).endsWith('/prices')) return Response.json({ ok: true, prices: { [SML_P4.model]: { '720p': cost } } });
    if (String(url).endsWith('/render')) {
      submitCount++;
      if (timeout) throw Error('network SECRET');
      return Response.json({ ok: true, job_id: 'job_safe-123' });
    }
    if (String(url).includes('/status/')) return Response.json({ ok: true, status: state, output_url: 'https://cdn.example/output.mp4' });
    return new Response(Buffer.from('video'));
  };
  const client = new SmlSeedance25('SECRET', fakeFetch as any);
  assert.deepEqual(await client.check(), { balance: 20000, cost: 10000 }, 'Never return echoed key');
  balance = 9999; await assert.rejects(client.check(), /SML_INSUFFICIENT_BALANCE/); balance = 20000;
  cost = 10001; await assert.rejects(client.check(), /SML_PRICE_OR_ACCESS_INVALID/); cost = 10000;
  assert.equal(await client.submit(config, 'saved-token'), 'job_safe-123');
  assert.equal(calls.find(c => c.url.endsWith('/render'))!.input.headers['Idempotency-Key'], 'saved-token');
  assert.equal(await client.progress('job_safe-123').then(x => x.status), 'pending');
  state = 'done'; assert.equal((await client.progress('job_safe-123')).url, 'https://cdn.example/output.mp4');
  state = 'failed'; await assert.rejects(client.progress('job_safe-123'), /SML_GENERATION_FAILED/);
  await client.download('https://cdn.example/output.mp4');
  assert.equal(calls.at(-1)!.input.headers['X-SML-Key'], undefined, 'No API credential on CDN');
  timeout = true;
  await assert.rejects(client.submit(config, 'uncertain-token'), /SML_SUBMIT_UNCERTAIN/);
  assert.equal(submitCount, 2, 'One POST per explicit submit, including lost response');
  await assert.rejects(client.progress('../balance'), /SML_CONFIGURATION_INVALID/);
}

function uiHarness() {
  let state: any = { mode: 'idle', dbUserId: 7 }, enabled = true;
  const jobs: SmlP4Job[] = [], messages: string[] = [];
  let downloader: (id: string) => Promise<Buffer> = async () => Buffer.from('image');
  const bot = createSmlP4Bot({
    getSession: () => state, setSession: (_, patch) => { state = { ...state, ...patch }; },
    available: () => enabled, download: id => downloader(id), inspect: async () => {},
    run: async job => { jobs.push(job); }, failed: () => { throw Error('unexpected background failure'); },
  });
  const ctx = (message: any = {}) => ({ from: { id: 5 }, chat: { id: 5 }, message,
    reply: async (text: string) => { messages.push(text); return { message_id: 99 }; },
    editMessageText: async (text: string) => { messages.push(text); },
  });
  const callback = (value: string) => bot.callback(ctx(), value);
  return { state: () => state, jobs, messages, callback,
    message: (m: any) => bot.message(ctx(m)),
    start: async () => {
      await callback('mode_seedance25_p4');
      await callback(`s25p4_ratio_169:${state.smlP4Draft.id}`);
    },
    done: () => callback(`s25p4_done:${state.smlP4Draft.id}`),
    disable: () => { enabled = false; }, download: (fn: typeof downloader) => { downloader = fn; },
  };
}
async function wizardTests() {
  const h = uiHarness(); await h.start(); await h.done();
  assert.equal(h.state().mode, 's25p4_prompt');
  await Promise.all([h.message({ text: 'A peaceful scene' }), h.message({ text: 'duplicate prompt' })]);
  assert.equal(h.jobs.length, 1);
  assert.equal(h.jobs[0].refs.length, 0);
  const txt = uiHarness(); await txt.start(); await txt.done();
  txt.download(async () => Buffer.from('\ufeffA complete UTF-8 TXT prompt'));
  await txt.message({ document: { file_id: 'txt', file_name: 'prompt.txt' } });
  assert.equal(txt.jobs[0].prompt, 'A complete UTF-8 TXT prompt');
  const long = uiHarness(); await long.start(); await long.done();
  await long.message({ text: 'x'.repeat(14001) });
  assert.equal(long.jobs.length, 0); assert.equal(long.state().mode, 's25p4_prompt');
  const disabled = uiHarness(); disabled.disable(); await disabled.callback('mode_seedance25_p4');
  assert.equal(disabled.state().mode, 'idle');
  const refs = uiHarness(); await refs.start();
  let resolve!: (bytes: Buffer) => void;
  refs.download(() => new Promise(r => { resolve = r; }));
  const intake = refs.message({ message_id: 2, photo: [{ file_id: 'image', file_size: 3 }] });
  await refs.done(); assert.equal(refs.state().mode, 's25p4_images', 'Cannot submit pending album');
  resolve(Buffer.from('png')); await intake;
  await refs.message({ message_id: 3, video: { file_id: 'not-accepted' } });
  assert.equal(refs.state().smlP4Draft.refs.length, 1);
  const staleId = refs.state().smlP4Draft.id;
  await refs.done(); await refs.message({ text: 'A calm scene' });
  assert.equal(refs.jobs[0].refs.length, 1);
  await refs.callback(`s25p4_done:${staleId}`); assert.equal(refs.jobs.length, 1);
  const limit = uiHarness(); await limit.start();
  for (let i = 0; i < 31; i++) await limit.message({ message_id: i, photo: [{ file_id: String(i), file_size: 3 }] });
  assert.equal(limit.state().smlP4Draft.refs.length, 30);
  assert.equal(modelControlKeyForCallback('mode_seedance25_p4'), 'video_seedance25_p4');
  assert.equal(videoFamilyForCallback('mode_seedance25_p4'), 'seedance');
  assert.ok(MODEL_CONTROL_ITEMS.some(m => m.key === 'video_seedance25_p2'));
}

async function runnerCase(failure?: string) {
  const events: string[] = [], notices: string[] = [];
  let wallet = 50000, refunded = false, submitted = 0, pollCount = 0, released = 0, time = 0;
  const fail = (where: string) => { if (failure === where) throw Error('SML_TEST_FAILURE'); };
  const session: any = {
    create: async ({ price }: any) => { events.push('create'); wallet -= price; return true; },
    accountLock: async (run: any) => run(),
    submitting: async () => { events.push('marker'); return 'persisted-token'; },
    accepted: async () => { events.push('accepted'); fail('acceptance'); },
    stage: async (stage: string) => { events.push(stage); fail(stage); },
    refund: async () => {
      if (refunded) return undefined;
      refunded = true; wallet += 18000; events.push('refund');
      return { chat_id: '5', price: 18000 };
    },
  };
  const runner = new SmlP4Runner({
    orders: { lock: async (_: string, run: any) => run(session) } as any,
    client: {
      check: async () => { fail('preflight'); return { balance: 20000, cost: 10000 }; },
      submit: async (_: any, token: string) => {
        submitted++; assert.equal(token, 'persisted-token'); fail('submit'); return 'job_single';
      },
      progress: async () => {
        pollCount++;
        if (failure === 'transient' && pollCount === 1) throw new SmlError('SML_NETWORK');
        if (failure === 'timeout') return { status: 'pending' };
        fail('poll'); return { status: 'completed', url: 'https://cdn.example/result.mp4' };
      },
      download: async () => { fail('download'); return Buffer.from('video'); },
    } as any,
    charge: async (_, price, debit) => {
      assert.equal(price, 18000);
      if (failure === 'busy') return { ok: false, reason: 'busy' };
      return { ok: await debit() };
    },
    release: () => { released++; }, downloadImage: async () => Buffer.from('image'),
    inspectImage: async () => {}, publish: async (_, video) => {
      fail(video ? 'publish_result' : 'publish_input');
      return `https://own-bot.example/${video ? 'output.mp4' : 'input.png'}`;
    },
    remove: async () => { events.push('cleanup'); },
    inspectVideo: async () => ({ width: 1280, height: failure === 'quality' ? 480 : 720, duration: 30.08 }),
    deliver: async () => { fail('deliver'); return failure !== 'delivery_false'; },
    status: async (_, text) => { notices.push(text); },
    refunded: async (_, price) => { assert.equal(price, 18000); },
    success: async () => { events.push('success'); },
    log: text => {
      assert.ok(!text.includes('SECRET')); assert.ok(!text.includes('https://'));
    },
    now: () => time, sleep: async ms => { time += ms; },
  });
  await runner.run({ userId: 5, dbUserId: 7, chatId: 5, statusMsgId: 9, ratio: '16:9',
    prompt: 'A calm scene', refs: [{ fileId: 'telegram-file-id', size: 5, order: 1 }] });
  if (failure === 'preflight' || failure === 'busy') {
    assert.equal(wallet, 50000); assert.equal(submitted, 0); assert.equal(released, 0);
  } else if (!failure || failure === 'transient') {
    assert.equal(wallet, 32000); assert.equal(refunded, false); assert.equal(submitted, 1);
    assert.equal(released, 1); assert.ok(events.includes('success'));
    assert.ok(events.indexOf('marker') < events.indexOf('accepted'));
    assert.ok(events.includes('cleanup'));
  } else if (failure === 'delivered') {
    assert.equal(wallet, 32000, 'Do not refund after acknowledged delivery even if journal save fails');
    assert.equal(refunded, false); assert.equal(released, 1);
  } else {
    assert.equal(wallet, 50000, `Full original refund for ${failure}`);
    assert.equal(refunded, true); assert.equal(released, 1); assert.ok(submitted <= 1);
  }
  assert.ok(notices.every(t => !/SML|Mage|VIP/.test(t)), 'Customer copy does not expose provider');
}
async function main() {
  await clientTests(); await wizardTests();
  for (const failure of [undefined, 'preflight', 'busy', 'publish_input', 'submit', 'acceptance', 'poll',
    'download', 'quality', 'publish_result', 'deliver', 'delivery_false', 'delivered', 'transient', 'timeout']) await runnerCase(failure);
  const source = readFileSync('src/index.ts', 'utf8');
  for (const marker of ['seedance25_p4: SML_P4.price', 'return smlP4Bot.callback(ctx, data)',
    'return smlP4Bot.message(ctx)', 'await smlP4Orders.ensureSchema()', 'const recoverSmlP4',
    "line('video_seedance25_p4'"]) assert.ok(source.includes(marker), marker);
  console.log('SD P4 provider, wizard, billing, delivery, retry and routing tests passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
