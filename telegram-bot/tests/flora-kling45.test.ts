import assert from 'node:assert/strict';
import {
  buildFloraKling45Params,
  generateFloraKling45,
  resolveFloraKling45Model,
  type FloraKling45Api,
} from '../src/flora-kling45';

const rows = [
  {
    model_id: 'account-t2v-kling45', name: 'Kling 4.5 Preview', type: 'video',
    capabilities: ['text-to-video'],
    params: [
      { name: 'duration', options: ['10', '45'].map(value => ({ value })) },
      { name: 'resolution', options: ['1080p', '480p'].map(value => ({ value })) },
      { name: 'aspect_ratio', options: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].map(value => ({ value })) },
    ],
  },
  {
    model_id: 'account-i2v-kling45', name: 'Kling 4.5 Preview', type: 'video',
    capabilities: ['image-to-video'],
    params: [
      { name: 'image_url', type: 'string', required: true },
      { name: 'duration', options: ['10', '45'].map(value => ({ value })) },
      { name: 'resolution', options: ['1080p', '480p'].map(value => ({ value })) },
    ],
  },
  {
    model_id: 'account-f2v-kling45', name: 'Kling 4.5 Preview', type: 'video',
    capabilities: ['first-last-frame-to-video'],
    params: [
      { name: 'image_urls', type: 'string[]', required: true },
      { name: 'duration', options: ['10', '45'].map(value => ({ value })) },
      { name: 'resolution', options: ['1080p', '480p'].map(value => ({ value })) },
    ],
  },
];

function fakeApi(overrides: Partial<FloraKling45Api> = {}) {
  const keys = ['account-one', 'account-two'];
  const events: string[] = [];
  const api: FloraKling45Api = {
    getKey: async skip => keys.find(key => !skip.has(key)) ?? null,
    markDead: async key => { events.push(`dead:${key}`); },
    workspace: async key => ({ workspaceId: `${key}-workspace`, projectId: 'prj_test' }),
    models: async () => rows,
    upload: async (_key, _workspaceId, frame) => `https://flora.test/${frame.name}`,
    generate: async (_key, _workspace, modelId, params, prompt) => {
      events.push(`submit:${modelId}:${JSON.stringify(params)}:${prompt}`);
      return 'run_123';
    },
    poll: async (_key, runId, maxMs) => {
      events.push(`poll:${runId}:${maxMs}`);
      return 'https://flora.test/result.mp4';
    },
    exhausted: error => [401, 402, 403].includes(Number((error as any)?.response?.status))
      || String((error as Error)?.message ?? error).includes('BILLING_NOT_ENOUGH_CREDITS'),
    submitRejected: error => [401, 402, 403].includes(Number((error as any)?.response?.status)),
    ...overrides,
  };
  return { api, events };
}

async function main() {
  assert.equal(resolveFloraKling45Model({ models: rows }, 'text-to-video', '21:9'), 'account-t2v-kling45');
  assert.equal(resolveFloraKling45Model(rows, 'image-to-video', '16:9'), 'account-i2v-kling45');
  assert.equal(resolveFloraKling45Model(rows, 'first-last-frame-to-video', '16:9'), 'account-f2v-kling45');
  assert.throws(() => resolveFloraKling45Model(rows, 'text-to-video', '3:2' as any), /INVALID_RATIO/);
  assert.throws(() => resolveFloraKling45Model(rows.filter(row => row.model_id !== 'account-t2v-kling45'), 'text-to-video', '16:9'),
    /MODEL_UNAVAILABLE/);

  assert.deepEqual(buildFloraKling45Params('text-to-video', '16:9'), {
    duration: '45', resolution: '480p', aspect_ratio: '16:9',
  });
  assert.deepEqual(buildFloraKling45Params('image-to-video', '9:16', ['https://flora.test/start.jpg']), {
    duration: '45', resolution: '480p', image_url: 'https://flora.test/start.jpg',
  });
  assert.deepEqual(buildFloraKling45Params('first-last-frame-to-video', '21:9', [
    'https://flora.test/start.jpg', 'https://flora.test/end.jpg',
  ]), {
    duration: '45', resolution: '480p',
    image_urls: ['https://flora.test/start.jpg', 'https://flora.test/end.jpg'],
  });
  assert.throws(() => buildFloraKling45Params('image-to-video', '16:9', []), /INVALID_REFERENCES/);
  assert.throws(() => buildFloraKling45Params('first-last-frame-to-video', '16:9', ['one']), /INVALID_REFERENCES/);

  const frames = [{ buffer: Buffer.from('start'), name: 'start.jpg', mime: 'image/jpeg' }];
  const success = fakeApi();
  const generated = await generateFloraKling45({ prompt: '  animate  ', ratio: '9:16', frames }, success.api);
  assert.deepEqual(generated, { runId: 'run_123', url: 'https://flora.test/result.mp4' });
  assert.ok(success.events.some(event => event.includes('"image_url":"https://flora.test/start.jpg"')));
  assert.ok(success.events.some(event => event === 'poll:run_123:1800000'));

  const unsupported = fakeApi({
    models: async key => key === 'account-one' ? [] : rows,
  });
  await generateFloraKling45({ prompt: 'animate', ratio: '16:9', frames: [] }, unsupported.api);
  assert.deepEqual(unsupported.events.filter(event => event.startsWith('submit:')).length, 1);
  assert.equal(unsupported.events.some(event => event === 'dead:account-one'), false);

  let rejectedCalls = 0;
  const rejected = fakeApi({
    generate: async key => {
      rejectedCalls++;
      if (key === 'account-one') throw Object.assign(new Error('403'), { response: { status: 403 } });
      return 'run_456';
    },
  });
  await generateFloraKling45({ prompt: 'animate', ratio: '16:9', frames: [] }, rejected.api);
  assert.equal(rejectedCalls, 2, 'a definite pre-acceptance auth rejection may safely rotate');
  assert.deepEqual(rejected.events.filter(event => event.startsWith('dead:')), ['dead:account-one']);

  let ambiguousSubmits = 0;
  const ambiguous = fakeApi({
    generate: async () => { ambiguousSubmits++; throw Error('socket hang up'); },
  });
  await assert.rejects(generateFloraKling45({ prompt: 'animate', ratio: '16:9', frames: [] }, ambiguous.api),
    /SUBMIT_UNCERTAIN/);
  assert.equal(ambiguousSubmits, 1, 'never replay a submit with an ambiguous response');

  let acceptedPolls = 0;
  const billedFailure = fakeApi({
    poll: async () => { acceptedPolls++; throw Error('FLORA_RUN_FAILED: BILLING_NOT_ENOUGH_CREDITS'); },
  });
  await assert.rejects(generateFloraKling45({ prompt: 'animate', ratio: '16:9', frames: [] }, billedFailure.api),
    /BILLING_NOT_ENOUGH_CREDITS/);
  assert.equal(acceptedPolls, 1);
  assert.deepEqual(billedFailure.events.filter(event => event.startsWith('dead:')), ['dead:account-one']);
  console.log('Flora Kling 4.5 passed: live model routing, 45s/480p contracts, image modes follow frames, and no replay after ambiguous submit.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
