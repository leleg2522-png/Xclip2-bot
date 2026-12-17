import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MageSeedance25, mageP2Config, mageP2FlashConfig, mageP2Prompt, validateMageP2References,
} from '../src/mage-seedance25';
import { createSeedance25P2Bot } from '../src/seedance25-edan-bot';

const image = 'https://cdn3.mage.space/test.png';
const accepted = 'd47d4a71-f670-478c-83b9-4e923f53a613';
async function provider() {
  const config = mageP2Config('Use @1 and @10', '9:16', Array(10).fill(image));
  assert.equal(config.prompt, 'Use @image1 and @image10');
  assert.equal(config.image, image);
  assert.equal(config.additional_images.length, 9);
  assert.equal(config.model_id, 'seedance-2.5');
  assert.equal(config.duration, '30'); assert.equal(config.resolution, '480p');
  assert.equal(config.aspect_ratio, '9:16');
  const flash15 = mageP2FlashConfig('Use @1', '16:9', [image], 15);
  const flash30 = mageP2FlashConfig('Use @1', '9:16', [image], 30);
  assert.equal(flash15.model_id, 'seedance-2.5-flash');
  assert.equal(flash15.duration, '15');
  assert.equal(flash15.resolution, '480p');
  assert.equal(flash15.image, image);
  assert.equal(flash30.model_id, 'seedance-2.5-flash');
  assert.equal(flash30.duration, '30');
  assert.equal(flash30.aspect_ratio, '9:16');
  assert.throws(() => mageP2FlashConfig('Use @1', '16:9', [image], 20 as any));
  for (const refs of [[], Array(11).fill(image), ['https://api.telegram.org/file/botSECRET/image.jpg']]) {
    assert.throws(() => mageP2Config('test', '16:9', refs));
  }
  for (const text of ['@2', '@image2', '@another-person', 'mail@example.com']) assert.throws(() => mageP2Prompt(text, 1));
  assert.throws(() => mageP2Prompt('a'.repeat(20000) + ' @1', 1));
  assert.throws(() => validateMageP2References([{ kind: 'video', fileId: 'x', size: 1, duration: 5, order: 1 }]));
  const calls: any[] = [];
  let gems = 4635, balance = 5365, mode = 'normal';
  const client = new MageSeedance25('fake-secret', { request: async (input: any) => {
    calls.push(input);
    if (input.url.includes('mcp.mage.space')) return { data: JSON.stringify({ result: { structuredContent: {
      estimate: { status: 'priced', gems, balance, enough_gems: balance >= gems },
    } } }) };
    if (input.url.endsWith('/uploads')) return { data: {
      upload_url: 'https://storage.googleapis.com/mage/input?signature=example',
      headers: { 'Content-Type': 'image/png', 'x-goog-if-generation-match': '0' }, url: image,
    } };
    if (input.method === 'PUT') return { data: '' };
    if (input.url.endsWith('/generate')) {
      if (mode === 'timeout') throw Error('network contained fake-secret');
      return { data: { request_id: accepted } };
    }
    if (input.url.endsWith('/status')) return { data: { status: 'completed', result: { url: 'https://cdn3.mage.space/result.mp4' } } };
    return { data: Buffer.from('video') };
  } } as any);
  assert.equal(await client.upload(Buffer.from('image'), 'image/png'), image);
  assert.equal(calls[0].headers.Authorization, 'Bearer fake-secret');
  assert.equal(calls[1].headers.Authorization, undefined);
  assert.equal(await client.quote(config), 4635);
  gems = 1575;
  assert.equal(await client.quote(flash15), 1575);
  const flashQuote = calls.filter(call => call.url.includes('mcp.mage.space')).at(-1);
  assert.equal(flashQuote.data.params.arguments.config.model_id, 'seedance-2.5-flash');
  assert.equal(flashQuote.data.params.arguments.config.duration, '15');
  gems = 4635;
  gems = 4636; await assert.rejects(client.quote(config)); gems = 4635;
  balance = 4634; await assert.rejects(client.quote(config)); balance = 5365;
  assert.equal(await client.submit(config, 'unique-idempotency'), accepted);
  const submit = calls.find(call => call.url.endsWith('/generate'));
  assert.equal(submit.headers['Idempotency-Key'], 'unique-idempotency');
  await client.submit(flash30, 'flash-idempotency');
  const flashSubmit = calls.filter(call => call.url.endsWith('/generate')).at(-1);
  assert.equal(flashSubmit.data.model_id, 'seedance-2.5-flash');
  assert.equal(flashSubmit.data.duration, '30');
  assert.equal((await client.progress(accepted)).status, 'completed');
  await client.download('https://cdn3.mage.space/result.mp4');
  const download = calls.at(-1);
  assert.equal(download.headers.Authorization, undefined);
  assert.equal(download.headers.Referer, 'https://www.mage.space/');
  await assert.rejects(client.download('https://localhost/secret'));
  mode = 'timeout'; const prior = calls.filter(call => call.url.endsWith('/generate')).length;
  await assert.rejects(client.submit(config, 'never-replay'), error => !String(error).includes('fake-secret'));
  assert.equal(calls.filter(call => call.url.endsWith('/generate')).length, prior + 1);
}

