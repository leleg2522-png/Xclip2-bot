import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {
  HAPPYWAN_ALRIZ,
  generateHappyWanAlriz,
  happyWanAlrizRequest,
  validateHappyWan45Prompt,
} from '../src/happywan-edan-45';
import { createHappyWan45Bot } from '../src/happywan-edan-45-bot';
import { modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

const image = { buffer: Buffer.from('image'), name: 'reference.jpg', mime: 'image/jpeg' };

async function providerContractTests() {
  assert.equal(HAPPYWAN_ALRIZ.model, 'happy-wan');
  assert.equal(HAPPYWAN_ALRIZ.duration, 43);
  assert.equal(HAPPYWAN_ALRIZ.resolution, 480);
  assert.equal(HAPPYWAN_ALRIZ.maxImages, 1);
  assert.equal(HAPPYWAN_ALRIZ.maxPromptChars, 25_000);
  assert.deepEqual([...HAPPYWAN_ALRIZ.aspectRatios], ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9']);

  const t2v = happyWanAlrizRequest('buat dia terbang keren', '9:16');
  assert.deepEqual(t2v, {
    model: 'happy-wan', op: 't2v', prompt: 'buat dia terbang keren',
    duration: 43, resolution: 480, audio: true, aspect_ratio: '9:16',
  });
  const i2v = happyWanAlrizRequest('terbang @gambar1', '16:9', 'https://media.example.test/reference.jpg');
  assert.deepEqual(i2v, {
    model: 'happy-wan', op: 'i2v', prompt: 'terbang @gambar1',
    image_url: 'https://media.example.test/reference.jpg',
    duration: 43, resolution: 480, audio: true, aspect_ratio: '16:9',
  });

  // Validation guards
  assert.throws(() => validateHappyWan45Prompt('   '), /kosong/);
  assert.throws(() => validateHappyWan45Prompt('a'.repeat(25_001)), /terlalu panjang/);
  assert.throws(() => happyWanAlrizRequest('Prompt', '9:16', 'http://example.test/image.jpg'), /INVALID_IMAGE_URL/);
  assert.throws(() => happyWanAlrizRequest('Prompt', '2:3' as any), /INVALID_RATIO/);
  await assert.rejects(
    generateHappyWanAlriz('Prompt', '9:16', [image, image], {
      pool: { next: async () => null, disable: async () => false },
      publish: async () => 'https://media.example.test/image.jpg',
    }),
    /INVALID_REFERENCES/,
  );

  // A successful I2V call publishes the one image and submits exactly once.
  const events: string[] = [];
  let posts = 0;
  const result = await generateHappyWanAlriz('terbang di langit', '21:9', [image], {
    pool: {
      next: async () => ({ id: 1, apiKey: 'fixture-key' }),
      disable: async () => { events.push('disable'); return true; },
    },
    publish: async bytes => {
      events.push('publish');
      assert.deepEqual(bytes, image.buffer);
      return 'https://media.example.test/reference.jpg';
    },
    status: async text => { events.push(text.includes('mengirim') ? 'submit-status' : 'poll-status'); },
    wait: async () => {},
    maxPolls: 1,
    http: {
      post: async (url, body, config) => {
        posts++;
        assert.equal(url, 'https://alrizmotion.my.id/api/jobs');
        assert.equal(config.headers['X-API-Key'], 'fixture-key');
        assert.equal(body.model, 'happy-wan');
        assert.equal(body.op, 'i2v');
        assert.equal(body.image_url, 'https://media.example.test/reference.jpg');
        return { status: 202, data: { job_id: 'happywan_job_1' } };
      },
      get: async url => {
        assert.equal(url, 'https://alrizmotion.my.id/api/jobs/happywan_job_1');
        return { status: 200, data: { status: 'DONE', result_url: 'https://cdn.example.test/output.mp4' } };
      },
    },
  });
  assert.equal(result.url, 'https://cdn.example.test/output.mp4');
  assert.equal(result.jobId, 'happywan_job_1');
  assert.equal(posts, 1);
  assert.deepEqual(events, ['publish', 'submit-status', 'poll-status']);

  // Ambiguous POSTs are never retried with another pool key.
  let ambiguousPosts = 0;
  let nextKeyCalls = 0;
  await assert.rejects(() => generateHappyWanAlriz('teks', '9:16', [], {
    pool: {
      next: async () => { nextKeyCalls++; return { id: nextKeyCalls, apiKey: 'fixture-key' }; },
      disable: async () => true,
    },
    publish: async () => { throw Error('not used'); },
    http: {
      post: async () => { ambiguousPosts++; throw Error('network timeout'); },
      get: async () => { throw Error('not used'); },
    },
    maxPolls: 1,
  }), /AMBIGUOUS_NO_REPLAY/);
  assert.deepEqual({ ambiguousPosts, nextKeyCalls }, { ambiguousPosts: 1, nextKeyCalls: 1 });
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
      if (id === 'txt-1') return Buffer.from('prompt dari file txt 43 detik', 'utf8');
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
  assert.match(replies.at(-1)!, /43 detik · 480p[\s\S]*Rp15\.000/);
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

  // Flow 2: one image + .txt prompt + 16:9; a second image is rejected.
  await bot.callback(ctx(), 'mode_happywan_45s');
  await bot.callback(ctx(), 'happywan_45s_ratio_16_9');
  await bot.message(ctx({ photo: [{ file_id: 'img-1', file_size: 100 }] }, 21));
  await bot.message(ctx({ photo: [{ file_id: 'img-2', file_size: 100 }] }, 22));
  assert.match(replies.at(-1)!, /Maksimal 1 gambar/);
  await bot.message(ctx({
    document: { file_id: 'txt-1', file_name: 'story.txt', mime_type: 'text/plain', file_size: 29 },
  }, 23));
  assert.equal(jobs.length, 2);
  assert.deepEqual(jobs[1], {
    userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
    prompt: 'prompt dari file txt 43 detik', aspectRatio: '16:9', imageFileIds: ['img-1'],
  });
  assert.equal(downloaded, 2);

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
    ts.isFunctionDeclaration(node) && node.name?.text === 'runHappyWanAlriz');
  assert(declaration, 'runHappyWanAlriz exists');

  for (const failure of [undefined, 'provider', 'delivery'] as const) {
    const calls = {
      charges: [] as number[], refunds: [] as number[], deliveries: [] as any[],
      usage: 0, successes: 0, releases: 0, failureNotices: 0, upscales: 0,
    };
    const context = vm.createContext({
      Buffer,
      HAPPYWAN_ALRIZ,
      MODEL_PRICES: { happywan_45s: 15_000 },
      beginCharge: async (_id: number, price: number) => { calls.charges.push(price); return { ok: true }; },
      chargeFailMsg: () => 'not enough saldo',
      bot: { telegram: { editMessageText: async () => {}, deleteMessage: async () => {}, sendMessage: async () => {} } },
      downloadMageP2Image: async () => Buffer.from('image'),
      inspectSmlP4Image: async () => {},
      detectMime: () => ({ mime: 'image/jpeg', ext: 'jpg' }),
      alrizKeyPool: { stats: async () => ({ available: 1, dead: 0 }) },
      generateHappyWanAlriz: async (prompt: string, ratio: string, images: any[], deps: any) => {
        assert.equal(prompt, 'buat dia terbang keren');
        assert.equal(ratio, '9:16');
        assert.equal(images.length, 1);
        assert.equal(deps.pool, context.alrizKeyPool);
        await deps.publish(images[0].buffer);
        if (failure === 'provider') throw Error('ALRIZ_JOB_FAILED');
        return { url: 'https://cdn.alrizmotion.my.id/output.mp4', jobId: 'happywan_job_1' };
      },
      upscaleGeneratedVideo: async () => { calls.upscales++; throw Error('MUST_NOT_UPSCALE'); },
      publishMedia: async (buf: Buffer, isVideo: boolean) => {
        assert.deepEqual(buf, Buffer.from('image'));
        assert.equal(isVideo, false);
        return 'https://media.example.test/reference.jpg';
      },
      sendResult: async (...args: any[]) => {
        calls.deliveries.push(args);
        assert.equal(args[1], 'https://cdn.alrizmotion.my.id/output.mp4');
        assert.match(args[2], /43 detik · 480p · Rp15\.000/);
        assert.doesNotMatch(args[2], /alriz|edanbot/i);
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
    await context.runHappyWanAlriz({
      userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
      prompt: 'buat dia terbang keren', aspectRatio: '9:16', imageFileIds: ['img-1'],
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
  console.log('Alriz HappyWAN: T2V/I2V, one-image limit, .txt prompt, 6 ratios, native 480p delivery, no replay, Rp15.000 charge/refund, and menu controls passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
