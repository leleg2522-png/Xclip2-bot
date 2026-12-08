import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  VeniceSeedance25, buildVeniceSeedance25, validateVenicePrompt, VENICE_SEEDANCE25_PRICE,
  type VeniceJob, type VeniceSeedanceInput,
} from '../src/venice-seedance25';
import { executeVeniceSeedance25 } from '../src/venice-seedance25-order';
import { prepareVeniceReference } from '../src/venice-seedance25-media';
import { validateSeedance25Request } from '../src/seedance25-picsart';
import { validateSeedance25Prompt, validateSeedance25TxtDocument, decodeSeedance25Txt } from '../src/seedance25-prompt';
import { validateSeedanceImageMentions } from '../src/seedance-reference-labels';

const input: VeniceSeedanceInput = {
  prompt: 'A mountain landscape at sunrise', ratio: '9:16', audio: true,
  images: [], videos: [], audios: [],
};
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json' },
});
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(20)]);
const video = () => new Response(mp4, { headers: { 'Content-Type': 'video/mp4' } });

async function contracts() {
  assert.equal(VENICE_SEEDANCE25_PRICE, 20_000);
  const { quote, queue } = buildVeniceSeedance25(input);
  assert.equal(queue.model, 'seedance-2-5-text-to-video-basic');
  assert.equal(queue.duration, '30s'); assert.equal(queue.resolution, '480p');
  assert.equal(queue.audio, true); assert.equal(queue.aspect_ratio, '9:16');
  assert.equal(Object.hasOwn(queue, 'draft'), false);
  assert.equal(Object.hasOwn(quote, 'bitrate_mode'), false);
  for (const duration of [0, 3, 30.5, 31, NaN]) {
    assert.throws(() => buildVeniceSeedance25({ ...input, duration }), /INVALID_INPUT/);
  }
  for (const duration of [4, 15, 30]) {
    assert.equal(buildVeniceSeedance25({ ...input, duration }).queue.duration, `${duration}s`);
  }
  validateVenicePrompt('字'.repeat(15_000));
  assert.throws(() => validateVenicePrompt('字'.repeat(15_001)), /15.000/);
  assert.throws(() => validateVenicePrompt('a\u0000b'));
  assert.equal(decodeSeedance25Txt(Buffer.from('人物'.repeat(7500)), 15_000).length, 15_000);
  assert.throws(() => decodeSeedance25Txt(Buffer.from('人物'.repeat(7501)), 15_000), /15.000/);
  assert.throws(() => validateSeedance25TxtDocument({ file_name: 'a.txt', file_size: 60_004 }, 15_000), /15.000/);
  const refs = {
    ...input, prompt: '@2 beside @1; motion in <Video 1>; timbre in <Audio 1>.',
    images: [{ url: 'https://our.test/first.png' }, { url: 'https://our.test/second.png' }],
    videos: [{ url: 'https://our.test/motion.mp4', duration: 12 }],
    audios: [{ url: 'https://our.test/timbre.mp3', duration: 7 }],
  };
  const r = buildVeniceSeedance25(refs);
  assert.equal(r.queue.model, 'seedance-2-5-reference-to-video-basic');
  assert.equal(r.queue.omni_reference_task_type, 'reference');
  assert.equal(r.quote.reference_video_total_duration, 12);
  assert.equal(r.queue.prompt, '<Image 2> beside <Image 1>; motion in <Video 1>; timbre in <Audio 1>.');
  assert.deepEqual(r.queue.reference_image_urls, refs.images.map(ref => ref.url));
  assert.deepEqual(r.queue.reference_video_urls, [refs.videos[0].url]);
  assert.deepEqual(r.queue.reference_audio_urls, [refs.audios[0].url]);
  assert.throws(() => buildVeniceSeedance25({ ...input, audios: refs.audios }), /INVALID_INPUT/);
  assert.throws(() => buildVeniceSeedance25({ ...refs, prompt: '@3' }));
  assert.throws(() => buildVeniceSeedance25({ ...refs, prompt: '<Video 2>' }));
  assert.throws(() => buildVeniceSeedance25({ ...refs, videos: [{ ...refs.videos[0], duration: 1 }] }));
  assert.throws(() => buildVeniceSeedance25({ ...refs, videos: [
    { ...refs.videos[0], duration: 20 }, { ...refs.videos[0], duration: 20 },
  ] }));
  assert.throws(() => buildVeniceSeedance25({ ...refs, images: [{ url: 'https://api.telegram.org/file/botSECRET/file' }] }));
  assert.throws(() => buildVeniceSeedance25({ ...refs, images: [{ url: 'http://localhost/ref.png' }] }));
  validateSeedance25Request({ provider: 'venice', mode: 'reference', ratio: '9:16', resolution: 1080, audio: false },
    'prompt', 1, 1, 1);
  assert.throws(() => validateSeedance25Request({
    provider: 'venice', mode: 'reference', ratio: '9:16', resolution: 1080, audio: true,
  }, 'prompt', 0, 0, 1));
}

