import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildOneOverSeedance25Payload,
  OneOverSeedance25Client,
  OneOverSeedance25Error,
  generateOneOverSeedance25FromPool,
  ONEOVER_SEEDANCE25_DURATION_SECONDS,
  ONEOVER_SEEDANCE25_MODEL,
  ONEOVER_SEEDANCE25_RESOLUTION,
} from '../src/oneover-seedance25';
import { executeOneOverSeedance25Order } from '../src/oneover-seedance25-order';
import {
  ONEOVER_SEEDANCE25_MAX_IMAGES,
  validateSeedance25Request,
} from '../src/seedance25-picsart';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const requestId = '1f77bc68-48d4-4ec4-8f0b-18f8b59b81a1';

async function contracts() {
  assert.equal(ONEOVER_SEEDANCE25_MODEL, 'seedance-2.5');
  assert.equal(ONEOVER_SEEDANCE25_DURATION_SECONDS, 30);
  assert.equal(ONEOVER_SEEDANCE25_RESOLUTION, '480p');

  const t2v = buildOneOverSeedance25Payload({
    prompt: '  forest at dawn  ', ratio: '16:9', audio: true,
  });
  assert.deepEqual(t2v, {
    model: 'seedance-2.5', prompt: 'forest at dawn', duration: 30,
    resolution: '480p', aspect_ratio: '16:9', generate_audio: true,
    omni_task: 'text_to_video',
  });
  const bytes = Buffer.from('single-reference');
  const i2v = buildOneOverSeedance25Payload({
    prompt: 'character walking', ratio: '9:16', audio: false,
    referenceImages: [{ buffer: bytes, mime: 'image/png' }],
  });
  assert.equal(i2v.omni_task, 'reference_to_video');
  assert.equal(i2v.reference_image, bytes.toString('base64'));
  assert.equal('reference_images' in i2v, false);
  assert.equal(i2v.generate_audio, false);
  const tenImages = Array.from({ length: ONEOVER_SEEDANCE25_MAX_IMAGES }, (_, index) => ({
    buffer: Buffer.from(`reference-${index + 1}`), mime: 'image/jpeg',
  }));
  const multiRef = buildOneOverSeedance25Payload({
    prompt: 'use all references', ratio: '16:9', audio: true, referenceImages: tenImages,
  });
  assert.equal(multiRef.reference_image, tenImages[0].buffer.toString('base64'));
  assert.deepEqual(
    multiRef.reference_images,
    tenImages.slice(1).map(image => image.buffer.toString('base64')),
  );
  assert.equal(multiRef.reference_images.length, 9);
  assert.throws(() => buildOneOverSeedance25Payload({
    prompt: 'too many', ratio: '9:16', audio: false,
    referenceImages: [...tenImages, { buffer: bytes, mime: 'image/jpeg' }],
  }), /ONEOVER_SEEDANCE25_REFERENCE_INVALID/);
  assert.throws(() => buildOneOverSeedance25Payload({
    prompt: 'x'.repeat(15_001), ratio: '9:16', audio: true,
  }), /ONEOVER_SEEDANCE25_PROMPT_INVALID/);
  assert.throws(() => buildOneOverSeedance25Payload({
    prompt: 'test', ratio: '9:16', audio: true,
    referenceImages: [{ buffer: bytes, mime: 'image/gif' }],
  }), /ONEOVER_SEEDANCE25_REFERENCE_INVALID/);

  const settings = {
    provider: 'oneover' as const, mode: 't2v' as const,
    resolution: 1080 as const, audio: true, ratio: '9:16' as const,
  };
  validateSeedance25Request(settings, 'text', 0, 0, 0);
  validateSeedance25Request({ ...settings, mode: 'reference' }, 'text', 1, 0, 0);
  validateSeedance25Request(
    { ...settings, mode: 'reference' }, 'text', ONEOVER_SEEDANCE25_MAX_IMAGES, 0, 0,
  );
  for (const counts of [[1, 1, 0], [1, 0, 1], [0, 0, 0]] as const) {
    assert.throws(() => validateSeedance25Request(
      { ...settings, mode: 'reference' }, 'text', counts[0], counts[1], counts[2],
    ), /SEEDANCE25_INVALID_SETTINGS/);
  }
  assert.throws(() => validateSeedance25Request(
    { ...settings, mode: 'reference' }, 'text', ONEOVER_SEEDANCE25_MAX_IMAGES + 1, 0, 0,
  ), /SEEDANCE25_INVALID_SETTINGS/);
  assert.throws(() => validateSeedance25Request(settings, 'text', 1, 0, 0), /SEEDANCE25_INVALID_SETTINGS/);
}

