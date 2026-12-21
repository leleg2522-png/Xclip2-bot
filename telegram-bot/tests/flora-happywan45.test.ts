import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import {
  buildFloraHappyWan45Params,
  generateFloraHappyWan45,
  resolveFloraHappyWan45Model,
  type FloraHappyWan45Api,
} from '../src/flora-happywan45';
import { createFloraHappyWan45Bot } from '../src/flora-happywan45-bot';
import { generationErrorMessage } from '../src/generation-errors';

const options = (items: string[]) => items.map(value => ({ value }));
const catalog = [
  {
    model_id: 'acct-base-text', name: 'HappyWan', type: 'video', capabilities: ['text-to-video'],
    params: [
      { name: 'duration', type: 'string', options: options(['5', '45']) },
      { name: 'resolution', type: 'string', options: options(['480p', '720p']) },
      { name: 'aspect_ratio', type: 'string', options: options(['auto', '16:9', '9:16']) },
      { name: 'audio', type: 'bool', default: true },
    ],
  },
  {
    model_id: 'acct-prime-text', name: 'HappyWan Prime', type: 'video', capabilities: ['text-to-video'],
    params: [
      { name: 'duration', type: 'string', options: options(['45']) },
      { name: 'resolution', type: 'string', options: options(['480p']) },
      { name: 'aspect_ratio', type: 'string', options: options(['16:9']) },
    ],
  },
  {
    model_id: 'acct-base-image', name: 'HappyWan', type: 'video', capabilities: ['image-to-video'],
    params: [
      { name: 'image_url', type: 'string', required: true },
      { name: 'duration', type: 'string', options: options(['5', '45']) },
      { name: 'resolution', type: 'string', options: options(['480p', '720p']) },
      { name: 'aspect_ratio', type: 'string', options: options(['auto', '16:9', '9:16']) },
      { name: 'audio', type: 'bool', default: true },
    ],
  },
  {
    model_id: 'acct-base-image-array', name: 'HappyWan', type: 'video', capabilities: ['audio-image-to-video'],
    params: [
      { name: 'image_urls', type: 'string[]', required: false, default: [] },
      { name: 'duration', type: 'string', options: options(['5', '45']) },
      { name: 'resolution', type: 'string', options: options(['480p', '720p']) },
      { name: 'aspect_ratio', type: 'string', options: options(['auto', '16:9', '9:16']) },
      { name: 'audio', type: 'bool', default: true },
    ],
  },
];

function fakeApi(overrides: Partial<FloraHappyWan45Api> = {}) {
  const keys = ['key-one', 'key-two'];
  const events: string[] = [];
  const api: FloraHappyWan45Api = {
    getKey: async skipped => keys.find(key => !skipped.has(key)) ?? null,
    markDead: async key => { events.push(`dead:${key}`); },
    workspace: async key => ({ workspaceId: `${key}-ws`, projectId: 'prj_test' }),
    models: async () => catalog,
    upload: async (_key, _workspaceId, image) => {
      events.push(`upload:${image.name}`);
      return `https://flora.test/${image.name}`;
    },
    generate: async (_key, _workspace, modelId, params) => {
      events.push(`submit:${modelId}:${JSON.stringify(params)}`);
      return 'run_123';
    },
    poll: async (_key, runId, timeout) => {
      events.push(`poll:${runId}:${timeout}`);
      return 'https://flora.test/output.mp4';
    },
    exhausted: error => [401, 402, 403].includes(Number((error as any)?.response?.status))
      || String((error as Error)?.message ?? error).includes('BILLING_NOT_ENOUGH_CREDITS'),
    submitRejected: error => [400, 401, 402, 403, 422, 429].includes(Number((error as any)?.response?.status)),
    ...overrides,
  };
  return { api, events };
}

