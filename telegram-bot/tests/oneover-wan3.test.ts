import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildOneOverWan3Payload,
  OneOverWan3Client,
  OneOverWan3Error,
  ONEOVER_WAN3_ESTIMATED_CREDITS,
  ONEOVER_WAN3_MODEL,
  validateOneOverWan3Prompt,
} from '../src/oneover-wan3';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

async function main() {
  assert.equal(ONEOVER_WAN3_MODEL, 'wan-3.0');
  assert.equal(ONEOVER_WAN3_ESTIMATED_CREDITS, 360);
  assert.equal(validateOneOverWan3Prompt('  sailboat at sunrise  '), 'sailboat at sunrise');
  assert.throws(() => validateOneOverWan3Prompt('  '), /ONEOVER_WAN3_PROMPT_INVALID/);
  assert.throws(() => validateOneOverWan3Prompt('x'.repeat(15_001)), /ONEOVER_WAN3_PROMPT_INVALID/);
  assert.deepEqual(buildOneOverWan3Payload({ prompt: 'sailboat', ratio: '9:16' }), {
    model: 'wan-3.0',
    prompt: 'sailboat',
    duration: 30,
    resolution: '480p',
    aspect_ratio: '9:16',
    generate_audio: false,
    omni_task: 'text_to_video',
  });
  assert.throws(() => new OneOverWan3Client('legacy-key'), /ONEOVER_WAN3_UNCONFIGURED/);

  const calls: { url: string; init?: RequestInit }[] = [];
  let poll = 0;
  const statuses: string[] = [];
  const client = new OneOverWan3Client('oo_live_fake-test-key', async (url, init) => {
    const address = String(url);
    calls.push({ url: address, init });
    if (init?.method === 'POST') {
      return json({
        request_id: '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1',
        status: 'processing',
        model: 'wan-3.0',
        credits_estimate: 360,
      });
    }
    poll++;
    return poll === 1
      ? json({ request_id: '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1', status: 'processing' })
      : json({
          request_id: '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1',
          status: 'complete',
          video_url: 'https://cdn.example.test/wan.mp4',
          credits_charged: 360,
        });
  }, async () => {});
  const result = await client.generate({
    prompt: 'sailboat at sunrise',
    ratio: '16:9',
    onStatus: stage => statuses.push(stage),
  });
  assert.equal(result.url, 'https://cdn.example.test/wan.mp4');
  assert.equal(result.requestId, '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1');
  assert.equal(result.creditsEstimate, 360);
  assert.equal(result.credits, 360);
  assert.deepEqual(statuses, ['submit', 'poll']);
  assert.equal(calls.filter(call => call.init?.method === 'POST').length, 1);
  const submit = calls.find(call => call.init?.method === 'POST')!;
  assert.equal(new URL(submit.url).pathname, '/functions/v1/api-v1-video');
  const headers = submit.init?.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer oo_live_fake-test-key');
  assert.match(headers['Idempotency-Key'], /^[0-9a-f-]{36}$/i);
  const payload = JSON.parse(String(submit.init?.body));
  assert.equal(payload.model, 'wan-3.0');
  assert.equal(payload.duration, 30);
  assert.equal(payload.resolution, '480p');
  assert.equal(payload.aspect_ratio, '16:9');
  assert.equal(payload.omni_task, 'text_to_video');
  assert.equal(payload.generate_audio, false);
  assert.equal('reference_image' in payload, false);
  const pollUrl = new URL(calls.find(call => call.init?.method !== 'POST')!.url);
  assert.equal(pollUrl.searchParams.get('request_id'), result.requestId);

  let submitCalls = 0;
  const ambiguous = new OneOverWan3Client('oo_live_test', async (_url, init) => {
    if (init?.method === 'POST') {
      submitCalls++;
      throw new Error('transport error');
    }
    throw new Error('poll must not run');
  }, async () => {});
  await assert.rejects(
    ambiguous.generate({ prompt: 'test', ratio: '16:9' }),
    (error: unknown) => error instanceof OneOverWan3Error && error.code === 'ONEOVER_WAN3_SUBMIT_AMBIGUOUS',
  );
  assert.equal(submitCalls, 1, 'ambiguous submission is never replayed');

  const badResult = new OneOverWan3Client('oo_live_test', async (_url, init) => init?.method === 'POST'
    ? json({ request_id: '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1', status: 'processing' })
    : json({ status: 'complete', video_url: 'http://unsafe.example/video.mp4' }), async () => {});
  await assert.rejects(badResult.generate({ prompt: 'test', ratio: '16:9' }), /ONEOVER_WAN3_RESULT_INVALID/);

  const failed = new OneOverWan3Client('oo_live_test', async (_url, init) => init?.method === 'POST'
    ? json({ request_id: '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1', status: 'processing' })
    : json({ status: 'failed' }), async () => {});
  await assert.rejects(failed.generate({ prompt: 'test', ratio: '16:9' }), /ONEOVER_WAN3_GENERATION_FAILED/);

  const bot = readFileSync('src/index.ts', 'utf8');
  assert.match(bot, /picsart_wan_v3: 4500/);
  assert.doesNotMatch(bot, /generateOneOverWan3FromPool\(/,
    'The regular Wan 3.0 customer route no longer submits through OneOver');
  assert.match(bot, /runNewtakeWan3/);
  assert.match(bot, /new OneOverWan3KeyPool\(db, process\.env\.SESSION_SECRET\)/);
  assert.match(bot, /model === 'kling_v4_t2v' \|\| model === 'wan_v3' \? 'picsart_i2v_wait_prompt'/);
  assert.match(bot, /Wan 3\.0 hanya mendukung text-to-video/);
  assert.doesNotMatch(bot, /Wan regular.*foto acuan.*video referensi/);
  assert.doesNotMatch(bot, /prepareWanDelivery\(result\.url/);

  console.log('Legacy OneOver Wan 3.0 client tests passed; the customer route now queues Wan 3.0 through Newtake.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
