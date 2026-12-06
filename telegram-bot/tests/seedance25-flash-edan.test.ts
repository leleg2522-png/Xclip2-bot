import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS } from '../src/api-finder-seedance25';
import { validateSeedance25Prompt } from '../src/seedance25-prompt';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const declaration = ast.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25P3I2v');
assert(declaration, 'runSeedance25P3I2v exists');

async function main() {
  const requests: any[] = [];
  const published: any[] = [];
  const removed: string[] = [];
  const charges: number[] = [];
  const finalDeliveries: any[] = [];
  const progress: string[] = [];
  let publishCount = 0;
  let publicHostAvailable = true;
  const context = vm.createContext({
    Buffer,
    API_FINDER_API_KEY: 'test-key',
    API_FINDER_SEEDANCE25_MAX_AUDIOS: 10,
    API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS,
    SEEDANCE25_P3_I2V_MAX_IMAGES: 10,
    SEEDANCE25_MAX_REFERENCE_SECONDS: 30,
    SEEDANCE25_MAX_MEDIA_BYTES: 19 * 1024 * 1024,
    SEEDANCE25_MAX_TOTAL_BYTES: 100 * 1024 * 1024,
    SEEDANCE25_RATIOS: ['16:9', '9:16'],
    SEEDANCE25_P3_I2V_LABEL: 'Seedance 2.5 P3 I2V',
    MODEL_PRICES: { seedance25_p3_i2v: 20000 },
    MAX_PARALLEL_GENERATIONS_PER_USER: 3,
    hasPublicMediaHost: () => publicHostAvailable,
    validateSeedance25Prompt,
    validateSeedanceImageMentions: () => {},
    beginCharge: async (_dbUserId: number, price: number) => {
      charges.push(price);
      return { ok: true };
    },
    retryTelegramFileRead: async (read: () => Promise<unknown>) => read(),
    bot: { telegram: {
      getFileLink: async (fileId: string) => ({ href: `https://telegram.example/${fileId}` }),
      editMessageText: async (_chat: number, _id: number, _inline: unknown, text: string) => { progress.push(text); },
      sendMessage: async () => {},
      deleteMessage: async () => {},
    } },
    telegramHttp: { get: async () => ({ data: Buffer.from('mock media bytes') }) },
    detectMime: () => ({ mime: 'image/jpeg', ext: 'jpg' }),
    inspectSeedance25Media: async () => 4,
    publishMedia: async (...args: any[]) => {
      const url = `https://bot.example/dl/media-${++publishCount}`;
      published.push({ args, url });
      return url;
    },
    generateApiFinderSeedance25: async (input: any, options: any) => {
      requests.push({ input, apiKey: options.apiKey });
      options.onPoll('in_progress', 42);
      return { taskId: 'video_test_123', video: Buffer.from('mock result video') };
    },
    upscaleGeneratedVideo: async () => ({ url: 'https://bot.example/dl/final.mp4', upscaled: true }),
    sendResult: async (...args: any[]) => { finalDeliveries.push(args); return true; },
    incrementKlingUsage: async () => 1,
    markGenSuccess: () => {},
    removePublishedMedia: async (url: string) => { removed.push(url); },
    addSaldo: async () => {},
    releaseGenerating: () => {},
    notifyGenerationFailure: async (_chat: number, _msg: number, error: Error) => {
      throw error;
    },
    describeError: (error: Error) => error.message,
    chargeFailMsg: () => 'charge failed',
    formatRupiah: (value: number) => `Rp${value}`,
    console: { log() {}, error() {} },
  });
  vm.runInContext(ts.transpile(declaration.getText(ast), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  }), context);

  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1.',
    ['photo-1', 'photo-2'],
    [{ fileId: 'audio-1', mime: 'audio/ogg', duration: 4 }],
    '9:16',
  );
  assert.equal(charges.length, 1);
  assert.equal(charges[0], 20000);
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0].input)), {
    prompt: 'Animate the subject in @1.',
    ratio: '9:16',
    imageUrls: ['https://bot.example/dl/media-1', 'https://bot.example/dl/media-2'],
    audioUrls: ['https://bot.example/dl/media-3'],
  });
  assert.equal(requests[0].apiKey, 'test-key');
  assert.equal(published[2].args[4], 'audio/ogg', 'audio references retain a real audio MIME type');
  assert.equal(published[3].args[1], true, 'API Finder output is handed to the 1080p finisher');
  assert.equal(finalDeliveries.length, 1);
  assert.match(finalDeliveries[0][2], /30 detik · hasil 1080p/);
  assert.equal(removed.length, 4, 'hosted inputs and the native result are removed after processing');
  assert(progress.some(text => text.includes('40%')));

  const chargeCount = charges.length;
  const providerRequestCount = requests.length;
  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'x'.repeat(API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS + 1), ['photo-1'], [], '16:9',
  );
  assert.equal(charges.length, chargeCount, 'an over-limit prompt is rejected before charging');
  assert.equal(requests.length, providerRequestCount);
  assert.match(progress.at(-1), /prompt tidak valid/);

  context.API_FINDER_API_KEY = '';
  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1.', ['photo-1'], [], '16:9',
  );
  assert.equal(charges.length, chargeCount, 'missing API key is rejected before charging');
  assert.equal(requests.length, providerRequestCount);
  assert.match(progress.at(-1), /belum siap digunakan/);
  context.API_FINDER_API_KEY = 'test-key';
  publicHostAvailable = false;
  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1.', ['photo-1'], [], '16:9',
  );
  assert.equal(charges.length, chargeCount, 'missing public HTTPS host is rejected before charging');
  assert.equal(requests.length, providerRequestCount);

  const routeText = declaration.getText(ast);
  assert.equal(declaration.parameters.length, 8, 'the P3 route accepts image and audio refs, not video refs or selectable duration');
  assert.match(routeText, /generateApiFinderSeedance25/);
  assert.match(routeText, /upscaleGeneratedVideo/);
  assert.doesNotMatch(routeText, /runPicsartSeedance25|videoFiles|15 \| 30/);
  assert.match(source, /P3 I2V tidak menerima video referensi/);
  assert.doesNotMatch(source, /seedance25_p3_i2v_15|seedance25_p3_i2v_duration_15/);
  assert.match(source, /seedance25_p3_i2v: 20000/);
  assert.match(source, /mode_posbot_s25_r2v\s*:\s*'posbot_seedance25'/);
  console.log('P3 I2V uses API Finder Flat, rejects video refs, keeps only 30s, and finishes at 1080p.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
