import assert from 'node:assert/strict';
import { withGenerationErrors } from './generation-error-harness';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import * as picsart from '../src/picsart';
import { buildKling4Params, KLING4_CREDITS, KLING4_DURATIONS, KLING4_FLASH_DURATIONS, KLING4_MAX_REFERENCE_IMAGES } from '../src/picsart-kling4';
import { buildKling4RegularParams } from '../src/picsart-kling4-regular';
import { validateKling4ProPrompt, KLING4_PRO_PROMPT_HELP } from '../src/kling4-pro-prompt';
import { buildKling4OmniParams } from '../src/picsart-kling4-omni';

const backend = fs.readFileSync(path.resolve(__dirname, '../src/picsart.ts'), 'utf8');
const app = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
const models = ['kling_v4', 'kling_v4_t2v', 'kling_v4_omni'] as const;
type PublicModel = typeof models[number] | 'kling_v4_regular' | 'kling_v4_frames';
const image = 'https://cdn.example.test/reference.jpg';
const output = 'https://cdn.example.test/kling4-result.mp4';
const compiledScripts = new Map<string, string>();
const compile = (code: string) => {
  let script = compiledScripts.get(code);
  if (!script) {
    script = ts.transpileModule(code, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    compiledScripts.set(code, script);
  }
  return script;
};
function fragment(source: string, start: string, end: string) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Production block exists: ${start}`);
  return source.slice(a, b);
}

function parameterTests() {
  for (const model of models) {
    const t2v = model === 'kling_v4_t2v';
    const omni = model === 'kling_v4_omni';
    assert.equal(picsart.PICSART_I2V_MODELS[model].workflowPath, t2v ? 'kling-text-to-video' : 'kling-omni-video');
    assert.equal(picsart.PICSART_I2V_MODELS[model].pool, null);
    assert.equal(picsart.PICSART_I2V_MODELS[model].pollAttempts, 360);
    assert.equal(picsart.shouldExportPicsartI2v(model), false);
    for (const ratio of ['9:16', '16:9'] as const) {
      const p = picsart.buildPicsartI2vParams(model, ' A landscape ', t2v ? '' : image, { ratio }) as any;
      assert.equal(p.prompt, 'A landscape');
      assert.equal(p.model_name, t2v ? 'kling-v4-flash' : 'kling-v4-flash-omni');
      assert.equal(p.duration, '15');
      assert.equal(p.resolution, '720p');
      assert.equal(p.aspect_ratio, ratio);
      assert.equal(p.image, undefined);
      if (!t2v) {
        assert.deepEqual(p.image_list, [{ image_url: image }]);
        for (const field of ['sound', 'mode', 'multi_shot', 'shot_type', 'video_list']) {
          assert.equal(p[field], undefined, `Do not invent Omni request fields: ${field}`);
        }
      } else assert.equal(p.image_list, undefined);
      const metadata = JSON.parse(p.options.drive.attributes.aiSDKPayload);
      assert.equal(metadata.duration, 15);
      assert.equal(metadata.resolution, '720p');
      assert.equal(metadata.aspectRatio, ratio);
      assert.equal(p.options.drive.attributes.model, t2v ? 'kling-v4-flash' : 'kling-v4-flash-omni');
      if (!t2v) {
        assert.deepEqual(metadata.imageUrls, [image]);
        assert.equal(metadata.referType, 'feature');
        assert.equal(metadata.generateAudio, undefined);
        assert.equal(p.options.inputs_transformation.downscale_oversized_images, true);
      }
    }
  }
  assert.throws(() => buildKling4Params({ mode: 'i2v', prompt: 'a', ratio: '9:16' }), /IMAGE_REQUIRED/);
  assert.throws(() => buildKling4Params({ mode: 't2v', prompt: 'a', ratio: '9:16', imageUrl: image }), /UNEXPECTED_IMAGE/);
  assert.throws(() => buildKling4Params({ mode: 't2v', prompt: '', ratio: '9:16' }), /INVALID_INPUT/);
  assert.throws(() => buildKling4Params({ mode: 't2v', prompt: 'a', ratio: '4:3' as any }), /INVALID_INPUT/);
  for (const duration of KLING4_FLASH_DURATIONS) {
    for (const mode of ['i2v', 't2v'] as const) {
      const params = buildKling4Params({ mode, prompt: 'test', ratio: '16:9', duration, ...(mode === 'i2v' ? { imageUrl: image } : {}) }) as any;
      assert.equal(params.duration, String(duration));
      assert.equal(JSON.parse(params.options.drive.attributes.aiSDKPayload).duration, duration);
    }
  }
  for (const duration of [0, 5, 20, 30, 60, NaN]) {
    assert.throws(() => buildKling4Params({ mode: 't2v', prompt: 'a', ratio: '9:16', duration: duration as any }), /INVALID_DURATION/);
  }
  const images = Array.from({ length: 8 }, (_, n) => `https://cdn.example.test/ref-${n}.jpg`);
  const multi = picsart.buildPicsartI2vParams('kling_v4', 'a', images[0], { imageUrls: images }) as any;
  assert.deepEqual(multi.image_list, images.map(image_url => ({ image_url })));
  assert.deepEqual(JSON.parse(multi.options.drive.attributes.aiSDKPayload).imageUrls, images);
  assert.throws(() => buildKling4Params({ mode: 'i2v', prompt: 'a', ratio: '9:16', imageUrls: [...images, image] }), /TOO_MANY_IMAGES/);
  for (const imageUrl of ['', 'http://example.test/photo.jpg', 'https://user:pass@example.test/photo.jpg']) {
    assert.throws(() => buildKling4OmniParams({ prompt: 'a', ratio: '9:16', imageUrl }), /IMAGE_REQUIRED/);
  }
  assert.throws(() => buildKling4OmniParams({ prompt: '', ratio: '9:16', imageUrl: image }), /INVALID_INPUT/);
  assert.throws(() => buildKling4OmniParams({ prompt: 'a', ratio: '4:3' as any, imageUrl: image }), /INVALID_INPUT/);
  assert.equal(picsart.buildPicsartI2vParams('kling_omni', 'a', image).model_name, 'kling-v3-omni', 'Existing Omni v3 is unchanged');
}

