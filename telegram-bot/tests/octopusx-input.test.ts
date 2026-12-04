import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewtakeVideoBot } from '../src/newtake-video-bot';
import { octopusxMenuModel, octopusxPayload } from '../src/octopusx';
import { newtakeModel, type NewtakeImage, type NewtakeVideoInput } from '../src/newtake-video';

const image: NewtakeImage = { bytes: 'aGVsbG8=', width: 100, height: 100 };
function harness() {
  let state: any = { mode: 'idle', dbUserId: 7 };
  let txt = async (_id: string, _max: number) => Buffer.from('An ordinary TXT prompt');
  let photo = async (_id: string) => image;
  const messages: string[] = [], jobs: NewtakeVideoInput[] = [];
  let txtReads = 0;
  const flow = createNewtakeVideoBot({
    session: () => state, set: (_, patch) => { state = { ...state, ...patch }; },
    available: () => true,
    config: model => model === 'standard' ? octopusxMenuModel() : newtakeModel(model),
    download: id => photo(id),
    downloadPrompt: (id, max) => { txtReads++; assert.equal(max, 120003); return txt(id, max); },
    run: async (_, user, _key, input) => { assert.equal(user, 7); jobs.push(input); },
    error: () => assert.fail('Unexpected background error'),
  });
  const ctx = (message: any = {}) => ({
    from: { id: 5 }, message, reply: async (text: string) => { messages.push(text); },
    editMessageText: async (text: string) => { messages.push(text); },
  });
  const callback = (data: string) => flow.callback(ctx(), data);
  const start = async (entry = 'mode_ntvideo_standard') => {
    await callback(entry);
    await callback(`ntvideo_169:${state.newtakeDraft.id}`);
  };
  const done = () => callback(`ntvideo_done:${state.newtakeDraft.id}`);
  return { state: () => state, messages, jobs, txtReads: () => txtReads, callback, start, done,
    prompt: (value: typeof txt) => { txt = value; },
    photo: (value: typeof photo) => { photo = value; },
    message: (message: any) => flow.message(ctx(message)),
    cancel: () => { state = { ...state, mode: 'idle', newtakeDraft: undefined }; },
  };
}
const document = (name = 'story.txt', size = 100) =>
  ({ document: { file_id: 'prompt-document', file_name: name, file_size: size, mime_type: 'text/plain' } });

