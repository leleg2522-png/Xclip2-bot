import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NewtakeVideoApi } from '../src/newtake-video-api';
import { NEWTAKE_MODELS, newtakeModel, newtakeProposal, validateNewtakeVideo,
  type NewtakeVideoInput } from '../src/newtake-video';
import { validateNewtakeFacts } from '../src/newtake-video-media';

const image = { bytes: Buffer.from('normalized-jpeg').toString('base64'), width: 768, height: 1344 };
const input: NewtakeVideoInput = {
  model: 'kling21_p2', duration: 10, prompt: 'A short scene', ratio: 'auto', images: [image],
};
const sourceUrl = 'https://tv-res.newtake.cloud/upload-images/acct/image.jpg';

async function main() {
  const config = newtakeModel('kling21_p2');
  assert.equal(config.label, 'Kling 2.1 P2');
  assert.equal(config.price, 3_000);
  assert.equal(config.maxPower, 50);
  assert.equal(config.model, 'kling-v2-5-turbo-pro');
  assert.equal(config.duration, 10);
  assert.equal(config.quality, 'high');
  assert.equal(config.resolution, '1080p');

  validateNewtakeVideo(input);
  assert.throws(() => validateNewtakeVideo({ ...input, images: [] }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...input, images: [image, image] }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...input, ratio: '16:9' }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => validateNewtakeVideo({ ...input, duration: 15 }), /NEWTAKE_INVALID_VIDEO/);
  assert.throws(() => newtakeProposal(input, []), /NEWTAKE_ASSETS_INCOMPLETE/);

  const proposal = newtakeProposal(input, [{ url: sourceUrl, width: image.width, height: image.height }], 'test-kling-p2');
  assert.equal(proposal.provider, 'Kling');
  assert.equal(proposal.model, 'kling-v2-5-turbo-pro');
  assert.deepEqual(proposal.metadata, {});
  assert.equal(proposal.params.modeType, 'singleImage2video');
  assert.equal(proposal.params.model, 'kling-v2-5-turbo-pro');
  assert.equal(proposal.params.duration, 10);
  assert.equal(proposal.params.quality, 'high');
  assert.equal(proposal.params.ratio, 'auto');
  assert.equal(proposal.params.infiniteSwitch, 0);
  assert.equal('resolution' in proposal.params, false);
  assert.equal('enableSound' in proposal.params, false);
  assert.deepEqual(proposal.params.imageList, [sourceUrl]);
  assert.deepEqual(proposal.params.imageLabelList, ['test-kling-p2']);
  assert.deepEqual(proposal.params.imageListV2, [{ url: sourceUrl, width: 768, height: 1344 }]);
  assert.deepEqual(proposal.params.mixedList, []);

  let thirdAssetRequests = 0, createRequests = 0, quoteRequests = 0, uploadCount = 0;
  const network: typeof fetch = async (raw, init) => {
    const url = new URL(String(raw));
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {};
    if (url.hostname.endsWith('.aliyuncs.com')) {
      uploadCount++;
      assert.equal(init?.method, 'PUT');
      assert.deepEqual(init?.headers, { 'content-type': 'image/jpeg' });
      assert.equal(init?.redirect, 'error');
      assert.equal(Object.hasOwn(init?.headers ?? {}, 'token'), false);
      return new Response(null, { status: 200 });
    }
    assert.equal((init?.headers as Record<string, string>)?.token, 'fixture-access-token');
    if (url.pathname.endsWith('/pre-sign/4')) {
      assert.match(body.path, /^upload-images\/acct\/[a-f0-9]{40}\.jpg$/);
      assert.equal(body.contentType, 'image/jpeg');
      return new Response(JSON.stringify({ code: 0, data: {
        ossUrl: 'https://upload.oss.aliyuncs.com/image.jpg?signature=fixture',
        cdnUrl: sourceUrl,
      } }), { status: 200 });
    }
    if (url.pathname.endsWith('/third_asset/create') || url.pathname.endsWith('/third_asset/check')) {
      thirdAssetRequests++;
      throw Error('Kling single-image flow must not register mixed-mode assets');
    }
    if (url.pathname.endsWith('/calculator')) {
      quoteRequests++;
      assert.equal(body.model, 'kling-v2-5-turbo-pro');
      assert.equal(body.params.modeType, 'singleImage2video');
      assert.equal(body.params.quality, 'high');
      assert.equal(body.params.imageListV2.length, 1);
      return new Response(JSON.stringify({ code: 0, data: { power: 50 } }), { status: 200 });
    }
    if (url.pathname.endsWith('/generation/create')) createRequests++;
    throw Error('UNEXPECTED_REQUEST');
  };
  const api = new NewtakeVideoApi(network, async () => {});
  const auth = { accessToken: 'fixture-access-token', webid: '', providerAccountId: 'acct', power: 500 };
  const prepared = await api.prepare(auth, input, 'test-kling-p2');
  assert.deepEqual(prepared.params.imageListV2, [{ url: sourceUrl, width: 768, height: 1344 }]);
  assert.equal(prepared.params.modeType, 'singleImage2video');
  assert.equal(uploadCount, 1);
  assert.equal(thirdAssetRequests, 0);
  assert.equal(await api.quote(auth, prepared), 50);
  assert.equal(quoteRequests, 1);
  assert.equal(createRequests, 0, 'this test must not submit a paid job');

  validateNewtakeFacts({
    streams: [{ codec_type: 'video', codec_name: 'h264', width: 1088, height: 1904 }],
    format: { duration: '10.041667' },
  }, 'auto', {
    minShortEdge: 1080, expectedAspect: image.width / image.height,
    duration: 10, requireAudio: false,
  });
  assert.throws(() => validateNewtakeFacts({
    streams: [{ codec_type: 'video', width: 720, height: 1280 }],
    format: { duration: '10' },
  }, 'auto', {
    minShortEdge: 1080, expectedAspect: image.width / image.height,
    duration: 10, requireAudio: false,
  }), /NEWTAKE_OUTPUT_SPEC_MISMATCH/);

  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.match(source, /kling_21_p2:\s*3000/);
  assert.match(source, /Newtake Kling 2\.5 Turbo Pro 1080p backend/);
  assert.doesNotMatch(source, /generateAlrizKling25P2FromPool/);
  const runnerStart = source.indexOf('async function runKling21P2');
  const runnerEnd = source.indexOf('\n// ─── Background: Gemini Omni Flash 1.1', runnerStart);
  assert.ok(runnerStart > 0 && runnerEnd > runnerStart, 'Kling P2 runner exists');
  const runner = source.slice(runnerStart, runnerEnd);
  assert.match(runner, /newtakeModel\('kling21_p2'\)/);
  assert.match(runner, /newtakeVideoStore\.create/);
  assert.match(runner, /newtakeVideoWorker\.tick/);
  assert.match(runner, /newtakeAccountPool\.hasPower\(config\.maxPower\)/);
  assert.doesNotMatch(runner, /beginCharge|addSaldo|generateAlrizKling25P2FromPool/);

  console.log('Kling 2.1 P2 Newtake contract tests passed; no paid generation was submitted.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
