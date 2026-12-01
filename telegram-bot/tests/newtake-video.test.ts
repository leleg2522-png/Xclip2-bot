import assert from 'node:assert/strict';
import { createNewtakeVideoBot } from '../src/newtake-video-bot';
import { NewtakeVideoApi, assertNewtakeMediaUrl, newtakeResultUrl } from '../src/newtake-video-api';
import { validateNewtakeVideo, newtakeProposal, newtakePrice, NEWTAKE_PRICE, type NewtakeVideoInput } from '../src/newtake-video';
import { validateNewtakeFacts } from '../src/newtake-video-media';
import { readFileSync } from 'node:fs';

const image = { bytes: Buffer.from('test-jpeg').toString('base64'), width: 640, height: 480 };
const input: NewtakeVideoInput = { prompt: 'A peaceful lake', ratio: '16:9', images: [] };
const auth = { accessToken: 'test-access-only', webid: '', providerAccountId: 'test-account', power: 5000 };
const json = (value: any, status = 200) => new Response(JSON.stringify({ code: 0, data: value }), { status });
async function apiTests() {
  assert.equal(NEWTAKE_PRICE, 20000);
  assert.equal(newtakePrice(), 20000);
  for (const p of ['', '0', '-20', 'Infinity', '2e4', '1.5']) assert.equal(newtakePrice(p), null);
  validateNewtakeVideo({ ...input, images: Array(10).fill(image) });
  assert.throws(() => validateNewtakeVideo({ ...input, images: Array(11).fill(image) }));
  assert.throws(() => validateNewtakeVideo({ ...input, images: [{ ...image, width: 0 }] }));
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: ' ' }));
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: 'p'.repeat(30001) }));
  assert.equal(newtakeProposal(input, []).params.modeType, 'text2video');
  assert.throws(() => newtakeProposal({ ...input, images: [image] }, []));
  let registered = 0, createCalls = 0;
  const uploads: RequestInit[] = [];
  const network: typeof fetch = async (raw, init) => {
    const url = new URL(String(raw)), body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
    if (url.hostname.endsWith('.aliyuncs.com')) { uploads.push(init!); return new Response('', { status: 200 }); }
    assert.equal((init?.headers as any).token, auth.accessToken);
    assert.equal(Object.hasOwn(init?.headers ?? {}, 'webid'), false);
    if (url.pathname.endsWith('/pre-sign/4')) return json({
      ossUrl: 'https://test.oss.aliyuncs.com/temporary-upload?signature=test-only',
      cdnUrl: `https://assets.newtake.cloud/image-${registered}.jpg`,
    });
    if (url.pathname.endsWith('/third_asset/create')) return json({ uuid: `asset-${++registered}` });
    if (url.pathname.endsWith('/third_asset/check')) return json({
      list: body.uuids.map((uuid: string) => ({ uuid, status: 1, assetId: `bound-${uuid}` })),
    });
    if (url.pathname.endsWith('/calculator')) return json({ power: 390 });
    if (url.pathname.endsWith('/generation/create')) {
      createCalls++; return new Response('unavailable', { status: 503 });
    }
    if (url.pathname.endsWith('/progress')) return json({ progresses: [{ taskId: 'task-1', status: 2,
      taskResult: JSON.stringify({ videos: [{ previewPath: 'https://assets.newtake.cloud/result.mp4' }] }) }] });
    throw Error('UNEXPECTED_REQUEST');
  };
  const api = new NewtakeVideoApi(network, async () => {});
  const proposal = await api.prepare(auth, { ...input, images: Array(10).fill(image) }, 'stable-request');
  assert.equal(proposal.params.imageListV2.length, 10);
  assert.equal(proposal.params.mixedList.length, 10);
  assert.equal(new Set(proposal.params.mixedList.map(x => x.url)).size, 10);
  assert.equal(proposal.params.modeType, 'mixed2video');
  assert.equal(proposal.params.duration, 30);
  assert.equal(proposal.params.resolution, '480p');
  assert.equal(uploads.length, 10);
  for (const upload of uploads) {
    assert.deepEqual(upload.headers, { 'content-type': 'image/jpeg' });
    assert.equal(upload.redirect, 'error');
  }
  assert.equal(await api.quote(auth, proposal), 390);
  const rejected = await api.submit(auth, proposal);
  assert.equal(rejected.http, 503);
  assert.equal(createCalls, 1, 'A 503 must not trigger another paid POST');
  assert.equal((await api.progress(auth, 'task-1')).status, 2);
  for (const url of ['http://assets.newtake.cloud/file.mp4', 'https://newtake.cloud.evil.test/x',
    'https://user:pass@assets.newtake.cloud/x', 'http://127.0.0.1/x']) assert.throws(() => assertNewtakeMediaUrl(url));
  assert.equal(newtakeResultUrl({ videos: [{ previewPath: 'https://assets.newtake.cloud/x.mp4' }] }),
    'https://assets.newtake.cloud/x.mp4');
  const facts = { streams: [{ codec_type: 'video', width: 854, height: 480 }, { codec_type: 'audio' }], format: { duration: '30.08' } };
  validateNewtakeFacts(facts, '16:9');
  assert.throws(() => validateNewtakeFacts(facts, '9:16'));
  assert.throws(() => validateNewtakeFacts({ ...facts, format: { duration: 15 } }, '16:9'));
  assert.throws(() => validateNewtakeFacts({ ...facts, streams: [facts.streams[0]] }, '16:9'));
}
async function botTests() {
  let session: any = { mode: 'idle', dbUserId: 1 }, runs = 0;
  const messages: string[] = [], pending: (() => void)[] = [];
  const ctx = (message: any = {}) => ({ from: { id: 10 }, message,
    reply: async (s: string) => { messages.push(s); },
    editMessageText: async (s: string) => { messages.push(s); } });
  const flow = createNewtakeVideoBot({
    session: () => session, set: (_id, patch) => { session = { ...session, ...patch }; }, available: () => true,
    download: async () => { await new Promise<void>(r => pending.push(r)); return image; },
    run: async (_ctx, _user, _key, value) => { runs++; assert.equal(value.images.length, 10); },
    error: () => assert.fail('No draft error expected'),
  });
  await flow.callback(ctx(), 'mode_ntvideo');
  assert.ok(messages.some(x => x.includes('20.000')));
  const id = session.newtakeDraft.id;
  await flow.callback(ctx(), `ntvideo_169:${id}`);
  const incoming = Array.from({ length: 10 }, (_, i) => flow.message(ctx({ photo: [{ file_id: `file-${i}`, file_size: 2000 }] })));
  await flow.message(ctx({ photo: [{ file_id: 'eleventh-file', file_size: 2000 }] }));
  assert.equal(session.newtakeDraft.images.length, 10);
  await flow.callback(ctx(), `ntvideo_done:${id}`);
  assert.equal(session.mode, 'ntvideo_images', 'Cannot advance while album reads are pending');
  for (const release of pending.reverse()) release();
  await Promise.all(incoming);
  assert.deepEqual(session.newtakeDraft.images.map((x: any) => x.fileId), Array.from({ length: 10 }, (_, i) => `file-${i}`));
  await flow.callback(ctx(), `ntvideo_done:stale-token`);
  assert.equal(session.mode, 'ntvideo_images');
  await flow.callback(ctx(), `ntvideo_done:${id}`);
  const first = flow.message(ctx({ text: 'A scene with all characters' }));
  const duplicate = flow.message(ctx({ text: 'A scene with all characters' }));
  await Promise.all([first, duplicate]);
  assert.equal(runs, 1, 'The same draft can submit only one order');
  assert.equal(session.mode, 'idle');
  const source = readFileSync('src/index.ts', 'utf8');
  assert.match(source, /newtakeVideoWorker\.tick\(\)/);
  assert.match(source, /newtakeVideoStore\.verifyEncryption\(\)/);
  assert.match(source, /mode_ntvideo/);
  assert.match(source, /mode_seedance25_flash/);
  const worker = readFileSync('src/newtake-video-worker.ts', 'utf8');
  assert.doesNotMatch(worker, /api\.submit\([^]*api\.submit\(/, 'Only one paid submit call site');
}
(async () => {
  await apiTests(); await botTests();
  console.log('Newtake video unit tests passed: Rp20,000, real per-image binding, 10-photo albums, stale drafts, media checks and no paid retries.');
})().catch(e => {
  console.error('Newtake video unit test failed:', e instanceof Error ? e.message : 'ERROR');
  process.exitCode = 1;
});
