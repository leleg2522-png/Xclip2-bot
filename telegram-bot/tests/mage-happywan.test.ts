import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {
  MAGE_HAPPYWAN_45,
  generateMageHappyWan45,
  mageHappyWanConfig,
  mageHappyWanPrompt,
} from '../src/mage-happywan';
import { MageKeyError } from '../src/mage-seedance25';
import { createMageHappyWanBot } from '../src/mage-happywan-bot';
import { modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

async function providerContractTests() {
  assert.equal(MAGE_HAPPYWAN_45.model, 'happywan');
  assert.equal(MAGE_HAPPYWAN_45.duration, '45');
  assert.equal(MAGE_HAPPYWAN_45.resolution, '480p');
  assert.equal(MAGE_HAPPYWAN_45.maxImages, 10);
  assert.equal(MAGE_HAPPYWAN_45.maxPromptChars, 20_000);
  assert.deepEqual([...MAGE_HAPPYWAN_45.aspectRatios], ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9']);

  // Text-only config (0 images)
  const t2v = mageHappyWanConfig('buat dia terbang keren', '9:16', []);
  assert.deepEqual(t2v, {
    model_id: 'happywan',
    prompt: 'buat dia terbang keren',
    duration: '45',
    resolution: '480p',
    aspect_ratio: '9:16',
    audio: true,
    use_character_voices: false,
  });

  // Reference image config + @gambar alias translation to Mage's "Image N"
  const i2v = mageHappyWanConfig(
    '@gambar1 dan @2 berjalan di kota',
    '16:9',
    ['https://cdn3.mage.space/uploads/1.jpg', 'https://cdn3.mage.space/uploads/2.jpg'],
  );
  assert.equal(i2v.prompt, 'Image 1 dan Image 2 berjalan di kota');
  assert.equal(i2v.image, 'https://cdn3.mage.space/uploads/1.jpg');
  assert.deepEqual(i2v.additional_images, ['https://cdn3.mage.space/uploads/2.jpg']);

  // Out-of-range alias rejected
  assert.throws(() => mageHappyWanPrompt('@gambar3 terbang', 2), /melebihi/);
  assert.throws(() => mageHappyWanConfig('Prompt', '9:16', ['https://example.test/x.jpg']), /MAGE_MEDIA_URL_INVALID/);

  // Key rotation before submit on low_credit quote, then single submit + poll + download
  const marks: [string, string][] = [];
  let submits = 0;
  const poolKeys = [
    { id: 1, hash: 'h1', key: 'k1' },
    { id: 2, hash: 'h2', key: 'k2' },
  ];
  const result = await generateMageHappyWan45('terbang di awan', '21:9', [], {
    pool: {
      reserve: async (excluded = []) => poolKeys.find(k => !excluded.includes(k.hash)),
      mark: async (hash, status) => { marks.push([hash, status]); },
    },
    clientFor: key => ({
      check: async () => (key === 'k1' ? 500 : 5000),
      upload: async () => 'https://cdn3.mage.space/uploads/a.jpg',
      quote: async () => {
        if (key === 'k1') throw new MageKeyError('low_credit', true);
        return 3375;
      },
      submit: async (cfg) => {
        submits++;
        assert.equal(cfg.model_id, 'happywan');
        assert.equal(cfg.duration, '45');
        assert.equal(cfg.resolution, '480p');
        return '11111111-2222-3333-4444-555555555555';
      },
      progress: async () => ({ status: 'completed', url: 'https://cdn3.mage.space/out/hw45.mp4' }),
      download: async () => Buffer.from('mp4-bytes'),
    }),
    sleep: async () => {},
  });
  assert.equal(submits, 1);
  assert.equal(result.gems, 3375);
  assert.equal(result.bytes.toString(), 'mp4-bytes');
  assert(marks.some(([h, s]) => h === 'h1' && s === 'low_credit'));

  // Post-submit failure must NEVER rotate or resubmit
  let postSubmits = 0;
  await assert.rejects(() => generateMageHappyWan45('terbang', '9:16', [], {
    pool: {
      reserve: async (excluded = []) => poolKeys.find(k => !excluded.includes(k.hash)),
      mark: async () => {},
    },
    clientFor: () => ({
      check: async () => 5000,
      upload: async () => 'https://cdn3.mage.space/uploads/a.jpg',
      quote: async () => 3375,
      submit: async () => { postSubmits++; return '11111111-2222-3333-4444-555555555555'; },
      progress: async () => { throw new MageKeyError('invalid', true); },
      download: async () => Buffer.from('mp4'),
    }),
    sleep: async () => {},
  }));
  assert.equal(postSubmits, 1, 'Never resubmit after submit started');
}

async function botWizardTests() {
  let state: any = { mode: 'idle', dbUserId: 77 };
  const jobs: any[] = [];
  const replies: string[] = [];
  const bot = createMageHappyWanBot({
    getSession: () => state,
    setSession: (_userId, patch) => { state = { ...state, ...patch }; },
    available: () => true,
    price: () => 20_000,
    cooldownMs: () => 0,
    formatCooldown: () => '1 menit',
    download: async (id) => id === 'txt-1' ? Buffer.from('prompt txt mage 45s', 'utf8') : Buffer.from('img'),
    inspect: async () => {},
    run: async job => { jobs.push(job); },
    failed: () => { throw Error('unexpected'); },
  });
  const ctx = (message: any = {}, messageId = 1) => ({
    from: { id: 10 }, chat: { id: 20 }, message: { ...message, message_id: messageId },
    reply: async (text: string) => { replies.push(text); return { message_id: 88 }; },
    editMessageText: async (text: string) => { replies.push(text); },
  });

  await bot.callback(ctx(), 'mode_mage_happywan_45s');
  assert.equal(state.mode, 'mage_hw45_wait_ratio');
  assert.match(replies.at(-1)!, /HappyWAN 45s P2.*45 detik · 480p asli[\s\S]*Rp20\.000/);
  assert.doesNotMatch(replies.at(-1)!, /\bmage\b|mage\.space/i, 'Customer-facing copy must not expose provider name');

  await bot.callback(ctx(), 'mage_hw45_ratio_16_9');
  assert.equal(state.mode, 'mage_hw45_wait_image');
  await bot.message(ctx({ photo: [{ file_id: 'img-1', file_size: 100 }] }, 11));
  await bot.message(ctx({
    document: { file_id: 'txt-1', file_name: 'story.txt', mime_type: 'text/plain', file_size: 19 },
  }, 12));
  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0], {
    userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 88,
    prompt: 'prompt txt mage 45s', aspectRatio: '16:9', imageFileIds: ['img-1'],
  });
  assert.equal(modelControlKeyForCallback('mode_mage_happywan_45s'), 'video_mage_happywan_45s');
  assert.equal(videoFamilyForCallback('mode_mage_happywan_45s'), 'wan');
}

