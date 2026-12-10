import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { newtakeModel, validateNewtakeVideo } from '../src/newtake-video';
import { validateSeedance25Prompt } from '../src/seedance25-prompt';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const declaration = ast.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25P3I2v');
assert(declaration, 'runSeedance25P3I2v exists');

function harness(accountReady = true) {
  const creates: any[] = [];
  const progress: string[] = [];
  const localJobs = new Set<string>();
  let ticks = 0;
  let releases = 0;
  const context = vm.createContext({
    Buffer,
    crypto: { randomUUID: () => 'p3-order-test' },
    SEEDANCE25_P3_I2V_MAX_IMAGES: 10,
    SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS: 5_000,
    SEEDANCE25_MAX_MEDIA_BYTES: 19 * 1024 * 1024,
    SEEDANCE25_MAX_TOTAL_BYTES: 100 * 1024 * 1024,
    SEEDANCE25_RATIOS: ['16:9', '9:16'],
    MAX_PARALLEL_GENERATIONS_PER_USER: 3,
    newtakeModel,
    newtakeVideoReady: true,
    newtakeAccountPool: { hasPower: async (power: number) => accountReady && power === 600 },
    newtakeVideoStore: {
      create: async (...args: any[]) => { creates.push(args); return 'created'; },
      get: async () => undefined,
    },
    newtakeVideoWorker: { tick: async () => { ticks++; } },
    newtakeLocalJobs: localJobs,
    generating: new Map(),
    downloadMageP2Image: async (fileId: string) => Buffer.from(`source:${fileId}`),
    sharp: () => ({
      rotate() { return this; },
      resize() { return this; },
      flatten() { return this; },
      jpeg() { return this; },
      toBuffer: async () => ({ data: Buffer.from('normalized-jpeg'), info: { width: 512, height: 512 } }),
    }),
    validateSeedance25Prompt,
    validateSeedanceImageMentions: () => {},
    validateNewtakeVideo,
    bot: { telegram: {
      editMessageText: async (_chat: number, _id: number, _inline: unknown, text: string) => { progress.push(text); },
    } },
    releaseGenerating: () => { releases++; },
    chargeFailMsg: () => 'busy',
    formatRupiah: (value: number) => `Rp${value}`,
    describeError: (error: Error) => error.message,
    console: { log() {}, error() {} },
  });
  vm.runInContext(ts.transpile(declaration!.getText(ast), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  }), context);
  return { context, creates, progress, localJobs, ticks: () => ticks, releases: () => releases };
}

async function main() {
  const success = harness();
  await success.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1 and @2.', ['photo-1', 'photo-2'], '9:16',
  );
  assert.equal(success.creates.length, 1);
  assert.equal(success.creates[0][0], 'p3-order-test');
  assert.equal(success.creates[0][1], 3);
  assert.equal(success.creates[0][2], 1);
  assert.equal(success.creates[0][3], 20000);
  const input = success.creates[0][4];
  assert.equal(input.model, 'p3_i2v');
  assert.equal(input.duration, 30);
  assert.equal(input.ratio, '9:16');
  assert.equal(input.images.length, 2);
  assert.equal(input.images[0].width, 512);
  assert.equal(input.images[1].height, 512);
  assert.equal(success.localJobs.has('p3-order-test'), true);
  assert.equal(success.ticks(), 1, 'the durable Newtake worker is woken after queueing');
  assert.match(success.progress.at(-1)!, /480p source.*1080p/);
  assert.equal(success.releases(), 0, 'the queued job retains its local generation slot');

  const invalid = harness();
  await invalid.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'x'.repeat(5001), ['photo-1'], '16:9',
  );
  assert.equal(invalid.creates.length, 0, 'invalid prompts are rejected before debit');
  assert.equal(invalid.releases(), 1);
  assert.match(invalid.progress.at(-1)!, /belum berhasil disiapkan/);

  const unavailable = harness(false);
  await unavailable.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1'], '16:9',
  );
  assert.equal(unavailable.creates.length, 0, 'unavailable pool is rejected before debit');
  assert.equal(unavailable.releases(), 0);
  assert.match(unavailable.progress.at(-1)!, /Saldo belum dipotong/);

  const routeText = declaration!.getText(ast);
  assert.equal(declaration!.parameters.length, 7, 'P3 accepts image references only and has fixed duration');
  assert.doesNotMatch(routeText, /API_FINDER|generateApiFinder|beginCharge|audioFiles|publishMedia/);
  assert.match(source, /P3 I2V hanya menerima foto; referensi audio tidak didukung/);
  assert.match(source, /P3 I2V tidak menerima video referensi/);
  assert.match(source, /P3 I2V sementara tidak tersedia/);
  assert.doesNotMatch(source, /P3 I2V (?:di Newtake|Newtake sementara)/);
  assert.match(source, /input\.model === 'p3_i2v'\)\s*\{\s*const native = await downloadBuffer\(url\);\s*await prepareNewtakeDelivery\(native\.buf, input\);[\s\S]*upscaleGeneratedVideo/);
  assert.match(source, /SEEDANCE25_P3_I2V_FINISH_FAILED/);
  assert.match(source, /seedance25_p3_i2v: 20000/);
  assert.match(source, /mode_posbot_s25_r2v\s*:\s*'posbot_seedance25'/);
  console.log('Seedance P3 I2V queues through Newtake, rejects audio/video refs, preserves Rp20k/30s, and requires 1080p finishing; no paid API calls.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
