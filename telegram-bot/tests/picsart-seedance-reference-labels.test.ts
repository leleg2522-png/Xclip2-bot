import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as labels from '../src/seedance-reference-labels';
import { createSeedance25P2Bot } from '../src/seedance25-edan-bot';
import { SEEDANCE25_P2, validateP2References } from '../src/seedance25-edan';
import { validateSeedance25Prompt } from '../src/seedance25-prompt';

const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
function compile(names: string[]) {
  return ts.transpileModule(ast.statements.filter(n => ts.isFunctionDeclaration(n) && names.includes(n.name?.text ?? ''))
    .map(n => n.getText(ast)).join('\n'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
}
function harness(model = 'seedance_2') {
  let state: any = { mode: 'picsart_i2v_wait_image', dbUserId: 1, picsartI2vModel: model, picsartI2vRatio: '9:16' };
  const jobs: any[][] = [], messages: string[] = [], links: string[] = [];
  const isSeedance2I2vModel = (key: string) => ['seedance_2', 'seedance_2_mini', 'seedance_2_fast'].includes(key);
  const context = vm.createContext({
    ...labels, validateSeedance25Prompt, SEEDANCE25_MAX_IMAGES: 30,
    getSession: () => state, setSession: (_id: number, patch: any) => { state = { ...state, ...patch }; },
    isSeedance2I2vModel, isPicsartI2vModelKey: isSeedance2I2vModel,
    supportsMultiplePicsartI2vImages: () => true,
    maxPicsartI2vImages: () => 5, picsartI2vAddPhotoKeyboard: () => ({}),
    seedance25InputKeyboard: () => ({}),
    picsart: { PICSART_I2V_MODELS: Object.fromEntries(['seedance_2', 'seedance_2_mini', 'seedance_2_fast']
      .map(key => [key, { label: key, settingsLabel: '15 detik' }])) },
    requireLogin: async () => true, getCooldownRemainingMs: () => 0,
    validateSeedance25Request() {}, retryTelegramFileRead: async (read: any) => read(),
    retryTelegramRateLimit: async (send: any) => send(),
    bot: { telegram: { getFileLink: async (id: string) => {
      if (id === 'first') await new Promise(resolve => setTimeout(resolve, 5));
      links.push(id); return { href: `https://example.test/${id}` };
    } } },
    runPicsartI2v: async (...args: any[]) => { jobs.push(args); },
    runPicsartSeedance25: async (...args: any[]) => { jobs.push(args); },
    console: { error() {} },
  });
  vm.runInContext(compile(['handleImageInput', 'submitPicsartI2vPrompt', 'submitSeedance25Prompt']), context);
  const doneStart = source.indexOf("  if (data === 'picsart_i2v_photos_done') {");
  const doneEnd = source.indexOf("\n  if (data.startsWith('mode_pi2v_'))", doneStart);
  assert.ok(doneStart >= 0 && doneEnd > doneStart);
  vm.runInContext(ts.transpileModule(
    `async function finishImages(ctx) { const data = 'picsart_i2v_photos_done'; const userId = ctx.from.id;\n${source.slice(doneStart, doneEnd)}\n}`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, context);
  const ctx = (message: any = {}) => ({ from: { id: 1 }, chat: { id: 1 }, message,
    editMessageText: async (text: string) => { messages.push(text); },
    reply: async (text: string) => { messages.push(text); return { message_id: 10 }; } });
  return { state: () => state, patch: (patch: any) => { state = { ...state, ...patch }; }, jobs, messages, links,
    image: (id: string) => context.handleImageInput(ctx(), '', id),
    staleImage: () => context.handleImageInput(ctx(), 'https://example.test/old-flow.jpg', 'old-flow'),
    prompt: (text: string) => context.submitPicsartI2vPrompt(ctx(), text),
    done: (editFails = false) => context.finishImages({ ...ctx(),
      ...(editFails ? { editMessageText: async () => { throw Error('message cannot be edited'); } } : {}) }),
    primaryPrompt: (text: string) => context.submitSeedance25Prompt(ctx(), text),
  };
}
async function i2v() {
  for (const model of ['seedance_2', 'seedance_2_mini', 'seedance_2_fast']) {
    const h = harness(model);
    const one = harness(model);
    await one.image('single');
    await one.done();
    assert.equal(one.state().mode, 'picsart_i2v_wait_prompt');
    assert.match(one.messages.at(-1)!, /1 foto acuan/);
    await h.staleImage();
    assert.equal(h.state().picsartSeedanceImageFileIds, undefined);
    h.messages.length = 0;
    await Promise.all([h.image('first'), h.image('second')]);
    assert.deepEqual(Array.from(h.state().picsartSeedanceImageFileIds), ['first', 'second']);
    assert.equal(h.links.length, 0, 'Reserve labels without waiting for Telegram file links');
    assert.match(h.messages[0], /@1/);
    assert.match(h.messages[1], /@2/);
    await h.image('first');
    assert.equal(h.state().picsartSeedanceImageFileIds.length, 2);
    await h.done();
    assert.equal(h.state().mode, 'picsart_i2v_wait_prompt');
    assert.match(h.messages.at(-1)!, /2 foto acuan/);
    assert.match(h.messages.at(-1)!, /@1/);
    assert.match(h.messages.at(-1)!, /@2/);
    await h.prompt('Use @3');
    assert.equal(h.jobs.length, 0);
    assert.equal(h.state().mode, 'picsart_i2v_wait_prompt');
    await h.prompt('@2 left; @1 right');
    await h.prompt('@2 left; @1 right');
    assert.equal(h.jobs.length, 1);
    assert.equal(h.jobs[0][4], '@2 left; @1 right');
    assert.deepEqual(Array.from(h.jobs[0][5].imageFileIds), ['first', 'second']);
    assert.equal(h.state().picsartSeedanceImageFileIds, undefined);
    const cap = harness(model);
    for (let i = 0; i < 6; i++) await cap.image(`photo-${i}`);
    assert.equal(cap.state().picsartSeedanceImageFileIds.length, 5);
    assert.match(cap.messages.at(-1)!, /Maksimal 5/);
    await cap.done(true);
    assert.equal(cap.state().mode, 'picsart_i2v_wait_prompt');
    assert.match(cap.messages.at(-1)!, /5 foto acuan/);
    assert.match(cap.messages.at(-1)!, /Langkah terakhir/);
    await cap.done();
    assert.equal(cap.jobs.length, 0, 'Repeating continue must never generate or charge');
    const empty = harness(model);
    await empty.done();
    assert.equal(empty.state().mode, 'picsart_i2v_wait_image');
    assert.match(empty.messages.at(-1)!, /minimal 1 foto/);
    await empty.image('first');
    for (const pending of [
      { picsartI2vPendingImages: 1 },
      { seedanceAudioDraft: { pending: ['audio'] } },
    ]) {
      empty.patch(pending);
      await empty.done();
      assert.equal(empty.state().mode, 'picsart_i2v_wait_image');
      empty.patch({ picsartI2vPendingImages: 0, seedanceAudioDraft: undefined });
    }
    empty.patch({ mode: 'idle' });
    await empty.done();
    assert.equal(empty.state().mode, 'idle', 'Old continue button cannot reopen a finished session');
  }
  const urls = harness('kling_v4');
  urls.patch({ picsartI2vDisplayLabel: 'Kling 4', picsartI2vImageUrls: ['https://example.test/reference.jpg'] });
  await urls.done();
  assert.equal(urls.state().mode, 'picsart_i2v_wait_prompt');
  assert.match(urls.messages.at(-1)!, /1 foto acuan/);
  const video = harness('wan_v3');
  video.patch({ picsartI2vDisplayLabel: 'Wan 3', picsartI2vVideoFileId: 'video-reference' });
  await video.done();
  assert.equal(video.state().mode, 'picsart_i2v_wait_image');
  assert.equal(video.jobs.length, 0, 'the retired reference flow must not submit a Wan job');
  assert.match(video.messages.at(-1)!, /minimal 1 foto/);
}
async function primary() {
  const h = harness();
  h.patch({ mode: 'oneover_wait_image', seedance25Settings: { provider: 'picsart', mode: 'reference', resolution: 1080, audio: true, ratio: '9:16' },
    seedance25ImageFileIds: [], seedance25Videos: [], seedance25Audios: [] });
  await h.staleImage();
  assert.equal(h.state().seedance25ImageFileIds.length, 0);
  h.messages.length = 0;
  await h.image('first'); await h.image('second');
  assert.match(h.messages[0], /@1/); assert.match(h.messages[1], /@2/);
  h.patch({ mode: 'oneover_wait_prompt' });
  await h.primaryPrompt('Use @3');
  assert.equal(h.jobs.length, 0);
  assert.equal(h.state().mode, 'oneover_wait_prompt');
  const prompt = '人物 @2 在左边，@1 在右边。';
  await h.primaryPrompt(prompt);
  assert.equal(h.jobs.length, 1);
  assert.equal(h.jobs[0][4], prompt);
  assert.deepEqual(Array.from(h.jobs[0][5]), ['https://example.test/first', 'https://example.test/second']);
  assert.deepEqual(h.links, ['second', 'first'], 'Completion order differs but reference order stays fixed');
}
async function p2() {
  let state: any = { mode: 's25p2_wait_media', dbUserId: 1,
    seedance25P2: { id: 'draft', ratio: '9:16', refs: [], pending: [] } };
  const messages: string[] = [], jobs: any[] = [];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const controller = createSeedance25P2Bot({
    getSession: () => state, setSession: (_id, patch) => { state = { ...state, ...patch }; },
    quote: async () => ({ price: 20000, notice: '' }), cooldown: () => 0,
    download: async id => { if (id === 'first') await gate; return Buffer.from(id === 'txt' ? '@2 left; @1 right' : 'image'); },
    inspect: async () => ({}), run: async job => { jobs.push(job); },
  });
  const ctx = (id: number, message: any) => ({ from: { id: 1 }, chat: { id: 1 }, message: { message_id: id, ...message },
    reply: async (text: string) => { messages.push(text); return { message_id: 4 }; },
    editMessageText: async (text: string) => { messages.push(text); } });
  const first = controller.message(ctx(10, { photo: [{ file_id: 'first' }] }));
  await controller.message(ctx(11, { photo: [{ file_id: 'second' }] }));
  assert.doesNotMatch(messages.at(-1)!, /Gambar: @1/, 'Do not assign a premature label while earlier images are pending');
  release(); await first;
  assert.deepEqual(state.seedance25P2.refs.map((ref: any) => ref.fileId), ['first', 'second']);
  await controller.callback(ctx(12, {}), 's25p2_done:draft');
  assert.match(messages.at(-1)!, /Gambar: @1, @2/);
  await controller.message(ctx(13, { text: 'Use @3' }));
  assert.equal(jobs.length, 0);
  await controller.message(ctx(14, { document: { file_id: 'txt', file_name: 'prompt.txt' } }));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].prompt, '@2 left; @1 right');
  const calls: any[][] = [];
  const context = vm.createContext({
    ...labels, validateSeedance25Prompt, validateP2References, SEEDANCE25_P2,
    MODEL_PRICES: { seedance25_p2: 20000 }, mageP2Ready: true,
    db: {},
    seedance25P2WeekendPromoStatus: async () => ({ active: false }),
    seedance25P2WeekendPromoPrice: (_key: string, price: number) => price,
    retryTelegramFileRead: async (read: any) => read(),
    bot: { telegram: { getFileLink: async (id: string) => ({ href: `https://example.test/${id}` }) } },
    mageP2Runner: { run: async (...args: any[]) => { calls.push(args); } },
  });
  vm.runInContext(compile(['runSeedance25P2']), context);
  await context.runSeedance25P2({ ...jobs[0], refs: [...jobs[0].refs].reverse() });
  assert.equal(calls[0][0].prompt, '@2 left; @1 right');
  assert.equal(calls[0][1], 20000);
}
async function main() {
  await i2v(); await primary(); await p2();
  console.log('Picsart reference labels: Mini/Fast/Standard, primary 2.5 and P2, exact prompt preservation, TXT, reversed downloads, limits and duplicate-claim protection passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