async function backendTest(model: PublicModel, outcome = 'success', imageCount = 1, duration: 10 | 15 | 30 = picsart.kling4DefaultDuration(model), videoMode?: 'feature' | 'base') {
  const t2v = model === 'kling_v4_t2v';
  const omni = model === 'kling_v4_omni';
  const regular = model === 'kling_v4_regular' || model === 'kling_v4_frames';
  const workflow = regular ? 'kling-image-to-video' : t2v ? 'kling-text-to-video' : 'kling-omni-video';
  const events = { accounts: 0, uploads: 0, quotes: 0, posts: 0, gets: 0, dead: 0 };
  const context = vm.createContext({
    exports: {}, Buffer, PICSART_I2V_MODELS: picsart.PICSART_I2V_MODELS,
    PICSART_I2V_MAX_IMAGES: 5, KLING4_CREDITS, KLING4_DURATIONS, KLING4_MAX_REFERENCE_IMAGES, buildKling4Params, buildKling4RegularParams,
    buildPicsartI2vParams: picsart.buildPicsartI2vParams,
    picsartI2vAccountPolicy: picsart.picsartI2vAccountPolicy,
     isKling4Model: (model: string) => ['kling_v4', 'kling_v4_t2v', 'kling_v4_omni', 'kling_v4_regular', 'kling_v4_frames'].includes(model),
     isKling45Model: (model: string) => model === 'kling_v45_i2v' || model === 'kling_v45_t2v',
     isKling4Or45Model: (model: string) => ['kling_v4', 'kling_v4_t2v', 'kling_v4_omni', 'kling_v4_regular', 'kling_v4_frames', 'kling_v45_i2v', 'kling_v45_t2v'].includes(model),
    buildKling4OmniParams,
    validateSeedanceAudioBuffers: (audios: unknown) => assert.equal(audios, undefined),
    kling4DurationsForModel: picsart.kling4DurationsForModel,
    kling4DefaultDuration: picsart.kling4DefaultDuration,
    validateKling4ReferenceVideo: async (bytes: Buffer) => { assert.equal(bytes.toString(), 'video'); },
    extractPicsartVideoUrl: picsart.extractPicsartVideoUrl,
    isPicsartPostSubmitAuthFailure: picsart.isPicsartPostSubmitAuthFailure,
    API_BASE: 'https://api.picsart.com', X_APP_AUTHORIZATION: 'fixture-app-token',
    ERR_INSUFFICIENT_CREDITS: 'PICSART_INSUFFICIENT_CREDITS',
    setTimeout: (fn: () => void) => fn(), console: { log() {} },
    commonHeaders: (headers: any) => headers,
    ok2xx: (status: number) => status >= 200 && status < 300,
    getAccessToken: async () => 'fixture-access-token',
    getCredits: async (id: number) => ({ credits: outcome === 'unknown-credits' ? NaN : outcome === 'no-credits' || (outcome === 'low-first' && id === 7) ? 10 : 200 }),
    runWithAccount: async (_id: number, pool: unknown, fn: any) => {
      assert.equal(pool, null);
      for (const id of [7, 8]) {
        events.accounts++;
        try { return await fn(id); } catch (error) {
          if (String(error).includes('PICSART_INSUFFICIENT_CREDITS')
            || String(error).includes('PICSART_AUTH_DEAD')) continue;
          throw error;
        }
      }
      throw Error('PICSART_NO_CREDENTIAL');
    },
    uploadFile: async (_id: number, _bytes: Buffer, _name: string, _mime: string, config: any) => {
      assert.equal(t2v, false); assert.equal(config.gateway, true);
      events.uploads++; return _mime === 'video/mp4' ? 'https://cdn.example.test/ref.mp4' : image;
    },
    q: async () => { events.dead++; }, notifyOwner() {},
    isTransientPicsartNetworkError: (error: any) => error.code === 'ECONNRESET',
    PollDiag: class {
      note(r: any) { if (r.status === 401) throw Error('PICSART_AUTH_DEAD'); return r.status === 200; }
      timeoutError() { return Error('PICSART_TIMEOUT'); }
    },
    http: {
      post: async (url: string, body: any, config: any) => {
        if (url.endsWith('/options')) {
          events.quotes++;
            assert.ok(regular || omni || duration !== 30 || videoMode);
          assert.equal(url, `https://api.picsart.com/gw-v2/workflows/${workflow}/options`);
          assert.equal(config.headers.authorization, 'Bearer fixture-access-token');
          assert.equal(body.params.model_name, regular ? 'kling-v4' : t2v ? 'kling-v4-flash' : 'kling-v4-flash-omni');
           assert.equal(body.params.duration, String(duration));
          assert.equal(body.params.resolution, '720p');
           if (regular) {
             assert.equal(body.params.image, image);
             assert.equal(body.params.image_tail, model === 'kling_v4_frames' ? image : undefined);
            } else if (!t2v && imageCount) assert.equal(body.params.image_list[0].image_url, image);
           else assert.equal(body.params.image_list, undefined);
            if (videoMode) assert.deepEqual(JSON.parse(JSON.stringify(body.params.video_list)),
              [{ video_url: 'https://cdn.example.test/ref.mp4', refer_type: videoMode }]);
          assert.equal(body.params.options, undefined);
          if (outcome === 'quote-timeout') throw Error('ETIMEDOUT');
          return {
            status: outcome === 'quote-http' ? 422 : 201,
            data: { response: { credits: outcome === 'quote-invalid' ? undefined : 120 } },
          };
        }
        events.posts++;
        assert.equal(url, `https://api.picsart.com/gw-v2/workflows/${workflow}/submit`);
        assert.equal(config.headers.authorization, 'Bearer fixture-access-token');
         assert.equal(body.params.model_name, regular ? 'kling-v4' : t2v ? 'kling-v4-flash' : 'kling-v4-flash-omni');
        assert.equal(body.params.image, regular ? image : undefined);
        if (regular) {
          assert.equal(body.params.image_tail, model === 'kling_v4_frames' ? image : undefined);
          assert.equal(body.params.image_list, undefined);
        } else if (!t2v && imageCount) {
          assert.equal(body.params.image_list[0].image_url, image);
          assert.equal(body.params.image_list.length, imageCount);
        }
        assert.equal(body.params.duration, String(duration));
        if (videoMode) {
          assert.deepEqual(JSON.parse(JSON.stringify(body.params.video_list)), [{ video_url: 'https://cdn.example.test/ref.mp4', refer_type: videoMode }]);
          const metadata = JSON.parse(body.params.options.drive.attributes.aiSDKPayload);
          assert.equal(metadata.videoUrl, 'https://cdn.example.test/ref.mp4');
          assert.equal(metadata.referType, videoMode);
        }
        if (outcome === 'submit-timeout') throw Error('ETIMEDOUT');
        if (outcome === 'submit-error') return { status: 500, data: { message: 'PICSART_INSUFFICIENT_CREDITS' } };
        return { status: 201, data: { response: { id: outcome === 'no-id' ? undefined : 'job-kling4' } } };
      },
      get: async (url: string) => {
        events.gets++;
        assert.equal(url, `https://api.picsart.com/gw-v2/workflows/${workflow}/job-kling4/result`);
        if (outcome === 'poll-auth') return { status: 401, data: {} };
        if (outcome === 'poll-credits') throw Error('PICSART_INSUFFICIENT_CREDITS');
        if (outcome === 'result-failed') return { status: 200, data: { response: { status: 'FAILED' } } };
        if (outcome === 'result-http') return { status: 422, data: { status: 'error', message: 'Invalid request' } };
        if (outcome === 'result-file-fetch') return { status: 422, data: {
          status: 'error', reason: 'kling_image_to_video_failed',
          message: 'Something went wrong when we tried to get the contents of the file.',
        } };
        if (outcome === 'transient' && events.gets === 1) throw Object.assign(Error('reset'), { code: 'ECONNRESET' });
        return { status: 200, data: { status: 'success', response: {
          status: events.gets === 1 ? 'IN_PROGRESS' : 'COMPLETED',
          result: events.gets === 1 ? null : { url: output, duration: String(duration + 0.041), mimeType: 'video/mp4' },
          usage: { credits: 90 },
        } } };
      },
    },
  });
  const blocks = [
    fragment(backend, 'async function submitPicsartI2v(', 'export function getPicsartI2vExportSize('),
    fragment(backend, 'async function pollPicsartI2vResult(', 'async function submitSeedanceVideoEdit('),
    fragment(backend, 'export async function generatePicsartI2v(', '// ─── Seedream 2.7'),
  ];
  vm.runInContext(compile(blocks.join('\n')), context);
  const promise = context.exports.generatePicsartI2v({
    userId: 2, model, prompt: 'A landscape', ratio: '16:9', duration,
    images: t2v ? [] : Array.from({ length: imageCount }, () => ({ buffer: Buffer.from('photo'), name: 'reference.jpg', mime: 'image/jpeg' })),
    ...(videoMode ? { video: { buffer: Buffer.from('video'), mime: 'video/mp4' }, referType: videoMode } : {}),
  });
  if (['success', 'low-first', 'transient'].includes(outcome)) {
    assert.equal((await promise).url, output);
  } else await assert.rejects(promise, (error: any) => {
    if (['poll-credits', 'result-failed', 'result-http', 'result-file-fetch'].includes(outcome)) {
      assert.equal(error.message, 'PICSART_KLING4_POST_SUBMIT_FAILED job=job-kling4');
      assert.ok(error.cause, 'Retain the actual provider failure, not just the generic wrapper');
      if (outcome === 'result-http') {
        assert.match(picsart.describePicsartPostSubmitCause(error)!, /Invalid request/);
      }
      if (outcome === 'result-file-fetch') {
        const reason = picsart.describePicsartPostSubmitCause(error)!;
        assert.match(reason, /422/);
        assert.match(reason, /kling_image_to_video_failed/);
        assert.match(reason, /contents of the file/);
      }
      if (outcome === 'poll-credits') {
        assert.equal(error.cause.message, 'PICSART_INSUFFICIENT_CREDITS');
        assert.doesNotMatch(error.message, /CREDITS/, 'Do not allow cause text to trigger account failover');
      }
    }
    return true;
  });
  const preflightFailure = ['no-credits', 'unknown-credits', 'quote-http', 'quote-invalid', 'quote-timeout'].includes(outcome);
  assert.equal(events.posts, preflightFailure ? 0 : 1, 'Never replay a paid/ambiguous submit');
  assert.equal(events.accounts, ['low-first', 'no-credits'].includes(outcome) ? 2 : 1);
  assert.equal(events.uploads, ((t2v ? 0 : imageCount) + (videoMode ? 1 : 0)) * events.accounts);
  assert.equal(events.quotes, events.accounts);
  assert.equal(events.dead, outcome === 'poll-auth' ? 1 : 0);
}

