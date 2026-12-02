import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { SEEDANCE12, seedance12Request, validateSeedance12, validateSeedance12Output,
  executeSeedance12Order, type Seedance12Input } from '../src/seedance12';
import { createSeedance12Bot } from '../src/seedance12-bot';
import { MODEL_CONTROL_ITEMS } from '../src/model-availability';

const image = { buffer: Buffer.from('image'), name: 'reference.jpg', mime: 'image/jpeg' };
const input: Seedance12Input = { prompt: 'Cerita baru di ruang rapat', ratio: '16:9', images: [image] };
const index = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
const provider = readFileSync(new URL('../src/picsart.ts', import.meta.url), 'utf8');

async function contracts() {
  assert.equal(SEEDANCE12.price, 4499);
  const request = seedance12Request({ ...input, images: Array(10).fill(image) }, 7);
  assert.equal(request.duration, 12);
  assert.equal(request.resolution, '480p');
  assert.equal(request.images.length, 10);
  assert.equal(request.generateAudio, true);
  for (const images of [[], Array(11).fill(image), [{ ...image, buffer: Buffer.alloc(0) }]]) {
    assert.throws(() => validateSeedance12({ ...input, images }), /INVALID_INPUT/);
  }
  assert.throws(() => validateSeedance12({ ...input, prompt: ' ' }), /INVALID_INPUT/);
  assert.throws(() => validateSeedance12({ ...input, prompt: 'x'.repeat(20001) }), /INVALID_INPUT/);
  assert.throws(() => validateSeedance12({ ...input, ratio: '1:1' as any }), /INVALID_INPUT/);
  assert.throws(() => validateSeedance12({ ...input, images: [{ ...image, mime: 'video/mp4' }] }), /INVALID_INPUT/);
  assert.throws(() => validateSeedance12({ ...input, images: Array(6).fill({
    ...image, buffer: { length: 18 * 1024 * 1024 } as Buffer,
  }) }), /INVALID_INPUT/);
  for (const [width, height, ratio] of [[854, 480, '16:9'], [480, 854, '9:16']] as const) {
    validateSeedance12Output({ width, height, duration: 12.072 }, ratio);
  }
  for (const facts of [
    { width: 1920, height: 1080, duration: 12 }, { width: 854, height: 480, duration: 15 },
    { width: 480, height: 480, duration: 12 }, { width: 854, height: 480, duration: NaN },
  ]) assert.throws(() => validateSeedance12Output(facts, '16:9'), /OUTPUT_MISMATCH/);
  assert(MODEL_CONTROL_ITEMS.some(i => i.key === 'video_seedance25_12' && i.callbacks.includes('mode_seedance12')));
  for (const required of ['mode_seedance12', "'s12_ratio', 's12_images', 's12_prompt'",
    "data.startsWith('s12_')", "generationDraftKind", 'seedance25_12: SEEDANCE12.price',
    'seedance12Bot.message(ctx)', 'seedance12Bot.callback(ctx, data)']) assert(index.includes(required));
  const run = index.slice(index.indexOf('const seedance12Bot ='), index.indexOf('const budgetVideoBot ='));
  assert.match(run, /picsart\.generateSeedance\(seedance12Request\(input, userId\)\)/);
  assert.doesNotMatch(run, /generateSeedance25Flash|upscaleGeneratedVideo|generateRenderful1080/);
  assert.match(run, /validateSeedance12Output/);
  assert.match(run, /addSaldo\(dbUserId, price\)/);
}