async function contractAndSafetyTests() {
  assert.deepEqual(resolveFloraHappyWan45Model(catalog, 'text-to-video', '16:9'), {
    modelId: 'acct-base-text', audio: true,
  });
  assert.deepEqual(resolveFloraHappyWan45Model(catalog, 'image-to-video', '9:16'), {
    modelId: 'acct-base-image-array', audio: true,
  });
  assert.deepEqual(buildFloraHappyWan45Params('text-to-video', '16:9'), {
    duration: '45', resolution: '480p', aspect_ratio: '16:9', audio: true,
  });
  assert.deepEqual(buildFloraHappyWan45Params('text-to-video', '16:9', undefined, false), {
    duration: '45', resolution: '480p', aspect_ratio: '16:9',
  });
  assert.deepEqual(buildFloraHappyWan45Params('image-to-video', '9:16', ['https://flora.test/image.jpg'], true), {
    duration: '45', resolution: '480p', aspect_ratio: '9:16', image_urls: ['https://flora.test/image.jpg'], audio: true,
  });
  assert.throws(() => buildFloraHappyWan45Params('image-to-video', '9:16'), /IMAGE_REQUIRED/);
  assert.throws(() => buildFloraHappyWan45Params('image-to-video', '9:16',
    Array.from({ length: 11 }, (_, i) => `https://flora.test/${i}.jpg`)), /IMAGE_REQUIRED/);
  assert.throws(() => resolveFloraHappyWan45Model(catalog, 'text-to-video', '4:3'), /UNSUPPORTED_PARAMETERS/);
  assert.throws(() => resolveFloraHappyWan45Model(catalog.map(row =>
    row.model_id === 'acct-base-text'
      ? { ...row, params: row.params.map(param => param.name === 'duration'
        ? { ...param, options: options(['5']) } : param) }
      : row), 'text-to-video', '16:9'), /UNSUPPORTED_PARAMETERS/);

  const image = async () => ({ buffer: Buffer.from('fake-jpeg'), name: 'reference.jpg', mime: 'image/jpeg' });
  const success = fakeApi();
  const result = await generateFloraHappyWan45({ prompt: '  cinematic scene  ', ratio: '9:16', images: [image] }, success.api);
  assert.deepEqual(result, { runId: 'run_123', url: 'https://flora.test/output.mp4' });
  assert.ok(success.events.some(event => event.includes('acct-base-image-array')));
  assert.ok(success.events.some(event => event.includes('"image_urls":["https://flora.test/reference.jpg"]')));
  assert.ok(success.events.includes('poll:run_123:1800000'));
  const tenImages = fakeApi();
  const loaders = Array.from({ length: 10 }, (_, i) => async () => ({
    buffer: Buffer.from(`image-${i}`), name: `reference-${i + 1}.jpg`, mime: 'image/jpeg',
  }));
  await generateFloraHappyWan45({ prompt: 'ten image references', ratio: '16:9', images: loaders }, tenImages.api);
  const tenSubmit = tenImages.events.find(event => event.startsWith('submit:'))!;
  assert.equal(JSON.parse(tenSubmit.slice(tenSubmit.indexOf('{'))).image_urls.length, 10);
  assert.equal(tenImages.events.filter(event => event.startsWith('upload:')).length, 10);
  const textOnly = fakeApi();
  await generateFloraHappyWan45({ prompt: 'text-only sample', ratio: 'auto' }, textOnly.api);
  assert.ok(textOnly.events.some(event => event.includes('acct-base-text')));
  assert.ok(textOnly.events.some(event => event.includes('"aspect_ratio":"auto"')));

  const unsupported = fakeApi({ models: async key => key === 'key-one' ? [] : catalog });
  await generateFloraHappyWan45({ prompt: 'test', ratio: '16:9' }, unsupported.api);
  assert.equal(unsupported.events.filter(event => event.startsWith('submit:')).length, 1);
  assert.equal(unsupported.events.includes('dead:key-one'), false);

  let definiteRejectCalls = 0;
  const rejected = fakeApi({
    generate: async key => {
      definiteRejectCalls++;
      if (key === 'key-one') throw Object.assign(Error('HTTP 403'), { response: { status: 403 } });
      return 'run_456';
    },
  });
  await generateFloraHappyWan45({ prompt: 'test', ratio: '16:9' }, rejected.api);
  assert.equal(definiteRejectCalls, 2, 'a definite rejection can rotate to another key');
  assert.deepEqual(rejected.events.filter(event => event.startsWith('dead:')), ['dead:key-one']);

  let ambiguousCalls = 0;
  const ambiguous = fakeApi({
    generate: async () => { ambiguousCalls++; throw Error('connection lost'); },
  });
  await assert.rejects(generateFloraHappyWan45({ prompt: 'test', ratio: '16:9' }, ambiguous.api),
    /SUBMIT_UNCERTAIN/);
  assert.equal(ambiguousCalls, 1, 'ambiguous submit is never replayed');

  let pollCalls = 0;
  const acceptedFailure = fakeApi({
    poll: async () => { pollCalls++; throw Error('FLORA_RUN_FAILED: BILLING_NOT_ENOUGH_CREDITS'); },
  });
  await assert.rejects(generateFloraHappyWan45({ prompt: 'test', ratio: '16:9' }, acceptedFailure.api),
    /BILLING_NOT_ENOUGH_CREDITS/);
  assert.equal(pollCalls, 1);
  assert.deepEqual(acceptedFailure.events.filter(event => event.startsWith('dead:')), ['dead:key-one']);
}

