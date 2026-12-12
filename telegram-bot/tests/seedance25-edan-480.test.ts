import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {
  SEEDANCE25_EDAN_480,
  generateSeedance25Edan480,
  seedance25Edan480Request,
} from '../src/seedance25-edan-480';
import { createSeedance25Edan480Bot } from '../src/seedance25-edan-480-bot';
import { modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

const imageAsset = {
  type: 'image',
  url: 'https://edanbot.digital/uploads/reference.png',
  name: 'reference.png',
  size: 5,
};

async function providerContractTests() {
  assert.equal(SEEDANCE25_EDAN_480.model, 'seedance-2.5-480p');
  assert.equal(SEEDANCE25_EDAN_480.duration, 30);
  assert.equal(SEEDANCE25_EDAN_480.resolution, '480p');
  assert.equal(SEEDANCE25_EDAN_480.aspectRatio, '16:9');
  assert.equal(SEEDANCE25_EDAN_480.maxImages, 10);

  const imageAssets = Array.from({ length: 10 }, (_, index) => ({
    ...imageAsset,
    url: `https://edanbot.digital/uploads/reference-${index + 1}.png`,
  }));
  const body = seedance25Edan480Request('A person walks forward.', imageAssets);
  assert.equal(body.model, 'seedance-2.5-480p');
  assert.match(body.request_id, /^[\da-f-]{36}$/i);
  assert.deepEqual(body.fields, {
    prompt: 'A person walks forward.',
    aspect_ratio: '16:9',
    duration: 30,
    resolution: '480p',
    reference_images: imageAssets.map(asset => asset.url),
  });
  assert.throws(() => seedance25Edan480Request('Prompt', [
    ...imageAssets, { ...imageAsset, url: 'https://edanbot.digital/uploads/reference-11.png' },
  ]), /INVALID_REFERENCES/);
  assert.throws(() => seedance25Edan480Request('Prompt', [imageAsset, imageAsset]), /INVALID_REFERENCES/);
  assert.throws(() => seedance25Edan480Request('Prompt', [
    { ...imageAsset, url: 'https://example.test/image.png' },
  ]), /INVALID_REFERENCES/);

  const calls: string[] = [];
  const result = await generateSeedance25Edan480('A person walks forward.', imageAssets.map((_, index) => ({
    buffer: Buffer.from(`image-${index + 1}`), name: `reference-${index + 1}.png`, mime: 'image/png',
  })), {
    cookies: async () => [{ id: 7, cookie: 'session=hidden-test-value' }],
    markDead: async () => { calls.push('dead'); },
    upload: async (_cookie, image) => {
      calls.push('upload');
      return { ...imageAsset, url: `https://edanbot.digital/uploads/${image.name}` };
    },
    submit: async (_cookie, request) => {
      calls.push('submit');
      assert.equal(request.model, 'seedance-2.5-480p');
      assert.deepEqual(request.fields.reference_images, imageAssets.map((_, index) => `https://edanbot.digital/uploads/reference-${index + 1}.png`));
      return 'accepted_job';
    },
    poll: async (_cookie, id) => {
      calls.push('poll');
      assert.equal(id, 'accepted_job');
      return 'https://static.freebeat.ai/result.mp4';
    },
  });
  assert.deepEqual(calls, [...Array(10).fill('upload'), 'submit', 'poll']);
  assert.equal(result.jobId, 'accepted_job');
  assert.equal(result.url, 'https://static.freebeat.ai/result.mp4');

  let submissions = 0, deadCookies = 0, cookieLoads = 0;
  await assert.rejects(() => generateSeedance25Edan480('A person walks forward.', [
    { buffer: Buffer.from('image'), name: 'reference.png', mime: 'image/png' },
  ], {
    cookies: async () => { cookieLoads++; return [{ id: 1, cookie: 'session=first' }, { id: 2, cookie: 'session=second' }]; },
    markDead: async () => { deadCookies++; },
    upload: async () => imageAsset,
    submit: async () => { submissions++; return 'accepted_job'; },
    poll: async () => { const error: any = Error('unauthorized after submit'); error.response = { status: 401 }; throw error; },
  }), /ACCEPTED_JOB_FAILED/);
  assert.deepEqual({ submissions, deadCookies, cookieLoads }, { submissions: 1, deadCookies: 1, cookieLoads: 1 },
    'An accepted job must not be resubmitted through another cookie');
}

async function botWizardTests() {
  let state: any = { mode: 'idle', dbUserId: 77, generationDraft: true, generationDraftKind: 'seedance25_edan_480' };
  const jobs: any[] = [];
  const replies: string[] = [];
  let available = true;
  let downloaded = 0;
  const expectedFileIds = Array.from({ length: 10 }, (_, index) => `image-${index + 1}`);
  const bot = createSeedance25Edan480Bot({
    getSession: () => state,
    setSession: (_userId, patch) => {
      state = { ...state, ...patch };
      if (patch.mode === 'idle') {
        state.generationDraft = false;
        state.generationDraftKind = undefined;
      }
    },
    available: () => available,
    price: () => 10_000,
    cooldownMs: () => 0,
    formatCooldown: () => '1 menit',
    download: async (id, maxBytes) => {
      assert(expectedFileIds.includes(id));
      assert.equal(maxBytes, 19 * 1024 * 1024);
      downloaded++;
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

  await bot.callback(ctx(), 'mode_seedance25_edan_480');
  assert.equal(state.mode, 'seedance25_edan_480_wait_image');
  assert.match(replies.join(' '), /30 detik · hasil 1080p[\s\S]*Rp10\.000/);
  await bot.message(ctx({ document: { file_id: 'doc', mime_type: 'application/pdf', file_size: 10 } }));
  assert.equal(downloaded, 0);
  const albumOrder = ['image-2', 'image-1', ...expectedFileIds.slice(2)];
  await Promise.all(albumOrder.map(fileId => bot.message(ctx({
      photo: [{ file_id: fileId, file_size: 5 }],
      media_group_id: 'album-1',
    }, 100 + Number(fileId.slice(6))))));
  assert.equal(downloaded, 10);
  assert.equal(state.mode, 'seedance25_edan_480_wait_image');
  await bot.message(ctx({ photo: [{ file_id: 'image-11', file_size: 5 }], media_group_id: 'album-1' }, 111));
  assert.equal(downloaded, 10, 'the eleventh image is rejected before download');
  assert(replies.some(reply => /Maksimal 10 gambar/.test(reply)));
  await Promise.all([
    bot.message(ctx({ text: 'A person walks forward.' }, 200)),
    bot.message(ctx({ text: 'Duplicate prompt should not start a second job.' }, 201)),
  ]);
  assert.equal(jobs.length, 1);
  assert.deepEqual(jobs[0], {
    userId: 10,
    dbUserId: 77,
    chatId: 20,
    statusMsgId: 55,
    prompt: 'A person walks forward.',
    imageFileIds: expectedFileIds,
  });
  assert.equal(state.mode, 'idle');
  assert.equal(state.generationDraft, false);

  available = false;
  state = { mode: 'idle', dbUserId: 77, generationDraft: true, generationDraftKind: 'seedance25_edan_480' };
  await bot.callback(ctx(), 'mode_seedance25_edan_480');
  assert.equal(state.mode, 'idle');
  assert.equal(state.generationDraft, false);
  assert.equal(modelControlKeyForCallback('mode_seedance25_edan_480'), 'video_seedance25_edan_480');
  assert.equal(videoFamilyForCallback('mode_seedance25_edan_480'), 'seedance');
}

async function runnerTests() {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25Edan480');
  assert(declaration, 'runSeedance25Edan480 exists');

  for (const failure of [undefined, 'provider', 'upscale', 'upscale-throw'] as const) {
    const expectedFileIds = Array.from({ length: 10 }, (_, index) => `image-${index + 1}`);
    const downloadedFileIds: string[] = [];
    const calls = {
      charges: [] as number[], refunds: [] as number[], submits: 0, deliveries: [] as any[],
      usage: 0, successes: 0, releases: 0, failureNotices: 0, upscales: 0, order: [] as string[],
    };
    const context = vm.createContext({
      Buffer,
      SEEDANCE25_EDAN_480,
      MODEL_PRICES: { seedance25_edan_480: 10_000 },
      EDANBOT_JOB_TIMEOUT_MS: 600_000,
      beginCharge: async (_id: number, price: number) => { calls.charges.push(price); return { ok: true }; },
      chargeFailMsg: () => 'not enough saldo',
      bot: { telegram: {
        editMessageText: async () => {},
        deleteMessage: async () => {},
        sendMessage: async () => {},
      } },
      downloadMageP2Image: async (fileId: string) => {
        downloadedFileIds.push(fileId);
        return Buffer.from('image');
      },
      inspectSmlP4Image: async () => {},
      detectMime: () => ({ mime: 'image/png', ext: 'png' }),
      generateSeedance25Edan480: async (prompt: string, images: any[], deps: any) => {
        calls.order.push('provider');
        assert.equal(prompt, 'A person walks forward.');
        assert.equal(images.length, 10);
        assert(images.every(image => image.mime === 'image/png'));
        const assets = [];
        for (const image of images) assets.push(await deps.upload('session=fixture', image));
        const jobId = await deps.submit('session=fixture', {
          model: 'seedance-2.5-480p',
          request_id: 'fixture-request-id',
          fields: {
            prompt, aspect_ratio: '16:9', duration: 30, resolution: '480p',
            reference_images: assets.map(asset => asset.url),
          },
        });
        calls.submits++;
        assert.equal(jobId, 'accepted_job');
        const url = await deps.poll('session=fixture', jobId);
        if (failure === 'provider') throw Error('EDANBOT_JOB_FAILED');
        return { url, jobId };
      },
      upscaleGeneratedVideo: async (url: string, userId: number, chatId: number, statusMsgId: number, statusText: string) => {
        calls.order.push('upscale');
        calls.upscales++;
        assert.equal(url, 'https://static.freebeat.ai/result.mp4');
        assert.deepEqual([userId, chatId, statusMsgId], [10, 20, 55]);
        assert.match(statusText, /1080p/);
        if (failure === 'upscale') return { url, upscaled: false };
        if (failure === 'upscale-throw') throw Error('RENDERFUL_UPSCALE_FAILED');
        return { url: 'https://example.test/finished-1080.mp4', upscaled: true };
      },
      getAvailableEdanbotCookies: async () => [{ id: 1, cookie: 'session=fixture' }],
      markEdanbotCookieDead: async () => {},
      uploadToEdanbot: async (_cookie: string, _buffer: Buffer, name: string) => ({
        ...imageAsset, url: `https://edanbot.digital/uploads/${name}`, type: 'image',
      }),
      edanbotHttp: { post: async (url: string, body: any, config: any) => {
        assert.equal(url, 'https://edanbot.digital/api/generate');
        assert.equal(body.model, 'seedance-2.5-480p');
        assert.equal(body.fields.duration, 30);
        assert.equal(body.fields.resolution, '480p');
        assert.deepEqual(body.fields.reference_images, expectedFileIds.map((_, index) =>
          `https://edanbot.digital/uploads/reference-${index + 1}.png`));
        assert.equal(config.headers.origin, 'https://edanbot.digital');
        return { data: { ok: true, job_id: 'accepted_job' } };
      } },
      pollEdanbotJob: async (_cookie: string, jobId: string) => {
        assert.equal(jobId, 'accepted_job');
        return 'https://static.freebeat.ai/result.mp4';
      },
      sendResult: async (...args: any[]) => {
        calls.order.push('deliver');
        calls.deliveries.push(args);
        assert.equal(args[1], 'https://example.test/finished-1080.mp4');
        assert.match(args[2], /1080p/);
        return true;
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
    await context.runSeedance25Edan480({
      userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
      prompt: 'A person walks forward.', imageFileIds: expectedFileIds,
    });

    assert.deepEqual(downloadedFileIds, expectedFileIds);
    assert.deepEqual(calls.charges, [10_000]);
    assert.equal(calls.submits, 1);
    assert.equal(calls.upscales, failure === 'provider' ? 0 : 1);
    assert.deepEqual(calls.order, failure === undefined
      ? ['provider', 'upscale', 'deliver']
      : failure === 'provider' ? ['provider'] : ['provider', 'upscale']);
    assert.equal(calls.deliveries.length, failure ? 0 : 1);
    assert.deepEqual(calls.refunds, failure ? [10_000] : []);
    assert.equal(calls.successes, failure ? 0 : 1);
    assert.equal(calls.usage, failure ? 0 : 1);
    assert.equal(calls.releases, 1);
    assert.equal(calls.failureNotices, failure ? 1 : 0);
  }

  const p3 = { charges: [] as number[], captions: [] as string[], failures: [] as string[] };
  const p3Context = vm.createContext({
    Buffer,
    SEEDANCE25_EDAN_480,
    MODEL_PRICES: { seedance25_edan_480: 10_000 },
    EDANBOT_JOB_TIMEOUT_MS: 600_000,
    beginCharge: async (_id: number, price: number) => { p3.charges.push(price); return { ok: true }; },
    chargeFailMsg: () => 'not enough saldo',
    bot: { telegram: {
      editMessageText: async () => {},
      deleteMessage: async () => {},
      sendMessage: async () => {},
    } },
    downloadMageP2Image: async () => Buffer.from('image'),
    inspectSmlP4Image: async () => {},
    detectMime: () => ({ mime: 'image/png', ext: 'png' }),
    getAvailableEdanbotCookies: async () => [{ id: 1, cookie: 'session=fixture' }],
    markEdanbotCookieDead: async () => {},
    uploadToEdanbot: async () => ({ type: 'image', url: 'https://edanbot.digital/uploads/image.png' }),
    edanbotHttp: { post: async () => ({ data: { ok: true, job_id: 'accepted_job' } }) },
    pollEdanbotJob: async () => 'https://static.freebeat.ai/source.mp4',
    generateSeedance25Edan480: async (_prompt: string, images: any[]) => {
      assert.equal(images.length, 1);
      return { url: 'https://static.freebeat.ai/source.mp4', jobId: 'accepted_job' };
    },
    upscaleGeneratedVideo: async () => ({ url: 'https://example.test/finished.mp4', upscaled: true }),
    sendResult: async (...args: any[]) => { p3.captions.push(args[2]); return true; },
    formatRupiah: (value: number) => `Rp${value.toLocaleString('id-ID')}`,
    markGenSuccess: () => {},
    incrementKlingUsage: async () => {},
    addSaldo: async () => {},
    releaseGenerating: () => {},
    notifyGenerationFailure: async (_chat: number, _status: number, error: any) => {
      p3.failures.push(String(error?.message ?? error));
    },
    describeError: (error: any) => String(error?.message ?? error),
    console: { error() {} },
  });
  vm.runInContext(ts.transpile(declaration.getText(ast), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  }), p3Context);
  await p3Context.runSeedance25Edan480({
    userId: 10, dbUserId: 77, chatId: 20, statusMsgId: 55,
    prompt: 'Animate @1.', imageFileIds: ['p3-image'],
  }, { label: 'Seedance 2.5 P3 I2V', price: 20_000, maxImages: 1 });
  assert.deepEqual(p3.charges, [20_000], 'P3 I2V keeps its Rp20k customer price');
  assert.deepEqual(p3.failures, []);
  assert.match(p3.captions[0], /Seedance 2\.5 P3 I2V · 1 gambar · 16:9 · 30 detik · 1080p · Rp20\.000/);
}

async function main() {
  await providerContractTests();
  await botWizardTests();
  await runnerTests();
  console.log('Seedance 2.5 P3 Hemat: 10-image album, Edanbot submit, mandatory Renderful 1080p finishing, Rp10.000 charge/refund, and menu controls passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