async function billing() {
  for (const failure of ['none', 'generate', 'verify', 'deliver-false', 'deliver-throw', 'failed-message']) {
    let saldo = 10000, charge = 0, generate = 0, refund = 0, release = 0, delivery = 0;
    await executeSeedance12Order(input, {
      charge: async () => { charge++; saldo -= SEEDANCE12.price; return { ok: true }; },
      rejected: async () => { throw Error('unexpected'); },
      generate: async () => { generate++; if (failure === 'generate' || failure === 'failed-message') throw Error('accepted job failed'); return 'https://example.test/video.mp4'; },
      verify: async () => { if (failure === 'verify') throw Error('bad duration'); },
      deliver: async () => { delivery++; if (failure === 'deliver-throw') throw Error('send failed'); return failure !== 'deliver-false'; },
      refund: async () => { refund++; saldo += SEEDANCE12.price; },
      refunded: async () => {},
      failed: async () => { if (failure === 'failed-message') throw Error('telegram down'); },
      release: () => { release++; },
    });
    assert.equal(charge, 1); assert.equal(generate, 1); assert.equal(release, 1);
    assert.equal(refund, failure === 'none' ? 0 : 1);
    assert.equal(saldo, failure === 'none' ? 5501 : 10000);
    if (failure === 'verify' || failure === 'generate' || failure === 'failed-message') assert.equal(delivery, 0);
  }
  for (const reason of ['busy', 'insufficient', 'error'] as const) {
    let rejected = false;
    const forbidden = async () => { throw Error('must not run'); };
    await executeSeedance12Order(input, {
      charge: async () => ({ ok: false, reason }), rejected: async r => { assert.equal(r, reason); rejected = true; },
      generate: forbidden, verify: forbidden, deliver: forbidden, refund: forbidden,
      refunded: forbidden, failed: forbidden, release: () => { throw Error('not locked'); },
    });
    assert(rejected);
  }
}

async function wizard() {
  let session: any = { mode: 'idle', dbUserId: 7 }, runs = 0, downloads = 0;
  const texts: string[] = [];
  const bot = createSeedance12Bot({
    session: () => session, set: (_id, patch) => { session = { ...session, ...patch }; },
    download: async () => { downloads++; return image; },
    run: async (_ctx, userId, data) => { runs++; assert.equal(userId, 7); assert.equal(data.images.length, 10); },
    error: () => { throw Error('unexpected'); },
  });
  const ctx = (message: any = {}) => ({
    from: { id: 1 }, chat: { id: 1 }, message,
    reply: async (text: string) => { texts.push(text); return { message_id: 1 }; },
    editMessageText: async (text: string) => { texts.push(text); },
    telegram: { editMessageText: async () => {} },
  });
  await bot.callback(ctx(), 'mode_seedance12');
  const oldId = session.seedance12Draft.id;
  await bot.callback(ctx(), 'mode_seedance12');
  const id = session.seedance12Draft.id;
  await bot.callback(ctx(), `s12_ratio_169:${oldId}`);
  assert.equal(session.mode, 's12_ratio');
  await bot.callback(ctx(), `s12_ratio_169:${id}`);
  assert.equal(session.mode, 's12_images');
  assert.equal(session.seedance12Draft.ratio, '16:9');
  await bot.callback(ctx(), `s12_done:${id}`);
  assert.equal(session.mode, 's12_images');
  await bot.message(ctx({ document: { file_id: 'video', mime_type: 'video/mp4' } }));
  assert.equal(session.seedance12Draft.files.length, 0);
  await Promise.all(Array.from({ length: 10 }, (_, n) => bot.message(ctx({
    photo: [{ file_id: `p${n}`, file_size: 100 }],
  }))));
  assert.equal(session.seedance12Draft.files.length, 10);
  await bot.message(ctx({ photo: [{ file_id: 'p0', file_size: 100 }] }));
  assert.equal(session.seedance12Draft.files.length, 10);
  await bot.callback(ctx(), `s12_done:${id}`);
  await Promise.all([bot.message(ctx({ text: 'Cerita baru' })), bot.message(ctx({ text: 'Cerita baru' }))]);
  assert.equal(runs, 1); assert.equal(downloads, 10); assert.equal(session.mode, 'idle');
  await bot.callback(ctx(), 'mode_seedance12');
  const next = session.seedance12Draft.id;
  await bot.callback(ctx(), `s12_ratio_916:${next}`);
  assert.equal(session.seedance12Draft.ratio, '9:16');
  await Promise.all(Array.from({ length: 11 }, (_, n) => bot.message(ctx({
    document: { file_id: `q${n}`, file_size: 100, mime_type: 'image/png' },
  }))));
  assert.equal(session.seedance12Draft.files.length, 10);
  assert.equal(session.seedance12Draft.rejected, true);
  await bot.callback(ctx(), `s12_done:${next}`);
  assert.equal(session.mode, 's12_images'); assert.equal(runs, 1);
  assert(texts.some(t => t.includes('Rp4.499')));
}

