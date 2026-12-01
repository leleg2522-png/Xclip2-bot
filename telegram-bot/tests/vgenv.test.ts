import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { VgenvClient, VGENV_PRICE, VGENV_LABEL, VGENV_MAX_MICROS, vgenvBody } from '../src/vgenv';
import { validateVgenvFacts } from '../src/vgenv-media';
import { createVgenvBot } from '../src/vgenv-bot';
import { executeVgenvOrder } from '../src/vgenv-order';
import { VgenvStore } from '../src/vgenv-store';

const input = { prompt: 'A boat floats on a quiet lake.', ratio: '16:9' as const };
const apiKey = 'mock-key-never-forward-to-storage';
const cap = { enabled: true, minSeconds: 16, maxSeconds: 30, resolutions: ['768p'],
  models: ['base'], tiers: ['fast'], materialsEnabled: true, aspectRatios: ['16:9', '9:16', '1:1'] };
const quote = { object: 'video.long.quote', duration: 30, resolution: '768p', model: 'base', tier: 'fast',
  price: { currency: 'CNY', amount_micros: VGENV_MAX_MICROS, catalog_version: 'test-catalog' } };
const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

async function apiTests() {
  assert.equal(VGENV_PRICE, 4000);
  assert.equal(VGENV_LABEL, 'Xclip');
  assert.deepEqual(vgenvBody(input), { model: 'base', tier: 'fast', duration: 30,
    resolution: '768p', aspect_ratio: '16:9', prompt: input.prompt });
  assert.deepEqual(vgenvBody(input, 'asset_photo').inputs, [{ asset_id: 'asset_photo', role: 'first_frame', position: 0 }]);
  assert.throws(() => vgenvBody({ ...input, prompt: '' }));
  assert.throws(() => vgenvBody(input, 'https://untrusted.example'));
  const calls: Array<{ url: string; init: RequestInit }> = [], events: any[] = [];
  let submitted = 0;
  const transport = (async (url: any, init: any) => {
    url = String(url); calls.push({ url, init });
    if (url.endsWith('/capabilities')) return reply(cap);
    if (url.endsWith('/v1/credits')) return reply({ data: [{ currency: 'CNY', availableMicros: 1000000 }] });
    if (url.endsWith('/quote')) return reply(quote);
    if (url.endsWith('/v1/assets/uploads')) return reply({ asset: { id: 'asset_photo' },
      upload: { url: 'https://storage.example/signed-upload', headers: { 'Content-Type': 'image/jpeg' } } });
    if (url === 'https://storage.example/signed-upload') {
      assert.equal(init.headers.Authorization, undefined);
      assert.ok(!JSON.stringify(init.headers).includes(apiKey));
      return new Response('', { status: 200 });
    }
    if (url.endsWith('/complete')) return reply({ id: 'asset_photo', status: 'ready' });
    if (url.endsWith('/v3/long-videos')) {
      submitted++;
      assert.equal(events.at(-1)?.stage, 'submitting');
      assert.equal(init.headers['Idempotency-Key'], events.at(-1).key);
      const request = JSON.parse(init.body);
      assert.deepEqual(request, events.at(-1).request);
      assert.equal(request.price_limit.max_amount_micros, 600000);
      return reply({ id: 'job_test', status: 'preparing' }, 202);
    }
    if (url.endsWith('/job_test')) return reply({ id: 'job_test', status: 'succeeded',
      duration: 30, resolution: '768p', output: { url: 'https://storage.example/result.mp4' } });
    throw Error('UNEXPECTED_REQUEST');
  }) as typeof fetch;
  const client = new VgenvClient(apiKey, transport, async () => {});
  const result = await client.generate({ ...input, image: Buffer.from('mock-image') },
    async event => { events.push(event); });
  assert.equal(result, 'https://storage.example/result.mp4');
  assert.equal(submitted, 1);
  assert.deepEqual(events.map(e => e.stage), ['preparing', 'submitting', 'accepted', 'succeeded']);
  assert.ok(calls.every(c => c.init.redirect === 'error'));
  assert.ok(!calls.some(c => /\/v3\/videos(?:$|\/)/.test(c.url)), 'Never use the ordinary 15-second endpoint');
  assert.ok(!JSON.stringify(events).includes(apiKey));
  let attempted = 0;
  const ambiguous = new VgenvClient(apiKey, (async () => { attempted++; throw Error('raw key or URL'); }) as typeof fetch);
  await assert.rejects(() => ambiguous.create({}, randomUUID()), /SUBMIT_AMBIGUOUS/);
  assert.equal(attempted, 1, 'Never replay a paid submit automatically');
  const unavailable = new VgenvClient(apiKey, (async () => reply({ ...cap, enabled: false })) as typeof fetch);
  await assert.rejects(() => unavailable.capabilities(false), /UNAVAILABLE/);
  const costly = new VgenvClient(apiKey, (async () => reply({ ...quote,
    price: { ...quote.price, amount_micros: 600001 } })) as typeof fetch);
  await assert.rejects(() => costly.quote(vgenvBody(input)), /QUOTE_LIMIT_EXCEEDED/);
  let forbidden = 0;
  await assert.rejects(() => client.generate(input, async e => {
    if (e.stage === 'submitting') { forbidden++; throw Error('JOURNAL_UNAVAILABLE'); }
  }), /JOURNAL_UNAVAILABLE/);
  assert.equal(forbidden, 1);
  assert.equal(submitted, 1, 'A journal failure prevents another paid POST');
  const failure = new VgenvClient(apiKey, (async () => reply({ id: 'job_test', status: 'failed' })) as typeof fetch);
  await assert.rejects(() => failure.poll('job_test'), /GENERATION_FAILED/);
  const wrongResolution = new VgenvClient(apiKey, (async () => reply({ id: 'job_test', status: 'succeeded',
    duration: 15, resolution: '480p', output: { url: 'https://storage.example/out' } })) as typeof fetch);
  await assert.rejects(() => wrongResolution.poll('job_test'), /INVALID_OUTPUT/);
  const facts = { streams: [{ codec_type: 'video', width: 1344, height: 768 }, { codec_type: 'audio' }],
    format: { duration: '30.08' } };
  assert.equal(validateVgenvFacts(facts, '16:9').audio, true);
  assert.throws(() => validateVgenvFacts({ ...facts, format: { duration: '15' } }, '16:9'));
  assert.throws(() => validateVgenvFacts(facts, '9:16'));
}

