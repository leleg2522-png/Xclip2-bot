import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {
  HAPPYWAN_EDAN_45,
  generateHappyWanEdan45,
  happyWanEdan45Request,
  validateHappyWan45Prompt,
} from '../src/happywan-edan-45';
import { createHappyWan45Bot } from '../src/happywan-edan-45-bot';
import { modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

const imageAsset = {
  type: 'image',
  url: 'https://edanbot.digital/uploads/reference.jpg',
  name: 'reference.jpg',
  size: 5,
};

async function providerContractTests() {
  assert.equal(HAPPYWAN_EDAN_45.model, 'happy-wan-480p');
  assert.equal(HAPPYWAN_EDAN_45.duration, 45);
  assert.equal(HAPPYWAN_EDAN_45.resolution, '480p');
  assert.equal(HAPPYWAN_EDAN_45.maxImages, 10);
  assert.equal(HAPPYWAN_EDAN_45.maxPromptChars, 25_000);
  assert.deepEqual([...HAPPYWAN_EDAN_45.aspectRatios], ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9']);

  // Text-only request (0 images)
  const t2v = happyWanEdan45Request('buat dia terbang keren', '9:16', []);
  assert.equal(t2v.model, 'happy-wan-480p');
  assert.match(t2v.request_id, /^[\da-f-]{36}-0$/i);
  assert.deepEqual(t2v.fields, {
    prompt: 'buat dia terbang keren',
    aspect_ratio: '9:16',
    duration: 45,
    resolution: '480p',
    reference_images: [],
  });

  // 10-image request
  const imageAssets = Array.from({ length: 10 }, (_, index) => ({
    ...imageAsset,
    url: `https://edanbot.digital/uploads/reference-${index + 1}.jpg`,
  }));
  const body = happyWanEdan45Request('terbang @gambar1 dan @gambar2', '16:9', imageAssets);
  assert.deepEqual(body.fields.reference_images, imageAssets.map(a => a.url));
  assert.equal(body.fields.aspect_ratio, '16:9');
  assert.equal(body.fields.duration, 45);

  // Validation guards
  assert.throws(() => validateHappyWan45Prompt('   '), /kosong/);
  assert.throws(() => validateHappyWan45Prompt('a'.repeat(25_001)), /terlalu panjang/);
  assert.throws(() => happyWanEdan45Request('Prompt', '9:16', [
    ...imageAssets, { ...imageAsset, url: 'https://edanbot.digital/uploads/reference-11.jpg' },
  ]), /INVALID_REFERENCES/);
  assert.throws(() => happyWanEdan45Request('Prompt', '9:16', [imageAsset, imageAsset]), /INVALID_REFERENCES/);
  assert.throws(() => happyWanEdan45Request('Prompt', '9:16', [
    { ...imageAsset, url: 'https://example.test/image.jpg' },
  ]), /INVALID_REFERENCES/);
  assert.throws(() => happyWanEdan45Request('Prompt', '2:3' as any, []), /INVALID_RATIO/);

  // Text-only generation skips upload
  const t2vCalls: string[] = [];
  const t2vResult = await generateHappyWanEdan45('terbang di langit', '21:9', [], {
    cookies: async () => [{ id: 1, cookie: 'session=test' }],
    markDead: async () => { t2vCalls.push('dead'); },
    upload: async () => { t2vCalls.push('upload'); return imageAsset; },
    submit: async (_cookie, req) => {
      t2vCalls.push('submit');
      assert.equal(req.model, 'happy-wan-480p');
      assert.equal(req.fields.aspect_ratio, '21:9');
      assert.deepEqual(req.fields.reference_images, []);
      return 'job_t2v';
    },
    poll: async (_cookie, id) => {
      t2vCalls.push('poll');
      assert.equal(id, 'job_t2v');
      return 'https://static.freebeat.ai/t2v-45s.mp4';
    },
  });
  assert.deepEqual(t2vCalls, ['submit', 'poll']);
  assert.equal(t2vResult.url, 'https://static.freebeat.ai/t2v-45s.mp4');

  // Accepted job must NEVER be resubmitted on post-submit auth loss
  let submissions = 0, deadCookies = 0;
  await assert.rejects(() => generateHappyWanEdan45('terbang', '9:16', [
    { buffer: Buffer.from('img'), name: 'reference.jpg', mime: 'image/jpeg' },
  ], {
    cookies: async () => [{ id: 1, cookie: 'session=1' }, { id: 2, cookie: 'session=2' }],
    markDead: async () => { deadCookies++; },
    upload: async () => imageAsset,
    submit: async () => { submissions++; return 'accepted_hw45'; },
    poll: async () => { const err: any = Error('unauth'); err.response = { status: 401 }; throw err; },
  }), /ACCEPTED_JOB_FAILED/);
  assert.deepEqual({ submissions, deadCookies }, { submissions: 1, deadCookies: 1 });
}

async function botWizardTests() {
  let state: any = { mode: 'idle', dbUserId: 77 };
  const jobs: any[] = [];
  const replies: string[] = [];
  let available = true;
  let downloaded = 0;
  const bot = createHappyWan45Bot({
    getSession: () => state,
    setSession: (_userId, patch) => {
      state = { ...state, ...patch };
      if (patch.mode === 'idle') {
        state.generationDraft = false;
        state.generationDraftKind = undefined;
      }
    },
    available: () => available,
    price: () => 15_000,
    cooldownMs: () => 0,
    formatCooldown: () => '1 menit',
    download: async (id) => {
      downloaded++;
      if (id === 'txt-1') return Buffer.from('prompt dari file txt 45 detik', 'utf8');
      return Buffer.from('image');
    },
    inspect: async () => {},
    run: async job => { jobs.push(job); },
    failed: () => { throw Error('unexpected background failure'); },
  });
  const ctx = (message: any = {}, messageId = 1) => ({
    from: { id: 10 }, chat: { id: 20 }, message: { ...message, message_id: messageId },
    reply: async (text: string) => { replies.push(text); return { message_id: 55 }; },
    editMessageText: async (text: string) => { replies.push(text); },
  });

  // Flow 1: Text-only (0 images) + 9:16
  await bot.callback(ctx(), 'mode_happywan_45s');
  assert.equal(state.mode, 'happywan_45s_wait_ratio');
  assert.match(replies.at(-1)!, /45 detik · 480p asli[\s\S]*Rp15\.000/);
  assert.doesNotMatch(replies.at(-1)!, /edanbot/i, 'Customer-facing copy stays model-led');

  await bot.callback(ctx(), 'happywan_45s_ratio_9_16');
  assert.equal(state.mode, 'happywan_45s_wait_image');
  assert.equal(state.happyWan45Draft.aspectRatio, '9:16');

  await bot.message(ctx({ text: 'buat dia terbang keren' }, 10));
  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0], {
    userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
    prompt: 'buat dia terbang keren', aspectRatio: '9:16', imageFileIds: [],
  });
  assert.equal(state.mode, 'idle');

  // Flow 2: 2 images + .txt prompt + 16:9
  await bot.callback(ctx(), 'mode_happywan_45s');
  await bot.callback(ctx(), 'happywan_45s_ratio_16_9');
  await Promise.all([
    bot.message(ctx({ photo: [{ file_id: 'img-2', file_size: 100 }] }, 22)),
    bot.message(ctx({ photo: [{ file_id: 'img-1', file_size: 100 }] }, 21)),
  ]);
  await bot.message(ctx({
    document: { file_id: 'txt-1', file_name: 'story.txt', mime_type: 'text/plain', file_size: 29 },
  }, 23));
  assert.equal(jobs.length, 2);
  assert.deepEqual(jobs[1], {
    userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
    prompt: 'prompt dari file txt 45 detik', aspectRatio: '16:9', imageFileIds: ['img-1', 'img-2'],
  });
  assert.equal(downloaded, 3);

  // Unavailable guard
  available = false;
  await bot.callback(ctx(), 'mode_happywan_45s');
  assert.equal(state.mode, 'idle');
  assert.equal(modelControlKeyForCallback('mode_happywan_45s'), 'video_happywan_45s');
  assert.equal(videoFamilyForCallback('mode_happywan_45s'), 'wan');
}