function harness() {
  let state: any = { mode: 'idle', dbUserId: 7, generationDraft: false };
  let bytes = Buffer.from('image'), available = true, download = async () => bytes;
  const replies: string[] = [], jobs: any[] = [], quotes: any[] = [];
  let sequence = 100;
  const ui = createSeedance25P2Bot({
    available: () => available, getSession: () => state,
    setSession: (_id, patch) => { state = { ...state, ...patch }; },
    quote: async (...args: any[]) => { quotes.push(args); return { price: 20000, notice: '' }; }, cooldown: () => 0,
    download: async () => download(), inspect: async () => ({}),
    run: async job => { jobs.push(job); },
  });
  const ctx = (message = {}) => ({ from: { id: 1 }, chat: { id: 42 }, message: { message_id: ++sequence, ...message },
    reply: async (text: string) => { replies.push(text); return { message_id: ++sequence }; },
    editMessageText: async (text: string) => { replies.push(text); },
  });
  const callback = (data: string) => ui.callback(ctx(), data);
  const message = (input: any) => ui.message(ctx(input));
  const start = async () => {
    await callback('mode_seedance25_p2');
    await callback(`s25p2_ratio_916:${state.seedance25P2.id}`);
  };
  const startFlash = async (duration: 15 | 30) => {
    await callback(`mode_seedance25_flash_p2_${duration}`);
    await callback(`s25p2_ratio_916:${state.seedance25P2.id}`);
  };
  const photo = (id: string) => message({ photo: [{ file_id: id, file_size: 5 }] });
  const done = () => callback(`s25p2_done:${state.seedance25P2.id}`);
  return { callback, message, start, startFlash, photo, done, jobs, quotes, replies, state: () => state,
    bytes: (value: Buffer) => { bytes = value; },
    available: (value: boolean) => { available = value; },
    download: (fn: () => Promise<Buffer>) => { download = fn; } };
}