async function providerSafety() {
  for (const kind of ['binary', 'signed', 'transient', 'uncertain', 'rejected', 'postauth', 'mismatch', 'invalidurl', 'persistfail'] as const) {
    const calls: Array<{ url: string; body: any; auth: string | null }> = [], states: VeniceJob[] = [];
    let polls = 0;
    const fake: typeof fetch = async (url, init) => {
      const target = String(url), auth = new Headers(init?.headers).get('Authorization');
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url: target, body, auth });
      if (target.includes('/models?')) return json({ data: [{ id: 'seedance-2-5-text-to-video-basic', model_spec: { offline: false } }] });
      if (target.endsWith('/quote')) return json({ quote: 3.86 });
      if (target.endsWith('/queue')) {
        assert.equal(states.at(-1)?.stage, 'submitting');
        if (kind === 'uncertain') throw Error('socket reset with secret upstream details');
        if (kind === 'rejected') return json({ error: 'SECRET' }, 401);
        return json({
          queue_id: 'accepted-job',
          model: kind === 'mismatch' ? 'wrong-model' : 'seedance-2-5-text-to-video-basic',
          ...(kind === 'signed' ? { download_url: 'https://media.test/private?token=private' } : {}),
          ...(kind === 'invalidurl' ? { download_url: 'not-a-url' } : {}),
        });
      }
      if (target.endsWith('/retrieve')) {
        assert.equal(body.queue_id, 'accepted-job');
        assert.equal(body.delete_media_on_completion, false);
        polls++;
        if (kind === 'postauth') return json({ error: 'SECRET' }, 401);
        if (kind === 'transient' && polls === 1) return json({}, 503);
        if (polls === (kind === 'transient' ? 2 : 1)) return json({ status: 'PROCESSING' });
        return kind === 'signed' ? json({ status: 'COMPLETED' }) : video();
      }
      if (target.startsWith('https://media.test/')) { assert.equal(auth, null); return video(); }
      throw Error('UNEXPECTED_REQUEST');
    };
    const client = new VeniceSeedance25('fake-test-key', fake, async () => {}, 5);
    const q = await client.quote(input);
    assert.equal(q, 3.86);
    const persist = async (state: VeniceJob) => {
      if (kind === 'persistfail') throw Error('DB_WRITE_FAILED');
      states.push({ ...state });
    };
    if (['uncertain', 'rejected', 'postauth', 'mismatch', 'invalidurl', 'persistfail'].includes(kind)) {
      await assert.rejects(() => client.generate(input, q, persist), error => {
        assert.doesNotMatch(String(error), /SECRET|fake-test-key|private/); return true;
      });
    } else {
      assert.deepEqual(await client.generate(input, q, persist), mp4);
      assert.equal(states.at(-1)?.stage, 'completed');
    }
    assert.equal(calls.filter(call => call.url.endsWith('/queue')).length, kind === 'persistfail' ? 0 : 1);
    if (kind === 'uncertain') assert.equal(states.at(-1)?.stage, 'submitting');
    if (['postauth', 'mismatch', 'invalidurl'].includes(kind)) assert.equal(states.at(-1)?.queueId, 'accepted-job');
  }
  for (const badQuote of [0, -1, null, '3.86']) {
    const client = new VeniceSeedance25('fake', async url => String(url).includes('/models?')
      ? json({ data: [{ id: 'seedance-2-5-text-to-video-basic' }] }) : json({ quote: badQuote }));
    await assert.rejects(() => client.quote(input), /QUOTE_INVALID/);
  }
  let submitted = 0;
  const client = new VeniceSeedance25('fake', async () => { submitted++; return json({ data: [] }); });
  await assert.rejects(() => client.quote(input), /UNAVAILABLE/);
  assert.equal(submitted, 1);
}

