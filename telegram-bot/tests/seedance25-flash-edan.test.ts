import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { validateSeedance25Prompt } from '../src/seedance25-prompt';
import { mageP2Prompt } from '../src/mage-seedance25';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const declaration = ast.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25P3I2v');
assert(declaration, 'runSeedance25P3I2v exists');

function harness(accountReady = true) {
  const routedJobs: any[] = [];
  const progress: string[] = [];
  const context = vm.createContext({
    SEEDANCE25_P3_I2V_MAX_IMAGES: 10,
    SEEDANCE25_P3_I2V_RATIOS: ['16:9'],
    SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS: 20_000,
    MAX_PARALLEL_GENERATIONS_PER_USER: 3,
    generating: new Map(),
    MODEL_PRICES: { seedance25_p3_i2v: 8_500 },
    SEEDANCE25_P3_I2V_LABEL: 'Seedance 2.5 P3',
    mageP2Prompt,
    mageSeedance26FlashReady: accountReady,
    mageKeyPool: { availableFlashCount: async () => accountReady ? 1 : 0 },
    mageSeedance26FlashRunner: { run: async (...args: any[]) => { routedJobs.push(args); } },
    validateSeedance25Prompt,
    validateSeedanceImageMentions: () => {},
    chargeFailMsg: () => 'busy',
    bot: { telegram: {
      editMessageText: async (_chat: number, _id: number, _inline: unknown, text: string) => { progress.push(text); },
    } },
    chargeFailMsg: () => 'busy',
    formatRupiah: (value: number) => `Rp${value}`,
    describeError: (error: Error) => error.message,
    console: { log() {}, error() {} },
  });
  vm.runInContext(ts.transpile(declaration!.getText(ast), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  }), context);
  return { context, routedJobs, progress };
}

async function main() {
  const success = harness();
  await success.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1.', ['photo-1'], '16:9',
  );
  assert.equal(success.routedJobs.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(success.routedJobs[0][0])), {
    userId: 2, dbUserId: 3, chatId: 1, statusMsgId: 4,
    prompt: 'Animate the subject in @image1.', ratio: '16:9', imageFileIds: ['photo-1'],
    product: 'seedance25_p3_i2v',
  });
  assert.equal(success.routedJobs[0][1], 8_500, 'P3 uses its own Rp8.500 price');

  const maxPrompt = harness();
  await maxPrompt.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'x'.repeat(20_000), ['photo-1'], '16:9',
  );
  assert.equal(maxPrompt.routedJobs.length, 1, 'P3 accepts a prompt of 20,000 characters');

  const overMaxPrompt = harness();
  await overMaxPrompt.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'x'.repeat(20_001), ['photo-1'], '16:9',
  );
  assert.equal(overMaxPrompt.routedJobs.length, 0, 'P3 rejects prompts over 20,000 characters');

  const tenImages = harness();
  const tenImageIds = Array.from({ length: 10 }, (_, index) => `photo-${index + 1}`);
  await tenImages.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1 and @10.', tenImageIds, '16:9',
  );
  assert.equal(tenImages.routedJobs.length, 1, 'ten Mage-supported image references are accepted');
  assert.equal(tenImages.routedJobs[0][0].imageFileIds.length, 10);
  assert.match(tenImages.routedJobs[0][0].prompt, /@image1/);
  assert.match(tenImages.routedJobs[0][0].prompt, /@image10/);

  const invalid = harness();
  await invalid.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', Array.from({ length: 11 }, (_, index) => `photo-${index + 1}`), '16:9',
  );
  assert.equal(invalid.routedJobs.length, 0, 'more than ten images are refused before charge');
  assert.match(invalid.progress.at(-1)!, /1–10 foto/);

  const unavailable = harness(false);
  await unavailable.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1'], '16:9',
  );
  assert.equal(unavailable.routedJobs.length, 0, 'empty Mage Flash pool is rejected before debit');
  assert.match(unavailable.progress.at(-1)!, /Saldo belum dipotong/);

  const unsupportedRatio = harness();
  await unsupportedRatio.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1'], '9:16',
  );
  assert.equal(unsupportedRatio.routedJobs.length, 0, 'unverified ratios are refused before charge');
  assert.match(unsupportedRatio.progress.at(-1)!, /rasio 16:9/);

  const routeText = declaration!.getText(ast);
  assert.equal(declaration!.parameters.length, 7, 'P3 accepts image references only and has fixed duration');
  assert.match(routeText, /mageSeedance26FlashReady/);
  assert.match(routeText, /mageSeedance26FlashRunner\.run/);
  assert.doesNotMatch(routeText, /getAvailableEdanbotCookies|runSeedance25Edan480/);
  assert.doesNotMatch(routeText, /newtakeVideoStore|newtakeAccountPool|API_FINDER|generateApiFinder|audioFiles|publishMedia/);
  assert.match(source, /SEEDANCE25_P3_I2V_LABEL} hanya menerima foto; referensi audio tidak didukung/);
  assert.match(source, /SEEDANCE25_P3_I2V_LABEL} tidak menerima video referensi/);
  assert.match(source, /SEEDANCE25_P3_I2V_LABEL} sementara tidak tersedia/);
  assert.match(source, /SEEDANCE25_P3_I2V_RATIOS = \['16:9'\]/);
  assert.match(source, /const SEEDANCE25_P3_I2V_LABEL = 'Seedance 2\.5 P3'/);
  assert.match(source, /const SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS = 20_000/);
  assert.match(source, /async function runSeedance25Edan480[\s\S]*upscaleGeneratedVideo/);
  assert.match(source, /seedance25_p3_i2v: 8500/);
  assert.match(source, /mode_posbot_s25_r2v\s*:\s*'posbot_seedance25'/);
  assert.match(source, /SEEDANCE25_P3_I2V_LABEL} · 16:9 · 30 detik · 480p/);
  const mageDelivery = source.slice(
    source.indexOf('const mageSeedance26FlashRunner'),
    source.indexOf('const mageSeedance26FlashBot'),
  );
  assert.doesNotMatch(mageDelivery, /upscaleGeneratedVideo|normalizeFlora1080|publishMedia/);
  console.log('Seedance 2.5 P3 uses Mage 2.6 Flash at Rp8.500, native 480p, up to 10 images/16:9, indexed references, no finishing or provider leak; no paid API calls.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