async function wizardTest(model: PublicModel, ratio: '9:16' | '16:9', duration: 10 | 15 | 30 = picsart.kling4DefaultDuration(model)) {
  const t2v = model === 'kling_v4_t2v';
  const price = model === 'kling_v4_omni' ? 8500 : duration === 10 ? 5000 : duration === 15 ? 7000 : 15000;
  const state: any = { mode: 'idle', dbUserId: 2, picsartI2vImageUrl: image, picsartI2vImageUrls: [image] };
  const messages: string[] = [], calls: any[][] = [];
  const ctx = vm.createContext({
    picsart, KLING4_DURATIONS, validateKling4ProPrompt, KLING4_PRO_PROMPT_HELP, session: state, userId: 1, fileUrl: image, MODEL_PRICES: { picsart_kling4: 15000, picsart_kling4_10: 5000, picsart_kling4_15: 7000, picsart_kling4_omni: 8500 },
    Markup: { inlineKeyboard: (buttons: any) => ({ buttons }), button: { callback: (text: string, data: string) => ({ text, data }) } },
    ctx: { from: { id: 1 }, chat: { id: 5 }, message: { text: 'A landscape' },
      reply: async (text: string) => { messages.push(text); return { message_id: 6 }; },
      editMessageText: async (text: string) => { messages.push(text); },
      answerCbQuery: async () => {} },
    getSession: () => state, setSession: (_id: number, patch: any) => Object.assign(state, patch),
    requireLogin: async () => true, isPicsartI2vModelKey: (key: string) => key in picsart.PICSART_I2V_MODELS,
    supportsMultiplePicsartI2vImages: (key: string) => key === 'kling_v4' || key === 'kling_v4_omni',
    picsartI2vAddPhotoKeyboard: () => ({}),
    picsartI2vRatioKeyboard: () => ({}), isSeedance2I2vModel: () => false,
    formatRupiah: (n: number) => `Rp${n}`, getCooldownRemainingMs: () => 0,
    userModelPrice: async (_id: number, _model: string, price: number) => price,
    runPicsartI2v: async (...args: any[]) => { calls.push(args); }, console: { error() {} },
  });
  vm.runInContext(compile(fragment(app, 'function getPicsartI2vPrice(', '\n//')), ctx);
  vm.runInContext(compile(fragment(app, 'function picsartI2vPublicSettings(', 'function supportsMultiplePicsartI2vImages(')), ctx);
  vm.runInContext(compile(fragment(app, 'function maxPicsartI2vImages(', 'function picsartI2vRatioKeyboard(')), ctx);
  vm.runInContext(compile(fragment(app, 'async function submitPicsartI2vPrompt(', 'async function handleKling4ProTxt(')), ctx);
  const run = async (code: string) => vm.runInContext(compile(`(async () => { ${code} })()`), ctx);
  ctx.data = `mode_pi2v_${model}`;
  await run(fragment(app, "if (data.startsWith('mode_pi2v_')) {", "if (data === 'mode_kling')"));
  assert.equal(state.mode, 'picsart_i2v_wait_duration');
  const durationBranch = fragment(app, "if (data.startsWith('picsart_duration_')) {", "if (data.startsWith('picsart_ratio_') || data.startsWith('happywan_ratio_')) {");
  ctx.data = 'picsart_duration_20';
  await run(durationBranch);
  assert.equal(state.mode, 'picsart_i2v_wait_duration', 'Invalid duration cannot advance');
  if (model === 'kling_v4' || model === 'kling_v4_t2v') {
    ctx.data = 'picsart_duration_30';
    await run(durationBranch);
    assert.equal(state.mode, 'picsart_i2v_wait_duration', 'Old 30-second Flash buttons cannot advance');
    assert.throws(() => ctx.getPicsartI2vPrice(model, 30), /INVALID_DURATION/);
  }
  ctx.data = `picsart_duration_${duration}`;
  await run(durationBranch);
  assert.equal(state.mode, 'picsart_i2v_wait_ratio');
  assert.equal(state.picsartI2vDuration, duration);
  assert.ok(messages.at(-1)!.includes(`Rp${price}`), 'Duration confirmation uses selected price');
  await run(durationBranch);
  assert.equal(state.mode, 'picsart_i2v_wait_ratio', 'Stale duration cannot advance');
  assert.equal(state.picsartI2vImageUrl, undefined);
  assert.equal(state.picsartI2vImageUrls, undefined);
  ctx.data = ratio === '16:9' ? 'picsart_ratio_169' : 'picsart_ratio_916';
  const ratioBranch = fragment(app, "if (data.startsWith('picsart_ratio_') || data.startsWith('happywan_ratio_')) {", "if (data === 'picsart_i2v_add_photo')");
  await run(ratioBranch);
  assert.equal(state.mode, t2v ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image');
  assert.ok(messages.at(-1)!.includes(`Rp${price}`));
  assert.match(messages.at(-1)!, /720p native/);
  assert.ok(messages.at(-1)!.includes(`${duration} detik`));
  assert.doesNotMatch(messages.at(-1)!, /1080p/);
  if (!t2v) {
    const photoBranch = fragment(app, "if (session.mode === 'picsart_i2v_wait_image')", "if (session.mode === 'oneover_wait_image')");
    const referenceModel = model === 'kling_v4' || model === 'kling_v4_omni';
    const count = model === 'kling_v4_regular' ? 1 : model === 'kling_v4_frames' ? 2 : 8;
    if (model === 'kling_v4_frames') {
      ctx.ctx.message.media_group_id = 'album';
      await run(photoBranch);
      assert.equal(state.mode, 'picsart_i2v_wait_image', 'Albums cannot reorder start/end frames');
      assert.equal(state.picsartI2vImageUrls, undefined);
      delete ctx.ctx.message.media_group_id;
    }
    for (let n = 1; n <= count; n++) {
      ctx.ctx.message.message_id = n;
      await run(photoBranch);
      assert.equal(state.picsartI2vImageUrls.length, n);
      assert.equal(state.mode, !referenceModel && n === count ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image');
      if (model === 'kling_v4_frames' && n === 1) {
        await run(photoBranch);
        assert.equal(state.picsartI2vImageUrls.length, 1, 'Duplicate update cannot become the end frame');
        const doneBranch = fragment(app, "if (data === 'picsart_i2v_photos_done')", "if (data.startsWith('mode_pi2v_'))");
        ctx.data = 'picsart_i2v_photos_done';
        await run(doneBranch);
        assert.equal(state.mode, 'picsart_i2v_wait_image', 'End frame is mandatory, even with forged continue');
      }
    }
    if (referenceModel) {
      const doneBranch = fragment(app, "if (data === 'picsart_i2v_photos_done')", "if (data.startsWith('mode_pi2v_'))");
      ctx.data = 'picsart_i2v_photos_done';
      await run(doneBranch);
    }
    assert.equal(state.mode, 'picsart_i2v_wait_prompt');
  } else assert.match(messages.at(-1)!, /Tidak perlu foto/);
  const promptBranch = fragment(app, "if (session.mode === 'picsart_i2v_wait_prompt')", '// ── Picsart Seedance 2.5 prompt');
  await run(promptBranch);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][5].model, model);
  assert.equal(calls[0][5].ratio, ratio);
  assert.equal(calls[0][5].duration, duration);
  assert.deepEqual(Array.from(calls[0][5].imageUrls), t2v ? [] : Array(model === 'kling_v4_regular' ? 1 : model === 'kling_v4_frames' ? 2 : 8).fill(image));
  assert.equal(state.mode, 'idle');
  await run(promptBranch); await run(ratioBranch);
  assert.equal(calls.length, 1, 'Stale prompt/ratio events cannot submit another job');
}