async function billing() {
  for (const failure of ['none', 'quote', 'store', 'charge', 'generation', 'publish', 'finish', 'finishflag', 'delivery', 'deliverythrow']) {
    const events: string[] = [], charges: number[] = [], refunds: number[] = [];
    let released = 0, generations = 0;
    const run = () => executeVeniceSeedance25(input, {
      client: {
        quote: async () => { events.push('quote'); if (failure === 'quote') throw Error('QUOTE_FAILED'); return 3.86; },
        generate: async (_input, _quote, persist) => {
          generations++; events.push('generate');
          await persist({ stage: 'submitting', model: 'test', quoteUsd: 3.86 });
          if (failure === 'generation') throw Error('VENICE_SUBMIT_AMBIGUOUS');
          return mp4;
        },
      },
      persist: async () => { events.push('persist'); if (failure === 'store') throw Error('DB_FAILED'); },
      charge: async amount => { events.push('charge'); charges.push(amount); return failure !== 'charge'; },
      refund: async amount => { refunds.push(amount); },
      release: () => { released++; },
      status: () => {},
      publish: async () => { if (failure === 'publish') throw Error('PUBLISH_FAILED'); return 'https://our.test/480.mp4'; },
      finish: async () => {
        events.push('finish');
        if (failure === 'finish') throw Error('FINISH_FAILED');
        return { url: 'https://our.test/1080.mp4', upscaled: failure !== 'finishflag' };
      },
      deliver: async url => {
        events.push('deliver'); assert.match(url, /1080/);
        if (failure === 'deliverythrow') throw Error('SEND_FAILED');
        return failure !== 'delivery';
      },
    });
    if (failure === 'none') assert.equal(await run(), true);
    else if (failure === 'charge') assert.equal(await run(), false);
    else await assert.rejects(run);
    const preChargeFailure = ['quote', 'store'].includes(failure);
    assert.deepEqual(charges, preChargeFailure ? [] : [20_000]);
    const charged = !['quote', 'store', 'charge'].includes(failure);
    assert.equal(released, charged ? 1 : 0);
    assert.deepEqual(refunds, charged && failure !== 'none' ? [20_000] : []);
    assert.equal(generations, charged ? 1 : 0);
    if (['finish', 'finishflag'].includes(failure)) assert.equal(events.includes('deliver'), false);
    if (charged) assert.ok(events.indexOf('persist') < events.indexOf('charge'));
  }
}

async function rejectionDiagnostics() {
  const cases: Array<[unknown, string]> = [
    [{ error: 'Insufficient USD or Diem balance to complete request. Visit https://private.test/SECRET' },
      'INSUFFICIENT_BALANCE'],
    [{ error: 'API key USD spend limit exceeded. SECRET' }, 'API_KEY_USD_SPEND_LIMIT_EXCEEDED'],
    [{ error: 'API key DIEM spend limit exceeded. SECRET' }, 'API_KEY_DIEM_SPEND_LIMIT_EXCEEDED'],
    [{ error: 'Authentication required', x402Version: 2, accepts: [{ secret: 'SECRET' }] },
      'AUTHENTICATION_REQUIRED'],
    [{ error: { code: 'INSUFFICIENT_BALANCE', message: 'SECRET' } }, 'INSUFFICIENT_BALANCE'],
    [{ code: 'API_KEY_USD_SPEND_LIMIT_EXCEEDED', error: 'SECRET' }, 'API_KEY_USD_SPEND_LIMIT_EXCEEDED'],
    [{ code: 'SECRET', error: 'Bearer SECRET https://private.test/SECRET' }, ''],
    [null, ''],
  ];
  for (const [body, category] of cases) {
    let submissions = 0;
    const saved: VeniceJob[] = [];
    const client = new VeniceSeedance25('fake-key-SECRET', async (url, init) => {
      assert.match(String(url), /\/video\/queue$/);
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fake-key-SECRET');
      submissions++;
      return json(body, 402);
    }, async () => {});
    await assert.rejects(
      () => client.generate(input, 3.86, async job => { saved.push({ ...job }); }),
      error => {
        assert.equal((error as Error).message, `VENICE_SUBMIT_HTTP_402${category ? `_${category}` : ''}`);
        assert.doesNotMatch(String(error), /SECRET|Bearer|https?:/);
        return true;
      },
    );
    assert.equal(submissions, 1);
    assert.equal(saved.at(-1)?.stage, 'submitting');
    assert.equal(saved.at(-1)?.queueId, undefined);
  }
}