async function clientSafety() {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  let polls = 0;
  const statuses: string[] = [];
  const client = new OneOverSeedance25Client('oo_live_test-key', async (url, init) => {
    calls.push({ url: String(url), init });
    if (init?.method === 'POST') return json({
      request_id: requestId, status: 'processing', credits_estimate: 810,
    });
    polls++;
    return polls === 1
      ? json({ request_id: requestId, status: 'processing' })
      : json({ request_id: requestId, status: 'complete', video_url: 'https://cdn.example.test/result.mp4', credits_charged: 810 });
  }, async () => {});
  const result = await client.generate({
    prompt: 'one photo reference', ratio: '9:16', audio: true,
    referenceImages: Array.from({ length: ONEOVER_SEEDANCE25_MAX_IMAGES }, (_, index) => ({
      buffer: Buffer.from(`image-bytes-${index + 1}`), mime: 'image/jpeg',
    })),
    onStatus: status => statuses.push(status),
  });
  assert.deepEqual(result, {
    url: 'https://cdn.example.test/result.mp4', requestId, creditsEstimate: 810, credits: 810,
  });
  assert.deepEqual(statuses, ['submit', 'poll']);
  const submit = calls.find(call => call.init?.method === 'POST')!;
  assert.equal(new URL(submit.url).pathname, '/functions/v1/api-v1-video');
  const headers = submit.init?.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer oo_live_test-key');
  assert.match(headers['Idempotency-Key'], /^[0-9a-f-]{36}$/i);
  const payload = JSON.parse(String(submit.init?.body));
  assert.equal(payload.model, 'seedance-2.5');
  assert.equal(payload.duration, 30);
  assert.equal(payload.resolution, '480p');
  assert.equal(payload.omni_task, 'reference_to_video');
  assert.equal(payload.reference_image, Buffer.from('image-bytes-1').toString('base64'));
  assert.equal(payload.reference_images.length, ONEOVER_SEEDANCE25_MAX_IMAGES - 1);
  assert.equal(payload.reference_images[8], Buffer.from('image-bytes-10').toString('base64'));
  assert.equal(new URL(calls.find(call => call.init?.method !== 'POST')!.url).searchParams.get('request_id'), requestId);

  let submitCalls = 0;
  const ambiguous = new OneOverSeedance25Client('oo_live_test-key', async (_url, init) => {
    if (init?.method === 'POST') { submitCalls++; throw Error('socket reset'); }
    throw Error('poll must not run');
  }, async () => {});
  await assert.rejects(
    ambiguous.generate({ prompt: 'test', ratio: '16:9', audio: false }),
    (error: unknown) => error instanceof OneOverSeedance25Error
      && error.code === 'ONEOVER_SEEDANCE25_SUBMIT_AMBIGUOUS',
  );
  assert.equal(submitCalls, 1, 'ambiguous submit is never replayed');
}

async function providerFailureLogSafety() {
  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => logs.push(args.map(String).join(' '));
  try {
    const bodies = [
      {
        status: 'failed',
        error_code: 'InputImageSensitiveContentDetected.PrivacyInformation',
        message: 'private prompt text oo_live_do_not_log https://example.test/media',
      },
      { status: 'failed', message: 'private prompt text oo_live_do_not_log https://example.test/media' },
      { status: 'failed', error_code: 'ProviderError.oo_live_do_not_log' },
    ];
    for (const body of bodies) {
      let submitted = false;
      const client = new OneOverSeedance25Client('oo_live_test-key', async (_url, init) => {
        if (init?.method === 'POST') {
          submitted = true;
          return json({ request_id: requestId, status: 'processing' });
        }
        assert.equal(submitted, true);
        return json(body);
      }, async () => {});
      await assert.rejects(
        client.generate({ prompt: 'private prompt text', ratio: '16:9', audio: false }),
        /ONEOVER_SEEDANCE25_GENERATION_FAILED/,
      );
    }
  } finally {
    console.error = originalError;
  }

  assert.equal(logs.length, 3);
  assert.match(logs[0], /provider_code=InputImageSensitiveContentDetected\.PrivacyInformation/);
  assert.match(logs[1], /provider_code=unavailable/);
  assert.match(logs[2], /provider_code=unavailable/);
  assert.ok(logs.every(log => !/private prompt text|oo_live|https:\/\/|media/.test(log)));
}

