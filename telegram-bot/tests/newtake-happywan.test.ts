import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { NEWTAKE_MODELS, newtakeProposal, validateNewtakeVideo } from '../src/newtake-video';
import { NewtakeVideoApi } from '../src/newtake-video-api';
import { validateNewtakeFacts } from '../src/newtake-video-media';
import { createMageHappyWanBot } from '../src/mage-happywan-bot';
import { modelControlKeyForCallback } from '../src/model-availability';
import { videoFamilyForCallback } from '../src/video-menu';

const image = { bytes: Buffer.from('jpeg').toString('base64'), width: 640, height: 480 };

async function newtakeContractTests() {
  const config = NEWTAKE_MODELS.happywan;
  assert.equal(config.label, 'HappyWAN 45s P2');
  assert.equal(config.price, 12_000);
  assert.equal(config.provider, 'HappyWan');
  assert.equal(config.model, 'happywan');
  assert.equal(config.duration, 45);
  assert.equal(config.resolution, '480p');
  assert.equal(config.maxPower, 405);
  assert.equal(config.maxImages, 10);

  const input = { model: 'happywan' as const, duration: 45 as const,
    prompt: 'Image 1 walks through a garden', ratio: '21:9' as const, images: Array(10).fill(image) };
  validateNewtakeVideo(input);
  const assets = Array.from({ length: 10 }, (_, i) => ({
    url: `https://assets.newtake.cloud/image-${i}.jpg`, id: `asset-${i}`, width: 640, height: 480,
  }));
  const proposal = newtakeProposal(input, assets, 'request-happywan');
  assert.equal(proposal.provider, 'HappyWan');
  assert.equal(proposal.model, 'happywan');
  assert.equal(proposal.params.model, 'happywan');
  assert.equal(proposal.params.duration, 45);
  assert.equal(proposal.params.resolution, '480p');
  assert.equal(proposal.params.ratio, '21:9');
  assert.equal(proposal.params.modeType, 'mixed2video');
  assert.equal(proposal.params.enableSound, 'on');
  assert.equal(proposal.params.imageListV2.length, 10);
  assert.equal(proposal.params.mixedList.length, 10);
  for (const ratio of config.aspectRatios) {
    validateNewtakeVideo({ ...input, ratio, images: [] });
    const quoteRequest = newtakeProposal({ ...input, ratio, images: [] }, [], `quote-${ratio}`);
    assert.equal(quoteRequest.params.duration, 45);
  }
  assert.throws(() => validateNewtakeVideo({ ...input, model: 'flash', ratio: '4:3' }));
  assert.throws(() => validateNewtakeVideo({ ...input, images: Array(11).fill(image) }));
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: 'p'.repeat(20_001) }));

  let quoteCalls = 0;
  const api = new NewtakeVideoApi(async (raw, init) => {
    quoteCalls++;
    assert.equal(String(raw), 'https://api.newtake.tv/api/task/generation/power/calculator');
    assert.equal(JSON.parse(String(init?.body)).model, 'happywan');
    assert.equal((init?.headers as any).token, 'access-token-test');
    return new Response(JSON.stringify({ code: 0, data: { power: 405 } }), { status: 200 });
  });
  assert.equal(await api.quote({ accessToken: 'access-token-test', webid: '', providerAccountId: 'acct', power: 2100 }, proposal), 405);
  assert.equal(quoteCalls, 1, 'Read-only quote must not call generation/create');

  const facts = { streams: [{ codec_type: 'video', width: 1120, height: 480 },
    { codec_type: 'audio' }], format: { duration: '45.1' } };
  validateNewtakeFacts(facts, '21:9', { duration: 45 });
  assert.throws(() => validateNewtakeFacts(facts, '21:9'));
  assert.throws(() => validateNewtakeFacts({ ...facts, streams: [facts.streams[0]] }, '21:9', { duration: 45 }));
}

