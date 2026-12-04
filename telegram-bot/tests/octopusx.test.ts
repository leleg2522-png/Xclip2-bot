import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OctopusxCrypto } from '../src/octopusx-crypto';
import { parseOctopusxKeys, octopusxKeyHash } from '../src/octopusx-key-pool';
import { OctopusxClient, OctopusxError, OCTOPUSX_PRICE, octopusxMenuModel, octopusxPayload, octopusxResultUrl } from '../src/octopusx';
import { createNewtakeVideoBot } from '../src/newtake-video-bot';
import { newtakeModel, type NewtakeVideoInput } from '../src/newtake-video';
import { validateNewtakeFacts } from '../src/newtake-video-media';

const input: NewtakeVideoInput = { model: 'standard', prompt: 'The people in image 1 and image 2 walk together.', ratio: '16:9', images: [] };
const resultUrl = 'https://ark-acg-ap-southeast-1.tos-ap-southeast-1.volces.com/test.mp4';
const id = 'task_mock_paid';
async function main() {
  const crypto = new OctopusxCrypto('test-only-32-character-secret-key');
  const encrypted = crypto.encrypt('test-api-key-not-a-real-secret');
  assert.ok(!encrypted.includes('test-api-key'));
  assert.equal(crypto.decrypt(encrypted), 'test-api-key-not-a-real-secret');
  assert.notEqual(crypto.encrypt('same'), crypto.encrypt('same'));
  assert.throws(() => new OctopusxCrypto('different-secret-at-least-16').decrypt(encrypted));
  assert.throws(() => new OctopusxCrypto(undefined).encrypt('test'));
  assert.deepEqual(parseOctopusxKeys('test-key-one\ntest-key-two,test-key-one', '["test-key-three"]'),
    ['test-key-one', 'test-key-two', 'test-key-three']);
  assert.deepEqual(parseOctopusxKeys(), []);
  for (const value of ['{', '{}', '[12]', '["bad key"]', '["short"]']) {
    assert.throws(() => parseOctopusxKeys('test-key-one', value));
  }
  assert.match(octopusxKeyHash('test-key-one'), /^[a-f0-9]{64}$/);
  assert.equal(OCTOPUSX_PRICE, 15000);
  assert.equal(octopusxMenuModel().price, 15000);
  assert.equal(newtakeModel('standard').price, 23000, 'Old Newtake orders retain their contract');
  assert.equal(newtakeModel('flash').price, 20000);
  assert.equal(newtakeModel('magi').price, 4000);
  const images = Array.from({ length: 10 }, () => ({ bytes: 'aGVsbG8=', width: 100, height: 100 }));
  for (const ratio of ['16:9', '9:16', '1:1'] as const) {
    const refs = images.map((_, i) => `https://bot.example/ref/sd25/${'a'.repeat(64)}/${i}.jpg`);
    const payload = octopusxPayload({ ...input, images, ratio }, refs);
    assert.equal(payload.model, 'seedance-2.5');
    assert.equal(payload.metadata.duration, 30);
    assert.equal(payload.metadata.resolution, '480p');
    assert.equal(payload.metadata.generate_audio, true);
    assert.equal(payload.metadata.ratio, ratio);
    assert.equal(payload.content.length, 11);
    assert.deepEqual(payload.content.slice(1), refs.map(url => ({ type: 'image_url', image_url: { url }, role: 'reference_image' })));
  }
  assert.throws(() => octopusxPayload({ ...input, images: [...images, images[0]] }, []));
  assert.throws(() => octopusxPayload({ ...input, model: 'flash' }, []));
  assert.throws(() => octopusxPayload({ ...input, images: [images[0]] }, ['http://localhost/image.jpg']));
  assert.equal(octopusxPayload(input, []).content.length, 1);
  assert.throws(() => octopusxResultUrl('https://127.0.0.1/admin'));
  assert.throws(() => octopusxResultUrl('https://volces.com.evil.example/test.mp4'));
  assert.equal(octopusxResultUrl(resultUrl), resultUrl);

  for (const [status, body, kind, rotate] of [
    [403, { code: 'insufficient_quota' }, 'low_credit', true],
    [401, { error: { code: 'invalid_api_key' } }, 'invalid', true],
    [400, { error: { message: 'invalid reference' } }, 'rejected', true],
    [500, { error: { code: 'upstream_error' } }, 'ambiguous', false],
    [429, { error: { code: 'rate_limit' } }, 'ambiguous', false],
    [403, { error: { code: 'forbidden' } }, 'ambiguous', false],
  ] as const) {
    let calls = 0;
    const api = new OctopusxClient('mock-api-key', async () => {
      calls++;
      return new Response(JSON.stringify(body), { status });
    });
    await assert.rejects(api.submit(octopusxPayload(input, [])), error =>
      error instanceof OctopusxError && error.kind === kind && error.rejectedBeforeAcceptance === rotate);
    assert.equal(calls, 1, 'Paid submits are not retried by HTTP client');
  }
  assert.equal(await new OctopusxClient('mock', async () => Response.json({
    task_id: id, code: 'insufficient_quota',
  }, { status: 403 })).submit({}), id, 'An accepted task ID must be retained even in a contradictory response');
  for (const response of ['not-json', '{}']) {
    let calls = 0;
    await assert.rejects(new OctopusxClient('mock-api-key', async () => {
      calls++; return new Response(response);
    }).submit({}), (e: unknown) => e instanceof OctopusxError && e.kind === 'ambiguous');
    assert.equal(calls, 1);
  }
  await assert.rejects(new OctopusxClient('mock-api-key', async () => { throw Error('network'); }).submit({}),
    (error: unknown) => error instanceof OctopusxError && error.kind === 'ambiguous');

  let paid = 0;
  const client = new OctopusxClient('mock-api-key', async (url, init) => {
    assert.equal(init?.redirect, 'error');
    assert.match(String((init?.headers as any).Authorization), /^Bearer /);
    if (String(url).endsWith('/models')) return Response.json({ data: [{ id: 'seedance-2.5' }] });
    if (init?.method === 'POST') { paid++; return Response.json({ task_id: id }); }
    return Response.json({ code: 'success', data: { status: 'SUCCESS', data: {
      status: 'completed', content: { video_url: resultUrl }, usage: { completion_tokens: 288625 },
    } } });
  });
  await client.check();
  assert.equal(paid, 0);
  assert.equal(await client.submit(octopusxPayload(input, [])), id);
  assert.deepEqual(await client.progress(id), { status: 'completed', url: resultUrl, tokens: 288625 });
  assert.equal(paid, 1);
  const failed = new OctopusxClient('mock', async () => Response.json({ data: { status: 'SUCCESS', data: { status: 'failed' } } }));
  assert.equal((await failed.progress(id)).status, 'failed', 'Inner terminal status wins over wrapper SUCCESS');
  await assert.rejects(client.progress('../escape'));
  validateNewtakeFacts({ streams: [{ codec_type: 'video', width: 854, height: 480 }, { codec_type: 'audio' }],
    format: { duration: 30.08 } }, '16:9');

  let session: any = { mode: 'idle', dbUserId: 1 };
  const messages: string[] = [], runs: NewtakeVideoInput[] = [];
  const flow = createNewtakeVideoBot({
    session: () => session, set: (_, patch) => { session = { ...session, ...patch }; },
    available: async model => model === 'standard',
    config: model => model === 'standard' ? octopusxMenuModel() : newtakeModel(model),
    download: async () => images[0],
    run: async (_, _user, _id, value) => { runs.push(value); },
    error: () => assert.fail('Unexpected flow error'),
  });
  const ctx = (message: any = {}) => ({ from: { id: 1 }, message,
    reply: async (text: string) => { messages.push(text); }, editMessageText: async (text: string) => { messages.push(text); } });
  await flow.callback(ctx(), 'mode_ntvideo_standard');
  assert.match(messages.at(-1)!, /Rp15\.000/);
  assert.doesNotMatch(messages.at(-1)!, /18\.000/);
  assert.doesNotMatch(messages.at(-1)!, /Octopus|Newtake/i);
  const token = session.newtakeDraft.id;
  await flow.callback(ctx(), `ntvideo_169:${token}`);
  for (let i = 0; i < 10; i++) await flow.message(ctx({ photo: [{ file_id: `photo-${i}` }] }));
  await flow.message(ctx({ photo: [{ file_id: 'eleventh' }] }));
  assert.equal(session.newtakeDraft.images.length, 10);
  await flow.callback(ctx(), `ntvideo_done:${token}`);
  await Promise.all([flow.message(ctx({ text: input.prompt })), flow.message(ctx({ text: input.prompt }))]);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].images.length, 10);
  await flow.callback(ctx(), 'mode_ntvideo');
  assert.match(messages.at(-1)!, /belum siap/);
  const index = readFileSync('src/index.ts', 'utf8');
  assert.match(index, /useOctopusx = input\.model === 'standard'/);
  assert.match(index, /octopusxStore\.create\(key, userId, ctx\.chat\.id, input\)/);
  assert.match(index, /newtakeVideoStore!\.create\(key, userId, ctx\.chat\.id, config\.price, input\)/);
  assert.match(index, /\/ref\/sd25\/:token\/:image/);
  assert.doesNotMatch(index, /OCTOPUSX_POOL_SECRET|octopusxKeyPool/);
  assert.match(index, /new OctopusxStore\(db, process\.env\.SESSION_SECRET\)/);
  console.log('OctopusX contracts, crypto, explicit rejection safety, routes, and 10-image UI passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