async function providerContract() {
  const start = provider.indexOf('export async function submitSeedance(');
  const end = provider.indexOf('export async function pollSeedanceResult(', start);
  const js = ts.transpileModule(provider.slice(start, end).replace('export async', 'async'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  let posts = 0, body: any, networkFailure = false;
  const context = vm.createContext({
    SEEDANCE_MODEL: 'seedance_2_5', SEEDANCE_MAX_REF_IMAGES: 30,
    SEEDANCE_MAX_REF_VIDEOS: 10, SEEDANCE_MAX_REF_AUDIOS: 10,
    API_BASE: 'https://picsart.test', X_APP_AUTHORIZATION: 'test',
    getAccessToken: async () => 'test', commonHeaders: (h: any) => h,
    ok2xx: (n: number) => n >= 200 && n < 300,
    http: { post: async (_url: string, input: any) => {
      posts++; body = input;
      if (networkFailure) throw Error('timeout after upstream acceptance');
      return { status: 200, data: { response: { id: 'accepted' } } };
    } },
  });
  vm.runInContext(js, context);
  await context.submitSeedance(1, {
    imageUrls: Array.from({ length: 10 }, (_, n) => `https://images.test/${n}.jpg`),
    prompt: 'Ten original references', duration: 12, resolution: '480p', ratio: '9:16', generateAudio: true,
  });
  assert.equal(posts, 1);
  assert.equal(body.params.model, 'seedance_2_5');
  assert.equal(body.params.duration, 12); assert.equal(body.params.resolution, '480p');
  assert.equal(body.params.omni_reference_task_type, 'reference');
  assert.deepEqual(Array.from(body.params.content.slice(0, 10), (i: any) => i.role), Array(10).fill('reference_image'));
  assert.deepEqual(Array.from(body.params.content.slice(0, 10), (i: any) => i.image_url.url),
    Array.from({ length: 10 }, (_, n) => `https://images.test/${n}.jpg`));
  const sdk = JSON.parse(body.params.options.drive.attributes.aiSDKPayload);
  assert.equal(sdk.duration, 12); assert.equal(sdk.resolution, '480p'); assert.equal(sdk.imageUrls.length, 10);
  networkFailure = true;
  await assert.rejects(() => context.submitSeedance(1, {
    imageUrls: [], prompt: 'test', duration: 12, resolution: '480p', ratio: '16:9',
  }), /PICSART_SEEDANCE25_POST_SUBMIT_FAILED/);
  assert.equal(posts, 2, 'The failed transport gets one submit, not an automatic retry');
  networkFailure = false;
  const budgetStart = provider.indexOf('export const SEEDANCE_MIN_CREDITS:');
  const budgetEnd = provider.indexOf('// Sentinel error', budgetStart);
  const generateStart = provider.indexOf('export async function generateSeedance(');
  const generateEnd = provider.indexOf('export async function generateSeedance25Genjutsu(', generateStart);
  let uploads = 0;
  Object.assign(context, {
    console: { log() {}, warn() {}, error() {} },
    ERR_INSUFFICIENT_CREDITS: 'PICSART_INSUFFICIENT_CREDITS',
    runWithAccount: async (_user: number, _prefer: unknown, run: (id: number) => Promise<any>, options: any) => {
      assert.equal(options.seedance25, true); return run(1);
    },
    getCredits: async () => ({ credits: 60 }),
    uploadFile: async (_id: number, _bytes: Buffer, name: string) => { uploads++; return `https://images.test/${name}`; },
    pollSeedanceResult: async () => ({ url: 'https://result.test/native-480p.mp4' }),
    isPicsartPostSubmitAuthFailure: () => false,
  });
  vm.runInContext(ts.transpileModule(
    provider.slice(budgetStart, budgetEnd).replace('export const', 'const') +
    provider.slice(generateStart, generateEnd).replace('export async', 'async'),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
  ).outputText, context);
  await context.generateSeedance(seedance12Request({ ...input, images: Array(10).fill(image) }, 7));
  assert.equal(uploads, 10);
  assert.equal(body.params.duration, 12);
  assert.equal(body.params.resolution, '480p');
  assert.equal(body.params.content.filter((item: any) => item.role === 'reference_image').length, 10);
  context.getCredits = async () => ({ credits: 57 });
  const previousPosts = posts;
  await assert.rejects(() => context.generateSeedance(seedance12Request(input, 7)), /PICSART_INSUFFICIENT_CREDITS/);
  assert.equal(posts, previousPosts, 'Underfunded provider accounts must fail before upload or submit');
  assert.equal(uploads, 10);
}

async function main() {
  await contracts(); await billing(); await wizard(); await providerContract();
  console.log('Seedance 12s passed: 4499, ten references, both ratios, album/stale/duplicate guards, native 480p, full refund and no paid replay.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