async function orderTests() {
  for (const scenario of ['success', 'generation_failed', 'delivery_false', 'delivery_throw', 'insufficient', 'refund_failed']) {
    let charged = 0, refunded = 0, released = 0;
    const operation = () => executeVgenvOrder({
      charge: async () => { if (scenario === 'insufficient') return { ok: false, reason: 'insufficient' };
        charged++; return { ok: true }; },
      rejected: async () => {},
      generate: async () => { if (scenario === 'generation_failed' || scenario === 'refund_failed') throw Error('FAILED');
        return 'https://storage.example/result'; },
      deliver: async () => { if (scenario === 'delivery_throw') throw Error('FAILED'); return scenario !== 'delivery_false'; },
      refund: async () => { refunded++; if (scenario === 'refund_failed') throw Error('REFUND_FAILED'); },
      refunded: async () => {}, failed: async () => {}, release: () => { released++; },
    });
    if (scenario === 'refund_failed') await assert.rejects(operation, /REFUND_FAILED/); else await operation();
    assert.equal(charged, scenario === 'insufficient' ? 0 : 1);
    assert.equal(refunded, ['success', 'insufficient'].includes(scenario) ? 0 : 1);
    assert.equal(released, scenario === 'insufficient' ? 0 : 1);
  }
}

async function botTests() {
  let session: any = { mode: 'idle', dbUserId: 1 }, runs = 0;
  let resolvePhoto: (buffer: Buffer) => void = () => {};
  const flow = createVgenvBot({
    session: () => session, set: (_id, patch) => { session = { ...session, ...patch }; },
    available: () => true, download: async () => new Promise<Buffer>(r => { resolvePhoto = r; }),
    run: async (_ctx, _user, input) => { runs++; assert.equal(input.prompt, 'A boat on a lake'); },
    error: () => { throw Error('UNEXPECTED_BACKGROUND_FAILURE'); },
  });
  const messages: string[] = [];
  const ctx: any = { from: { id: 1 }, chat: { id: 1 }, message: {},
    editMessageText: async (text: string) => messages.push(text),
    reply: async (text: string) => { messages.push(text); return { message_id: 5 }; } };
  await flow.callback(ctx, 'mode_vgenv_h3');
  const first = session.vgenvDraft.id;
  await flow.callback(ctx, `vgenv_169:${first}`);
  await flow.callback(ctx, 'vgenv_skip:stale-token');
  assert.equal(session.mode, 'vgenv_image');
  await flow.callback(ctx, `vgenv_skip:${first}`);
  ctx.message = { text: 'A boat on a lake' };
  await Promise.all([flow.message(ctx), flow.message(ctx)]);
  assert.equal(runs, 1, 'Rapid duplicate prompts do not create two jobs');
  assert.equal(session.mode, 'idle');
  assert.ok(!messages.join().includes('Vgenv'));
  assert.ok(!messages.join().includes('MiniMax'));
  assert.ok(messages.some(text => text.includes('Xclip')));
  await flow.callback(ctx, 'mode_vgenv_h3');
  const second = session.vgenvDraft.id;
  await flow.callback(ctx, `vgenv_916:${second}`);
  ctx.message = { photo: [{ file_id: 'test', file_size: 512 }] };
  const pending = flow.message(ctx);
  session = { ...session, mode: 'idle', vgenvDraft: undefined };
  resolvePhoto(Buffer.from('photo'));
  await pending;
  assert.equal(session.mode, 'idle', 'Cancelled uploads cannot resurrect drafts');
  const source = fs.readFileSync('src/index.ts', 'utf8');
  assert.match(source, /return vgenvBot\.message\(ctx\)/);
  assert.match(source, /return vgenvBot\.callback\(ctx, data\)/);
  assert.match(source, /vgenvJobs\.refund\(key, owner\)/);
  assert.match(source, /await inspectVgenv\(output\.buf, input\.ratio\)/);
  assert.match(source, /vgenvJobs\.ensureSchema\(\)/);
}

