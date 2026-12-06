import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { generateKlingMotionEdan, KLING_MOTION_EDAN } from '../src/kling-motion-edan';

const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
const runnerStart = source.indexOf('async function runKlingMotionEdan(');
const p4Start = source.indexOf('async function runKlingP4(');
const p4End = source.indexOf('// ─── Background: Kling Motion Control', p4Start);
const wrappersStart = source.indexOf('async function runKlingP2(', runnerStart);
const wrappersEnd = source.indexOf('// ─── Background: Picsart Image-to-Video', wrappersStart);
const runnerEnd = source.indexOf('\n}\n', runnerStart) + 3;
assert.ok(runnerStart >= 0 && runnerEnd > runnerStart && p4Start >= 0 && p4End > p4Start
  && wrappersStart > runnerEnd && wrappersEnd > wrappersStart);
const runnerAndWrappers = source.slice(runnerStart, runnerEnd)
  + source.slice(p4Start, p4End)
  + source.slice(wrappersStart, wrappersEnd);
assert.match(runnerAndWrappers, /generateKlingMotionEdan/);
assert.doesNotMatch(runnerAndWrappers, /picsart\.generateKlingMotionControl|Kling Motion Control \(Picsart\)/);
assert.match(source, /KLING_P2_P3_MAX_REF_SECONDS\s*=\s*30/);