async function billingTest(model: PublicModel, outcome: string, ratio: '9:16' | '16:9', duration: 10 | 15 | 30 = picsart.kling4DefaultDuration(model), videoMode?: 'feature' | 'base') {
  const price = model === 'kling_v4_omni' ? 8500 : duration === 10 ? 5000 : duration === 15 ? 7000 : 15000;
  const events = { charges: [] as number[], refunds: [] as number[], deliveries: 0, released: 0, success: 0, upscales: 0, stages: [] as string[] };
  const ctx = vm.createContext({
    picsart: { ...picsart, generatePicsartI2v: async (input: any) => {
      assert.equal(input.model, model);
      assert.equal(input.ratio, ratio);
       assert.equal(input.duration, duration);
      assert.equal(input.images.length, model === 'kling_v4_t2v' ? 0 : model === 'kling_v4_frames' ? 2 : 1);
      if (videoMode) {
        assert.equal(input.video.buffer.toString(), 'video');
        assert.equal(input.video.mime, 'video/mp4');
        assert.equal(input.referType, videoMode);
      }
      events.stages.push('generate');
      if (outcome === 'provider') throw Error('PICSART_KLING4_POST_SUBMIT_FAILED');
      return { url: output, credits: 90 };
    } },
    MODEL_PRICES: { picsart_kling4: 15000, picsart_kling4_10: 5000, picsart_kling4_15: 7000, picsart_kling4_omni: 8500 },
    userModelPrice: async (_id: number, _model: string, price: number) => price,
    customerSafeModelLabel: (name: string) => name, isSeedance2I2vModel: () => false,
    supportsMultiplePicsartI2vImages: () => false,
    downloadBuffer: async () => ({ buf: Buffer.from('photo'), ext: 'jpg', mime: 'image/jpeg' }),
    Buffer, KLING4_REFERENCE_VIDEO_MAX_BYTES: 19 * 1024 * 1024,
    retryTelegramFileRead: async (read: any) => read(),
    telegramHttp: { get: async (_url: string, config: any) => {
      assert.equal(config.maxContentLength, 19 * 1024 * 1024);
      return { data: Buffer.from('video') };
    } },
    beginCharge: async (_id: number, amount: number) => {
      events.charges.push(amount); return { ok: outcome !== 'insufficient', reason: 'insufficient' };
    },
    chargeFailMsg: () => 'Saldo kurang', describeError: (e: any) => e.message, formatRupiah: String,
    addSaldo: async (_id: number, amount: number) => { events.refunds.push(amount); },
    releaseGenerating: () => { events.released++; }, markGenSuccess: () => { events.success++; },
    incrementKlingUsage: async () => 1,
    bot: { telegram: { editMessageText: async () => {}, deleteMessage: async () => {}, sendMessage: async () => {} } },
    upscaleGeneratedVideo: async () => {
      events.upscales++;
      throw Error('Kling 4 must never call an upscaler');
    },
    sendResult: async (_chat: number, url: string, caption: string) => {
      events.stages.push('delivery');
      events.deliveries++;
      assert.equal(url, output, 'Every Kling 4 mode delivers the unchanged native provider URL');
      assert.match(caption, /720p native/);
      assert.ok(caption.includes(ratio));
       assert.ok(caption.includes(`${duration} detik`));
      assert.doesNotMatch(caption, /1080|Renderful|Picsart/i);
      if (outcome === 'delivery-error') throw Error('Telegram unavailable');
      return outcome !== 'delivery';
    },
    console: { log() {}, error() {}, warn() {} },
  });
  vm.runInContext(compile(fragment(app, 'function getPicsartI2vPrice(', '\n//')), ctx);
  vm.runInContext(compile(fragment(app, 'async function runPicsartI2v(', '// ─── Background: Picsart Seedance 2.5')), withGenerationErrors(ctx));
  if (videoMode) ctx.bot.telegram.getFileLink = async () => new URL('https://example.test/telegram-reference.mp4');
  await ctx.runPicsartI2v(1, 2, 3, 4, 'A landscape', { model, imageUrls: model === 'kling_v4_t2v' ? [] : model === 'kling_v4_frames' ? [image, image] : [image], ratio, duration,
    ...(videoMode ? { videoFileId: 'clip', referType: videoMode } : {}) });
  assert.deepEqual(events.charges, [price]);
  const success = ['success', 'upscale-error', 'upscale-fallback'].includes(outcome);
  assert.equal(events.upscales, 0);
  assert.deepEqual(events.refunds, success || outcome === 'insufficient' ? [] : [price]);
  assert.equal(events.released, outcome === 'insufficient' ? 0 : 1);
  assert.equal(events.success, success ? 1 : 0);
  assert.equal(events.deliveries, outcome === 'insufficient' || outcome === 'provider' ? 0 : 1);
  assert.deepEqual(events.stages, outcome === 'insufficient' ? []
    : outcome === 'provider' ? ['generate']
    : ['generate', 'delivery']);
}