async function runnerTests() {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'runHappyWanEdan45');
  assert(declaration, 'runHappyWanEdan45 exists');

  for (const failure of [undefined, 'provider', 'delivery'] as const) {
    const calls = {
      charges: [] as number[], refunds: [] as number[], deliveries: [] as any[],
      usage: 0, successes: 0, releases: 0, failureNotices: 0, upscales: 0,
    };
    const context = vm.createContext({
      Buffer,
      HAPPYWAN_EDAN_45,
      MODEL_PRICES: { happywan_45s: 15_000 },
      beginCharge: async (_id: number, price: number) => { calls.charges.push(price); return { ok: true }; },
      chargeFailMsg: () => 'not enough saldo',
      bot: { telegram: { editMessageText: async () => {}, deleteMessage: async () => {}, sendMessage: async () => {} } },
      downloadMageP2Image: async () => Buffer.from('image'),
      inspectSmlP4Image: async () => {},
      detectMime: () => ({ mime: 'image/jpeg', ext: 'jpg' }),
      generateHappyWanEdan45: async (prompt: string, ratio: string, images: any[], deps: any) => {
        assert.equal(prompt, 'buat dia terbang keren');
        assert.equal(ratio, '9:16');
        assert.equal(images.length, 2);
        const assets = [];
        for (const img of images) assets.push(await deps.upload('session=fixture', img));
        const jobId = await deps.submit('session=fixture', {
          model: 'happy-wan-480p',
          request_id: 'req-0',
          fields: { prompt, aspect_ratio: ratio, duration: 45, resolution: '480p', reference_images: assets.map(a => a.url) },
        });
        const url = await deps.poll('session=fixture', jobId);
        if (failure === 'provider') throw Error('EDANBOT_JOB_FAILED');
        return { url, jobId };
      },
      upscaleGeneratedVideo: async () => { calls.upscales++; throw Error('MUST_NOT_UPSCALE'); },
      getAvailableEdanbotCookies: async () => [{ id: 1, cookie: 'session=fixture' }],
      markEdanbotCookieDead: async () => {},
      uploadToEdanbot: async (_cookie: string, _buf: Buffer, name: string) => ({
        ...imageAsset, url: `https://edanbot.digital/uploads/${name}`, type: 'image',
      }),
      edanbotHttp: { post: async () => ({ data: { ok: true, job_id: 'job_45s' } }) },
      pollEdanbotJob: async (_cookie: string, jobId: string, timeoutMs: number) => {
        assert.equal(jobId, 'job_45s');
        assert.equal(timeoutMs, HAPPYWAN_EDAN_45.pollTimeoutMs);
        return 'https://static.freebeat.ai/native-480p-45s.mp4';
      },
      sendResult: async (...args: any[]) => {
        calls.deliveries.push(args);
        assert.equal(args[1], 'https://static.freebeat.ai/native-480p-45s.mp4');
        assert.match(args[2], /45 detik · 480p · Rp15\.000/);
        assert.doesNotMatch(args[2], /edanbot/i);
        return failure !== 'delivery';
      },
      formatRupiah: (value: number) => `Rp${value.toLocaleString('id-ID')}`,
      markGenSuccess: () => { calls.successes++; },
      incrementKlingUsage: async () => { calls.usage++; },
      addSaldo: async (_id: number, price: number) => { calls.refunds.push(price); },
      releaseGenerating: () => { calls.releases++; },
      notifyGenerationFailure: async () => { calls.failureNotices++; },
      describeError: (error: any) => String(error?.message ?? error),
      console: { error() {} },
    });
    vm.runInContext(ts.transpile(declaration.getText(ast), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    }), context);
    await context.runHappyWanEdan45({
      userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
      prompt: 'buat dia terbang keren', aspectRatio: '9:16', imageFileIds: ['img-1', 'img-2'],
    });

    assert.deepEqual(calls.charges, [15_000]);
    assert.equal(calls.upscales, 0, 'HappyWAN 45s delivers native 480p with no Renderful upscale');
    assert.deepEqual(calls.refunds, failure ? [15_000] : []);
    assert.equal(calls.successes, failure ? 0 : 1);
    assert.equal(calls.usage, failure ? 0 : 1);
    assert.equal(calls.releases, 1);
    assert.equal(calls.failureNotices, failure ? 1 : 0);
  }
}

async function main() {
  await providerContractTests();
  await botWizardTests();
  await runnerTests();
  console.log('HappyWAN 45s: T2V & 1-10 images, .txt prompt, 6 ratios, native 480p delivery, Rp15.000 charge/refund, and menu controls passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