async function postgresTests() {
  if (!process.env.DATABASE_URL) throw Error('DEVELOPMENT_DATABASE_REQUIRED');
  const { Client, Pool } = await import('pg');
  const connectionString = process.env.DATABASE_URL;
  const ssl = ['localhost', '127.0.0.1'].includes(new URL(connectionString).hostname) ? undefined : { rejectUnauthorized: false };
  const db = new Client({ connectionString, ssl, connectionTimeoutMillis: 10000 });
  const schema = `vgenv_test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await db.connect();
  let parallel: InstanceType<typeof Pool> | undefined;
  try {
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.query(`SET search_path TO "${schema}"`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    await db.query('INSERT INTO users VALUES(1,6000)');
    parallel = new Pool({ connectionString, ssl, options: `-c search_path=${schema}`, max: 3, connectionTimeoutMillis: 10000 });
    const store = new VgenvStore(parallel), key = randomUUID();
    await store.ensureSchema();
    await store.ensureSchema();
    await store.persist({ key, stage: 'prepared' }, 1, 123);
    await store.persist({ key, stage: 'submitting', request: vgenvBody(input) }, 1, 123);
    await store.persist({ key, stage: 'accepted', id: 'job_test' }, 1, 123);
    assert.equal((await db.query('SELECT provider_id FROM vgenv_video_jobs')).rows[0].provider_id, 'job_test');
    await Promise.all([store.refund(key), store.refund(key)]);
    await store.refund(key);
    assert.equal((await db.query('SELECT saldo FROM users')).rows[0].saldo, 10000, 'Full Rp4,000 refund exactly once');
    const delivered = randomUUID();
    await store.persist({ key: delivered, stage: 'delivered', id: 'job_delivered' }, 1, 123);
    await assert.rejects(() => store.refund(delivered), /REFUND_UNCONFIRMED/);
    assert.equal((await db.query('SELECT saldo FROM users')).rows[0].saldo, 10000);
  } finally {
    await parallel?.end();
    // Only delete the isolated schema created for synthetic test data.
    await db.query(`DROP SCHEMA "${schema}" CASCADE`);
    await db.end();
  }
}
async function main() {
  await apiTests(); await orderTests(); await botTests();
  if (process.argv.includes('--postgres')) await postgresTests();
  console.log('Vgenv passed: fixed 30s/768p, price limit, safe upload, one paid POST, durable journal, refund/delivery and stale-draft guards.');
}
main().catch(e => {
  console.error('Vgenv test failed:', e instanceof Error ? e.name : 'ERROR',
    e?.stack?.split('\n').filter((s: string) => s.includes('vgenv.test.ts')).slice(0, 3).join('\n'));
  process.exitCode = 1;
});
