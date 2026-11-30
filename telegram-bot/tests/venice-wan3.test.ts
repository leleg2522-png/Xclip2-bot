import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import {
  VeniceWan3, VENICE_WAN3_MODEL, buildVeniceWan3, prepareVeniceWan3Image,
  validateVeniceWan3Prompt, executeVeniceWan3,
} from '../src/venice-wan3';
import type { VeniceJob } from '../src/venice-seedance25';

const input = { prompt: 'A garden at sunrise', ratio: '9:16' as const, imageUrl: 'https://own.test/image.png' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});
const bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(24)]);
const video = () => new Response(bytes, { headers: { 'Content-Type': 'video/mp4' } });

async function provider() {
  const payload = buildVeniceWan3(input);
  assert.equal(payload.queue.model, 'wan-3-0-image-to-video');
  assert.equal(payload.queue.image_url, input.imageUrl);
  assert.equal(payload.queue.duration, '30s');
  assert.equal(payload.queue.resolution, '480p');
  assert.equal(payload.queue.audio, true);
  assert.equal(payload.quote.aspect_ratio, '9:16');
  assert.throws(() => buildVeniceWan3({ ...input, imageUrl: 'https://api.telegram.org/file/botSECRET/a.jpg' }));
  assert.throws(() => buildVeniceWan3({ ...input, imageUrl: 'http://own.test/image.png' }));
  assert.throws(() => buildVeniceWan3({ ...input, imageUrl: 'https://user:SECRET@own.test/image.png' }));
  assert.throws(() => validateVeniceWan3Prompt('字'.repeat(20_001)), /20.000/);
  assert.equal(validateVeniceWan3Prompt('字'.repeat(20_000)).length, 20_000);
  assert.throws(() => validateVeniceWan3Prompt('a\u0000b'));

  for (const kind of ['binary', 'signed', 'ambiguous', 'denied', 'postauth', 'mismatch', 'persistfail', 'invalidurl']) {
    const states: VeniceJob[] = [];
    let submits = 0, polls = 0;
    const fake: typeof fetch = async (url, init) => {
      const target = String(url);
      if (target.startsWith('https://cdn.test/')) {
        assert.equal(new Headers(init?.headers).get('Authorization'), null);
        return video();
      }
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fake-SECRET');
      if (target.includes('/models?')) return json({ data: [{
        id: VENICE_WAN3_MODEL, model_spec: { offline: false, uncensored: true },
      }] });
      if (target.endsWith('/quote')) return json({ quote: 1.95 });
      if (target.endsWith('/queue')) {
        submits++;
        assert.equal(states.at(-1)?.stage, 'submitting');
        const sent = JSON.parse(String(init?.body));
        assert.deepEqual(sent, payload.queue);
        if (kind === 'ambiguous') throw Error('SECRET upstream connection failed');
        if (kind === 'denied') return json({ error: 'Insufficient USD or Diem balance to complete request. SECRET' }, 402);
        return json({ model: kind === 'mismatch' ? 'wrong' : VENICE_WAN3_MODEL, queue_id: 'accepted-wan',
          ...(kind === 'signed' ? { download_url: 'https://cdn.test/video.mp4?signature=SECRET' } : {}),
          ...(kind === 'invalidurl' ? { download_url: 'http://cdn.test/private-SECRET' } : {}),
        });
      }
      assert.match(target, /\/video\/retrieve$/);
      assert.equal(JSON.parse(String(init?.body)).queue_id, 'accepted-wan');
      polls++;
      if (kind === 'postauth') return json({ error: 'SECRET' }, 401);
      if (polls === 1) return json({ status: 'PROCESSING' });
      return kind === 'signed' ? json({ status: 'COMPLETED' }) : video();
    };
    const client = new VeniceWan3('fake-SECRET', fake, async () => {}, 4);
    assert.equal(await client.quote(input), 1.95);
    const persist = async (job: VeniceJob) => {
      if (kind === 'persistfail') throw Error('STORE_FAILED');
      states.push({ ...job });
    };
    if (['binary', 'signed'].includes(kind)) {
      assert.deepEqual(await client.generate(input, 1.95, persist), bytes);
      assert.equal(states.at(-1)?.stage, 'completed');
    } else {
      await assert.rejects(() => client.generate(input, 1.95, persist), error => {
        assert.doesNotMatch(String(error), /SECRET|signature=|https?:/);
        return true;
      });
    }
    assert.equal(submits, kind === 'persistfail' ? 0 : 1);
    if (['postauth', 'mismatch', 'invalidurl'].includes(kind)) {
      assert.equal(states.at(-1)?.queueId, 'accepted-wan');
    }
  }
  for (const spec of [{ offline: true, uncensored: true }, { offline: false, uncensored: false }]) {
    let calls = 0;
    const client = new VeniceWan3('fake', async () => {
      calls++; return json({ data: [{ id: VENICE_WAN3_MODEL, model_spec: spec }] });
    });
    await assert.rejects(() => client.quote(input), /UNAVAILABLE/);
    assert.equal(calls, 1);
  }
}

