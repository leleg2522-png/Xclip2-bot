import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync('src/index.ts', 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
const declaration = ast.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'runSeedance25P3I2v');
assert(declaration, 'runSeedance25P3I2v exists');

const calls: any[][] = [];
const errors: string[] = [];
const context = vm.createContext({
  SEEDANCE25_P3_I2V_MAX_IMAGES: 10,
  SEEDANCE25_P2: { maxVideos: 10, maxAudios: 10 },
  SEEDANCE25_MAX_REFERENCE_SECONDS: 30,
  SEEDANCE25_P3_I2V_LABEL: 'Seedance 2.5 P3 I2V',
  SEEDANCE25_RATIOS: ['16:9', '9:16'],
  MODEL_PRICES: { seedance25_p3_i2v_15: 5500, seedance25_p3_i2v: 20000 },
  validateSeedanceImageMentions: (prompt: string, count: number) => {
    if (count > 0) assert.equal(prompt, 'Animate the subject in @1.');
    else assert.equal(prompt, 'Use the audio reference.');
  },
  retryTelegramFileRead: async (read: () => Promise<unknown>) => read(),
  bot: { telegram: {
    getFileLink: async (fileId: string) => ({ href: `https://telegram.example/${fileId}` }),
    editMessageText: async (_chat: number, _id: number, _inline: unknown, text: string) => { errors.push(text); },
  } },
  runPicsartSeedance25: async (...args: any[]) => { calls.push(args); },
});
vm.runInContext(ts.transpile(declaration.getText(ast), {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
}), context);

async function main() {
  const videoFiles = [{ fileId: 'video-1', mime: 'video/mp4', duration: 6 }];
  const audioFiles = [{ fileId: 'audio-1', mime: 'audio/ogg', duration: 4 }];
  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Animate the subject in @1.',
    ['photo-1', 'photo-2'], videoFiles, audioFiles, '9:16', 15,
  );
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 5), [1, 2, 3, 4, 'Animate the subject in @1.']);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][5])), [
    'https://telegram.example/photo-1',
    'https://telegram.example/photo-2',
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][6])), {
    provider: 'picsart',
    mode: 'reference',
    resolution: 1080,
    audio: true,
    ratio: '9:16',
  });
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][7])), [
    { url: 'https://telegram.example/video-1', mime: 'video/mp4', duration: 6 },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][8])), [
    { url: 'https://telegram.example/audio-1', mime: 'audio/ogg', duration: 4 },
  ]);
  assert.equal(calls[0][9], 5500);
  assert.equal(calls[0][10], 'Seedance 2.5 P3 I2V');
  assert.doesNotMatch(calls[0][10], /Picsart|Renderful|Edanbot|Posbot|Alriz|provider/i);
  assert.equal(calls[0][11], 15);
  assert.deepEqual(errors, []);

  await context.runSeedance25P3I2v(
    1, 2, 3, 4, 'Use the audio reference.', [],
    [], [{ fileId: 'audio-only', mime: 'audio/ogg', duration: 8 }], '16:9', 30,
  );
  assert.equal(calls.length, 2, 'P3 accepts P2-style audio-only references');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1][5])), []);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1][7])), []);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1][8])), [
    { url: 'https://telegram.example/audio-only', mime: 'audio/ogg', duration: 8 },
  ]);
  assert.equal(calls[1][9], 20000);
  assert.equal(calls[1][11], 30);

  await context.runSeedance25P3I2v(1, 2, 3, 4, 'bad', [], [], [], '4:3', 25);
  assert.equal(calls.length, 2, 'invalid references must not reach the paid Picsart route');
  assert.match(errors.join(' '), /Saldo tidak dipotong/);

  assert.match(source, /seedance25_p3_i2v: 20000/);
  assert.match(source, /seedance25_p3_i2v_15: 5500/);
  assert.match(source, /SEEDANCE25_P3_I2V_MAX_IMAGES = 10/);
  assert.match(source, /seedance25_p3_i2v_duration_15/);
  assert.match(source, /seedance25_p3_i2v_duration_30/);
  assert.match(source, /seedance25_p3_i2v_ratio_/);
  assert.match(source, /handleSeedance25P3I2vTxt/);
  assert.match(source, /P3 I2V[\s\S]{0,200}1080p/);
  assert.match(source, /runSeedance25P3I2v\([\s\S]{0,200}imageFileIds/);
  assert.match(source, /mode_posbot_s25_i2v\s*:\s*'seedance25_flash'/);
  assert.match(source, /MODEL_PRICES\.posbot_seedance25\)\}`, 'mode_posbot_s25_r2v'/);
  assert.doesNotMatch(source, /runEdanbotSeedance25Flash|edanbot_seedance25_p3/);
  console.log('Seedance 2.5 P3 I2V routes references to Picsart and 1080p finishing at Rp5.500/15s or Rp20.000/30s.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