async function main() {
  const album = harness(); await album.start();
  assert.match(album.messages[0], /Rp15\.000/);
  assert.match(album.messages[0], /file \.txt UTF-8/);
  const release = new Map<string, () => void>();
  album.photo(id => new Promise(resolve => { release.set(id, () => resolve({ ...image, bytes: Buffer.from(id).toString('base64') })); }));
  const pending = Array.from({ length: 10 }, (_, i) => album.message({
    photo: [{ file_id: `image-${i + 1}`, file_size: 100 }],
  }));
  await album.message({ photo: [{ file_id: 'eleventh', file_size: 100 }] });
  assert.equal(release.size, 10);
  assert.match(album.messages.at(-1)!, /Maksimal 10 foto/);
  await album.done(); assert.equal(album.state().mode, 'ntvideo_images');
  [...release.values()].reverse().forEach(fn => fn()); await Promise.all(pending);
  await album.done();
  const script = 'Foto 1 berjalan melewati foto 2.\nAdegan berikutnya dimulai perlahan.';
  album.prompt(async () => Buffer.from('\ufeff' + script));
  await album.message(document('cerita.TXT'));
  assert.equal(album.jobs.length, 1);
  assert.equal(album.jobs[0].prompt, script);
  assert.equal(album.jobs[0].images.length, 10);
  assert.deepEqual(album.jobs[0].images.map(i => Buffer.from(i.bytes, 'base64').toString()),
    Array.from({ length: 10 }, (_, i) => `image-${i + 1}`));
  const refs = Array.from({ length: 10 }, (_, i) => `https://bot.example/ref/${i + 1}.jpg`);
  const payload = octopusxPayload(album.jobs[0], refs);
  assert.equal(payload.content[0].text, script);
  assert.deepEqual(payload.content.slice(1).map(r => r.image_url!.url), refs);
  assert.equal(payload.metadata.duration, 30);
  assert.equal(payload.metadata.resolution, '480p');
  assert.equal(payload.content.length, 11);
  for (const bad of [Buffer.alloc(0), Buffer.from([0xc3, 0x28]), Buffer.from('x'.repeat(30001)),
    Buffer.from('abc\u0000def'), Buffer.from('   \n')]) {
    const h = harness(); await h.start(); await h.done();
    h.prompt(async () => bad); await h.message(document());
    assert.equal(h.jobs.length, 0); assert.equal(h.state().mode, 'ntvideo_prompt');
    await h.message({ text: 'A corrected plain text prompt' });
    assert.equal(h.jobs.length, 1, 'Invalid TXT must allow correcting the same draft');
  }
  const cap = harness(); await cap.start(); await cap.done();
  cap.prompt(async () => Buffer.from('x'.repeat(30000))); await cap.message(document('long.txt', 30000));
  assert.equal(cap.jobs[0].prompt.length, 30000, 'No truncation at provider limit');
  const size = harness(); await size.start(); await size.done();
  await size.message(document('too-big.txt', 120004));
  await size.message(document('not-a-prompt.pdf'));
  assert.equal(size.txtReads(), 0); assert.equal(size.jobs.length, 0);
  const duplicates = harness(); await duplicates.start(); await duplicates.done();
  let finish!: () => void;
  const bytes = new Promise<Buffer>(resolve => { finish = () => resolve(Buffer.from('One job only')); });
  duplicates.prompt(() => bytes);
  const first = duplicates.message(document()), second = duplicates.message(document());
  finish(); await Promise.all([first, second]); assert.equal(duplicates.jobs.length, 1);
  const network = harness(); await network.start(); await network.done();
  network.prompt(async () => { throw Error('Private download URL must not appear'); });
  await network.message(document());
  assert.equal(network.jobs.length, 0); assert.equal(network.state().mode, 'ntvideo_prompt');
  assert.ok(network.messages.every(text => !text.includes('Private download URL')));
  const mixed = harness(); await mixed.start(); await mixed.done();
  let resolveMixed!: (bytes: Buffer) => void;
  mixed.prompt(() => new Promise(r => { resolveMixed = r; }));
  const lateTxt = mixed.message(document());
  await mixed.message({ text: 'Plain text arrived first' });
  resolveMixed(Buffer.from('TXT arrived too late')); await lateTxt;
  assert.equal(mixed.jobs.length, 1); assert.equal(mixed.jobs[0].prompt, 'Plain text arrived first');
  const stale = harness(); await stale.start(); await stale.done();
  let resolveStale!: (buffer: Buffer) => void;
  stale.prompt(() => new Promise(r => { resolveStale = r; }));
  const downloading = stale.message(document());
  stale.cancel(); await stale.start();
  resolveStale(Buffer.from('Old prompt must not replace current draft')); await downloading;
  assert.equal(stale.jobs.length, 0); assert.equal(stale.state().mode, 'ntvideo_images');
  for (const entry of ['mode_ntvideo', 'mode_ntvideo_magi']) {
    const h = harness(); await h.start(entry); await h.done(); await h.message(document());
    assert.equal(h.txtReads(), 0); assert.equal(h.jobs.length, 0, 'Do not enable TXT on unrelated products');
    await h.message({ text: 'Existing plain-text behavior' }); assert.equal(h.jobs.length, 1);
  }
  const source = readFileSync('src/index.ts', 'utf8');
  const wiring = source.slice(source.indexOf('const newtakeVideoBot ='), source.indexOf('const newtakeVideoBot =') + 2200);
  assert.match(wiring, /downloadPrompt: async/);
  assert.match(wiring, /maxContentLength: maxBytes/);
  assert.match(source, /Teks\/TXT \/ 1–10 foto/);
  console.log('OctopusX TXT and 10-image input passed: UTF-8/BOM, full prompt, limits, ordered albums, duplicate/stale guards, unchanged Flash/MAGI; no paid calls.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