async function orders() {
  for (const failure of ['none', 'quote', 'store', 'balance', 'generate', 'publish', 'finish', 'delivery', 'refund']) {
    const events: string[] = [];
    let refunded = 0, charged = 0, released = 0, generated = 0;
    const run = () => executeVeniceWan3(input, {
      price: 15_000,
      client: {
        quote: async () => { if (failure === 'quote') throw Error('QUOTE_FAILED'); return 1.95; },
        generate: async (_input, _quote, persist) => {
          generated++;
          await persist({ model: VENICE_WAN3_MODEL, stage: 'submitted', quoteUsd: 1.95, queueId: 'saved-wan' });
          if (failure === 'generate') throw Error('VENICE_SUBMIT_AMBIGUOUS');
          return bytes;
        },
      },
      persist: async () => { events.push('persist'); if (failure === 'store') throw Error('STORE_FAILED'); },
      charge: async amount => {
        events.push('charge'); assert.equal(amount, 15_000);
        if (failure === 'balance') return false;
        charged++; return true;
      },
      refund: async amount => {
        assert.equal(amount, 15_000); refunded++;
        if (failure === 'refund') throw Error('REFUND_UNCONFIRMED');
      },
      release: () => { released++; },
      publish: async () => { if (failure === 'publish') throw Error('PUBLISH_FAILED'); return 'native.mp4'; },
      finish: async () => {
        if (failure === 'finish') throw Error('FINISH_FAILED');
        return { url: 'native.mp4', upscaled: false };
      },
      deliver: async (_url, upscaled) => {
        assert.equal(upscaled, false); return !['delivery', 'refund'].includes(failure);
      },
      status: () => {},
    });
    if (['none', 'balance'].includes(failure)) assert.equal(await run(), failure === 'none');
    else await assert.rejects(run);
    assert.equal(refunded, charged && failure !== 'none' ? 1 : 0);
    assert.equal(released, charged);
    assert.equal(generated, ['quote', 'store', 'balance'].includes(failure) ? 0 : 1);
    if (charged) assert.ok(events.indexOf('persist') < events.indexOf('charge'));
  }
  const deliveries: Array<[string, boolean]> = [];
  await executeVeniceWan3(input, {
    price: 15_000,
    client: { quote: async () => 1.95, generate: async () => bytes },
    persist: async () => {}, charge: async () => true, refund: async () => { throw Error('UNEXPECTED_REFUND'); },
    release: () => {}, publish: async () => 'native.mp4',
    finish: async () => ({ url: 'upscaled.mp4', upscaled: true }),
    deliver: async (url, upscaled) => { deliveries.push([url, upscaled]); return !upscaled; },
    status: () => {},
  });
  assert.deepEqual(deliveries, [['upscaled.mp4', true], ['native.mp4', false]]);
}

async function mediaAndRouting() {
  const source = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#448844' } }).png().toBuffer();
  for (const ratio of ['9:16', '16:9'] as const) {
    const result = await prepareVeniceWan3Image(source, ratio);
    const facts = await sharp(result).metadata();
    assert.equal(facts.format, 'png');
    assert.equal(facts.width, ratio === '9:16' ? 720 : 1280);
    assert.equal(facts.height, ratio === '9:16' ? 1280 : 720);
  }
  const text = fs.readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.match(text, /flora_wan_v3_480:\s*15000/);
  const start = text.indexOf("    if (modelKey === 'wan_v3_480') {");
  const end = text.indexOf("\n    runFlora480Video(", start);
  assert.ok(start > 0 && end > start);
  const branch = text.slice(start, end);
  const js = ts.transpileModule(`async function dispatch(modelKey, ctx, userId, dbUserId, statusMsg, imageUrl, prompt, ratio) {
    ${branch}
    throw Error('FELL_THROUGH');
  }`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const calls: any[] = [];
  const context = vm.createContext({ console, runVeniceWan3: async (...args: any[]) => { calls.push(args); } });
  vm.runInContext(js, context);
  await context.dispatch('wan_v3_480', { chat: { id: 1 } }, 2, 3, { message_id: 4 }, 'image', 'prompt', '16:9');
  assert.deepEqual(calls[0], [1, 2, 3, 4, 'image', 'prompt', '16:9']);
  const runner = text.slice(text.indexOf('async function runVeniceWan3('), text.indexOf('async function runVeniceSeedance25('));
  assert.match(runner, /INSERT INTO venice_seedance25_jobs/);
  assert.match(runner, /new VeniceWan3\(process\.env\.VENICE_API_KEY\)/);
  assert.doesNotMatch(runner, /getNextFloraKey|floraGenerate|runFlora480Video|Vivareel/);
}

(async () => {
  await provider(); await orders(); await mediaAndRouting();
  console.log('PASS Venice WAN Uncensored: I2V/30s/480p/audio, ratio frames, safe quote/one submit/persistence, delivery/refunds, optional upscale and Telegram routing.');
})().catch(error => { console.error(error); process.exitCode = 1; });
