import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { validateSeedance25Prompt } from '../src/seedance25-prompt';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const declaration = ast.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25P3I2v');
assert(declaration, 'runSeedance25P3I2v exists');

function harness(accountReady = true) {
  const routedJobs: any[] = [];
  const progress: string[] = [];
  const context = vm.createContext({
    SEEDANCE25_P3_I2V_MAX_IMAGES: 1,
    SEEDANCE25_P3_I2V_RATIOS: ['16:9'],
    SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS: 5_000,
    MAX_PARALLEL_GENERATIONS_PER_USER: 3,
    generating: new Map(),
    MODEL_PRICES: { seedance25_p3_i2v: 20_000 },
    SEEDANCE25_P3_I2V_LABEL: 'Seedance 2.5 P3 I2V',
    getAvailableEdanbotCookies: async () => accountReady ? [{ id: 3 }] : [],
    runSeedance25Edan480: async (...args: any[]) => { routedJobs.push(args); },
    validateSeedance25Prompt,
    validateSeedanceImageMentions: () => {},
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
    prompt: 'Animate the subject in @1.', imageFileIds: ['photo-1'],
  });
  assert.deepEqual(JSON.parse(JSON.stringify(success.routedJobs[0][1])), {
    label: 'Seedance 2.5 P3 I2V', price: 20_000, maxImages: 1,
  });

  const invalid = harness();
  await invalid.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1', 'photo-2'], '16:9',
  );
  assert.equal(invalid.routedJobs.length, 0, 'unsupported multi-image input is refused before charge');
  assert.match(invalid.progress.at(-1)!, /tepat 1 foto/);

  const unavailable = harness(false);
  await unavailable.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1'], '16:9',
  );
  assert.equal(unavailable.routedJobs.length, 0, 'empty Edanbot pool is rejected before debit');
  assert.match(unavailable.progress.at(-1)!, /Saldo belum dipotong/);

  const unsupportedRatio = harness();
  await unsupportedRatio.context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate @1.', ['photo-1'], '9:16',
  );
  assert.equal(unsupportedRatio.routedJobs.length, 0, 'unverified ratios are refused before charge');
  assert.match(unsupportedRatio.progress.at(-1)!, /rasio 16:9/);

  const routeText = declaration!.getText(ast);
  assert.equal(declaration!.parameters.length, 7, 'P3 accepts image references only and has fixed duration');
  assert.match(routeText, /getAvailableEdanbotCookies/);
  assert.match(routeText, /runSeedance25Edan480/);
  assert.doesNotMatch(routeText, /newtakeVideoStore|newtakeAccountPool|API_FINDER|generateApiFinder|audioFiles|publishMedia/);
  assert.match(source, /P3 I2V hanya menerima foto; referensi audio tidak didukung/);
  assert.match(source, /P3 I2V tidak menerima video referensi/);
  assert.match(source, /P3 I2V sementara tidak tersedia/);
  assert.match(source, /label: SEEDANCE25_P3_I2V_LABEL,[\s\S]*price,[\s\S]*maxImages: SEEDANCE25_P3_I2V_MAX_IMAGES/);
  assert.match(source, /SEEDANCE25_P3_I2V_RATIOS = \['16:9'\]/);
  assert.match(source, /async function runSeedance25Edan480[\s\S]*upscaleGeneratedVideo/);
  assert.match(source, /seedance25_p3_i2v: 20000/);
  assert.match(source, /mode_posbot_s25_r2v\s*:\s*'posbot_seedance25'/);
  console.log('Seedance P3 I2V routes through the Edanbot pool, enforces 1 image/16:9, preserves Rp20k and 1080p finishing; no paid API calls.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
