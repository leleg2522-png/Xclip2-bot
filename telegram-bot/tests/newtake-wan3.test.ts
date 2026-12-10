import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NewtakeVideoApi } from '../src/newtake-video-api';
import { newtakeModel, newtakeProposal, validateNewtakeVideo, type NewtakeVideoInput } from '../src/newtake-video';
import { validateNewtakeFacts } from '../src/newtake-video-media';

const input: NewtakeVideoInput = {
  model: 'wan3', duration: 30, prompt: 'A cinematic city at sunrise', ratio: '16:9', images: [],
};

async function main() {
  const config = newtakeModel('wan3');
  assert.equal(config.price, 4_500);
  assert.equal(config.maxPower, 2_100);
  assert.equal(config.provider, 'Wan');
  assert.equal(config.model, 'wanx3.0');
  assert.equal(config.duration, 30);
  assert.equal(config.resolution, '480P');
  assert.equal(config.audio, false);
  assert.equal(config.maxImages, 0);

  for (const ratio of config.aspectRatios) validateNewtakeVideo({ ...input, ratio });
  assert.throws(() => validateNewtakeVideo({ ...input, ratio: '4:3' }));
  assert.throws(() => validateNewtakeVideo({ ...input, duration: 15 }));
  assert.throws(() => validateNewtakeVideo({ ...input, images: [{ bytes: 'YQ==', width: 1, height: 1 }] }));
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: 'p'.repeat(15_001) }));

  const proposal = newtakeProposal(input, [], 'wan3-text-job');
  assert.equal(proposal.provider, 'Wan');
  assert.equal(proposal.model, 'wanx3.0');
  assert.equal(proposal.params.model, 'wanx3.0');
  assert.equal(proposal.params.modeType, 'text2video');
  assert.equal(proposal.params.duration, 30);
  assert.equal(proposal.params.resolution, '480P');
  assert.equal(proposal.params.ratio, '16:9');
  assert.equal(proposal.params.enableSound, 'off');
  assert.equal(proposal.params.extendPrompt, 1);
  assert.deepEqual(proposal.params.imageList, []);
  assert.deepEqual(proposal.params.videoList, []);
  assert.deepEqual(proposal.params.audioList, []);

  let quoteCalls = 0, submitCalls = 0;
  const api = new NewtakeVideoApi(async (raw, init) => {
    const url = new URL(String(raw));
    assert.equal(url.pathname, '/api/task/generation/power/calculator');
    assert.equal((init?.headers as any).token, 'read-only-test');
    const body = JSON.parse(String(init?.body));
    assert.equal(body.provider, 'Wan');
    assert.equal(body.model, 'wanx3.0');
    assert.equal(body.params.modeType, 'text2video');
    quoteCalls++;
    submitCalls += url.pathname.endsWith('/generation/create') ? 1 : 0;
    return new Response(JSON.stringify({ code: 0, data: { power: 630 } }), { status: 200 });
  });
  assert.equal(await api.quote({
    accessToken: 'read-only-test', webid: '', providerAccountId: 'acct', power: 2_100,
  }, proposal), 630);
  assert.equal(quoteCalls, 1);
  assert.equal(submitCalls, 0, 'The quote test must never submit a paid job');

  validateNewtakeFacts({
    streams: [{ codec_type: 'video', width: 854, height: 480 }],
    format: { duration: '30.05' },
  }, '16:9', { shortEdge: 480, requireAudio: false, duration: 30 });

  const source = readFileSync('src/index.ts', 'utf8');
  const wanSubmit = source.match(/async function runNewtakeWan3\([\s\S]*?\n\}/)?.[0] ?? '';
  assert.match(wanSubmit, /newtakeVideoStore\.create/);
  assert.match(wanSubmit, /newtakeVideoStore\.create\(orderId, dbUserId, chatId, config\.price, input\)/);
  const workerStart = source.indexOf('const newtakeVideoWorker =');
  const workerEnd = source.indexOf('const octopusxWorker =', workerStart);
  const delivery = source.slice(workerStart, workerEnd);
  assert.match(delivery, /upscaleGeneratedVideo\(/);
  assert.match(delivery, /WAN3_1080_FINISH_FAILED/);
  assert.match(delivery, /input\.model === 'wan3' \? '1080p'/);

  console.log('Newtake Wan 3.0 passed: Wanx3.0/30s/480P text-only request, audio off, safe quote, Rp4,500 queue and mandatory 1080p finishing.');
}

main().catch(error => {
  console.error('Newtake Wan 3.0 test failed:', error instanceof Error ? error.message : 'ERROR');
  process.exitCode = 1;
});