async function wizardTests() {
  let state: any = { mode: 'idle', dbUserId: 77 };
  const jobs: any[] = [], replies: string[] = [];
  const bot = createMageHappyWanBot({
    getSession: () => state,
    setSession: (_userId, patch) => { state = { ...state, ...patch }; },
    available: () => true,
    price: () => 12_000,
    cooldownMs: () => 0,
    formatCooldown: () => '1 menit',
    download: async (id) => id === 'txt-1' ? Buffer.from('@gambar1 berjalan', 'utf8') : Buffer.from('img'),
    inspect: async () => {},
    run: async job => { jobs.push(job); },
    failed: () => { throw Error('unexpected'); },
  });
  const ctx = (message: any = {}, messageId = 1) => ({
    from: { id: 10 }, chat: { id: 20 }, message: { ...message, message_id: messageId },
    reply: async (text: string) => { replies.push(text); return { message_id: 88 }; },
    editMessageText: async (text: string) => { replies.push(text); },
  });
  await bot.callback(ctx(), 'mode_mage_happywan_45s');
  assert.equal(state.mode, 'mage_hw45_wait_ratio');
  assert.match(replies.at(-1)!, /HappyWAN 45s P2.*45 detik · 480p asli[\s\S]*Rp12\.000/);
  assert.doesNotMatch(replies.at(-1)!, /mage\.space|provider/i);
  await bot.callback(ctx(), 'mage_hw45_ratio_21_9');
  await bot.message(ctx({ photo: [{ file_id: 'img-1', file_size: 100 }] }, 11));
  await bot.message(ctx({
    document: { file_id: 'txt-1', file_name: 'story.txt', mime_type: 'text/plain', file_size: 19 },
  }, 12));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].prompt, 'Image 1 berjalan');
  assert.equal(jobs[0].aspectRatio, '21:9');
  assert.deepEqual(jobs[0].imageFileIds, ['img-1']);
  assert.equal(modelControlKeyForCallback('mode_mage_happywan_45s'), 'video_mage_happywan_45s');
  assert.equal(videoFamilyForCallback('mode_mage_happywan_45s'), 'wan');
}

function queueRouteTests() {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
  const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements.find(node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'runMageHappyWan45');
  assert(declaration, 'HappyWAN P2 enqueue function exists');
  const code = declaration.getText(ast);
  assert.match(code, /newtakeVideoStore\.create/);
  assert.match(code, /newtakeVideoWorker\.tick/);
  assert.match(code, /HappyWAN 45s P2 sedang tidak tersedia\. Saldo belum dipotong/);
  assert.doesNotMatch(code, /HappyWAN Newtake sedang tidak tersedia/);
  assert.match(code, /model: 'happywan', duration: 45/);
  assert.doesNotMatch(code, /beginCharge|addSaldo|MageHappyWanClient|mageKeyPool|publishMedia|sendResult/,
    'HappyWAN P2 must use Newtake job settlement instead of the old Mage runner');
  assert.match(source, /mage_happywan_45s:\s*12000/);

  const workerStart = source.indexOf('const newtakeVideoWorker =');
  const workerEnd = source.indexOf('const octopusxWorker =', workerStart);
  const delivery = source.slice(workerStart, workerEnd);
  assert.match(delivery, /prepareNewtakeDelivery\(native\.buf, input\)/,
    'Validate Newtake native video before finishing');
  assert.match(delivery, /upscaleGeneratedVideo\(/);
  assert.match(delivery, /if \(!finished\.upscaled\) throw Error\(input\.model === 'happywan'/,
    'HappyWAN and Wan 3.0 must never deliver the native 480p fallback when finishing fails');
  assert.match(delivery, /input\.model === 'happywan' \? '1K'/);
  assert.match(delivery, /removePublishedMedia\(hostedLargeResult\)/);
}

(async () => {
  await newtakeContractTests();
  await wizardTests();
  queueRouteTests();
  console.log('Newtake HappyWAN P2 tests passed: Rp12,000, 45s/480p, six ratios, 10 image references, quoted power and queue routing.');
})().catch(error => {
  console.error('Newtake HappyWAN P2 test failed:', error instanceof Error ? error.message : 'ERROR');
  process.exitCode = 1;
});