async function staleRegularPhotoTests() {
  const ast = ts.createSourceFile('index.ts', app, ts.ScriptTarget.Latest, true);
  const node = ast.statements.find(n => n.getText(ast).startsWith("bot.on('photo',"));
  assert.ok(node);
  for (const model of ['kling_v4_regular', 'kling_v4_frames']) {
    let draft: any = { mode: 'picsart_i2v_wait_image', picsartI2vModel: model };
    let handler: any, release!: () => void, started!: () => void, accepted = 0;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const downloading = new Promise<void>(resolve => { started = resolve; });
    const context = vm.createContext({
      bot: { on: (_: string, fn: any) => { handler = fn; } },
      requireLogin: async () => true, getSession: () => draft,
      isSeedance2I2vModel: () => false,
      handleImageInput: async () => { accepted++; },
    });
    vm.runInContext(compile(node.getText(ast)), context);
    const pending = handler({
      from: { id: 1 }, message: { photo: [{ file_id: 'photo' }] },
      telegram: { getFileLink: async () => { started(); await gate; return { href: image }; } },
      reply: async () => {},
    });
    await downloading;
    draft = { ...draft, mode: 'idle' };
    release();
    await pending;
    assert.equal(accepted, 0, 'A frame downloaded for a cancelled draft cannot enter a new order');
  }
}