async function runnerTests() {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'runMageHappyWan45');
  assert(declaration, 'runMageHappyWan45 exists');

  for (const failure of [undefined, 'provider', 'delivery'] as const) {
    const calls = { charges: [] as number[], refunds: [] as number[], upscales: 0, releases: 0, successes: 0 };
    const context = vm.createContext({
      Buffer,
      MAGE_HAPPYWAN_45,
      MageHappyWanClient: class {},
      mageKeyPool: {},
      MODEL_PRICES: { mage_happywan_45s: 20_000 },
      beginCharge: async (_id: number, price: number) => { calls.charges.push(price); return { ok: true }; },
      chargeFailMsg: () => 'saldo kurang',
      bot: { telegram: { editMessageText: async () => {}, deleteMessage: async () => {}, sendMessage: async () => {} } },
      downloadMageP2Image: async () => Buffer.from('img'),
      inspectSmlP4Image: async () => {},
      detectMime: () => ({ mime: 'image/jpeg', ext: 'jpg' }),
      generateMageHappyWan45: async () => {
        if (failure === 'provider') throw Error('MAGE_GENERATION_FAILED');
        return { bytes: Buffer.from('video-480p'), url: 'https://cdn3.mage.space/v.mp4', requestId: 'r1', gems: 3375 };
      },
      publishMedia: async () => 'https://bot.example/dl/token123',
      removePublishedMedia: async () => {},
      upscaleGeneratedVideo: async () => { calls.upscales++; throw Error('MUST_NOT_UPSCALE'); },
      sendResult: async (_chatId: number, url: string, caption: string) => {
        assert.equal(url, 'https://bot.example/dl/token123');
        assert.match(caption, /HappyWAN 45s P2.*45 detik · 480p · Rp20\.000/);
        assert.doesNotMatch(caption, /\bmage\b|mage\.space/i);
        return failure !== 'delivery';
      },
      formatRupiah: (value: number) => `Rp${value.toLocaleString('id-ID')}`,
      markGenSuccess: () => { calls.successes++; },
      incrementKlingUsage: async () => {},
      addSaldo: async (_id: number, price: number) => { calls.refunds.push(price); },
      releaseGenerating: () => { calls.releases++; },
      notifyGenerationFailure: async () => {},
      describeError: (error: any) => String(error?.message ?? error),
      console: { error() {} },
    });
    vm.runInContext(ts.transpile(declaration.getText(ast), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    }), context);
    await context.runMageHappyWan45({
      userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 88,
      prompt: 'buat dia terbang', aspectRatio: '9:16', imageFileIds: ['img-1'],
    });
    assert.deepEqual(calls.charges, [20_000]);
    assert.equal(calls.upscales, 0);
    assert.deepEqual(calls.refunds, failure ? [20_000] : []);
    assert.equal(calls.successes, failure ? 0 : 1);
    assert.equal(calls.releases, 1);
  }
}

async function main() {
  await providerContractTests();
  await botWizardTests();
  await runnerTests();
  console.log('HappyWAN 45s P2 (Mage.space): T2V & 1-10 images, .txt prompt, 6 ratios, pre-submit rotation, native 480p delivery, Rp20.000 charge/refund passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