async function poolSafety() {
  const keys = [
    { id: 1, hash: 'hash1', key: 'oo_live_key1' },
    { id: 2, hash: 'hash2', key: 'oo_live_key2' },
  ];
  const marks: Array<[string, string]> = [];
  const pool = {
    reserve: async (excluded: string[] = []) => keys.find(key => !excluded.includes(key.hash)),
    mark: async (hash: string, status: string) => { marks.push([hash, status]); },
  };
  const used: string[] = [];
  const result = await generateOneOverSeedance25FromPool(
    { prompt: 'test', ratio: '16:9', audio: false },
    pool as any,
    key => ({
      generate: async () => {
        used.push(key);
        if (key.endsWith('key1')) throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_SUBMIT_HTTP_403');
        return { url: 'https://cdn.example.test/ok.mp4', requestId };
      },
    }),
  );
  assert.deepEqual(used, ['oo_live_key1', 'oo_live_key2']);
  assert.deepEqual(marks, [], 'model-specific rejection must not disable a Wan key');
  assert.equal(result.requestId, requestId);

  let attempts = 0;
  await assert.rejects(generateOneOverSeedance25FromPool(
    { prompt: 'test', ratio: '16:9', audio: false },
    { reserve: async () => keys[0], mark: async () => {} } as any,
    () => ({ generate: async () => {
      attempts++;
      throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_SUBMIT_AMBIGUOUS');
    } }),
  ), /ONEOVER_SEEDANCE25_SUBMIT_AMBIGUOUS/);
  assert.equal(attempts, 1, 'ambiguous submit cannot rotate to another key');
}

async function orderSafety() {
  const events: string[] = [];
  const successful = await executeOneOverSeedance25Order({
    charge: async () => { events.push('charge'); return true; },
    persistCharged: async () => { events.push('persist-charged'); },
    prepare: async () => { events.push('prepare'); return { prompt: 'test', ratio: '16:9', audio: true }; },
    generate: async () => { events.push('generate'); return { url: 'https://cdn.example.test/source.mp4', requestId }; },
    finish: async () => { events.push('finish'); return { url: 'https://cdn.example.test/1080.mp4', upscaled: true }; },
    deliver: async url => { events.push(`deliver:${url}`); return true; },
    refund: async () => { events.push('refund'); },
    persistFinal: async stage => { events.push(`persist:${stage}`); },
    release: () => { events.push('release'); },
    status: () => {},
  });
  assert.equal(successful, true);
  assert.deepEqual(events, [
    'charge', 'persist-charged', 'prepare', 'generate', 'finish',
    'deliver:https://cdn.example.test/1080.mp4', 'persist:delivered', 'release',
  ]);

  const refunded: string[] = [];
  await assert.rejects(executeOneOverSeedance25Order({
    charge: async () => true,
    persistCharged: async () => {},
    prepare: async () => ({ prompt: 'test', ratio: '16:9', audio: true }),
    generate: async () => ({ url: 'https://cdn.example.test/source.mp4', requestId }),
    finish: async () => ({ url: 'https://cdn.example.test/source.mp4', upscaled: false }),
    deliver: async () => { refunded.push('delivered-native'); return true; },
    refund: async () => { refunded.push('refund'); },
    persistFinal: async stage => { refunded.push(stage); },
    release: () => { refunded.push('release'); },
    status: () => {},
  }), /ONEOVER_SEEDANCE25_1080_FINISH_FAILED/);
  assert.deepEqual(refunded, ['refund', 'refunded', 'release']);
}

async function routeIntegration() {
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const menuTest = readFileSync(new URL('./seedance25-picsart.test.ts', import.meta.url), 'utf8');
  assert.match(source, /seedance25Settings: \{ provider: 'oneover'/);
  assert.match(source, /runPrimarySeedance25ViaOneOver/);
  assert.match(source, /generateOneOverSeedance25FromPool/);
  assert.match(source, /oneOverSeedance25Orders\.ensureSchema/);
  assert.match(source, /oneOverSeedance25Orders\.update\(orderId, 'accepted'/);
  assert.match(source, /oneOverSeedance25Orders\.createCharged\(orderId, dbUserId\)/);
  assert.match(source, /MODEL_PRICES\.picsart_seedance_25/);
  assert.match(source, /oneover_wait_image/);
  assert.match(menuTest, /provider: 'oneover'/);
}

async function main() {
  await contracts();
  await clientSafety();
  await providerFailureLogSafety();
  await poolSafety();
  await orderSafety();
  await routeIntegration();
  console.log('PASS OneOver Seedance 2.5: text/image payloads, 30s 480p, safe submit/poll, model-scoped pool retries, persisted IDs, refund and mandatory 1080p finish.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