async function media() {
  const png = await sharp({ create: { width: 400, height: 600, channels: 3, background: '#336699' } }).png().toBuffer();
  const result = await prepareVeniceReference(png, 'image');
  assert.equal((await sharp(result.buffer).metadata()).width, 400);
  const small = await sharp(png).resize(299, 400).png().toBuffer();
  await assert.rejects(() => prepareVeniceReference(small, 'image'), /INVALID_IMAGE/);
  const wide = await sharp(png).resize(750, 300).png().toBuffer();
  await assert.rejects(() => prepareVeniceReference(wide, 'image'), /INVALID_IMAGE/);
  await assert.rejects(() => prepareVeniceReference(Buffer.from('bad-image'), 'image'));
  const dir = await mkdtemp(join(tmpdir(), 'venice-test-'));
  const exec = promisify(execFile);
  try {
    const wav = join(dir, 'audio.wav'), mov = join(dir, 'video.mov');
    await exec('ffmpeg', ['-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', wav]);
    const audio = await prepareVeniceReference(await readFile(wav), 'audio');
    assert.ok(audio.buffer.length > 100); assert.ok(audio.duration! >= 2 && audio.duration! <= 30);
    await exec('ffmpeg', ['-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=320x480:d=3',
      '-c:v', 'mpeg4', '-pix_fmt', 'yuv420p', mov]);
    const clip = await prepareVeniceReference(await readFile(mov), 'video');
    assert.equal(clip.buffer.subarray(4, 8).toString('ascii'), 'ftyp');
    assert.ok(clip.duration! >= 2 && clip.duration! <= 30);
    const short = join(dir, 'short.wav');
    await exec('ffmpeg', ['-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=duration=1', short]);
    await assert.rejects(async () => prepareVeniceReference(await readFile(short), 'audio'));
  } finally { await rm(dir, { recursive: true, force: true }); }
}

async function telegramRouting() {
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const functions = ['submitSeedance25Prompt', 'runPicsartSeedance25'];
  const executable = ts.transpileModule(ast.statements.filter(node =>
    ts.isFunctionDeclaration(node) && functions.includes(node.name?.text ?? ''),
  ).map(node => node.getText(ast)).join('\n'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  let state: any = { mode: 'oneover_wait_prompt', dbUserId: 1,
    seedance25Settings: { provider: 'venice', mode: 't2v', resolution: 1080, ratio: '9:16', audio: true } };
  const jobs: any[][] = [], messages: string[] = [];
  const context = vm.createContext({
    validateSeedance25Prompt, validateVenicePrompt, validateSeedanceImageMentions, validateSeedance25Request,
    getSession: () => state, setSession: (_id: number, patch: any) => { state = { ...state, ...patch }; },
    getCooldownRemainingMs: () => 0, MODEL_PRICES: { picsart_seedance_25: VENICE_SEEDANCE25_PRICE },
    retryTelegramRateLimit: async (fn: any) => fn(),
    runVeniceSeedance25: async (...args: any[]) => { jobs.push(args); },
    console: { error() {} },
  });
  vm.runInContext(executable, context);
  const ctx = { from: { id: 10 }, chat: { id: 10 }, reply: async (text: string) => {
    messages.push(text); return { message_id: 1 };
  } };
  await context.submitSeedance25Prompt(ctx, 'a'.repeat(15_001));
  assert.equal(jobs.length, 0);
  assert.match(messages.at(-1)!, /15.000/);
  await context.submitSeedance25Prompt(ctx, 'Landscape');
  await context.submitSeedance25Prompt(ctx, 'Landscape');
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0][6].provider, 'venice');
  assert.equal(jobs[0][4], 'Landscape');
  assert.equal(state.mode, 'idle');
  assert.match(source, /picsart_seedance_25:\s*VENICE_SEEDANCE25_PRICE/);
  assert.match(source, /seedance25Settings: \{ provider: 'oneover'/);
  assert.match(source, /seedance25_p2: 20000/);
  assert.match(source, /seedance25_p3_i2v: 20000/);
  assert.match(source, /picsart_seedance_25_flash: 6000/);
}

async function main() {
  await contracts(); await providerSafety(); await rejectionDiagnostics(); await billing(); await media(); await telegramRouting();
  console.log('PASS Venice Seedance 2.5: model/480p/30s, references, Rp20k/refunds, mandatory finishing, one submit, persistence, safe polling/download, Telegram routing and P2/P3/Flash isolation.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
