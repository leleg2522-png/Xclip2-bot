import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newtakeModel, newtakeProposal, validateNewtakeVideo, type NewtakeVideoInput } from '../src/newtake-video';
import { createNewtakeVideoBot } from '../src/newtake-video-bot';
import { NewtakeVideoApi } from '../src/newtake-video-api';
import { buildVideoMenuScreen, videoFamilyForCallback } from '../src/video-menu';
import { filterModelRows, modelControlKeyForCallback } from '../src/model-availability';
import { validateNewtakeFacts } from '../src/newtake-video-media';

const image = { bytes: Buffer.from('mock-image').toString('base64'), width: 512, height: 512 };
const input: NewtakeVideoInput = { model: 'standard', prompt: 'Ten characters walk through a garden', ratio: '16:9', images: [] };
async function main() {
  const config = newtakeModel('standard');
  assert.equal(config.price, 23000);
  assert.equal(config.maxPower, 600);
  assert.equal(config.model, 'star-video2.5');
  assert.equal(newtakeModel().model, 'star-video2.5-flash', 'Legacy encrypted jobs remain Flash');
  assert.equal(newtakeModel().price, 20000);
  assert.equal(newtakeModel('magi').price, 4000);
  for (const ratio of ['16:9', '9:16', '1:1'] as const) {
    const text = newtakeProposal({ ...input, ratio }, [], 'standard-text-test');
    assert.equal(text.provider, 'star-video2.5');
    assert.equal(text.model, 'star-video2.5');
    assert.equal(text.params.model, 'star-video2.5');
    assert.equal(text.params.ratio, ratio);
    assert.equal(text.params.modeType, 'text2video');
    assert.equal(text.params.resolution, '480p');
    assert.equal(text.params.duration, 30);
    assert.equal(text.params.enableSound, 'on');
    assert.equal('enablePortraitCheck' in text.params, false);
    assert.equal('infiniteSwitch' in text.params, false);
  }
  const assets = Array.from({ length: 10 }, (_, i) => ({
    id: `mock-asset-${i}`, url: `https://assets.newtake.cloud/mock-${i}.jpg`, width: 512, height: 512,
  }));
  const p3Config = newtakeModel('p3_i2v');
  assert.equal(p3Config.price, 20000);
  assert.equal(p3Config.maxPower, 600);
  assert.equal(p3Config.model, 'star-video2.5');
  assert.equal(p3Config.resolution, '480p');
  const p3Input: NewtakeVideoInput = {
    model: 'p3_i2v', duration: 30, prompt: 'Animate @1', ratio: '9:16', images: Array(10).fill(image),
  };
  const p3Proposal = newtakeProposal(p3Input, assets, 'p3-i2v-ten-images');
  assert.equal(p3Proposal.model, 'star-video2.5');
  assert.equal(p3Proposal.params.duration, 30);
  assert.equal(p3Proposal.params.resolution, '480p');
  assert.equal(p3Proposal.params.enableSound, 'on');
  assert.equal('enablePortraitCheck' in p3Proposal.params, false);
  assert.equal(p3Proposal.params.audioList.length, 0, 'P3 has no reference-audio payload');
  assert.throws(() => validateNewtakeVideo({ ...p3Input, images: [] }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...p3Input, images: Array(11).fill(image) }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...p3Input, ratio: '1:1' }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...p3Input, prompt: 'p'.repeat(5001) }), /NEWTAKE_INVALID_VIDEO/);
  const references = { ...input, images: Array(10).fill(image) };
  const mixed = newtakeProposal(references, assets, 'standard-ten-images');
  assert.equal(mixed.params.modeType, 'mixed2video');
  assert.deepEqual(mixed.params.mixedList.map(a => a.url), assets.map(a => `asset://${a.id}`));
  assert.deepEqual(mixed.params.imageListV2.map(a => a.actualUrl), assets.map(a => a.url));
  assert.equal(new Set(mixed.params.imageListV2.map(a => a.assetId)).size, 10);
  assert.throws(() => validateNewtakeVideo({ ...input, images: Array(11).fill(image) }));
  assert.throws(() => newtakeProposal(references, assets.slice(0, 9)));
  validateNewtakeVideo({ ...input, prompt: 'p'.repeat(30000) });
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: 'p'.repeat(30001) }));

  let paidCalls = 0;
  const api = new NewtakeVideoApi(async (raw, init) => {
    assert.equal(String(raw), 'https://api.newtake.tv/api/task/generation/power/calculator');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, 'star-video2.5');
    assert.equal(body.params.mixedList.length, 10);
    paidCalls += String(raw).endsWith('/generation/create') ? 1 : 0;
    return new Response(JSON.stringify({ code: 0, data: { power: 600 } }), { status: 200 });
  });
  assert.equal(await api.quote({ accessToken: 'mock', webid: '', providerAccountId: 'mock', power: 5000 }, mixed), 600);
  assert.equal(paidCalls, 0);

  assert.equal(videoFamilyForCallback('mode_ntvideo_standard'), 'seedance');
  assert.equal(modelControlKeyForCallback('mode_ntvideo_standard'), 'video_seedance25_standard_30');
  const rows = [[{ text: 'Seedance 2.5 Biasa · Rp23.000', callback_data: 'mode_ntvideo_standard' }]];
  assert.ok(buildVideoMenuScreen('menu_video_family_seedance', rows)!.rows.flat()
    .some(b => b.callback_data === 'mode_ntvideo_standard'));
  assert.deepEqual(filterModelRows(rows, () => false), []);

  let session: any = { mode: 'idle', dbUserId: 1 };
  const messages: string[] = [], submissions: NewtakeVideoInput[] = [], releases: (() => void)[] = [];
  const ctx = (message: any = {}) => ({ from: { id: 1 }, message,
    reply: async (text: string) => { messages.push(text); },
    editMessageText: async (text: string) => { messages.push(text); } });
  const flow = createNewtakeVideoBot({
    session: () => session, set: (_, patch) => { session = { ...session, ...patch }; },
    available: () => true,
    download: async () => { await new Promise<void>(r => releases.push(r)); return image; },
    run: async (_, _user, _key, value) => { submissions.push(value); },
    error: () => assert.fail('Unexpected standard flow error'),
  });
  await flow.callback(ctx(), 'mode_ntvideo_standard');
  assert.equal(session.newtakeDraft.model, 'standard');
  assert.match(messages.at(-1)!, /Seedance 2\.5 Biasa.*30 detik.*480p.*audio/);
  assert.match(messages.at(-1)!, /23\.000/);
  const token = session.newtakeDraft.id;
  await flow.callback(ctx(), `ntvideo_169:${token}`);
  const album = Array.from({ length: 10 }, (_, i) =>
    flow.message(ctx({ photo: [{ file_id: `standard-${i}`, file_size: 1000 }] })));
  await flow.message(ctx({ photo: [{ file_id: 'eleventh', file_size: 1000 }] }));
  assert.equal(releases.length, 10, 'Eleventh photo must be refused before download');
  assert.match(messages.at(-1)!, /Maksimal 10 foto/);
  await flow.callback(ctx(), `ntvideo_done:${token}`);
  assert.equal(session.mode, 'ntvideo_images', 'Pending album downloads block submission');
  for (const release of releases.reverse()) release();
  await Promise.all(album);
  assert.deepEqual(session.newtakeDraft.images.map((v: any) => v.fileId),
    Array.from({ length: 10 }, (_, i) => `standard-${i}`));
  await flow.callback(ctx(), `ntvideo_done:${token}`);
  await Promise.all([flow.message(ctx({ text: input.prompt })), flow.message(ctx({ text: input.prompt }))]);
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].model, 'standard');
  assert.equal(submissions[0].images.length, 10);
  await flow.callback(ctx(), 'mode_ntvideo');
  await flow.callback(ctx(), `ntvideo_169:${token}`);
  assert.equal(session.newtakeDraft.model, 'flash', 'Stale standard buttons cannot affect another model');
  assert.equal(session.mode, 'ntvideo_ratio');
  await flow.callback(ctx(), 'mode_ntvideo_standard');
  const textToken = session.newtakeDraft.id;
  await flow.callback(ctx(), `ntvideo_916:${textToken}`);
  await flow.callback(ctx(), `ntvideo_done:${textToken}`);
  await flow.message(ctx({ text: 'An empty garden at dawn' }));
  assert.equal(submissions[1].model, 'standard');
  assert.equal(submissions[1].images.length, 0);
  assert.equal(submissions[1].ratio, '9:16');
  const facts = { streams: [{ codec_type: 'video', width: 854, height: 480 }, { codec_type: 'audio' }],
    format: { duration: '30.08' } };
  validateNewtakeFacts(facts, '16:9');
  assert.throws(() => validateNewtakeFacts({ ...facts, streams: [facts.streams[0]] }, '16:9'));
  const source = readFileSync('src/index.ts', 'utf8');
  assert.match(source, /if \(data === 'mode_ntvideo' \|\| data === 'mode_ntvideo_magi' \|\| data === 'mode_ntvideo_standard'\) return 'newtake_video'/);
  assert.match(source, /line\('video_seedance25_standard_30'/);
  assert.match(source, /input\.model === 'standard' \? 'seedance-2\.5\.mp4'/);
  assert.match(source, /input\.model === 'happywan' \|\| input\.model === 'wan3' \|\| input\.model === 'p3_i2v'/);
  assert.match(source, /input\.model === 'wan3' \? '1080p'/);
  assert.match(source, /input\.model === 'p3_i2v' \? '1080p'/);
  console.log('Newtake passed: standard route unchanged; P3 I2V is dedicated 30s/480p, 1–10 image-only input with mandatory 1080p finishing; no paid API calls.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