function compile(text: string) {
  return ts.transpileModule(text, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
}

function harness(failure?: 'provider' | 'delivery') {
  const calls = {
    charges: [] as number[],
    refunds: [] as number[],
    releases: 0,
    submissions: [] as any[],
    uploads: 0,
    polls: 0,
    deliveries: [] as any[],
    statuses: [] as string[],
    messages: [] as string[],
    usage: 0,
    successes: 0,
  };
  const image = Buffer.from('character-image');
  const video = Buffer.from('motion-video');
  const context = vm.createContext({
    Buffer,
    KLING_MOTION_EDAN,
    generateKlingMotionEdan,
    MODEL_PRICES: { kling_mc: 3500, kling_p2: 4000, kling_p3: 4000, kling_p4: 2500 },
    KLING_P4: { label: 'Kling MC V3 Pro P4' },
    KLING_MAX_REF_SECONDS: 16,
    KLING_P2_P3_MAX_REF_SECONDS: 30,
    EDANBOT_JOB_TIMEOUT_MS: 600_000,
    beginCharge: async (_id: number, price: number) => {
      calls.charges.push(price);
      return { ok: true };
    },
    chargeFailMsg: () => 'saldo tidak cukup',
    bot: { telegram: {
      editMessageText: async (_chat: number, _msg: number, _inline: unknown, text: string) => { calls.statuses.push(text); },
      sendMessage: async (_chat: number, text: string) => { calls.messages.push(text); },
      deleteMessage: async () => {},
      getFileLink: async (id: string) => ({ href: `https://telegram.test/${id}` }),
    } },
    retryTelegramFileRead: async (read: () => Promise<unknown>) => read(),
    downloadBuffer: async (url: string) => url.includes('photo')
      ? { buf: image, ext: 'png', mime: 'image/png' }
      : { buf: video, ext: 'mp4', mime: 'video/mp4' },
    detectVideoType: () => ({ ext: 'mp4', mime: 'video/mp4' }),
    inspectSeedance25Media: async () => 14.3,
    getAvailableEdanbotCookies: async () => [{ id: 8, cookie: 'session=private-test-cookie' }],
    markEdanbotCookieDead: async () => {},
    uploadToEdanbot: async (_cookie: string, buffer: Buffer, name: string, mime: string) => {
      calls.uploads++;
      return {
        url: `https://edanbot.digital/uploads/${name}`,
        name,
        size: buffer.length,
        type: mime.startsWith('video/') ? 'video' : 'image',
      };
    },
    edanbotHttp: {
      post: async (_url: string, body: any) => {
        calls.submissions.push(body);
        return { data: { ok: true, job_id: 'accepted-job' } };
      },
    },
    pollEdanbotJob: async (_cookie: string, jobId: string) => {
      calls.polls++;
      assert.equal(jobId, 'accepted-job');
      if (failure === 'provider') throw new Error('Edanbot poll failed');
      return 'https://cdn.example/result.mp4';
    },
    sendResult: async (_chat: number, url: string, caption: string, isVideo: boolean) => {
      calls.deliveries.push({ url, caption, isVideo });
      return failure !== 'delivery';
    },
    incrementKlingUsage: async () => { calls.usage++; },
    markGenSuccess: () => { calls.successes++; },
    addSaldo: async (_id: number, amount: number) => { calls.refunds.push(amount); },
    releaseGenerating: () => { calls.releases++; },
    notifyGenerationFailure: async () => {},
    describeError: (error: any) => String(error?.message ?? error),
    formatRupiah: (amount: number) => `Rp${amount}`,
    console: { log() {}, error() {} },
  });
  vm.runInContext(compile(runnerAndWrappers), context);
  return { calls, context, image, video };
}

async function checkVariant(variant: 'p2' | 'p3' | 'p4') {
  const h = harness();
  const price = variant === 'p4' ? 2500 : 4000;
  const label = variant === 'p2' ? 'Kling MC V3 PRO P2'
    : variant === 'p3' ? 'Kling MC V3.0 PRO P3' : 'Kling MC V3 Pro P4';
  const model = variant === 'p2' ? 'kling-motion-26-pro--secondary' : 'kling-motion-26-pro';
  const run = variant === 'p2' ? h.context.runKlingP2
    : variant === 'p3' ? h.context.runKlingP3 : h.context.runKlingP4;
  await run(1, 2, 3, 4, 'photo-id', 'video-id', 14.3, 'Follow this motion.');

  assert.deepEqual(h.calls.charges, [price]);
  assert.equal(h.calls.submissions.length, 1);
  const request = h.calls.submissions[0];
  assert.equal(request.model, model);
  assert.match(request.request_id, /^[\da-f-]{36}$/i);
  assert.equal(request.fields.prompt, 'Follow this motion.');
  assert.equal(request.fields.image_url.type, 'image');
  assert.equal(request.fields.image_url.name, 'character.png');
  assert.equal(request.fields.video_url.type, 'video');
  assert.equal(request.fields.video_url.name, 'driver.mp4');
  assert.equal(request.fields.reference_video_duration, 14.3);
  assert.equal(request.fields.character_orientation, 'video');
  assert.equal(request.fields.keep_original_sound, true);
  assert.equal(h.calls.uploads, 2);
  assert.equal(h.calls.polls, 1);
  assert.equal(h.calls.deliveries[0].url, 'https://cdn.example/result.mp4');
  assert.equal(h.calls.deliveries[0].caption, `🎭 ${label}\n\n/menu untuk buat lagi`);
  assert.equal(h.calls.deliveries[0].isVideo, true);
  assert.deepEqual(h.calls.refunds, []);
  assert.equal(h.calls.usage, 1);
  assert.equal(h.calls.successes, 1);
  assert.equal(h.calls.releases, 1);
  assert.doesNotMatch(h.calls.statuses.join(' ') + h.calls.messages.join(' '), /Edanbot|edanbot\.digital|provider/i);
}

async function checkThirtyOneSecondsRejectedBeforeCharge() {
  for (const variant of ['p2', 'p3', 'p4'] as const) {
    const h = harness();
    const run = variant === 'p2' ? h.context.runKlingP2
      : variant === 'p3' ? h.context.runKlingP3 : h.context.runKlingP4;
    await run(1, 2, 3, 4, 'photo-id', 'video-id', 31, 'too long');
    assert.deepEqual(h.calls.charges, []);
    assert.deepEqual(h.calls.submissions, []);
    assert.match(h.calls.statuses.join(' '), /Maksimal 30 detik/);
  }
}

async function checkFailuresRefundTheExistingPackagePrice() {
  for (const variant of ['p3', 'p4'] as const) {
    for (const failure of ['provider', 'delivery'] as const) {
      const h = harness(failure);
      const run = variant === 'p3' ? h.context.runKlingP3 : h.context.runKlingP4;
      await run(1, 2, 3, 4, 'photo-id', 'video-id', 14.3, 'move');
      const price = variant === 'p3' ? 4000 : 2500;
      assert.deepEqual(h.calls.charges, [price]);
      assert.deepEqual(h.calls.refunds, [price]);
      assert.equal(h.calls.usage, 0);
      assert.equal(h.calls.successes, 0);
      assert.equal(h.calls.releases, 1);
      if (failure === 'provider') assert.equal(h.calls.submissions.length, 1, 'accepted jobs must not be resubmitted');
    }
  }
}

async function main() {
  await checkVariant('p2');
  await checkVariant('p3');
  await checkVariant('p4');
  await checkThirtyOneSecondsRejectedBeforeCharge();
  await checkFailuresRefundTheExistingPackagePrice();
  console.log('Kling MC P2/P3/P4 Edanbot model routing, HAR payload, 30s cap, package prices and refunds passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