async function main() {
  for (const model of models) {
    await assert.rejects(() => picsart.generatePicsartI2v({
      userId: -1, model, prompt: 'Stale 30-second request', duration: 30, ratio: '9:16',
    }), /PICSART_KLING4_INVALID_DURATION/, 'Reject stale Flash durations before acquiring an account');
  }
  for (const model of ['kling_v4', 'kling_v4_omni'] as const) {
    for (const mode of ['feature', 'base'] as const) {
      if (model === 'kling_v4') {
        for (const outcome of ['success', 'provider', 'delivery-error', 'upscale-error', 'upscale-fallback']) {
          await billingTest(model, outcome, '9:16', 15, mode);
        }
      }
      await backendTest(model, 'success', 8, 15, mode);
      await backendTest(model, 'success', 0, 15, mode);
      for (const failure of ['poll-auth', 'poll-credits', 'result-file-fetch', 'submit-timeout', 'quote-http']) {
        await backendTest(model, failure, 2, 15, mode);
      }
    }
  }
  assert.equal(picsart.describePicsartPostSubmitCause(Error('no cause')), undefined);
  const diagnostic = picsart.describePicsartPostSubmitCause(Error('wrapper', { cause: Error(
    'PICSART_GEN_FAILED: 422 https://private.test/file?token=fixture_url ' +
    'authorization="Bearer fixture_bearer" cookie="session=fixture_cookie" api_key=fixture_key\n' +
    'refresh_token=fixture_refresh',
  ) }))!;
  assert.match(diagnostic, /PICSART_GEN_FAILED: 422/);
  assert.doesNotMatch(diagnostic, /private\.test|fixture_|[\r\n]/);
  await staleRegularPhotoTests();
  parameterTests();
  const frames = [image, 'https://cdn.example.test/end.jpg'];
  const regularParams = buildKling4RegularParams({ mode: 'frames', imageUrls: frames, prompt: 'p'.repeat(26000), ratio: '9:16' });
  assert.equal(regularParams.image, frames[0]);
  assert.equal(regularParams.image_tail, frames[1]);
  assert.equal(regularParams.prompt.length, 26000);
  assert.ok(!('prompt' in JSON.parse(regularParams.options.drive.attributes.aiSDKPayload)));
  for (const mode of ['i2v', 'frames'] as const) {
    for (const count of [0, 1, 2, 3]) {
      if (count === (mode === 'frames' ? 2 : 1)) continue;
      assert.throws(() => buildKling4RegularParams({
        mode, imageUrls: Array(count).fill(image), prompt: 'a', ratio: '9:16',
      }), /INVALID_FRAME_COUNT/);
    }
  }
  assert.throws(() => buildKling4RegularParams({ mode: 'i2v', imageUrls: [image], prompt: '界'.repeat(11001), ratio: '9:16' }), /11\.000/);
  assert.throws(() => buildKling4RegularParams({ mode: 'frames', imageUrls: [image, 'http://example.test/a.jpg'], prompt: 'a', ratio: '9:16' }), /INVALID_FRAME_URL/);
  for (const model of ['kling_v4_regular', 'kling_v4_frames'] as const) {
    assert.equal(picsart.PICSART_I2V_MODELS[model].workflowPath, 'kling-image-to-video');
    assert.ok(app.includes(`'mode_pi2v_${model}'`));
    assert.equal(picsart.shouldExportPicsartI2v(model), false);
    for (const duration of picsart.kling4DurationsForModel(model)) {
      for (const outcome of ['success', 'low-first', 'transient', 'submit-timeout', 'submit-error', 'no-id', 'poll-auth', 'poll-credits', 'result-failed', 'result-http', 'result-file-fetch', 'quote-http', 'quote-invalid', 'quote-timeout']) {
        await backendTest(model, outcome, model === 'kling_v4_frames' ? 2 : 1, duration);
      }
      for (const ratio of ['9:16', '16:9'] as const) {
        await wizardTest(model, ratio, duration);
        for (const outcome of ['success', 'provider', 'delivery', 'delivery-error', 'insufficient', 'upscale-error', 'upscale-fallback']) {
          await billingTest(model, outcome, ratio, duration);
        }
      }
    }
  }
  await backendTest('kling_v4', 'success', 5);
  const publicHelpers = vm.createContext({ picsart });
  vm.runInContext(compile(fragment(app, 'function isPicsartI2vModelKey(', 'function picsartI2vRatioKeyboard(')), publicHelpers);
  assert.equal(publicHelpers.isPicsartI2vModelKey('kling_v4_omni'), false, 'Old Omni buttons cannot start an order');
  assert.equal(publicHelpers.isPicsartI2vModelKey('kling_v4'), true);
  assert.equal(publicHelpers.supportsMultiplePicsartI2vImages('kling_v4'), true);
  for (const model of models) {
    for (const outcome of ['success', 'low-first', 'no-credits', 'unknown-credits', 'transient', 'submit-timeout', 'submit-error', 'no-id', 'poll-auth', 'poll-credits', 'result-failed', 'result-http', 'result-file-fetch']) {
      await backendTest(model, outcome);
    }
    if (model === 'kling_v4_omni') {
      for (const outcome of ['quote-http', 'quote-invalid', 'quote-timeout']) await backendTest(model, outcome);
      continue; // Historical backend contract only; the public Omni package is removed.
    }
    for (const duration of KLING4_FLASH_DURATIONS) {
      await backendTest(model, 'success', model === 'kling_v4' ? 5 : 1, duration);
      if (duration !== 30) {
        for (const failure of ['quote-http', 'quote-invalid', 'quote-timeout']) await backendTest(model, failure, 1, duration);
      }
      for (const ratio of ['9:16', '16:9'] as const) await wizardTest(model, ratio, duration);
      for (const ratio of ['9:16', '16:9'] as const) {
        for (const outcome of ['success', 'provider', 'delivery', 'delivery-error', 'insufficient', 'upscale-error', 'upscale-fallback']) {
          await billingTest(model, outcome, ratio, duration);
        }
      }
    }
    assert.ok(app.includes(`'mode_pi2v_${model}'`), 'Both modes have a menu button');
  }
  assert.match(app, /picsart_kling4:\s*15000/);
  assert.match(app, /picsart_kling4_10:\s*5000/);
  assert.match(app, /picsart_kling4_15:\s*7000/);
  assert.doesNotMatch(app, /picsart_kling4_omni:\s*8500|Markup\.button\.callback\([^\n]*mode_pi2v_kling_v4_omni/);
  for (const mode of ['Image to Video', 'Text to Video']) {
    assert.ok(app.includes(`Kling 4 720p · ${mode} (10/15 detik)`));
  }
  assert.doesNotMatch(app, /Kling 4(?: Pro)? 1080p/);
  console.log('Kling 4 Flash/Omni/Pro/start-end: unchanged native 720p delivery, zero upscale calls, durations, quotes, billing/refunds and no paid replay passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