async function wizardTests() {
  let state: any = { mode: 'idle', dbUserId: 77 };
  const jobs: any[] = [];
  const replies: string[] = [];
  const bot = createFloraHappyWan45Bot({
    getSession: () => state,
    setSession: (_userId, patch) => { state = { ...state, ...patch }; },
    available: () => true,
    price: () => 15_000,
    cooldownMs: () => 0,
    formatCooldown: () => '1 menit',
    download: async id => Buffer.from(`jpeg-${id}`),
    inspect: async () => {},
    run: async job => { jobs.push(job); },
    failed: () => { throw Error('unexpected background failure'); },
  });
  const ctx = (message: any = {}, messageId = 1) => ({
    from: { id: 10 }, chat: { id: 20 }, message: { ...message, message_id: messageId },
    reply: async (text: string) => { replies.push(text); return { message_id: 88 }; },
    editMessageText: async (text: string) => { replies.push(text); },
  });

  await bot.callback(ctx(), 'mode_flora_happywan45');
  assert.equal(state.mode, 'flora_happywan45_wait_ratio');
  assert.match(replies.at(-1)!, /HappyWAN.*45 detik.*480p.*audio.*Rp15\.000/);
  assert.doesNotMatch(replies.at(-1)!, /Flora|provider/i);
  await bot.callback(ctx(), 'flora_happywan45_ratio_21_9');
  await Promise.all(Array.from({ length: 10 }, (_, index) => bot.message(ctx({
    photo: [{ file_id: `image-${index + 1}`, file_size: 100 }],
  }, index + 2))));
  await bot.message(ctx({ photo: [{ file_id: 'image-11', file_size: 100 }] }, 12));
  assert.match(replies.at(-1)!, /Maksimal 10 gambar/);
  await bot.message(ctx({ text: '  a character walks through a garden  ' }, 13));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].prompt, 'a character walks through a garden');
  assert.equal(jobs[0].aspectRatio, '21:9');
  assert.equal(jobs[0].imageFileIds.length, 10);
  assert.deepEqual(jobs[0].imageFileIds, Array.from({ length: 10 }, (_, index) => `image-${index + 1}`));
  assert.equal(state.mode, 'idle');

  state = { mode: 'idle', dbUserId: 77 };
  await bot.callback(ctx(), 'mode_flora_happywan45');
  await bot.callback(ctx(), 'flora_happywan45_ratio_auto');
  await bot.message(ctx({ text: 'text only clip' }, 4));
  assert.equal(jobs.length, 2);
  assert.equal(jobs[1].aspectRatio, 'auto');
  assert.deepEqual(jobs[1].imageFileIds, []);
  for (const text of replies) assert.doesNotMatch(text, /\bflora(?:\s*ai)?\b|provider/i);
  const providerError = Object.assign(new Error('Flora API returned HTTP 402'), { response: { status: 402 } });
  assert.doesNotMatch(generationErrorMessage(providerError), /\bflora(?:\s*ai)?\b|provider/i);

  const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const route = ast.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'runFloraHappyWan45');
  assert(route, 'HappyWAN Flora route is wired into the billing runner');
  const routeText = route.getText(ast);
  assert.match(routeText, /beginCharge/);
  assert.match(routeText, /generateFloraHappyWan45/);
  assert.match(routeText, /addSaldo\(job\.dbUserId, price\)/);
  assert.match(routeText, /floraPollRun/);
}

async function main() {
  await contractAndSafetyTests();
  await wizardTests();
  console.log('Flora HappyWAN passed: account-resolved T2V/multi-image I2V (up to 10), 45s/480p, safe billing and no provider-name leakage.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