async function wizard() {
  const h = harness(); await h.start();
  await h.done(); assert.equal(h.state().mode, 's25p2_wait_media', 'Images are required');
  await h.message({ video: { file_id: 'video' } });
  await h.message({ audio: { file_id: 'audio' } });
  await h.message({ voice: { file_id: 'voice' } });
  assert.equal(h.state().seedance25P2.refs.length, 0);
  await Promise.all(Array.from({ length: 10 }, (_, i) => h.photo(`image-${i}`)));
  assert.equal(h.state().seedance25P2.refs.length, 10);
  assert.deepEqual(h.state().seedance25P2.refs.map((r: any) => r.fileId),
    Array.from({ length: 10 }, (_, i) => `image-${i}`));
  await h.photo('eleven'); assert.equal(h.state().seedance25P2.refs.length, 10);
  await h.done(); assert.equal(h.state().mode, 's25p2_wait_prompt');
  const txt = '\uFEFF' + 'A'.repeat(12000) + ' Use @1 and @10.';
  h.bytes(Buffer.from(txt));
  await h.message({ document: { file_id: 'prompt', file_name: 'story.txt', mime_type: 'text/plain', file_size: Buffer.byteLength(txt) } });
  assert.equal(h.jobs.length, 1);
  assert.equal(h.jobs[0].refs.length, 10); assert.equal(h.jobs[0].ratio, '9:16');
  assert.ok(h.jobs[0].prompt.includes('A'.repeat(12000)), 'TXT prompt must not be truncated');
  assert.ok(h.jobs[0].prompt.endsWith('Use @1 and @10.'));
  assert.equal(h.state().mode, 'idle');
  await h.message({ text: 'duplicate' }); assert.equal(h.jobs.length, 1);

  const plain = harness(); await plain.start(); await plain.photo('one'); await plain.done();
  await plain.message({ text: 'Animate @2' }); assert.equal(plain.jobs.length, 0);
  plain.bytes(Buffer.from([0xff, 0xfe, 0xff]));
  await plain.message({ document: { file_id: 'bad-txt', file_name: 'bad.txt', mime_type: 'text/plain', file_size: 3 } });
  assert.equal(plain.jobs.length, 0);
  await plain.message({ text: 'Animate @1' }); assert.equal(plain.jobs.length, 1);
  const flash15 = harness(); await flash15.startFlash(15); await flash15.photo('flash-image'); await flash15.done();
  await flash15.message({ text: 'Animate @1' });
  assert.equal(flash15.jobs[0].product, 'flash');
  assert.equal(flash15.jobs[0].duration, 15);
  assert.deepEqual(flash15.quotes[0].slice(1), ['flash', 15]);
  assert.match(flash15.replies.join('\n'), /Seedance 2\.5 Flash P2.*15 detik.*1080p/);
  assert.doesNotMatch(flash15.replies.join('\n'), /Mage\.space|Renderful/i);
  const flash30 = harness(); await flash30.startFlash(30); await flash30.photo('flash-image'); await flash30.done();
  await flash30.message({ text: 'Animate @1' });
  assert.equal(flash30.jobs[0].product, 'flash');
  assert.equal(flash30.jobs[0].duration, 30);
  assert.deepEqual(flash30.quotes[0].slice(1), ['flash', 30]);
  const disabled = harness(); disabled.available(false);
  disabled.state().generationDraft = true;
  disabled.state().generationDraftKind = 'seedance25_p2';
  await disabled.callback('mode_seedance25_p2');
  assert.equal(disabled.state().mode, 'idle');
  assert.equal(disabled.state().generationDraft, false, 'Unavailable P2 must release the reserved generation draft');
  assert.equal(disabled.state().generationDraftKind, undefined);
  const pending = harness(); await pending.start();
  let resolve!: (value: Buffer) => void;
  pending.download(() => new Promise(r => { resolve = r; }));
  const loading = pending.photo('delayed');
  await pending.done(); assert.equal(pending.state().mode, 's25p2_wait_media');
  await pending.callback('mode_seedance25_p2'); resolve(Buffer.from('image')); await loading;
  assert.equal(pending.state().seedance25P2.refs.length, 0, 'Old album cannot mutate a new draft');
  assert.doesNotMatch(h.replies.join(' '), /Mage\.space|Picsart|Renderful|Edanbot/i);
}

async function main() {
  await provider(); await wizard();
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const route = source.slice(source.indexOf('async function runSeedance25P2('), source.indexOf('async function runSeedance25Posbot('));
  assert.match(route, /mageP2Runner\.run\(job, PRICE\)/);
  assert.doesNotMatch(route, /runPicsartSeedance25|generateSeedance25P2/);
  assert.match(source, /1–10 Gambar · Prompt\/TXT/);
  console.log('Mage P2 API and bot passed: 10 ordered images, TXT/plain prompt, aliases, quota cap, secret isolation and no POST retry.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
