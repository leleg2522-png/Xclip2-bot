import assert from 'node:assert/strict';
import { withGenerationErrors } from './generation-error-harness';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import { generateBananaRenderful, type BananaApi, type BananaModel } from '../src/banana-renderful';
import { generateBananaSnapgen } from '../src/banana-snapgen';

const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
const models: BananaModel[] = ['nano-banana-pro', 'nano-banana-2', 'nano-banana-2-lite'];
const prices = { nb_pro: 11, nb_2: 22, nb_2lite: 33 }; // Distinct fixtures detect price cross-wiring.
const keys = ['nb_pro', 'nb_2', 'nb_2lite'] as const;
const images = [{ buffer: Buffer.from('fixture'), name: 'photo.png', mime: 'image/png' }];
function compile(text: string) {
  return ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
}
function apiHarness(failure?: string) {
  const events = { submits: [] as any[], polls: 0, hosts: 0, dead: [] as string[] };
  const api: BananaApi = {
    getKey: async skip => failure === 'no-key' ? null : ['one', 'two'].find(key => !skip.has(key)) ?? null,
    markDead: async key => { events.dead.push(key); },
    rejectedKey: error => (error as any)?.response?.status === 402,
    host: async () => { events.hosts++; return 'https://our-domain.test/dl/image.png'; },
    submit: async (key, body) => {
      events.submits.push({ key, body });
      if (failure === 'pre-billing' && key === 'one') throw Object.assign(Error('insufficient'), { response: { status: 402 } });
      if (failure === 'timeout') throw Error('ETIMEDOUT');
      return failure === 'no-id' ? '' : 'job';
    },
    poll: async () => {
      events.polls++;
      if (failure === 'poll-auth') throw Object.assign(Error('unauthorized'), { response: { status: 402 } });
      if (failure === 'provider') throw Error('provider failed');
      return 'https://provider.test/4k.png';
    },
    status: async () => {},
  };
  return { events, api };
}
async function contractTests() {
  for (const model of models) for (const mode of ['t2i', 'i2i'] as const) {
    const h = apiHarness();
    await generateBananaRenderful({ model, mode, prompt: 'draw or edit', ratio: '9:16', images: mode === 'i2i' ? [...images, ...images] : [] }, h.api);
    assert.equal(h.events.submits.length, 1);
    const body = h.events.submits[0].body;
    assert.equal(body.model, `nano-banana-2${mode === 'i2i' ? '-i2i' : ''}`, 'Pro, Lite and Banana 2 must share the same backend in both modes');
    assert.equal(body.type, mode === 't2i' ? 'text-to-image' : 'image-to-image');
    assert.equal(body.resolution, '4k');
    assert.equal(body.num_outputs, 1);
    assert.equal(h.events.hosts, mode === 'i2i' ? 2 : 0);
    assert.equal(body.images?.length ?? 0, mode === 'i2i' ? 2 : 0);
  }
  for (const failure of ['no-key', 'timeout', 'no-id', 'poll-auth', 'provider']) {
    const h = apiHarness(failure);
    await assert.rejects(generateBananaRenderful({ model: models[0], mode: 't2i', prompt: 'draw', ratio: '1:1', images: [] }, h.api));
    assert.equal(h.events.submits.length, failure === 'no-key' ? 0 : 1, 'Never replay ambiguous or accepted paid jobs');
    assert.deepEqual(h.events.dead, failure === 'poll-auth' ? ['one'] : []);
  }
  const rotate = apiHarness('pre-billing');
  await generateBananaRenderful({ model: models[1], mode: 'i2i', prompt: 'edit', ratio: '1:1', images }, rotate.api);
  assert.deepEqual(rotate.events.dead, ['one']);
  assert.equal(rotate.events.hosts, 1, 'Reuse safely hosted references after an explicit rejected submit');
  assert.equal(rotate.events.submits[1].key, 'two');
  const invalid = apiHarness();
  await assert.rejects(generateBananaRenderful({ model: models[0], mode: 'i2i', prompt: 'edit', ratio: '1:1', images: [] }, invalid.api));
  assert.equal(invalid.events.submits.length, 0);
}
async function billingTests() {
  const from = source.indexOf('async function runImage(');
  const to = source.indexOf('// Kirim gambar hasil', from);
  const runSource = source.slice(from, to);
  assert.match(runSource, /generateBananaSnapgen/);
  assert.doesNotMatch(runSource, /4K/);
  assert.doesNotMatch(source, /label:\s*['"`][^'"`\n]*Nano Banana[^'"`\n]*4K/);
  assert.doesNotMatch(runSource, /picsart\.generateHarModel|generateBananaRenderful|getNextRenderfulPoolKey|bytedanceUpscalerHttp/);
  const harFrom = source.indexOf('async function runHarModel(');
  assert.match(source.slice(harFrom, source.indexOf('// ─── Background: Kling Motion V3 Standard', harFrom)), /picsart\.generateHarModel/);
  assert.match(source, /banana21:\s*600/);
  for (let i = 0; i < models.length; i++) for (const mode of ['t2i', 'i2i'] as const) {
    for (const outcome of ['success', 'provider', 'poll-failed', 'delivery', 'insufficient', 'no-key', 'download', 'low-resolution']) {
      const events = { charges: [] as number[], refunds: [] as number[], submits: 0, hosts: 0, deliveries: 0, releases: 0, success: 0, messages: [] as string[] };
      const context = vm.createContext({
        Buffer, process: { env: {} },
        IMG_MODELS: { model: { model: models[i], label: 'Banana public' } }, MODEL_PRICES: prices,
        beginCharge: async (_id: number, amount: number) => { events.charges.push(amount); return { ok: outcome !== 'insufficient', reason: 'insufficient' }; },
        chargeFailMsg: () => 'Saldo kurang',
        bot: { telegram: {
          editMessageText: async (_chat: number, _id: number, _inline: any, text: string) => { events.messages.push(text); },
          sendMessage: async (_chat: number, text: string) => { events.messages.push(text); },
          deleteMessage: async () => {},
        } },
        downloadBuffer: async () => {
          if (outcome === 'download') throw Error('download failed');
          return { buf: Buffer.from('reference'), mime: 'image/png', ext: 'png' };
        },
        sharp: () => ({ metadata: async () => ({ format: 'png' }) }),
        describeError: (error: any) => error.message,
        generateBananaSnapgen,
        SNAPGEN_API_KEY: outcome === 'no-key' ? undefined : 'test-only-key',
        snapgenSubmitImage: async (body: any) => {
          events.submits++;
          assert.equal(body.model, 'nano-banana-2');
          assert.equal(body.aspectRatio, '1:1');
          assert.equal(body.images.length, mode === 'i2i' ? 2 : 0);
          assert.equal(body.images.some((image: any) => image.name.includes('PRIVATE')), false);
          if (outcome === 'provider') throw Error('SnapGen internal provider failed');
          return { uuid: 'accepted-job' };
        },
        snapgenPollImage: async () => {
          if (outcome === 'poll-failed') throw Error('SNAPGEN_ACCEPTED_JOB_FAILED');
          return { url: 'https://provider.test/output.png' };
        },
        sendImageResult: async (_chat: number, _url: string, caption: string, require4k: boolean | 'native') => {
          events.deliveries++; assert.equal(require4k, 'native'); assert.doesNotMatch(caption, /4K/);
          return !['delivery', 'low-resolution'].includes(outcome);
        },
        addSaldo: async (_id: number, amount: number) => { events.refunds.push(amount); },
        incrementKlingUsage: async () => 1, markGenSuccess: () => { events.success++; },
        releaseGenerating: () => { events.releases++; }, formatRupiah: (n: number) => String(n),
        console: { log() {}, error() {} },
      });
      vm.runInContext(compile(runSource), withGenerationErrors(context));
      await context.runImage(1, 2, 3, 4, 'draw', { model: models[i], priceKey: keys[i], inputMode: mode, ratio: '1:1', imageUrls: mode === 'i2i' ? ['https://api.telegram.org/file/botPRIVATE/photo', 'https://api.telegram.org/file/botPRIVATE/photo2'] : [] });
      const failed = outcome !== 'success' && outcome !== 'insufficient' && !(mode === 't2i' && outcome === 'download');
      assert.deepEqual(events.charges, [prices[keys[i]]]);
      assert.deepEqual(events.refunds, failed ? [prices[keys[i]]] : []);
      assert.equal(events.releases, outcome === 'insufficient' ? 0 : 1);
      assert.ok(events.submits <= 1, 'Never replay a rejected, ambiguous or accepted paid job');
      if (['no-key', 'insufficient'].includes(outcome)) assert.equal(events.submits, 0);
      assert.doesNotMatch(events.messages.join(' '), /Renderful|SnapGen|Picsart|PRIVATE/i);
      if (['success', 'delivery', 'low-resolution'].includes(outcome)) assert.equal(events.deliveries, 1);
    }
  }
}
async function banana3SnapgenBillingTests() {
  const from = source.indexOf('async function runImage(');
  const to = source.indexOf('// Kirim gambar hasil', from);
  const runSource = source.slice(from, to);
  for (const mode of ['t2i', 'i2i'] as const) {
    for (const outcome of ['success', 'low-resolution', 'no-key'] as const) {
      const events = {
        charges: [] as number[], refunds: [] as number[], submits: 0,
        deliveries: [] as Array<boolean | 'native' | '4K' | '8K'>, mageRuns: 0, downloads: 0,
      };
      const imageUrls = mode === 'i2i'
        ? Array.from({ length: 14 }, (_, index) => `https://api.telegram.org/file/botPRIVATE/photo-${index}`)
        : [];
      const context = vm.createContext({
        Buffer, process: { env: {} },
        IMG_MODELS: { model: { model: 'nano-banana-v3', label: '🍌 Nano Banana 3 8K' } },
        MODEL_PRICES: { mage_banana3_8k: 500 },
        beginCharge: async (_id: number, amount: number) => { events.charges.push(amount); return { ok: true }; },
        chargeFailMsg: () => 'Saldo kurang',
        bot: { telegram: {
          editMessageText: async () => {},
          sendMessage: async () => {},
          deleteMessage: async () => {},
        } },
        mageImageRunner: { run: async () => { events.mageRuns++; throw Error('Mage must not run'); } },
        downloadBuffer: async () => {
          events.downloads++;
          return { buf: Buffer.from('reference'), mime: 'image/png', ext: 'png' };
        },
        sharp: () => ({ metadata: async () => ({ format: 'png' }) }),
        describeError: (error: any) => error.message,
        generateBananaSnapgen,
        SNAPGEN_API_KEY: outcome === 'no-key' ? undefined : 'test-only-key',
        snapgenSubmitImage: async (body: any) => {
          events.submits++;
          assert.equal(body.model, 'nano-banana-3');
          assert.equal(body.resolution, '8K');
          assert.equal(body.aspectRatio, '1:1');
          assert.equal(body.images.length, mode === 'i2i' ? 14 : 0);
          return { uuid: 'accepted-banana3-job' };
        },
        snapgenPollImage: async () => ({ url: 'https://provider.test/output.png' }),
        sendImageResult: async (_chat: number, _url: string, _caption: string, resolution: boolean | 'native' | '4K' | '8K') => {
          events.deliveries.push(resolution);
          return outcome !== 'low-resolution';
        },
        addSaldo: async (_id: number, amount: number) => { events.refunds.push(amount); },
        incrementKlingUsage: async () => 1, markGenSuccess: () => {},
        releaseGenerating: () => {}, formatRupiah: (n: number) => String(n),
        console: { log() {}, error() {} },
      });
      vm.runInContext(compile(runSource), withGenerationErrors(context));
      await context.runImage(1, 2, 3, 4, 'draw', {
        model: 'nano-banana-v3', priceKey: 'mage_banana3_8k', inputMode: mode,
        ratio: '1:1', imageUrls, backend: 'snapgen',
      });
      assert.deepEqual(events.charges, [500]);
      assert.deepEqual(events.refunds, outcome === 'success' ? [] : [500]);
      assert.equal(events.submits, outcome === 'no-key' ? 0 : 1);
      assert.equal(events.mageRuns, 0, 'Nano Banana 3 never uses Mage after the route switch');
      assert.equal(events.downloads, mode === 'i2i' ? 14 : 0);
      assert.deepEqual(events.deliveries, outcome === 'no-key' ? [] : ['8K']);
    }
  }
}
async function deliveryTests() {
  const from = source.indexOf('async function sendImageResult(');
  const to = source.indexOf('// ─── Background: Gemini Omni', from);
  for (const width of [1024, 4096]) for (const fallback of [false, true]) for (const quality of [true, 'native'] as const) {
    const buf = await sharp({ create: { width, height: width, channels: 3, background: 'white' } }).png().toBuffer();
    let photos = 0, documents = 0, hosted = 0;
    const context = vm.createContext({
      Buffer, sharp, console: { log() {}, error() {} }, describeError: String,
      telegramHttp: { get: async () => ({ data: buf }) },
      bot: { telegram: {
        sendPhoto: async () => { photos++; },
        sendDocument: async (_chat: number, media: any) => { documents++; assert.deepEqual(media.source, buf); if (fallback) throw Error('upload failed'); },
        sendMessage: async () => {},
      } },
      publishMedia: async (bytes: Buffer) => { hosted++; assert.deepEqual(bytes, buf); return 'https://our-domain.test/dl/output.png'; },
    });
    vm.runInContext(compile(source.slice(from, to)), withGenerationErrors(context));
    const acceptable = quality === 'native' || width >= 3840;
    assert.equal(await context.sendImageResult(1, 'https://provider.test/image.png', 'image', quality), acceptable);
    assert.equal(photos, 0, 'Never compress a 4K result through sendPhoto');
    assert.equal(documents, acceptable ? 1 : 0);
    assert.equal(hosted, acceptable && fallback ? 1 : 0);
  }
}
async function main() {
  await contractTests();
  await billingTests();
  await banana3SnapgenBillingTests();
  await deliveryTests();
   console.log('Banana Pro/2/Lite and Nano Banana 3 use their intended SnapGen routes, with 8K delivery checks, image references, pricing/refunds and no paid replay; legacy Renderful contracts also passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
