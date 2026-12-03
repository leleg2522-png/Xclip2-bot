// Legacy Edan transport remains available only to historical callers.
// Public P2 Mage wizard and billing are tested in mage-p2*.test.ts.
import assert from 'node:assert/strict';
import {
  generateSeedance25P2, seedance25P2Request, validateP2References,
  type P2Reference, type P2ProviderDeps,
} from '../src/seedance25-edan';

async function main() {
  const refs: P2Reference[] = [
    { kind: 'image', fileId: 'image', size: 10, order: 1 },
    { kind: 'video', fileId: 'video', size: 20, duration: 15.104, order: 2 },
  ];
  const assets = [{ kind: 'image' as const, url: 'https://example.test/image.png' },
    { kind: 'video' as const, url: 'https://example.test/reference.mp4' }];
  assert.deepEqual(seedance25P2Request('Move like reference', '16:9', assets), {
    model: 'seedance-2.5', fields: {
      prompt: 'Move like reference', aspect_ratio: '16:9', duration: 30, resolution: '720p',
      reference_images: [assets[0].url], reference_videos: [assets[1].url],
    },
  });
  const tenImages = Array.from({ length: 10 }, (_, i) => ({ ...refs[0], fileId: `image-${i}` }));
  const tenVideos = Array.from({ length: 10 }, (_, i) => ({ ...refs[1], fileId: `video-${i}`, duration: 3 }));
  validateP2References([...tenImages, ...tenVideos]);
  assert.throws(() => validateP2References([]));
  assert.throws(() => validateP2References([...tenImages, { ...refs[0], fileId: 'extra' }]));
  assert.throws(() => seedance25P2Request('move', '4:3' as any, assets));
  assert.throws(() => seedance25P2Request('move', '9:16', [{ kind: 'video', url: 'file:///private' }]));
  const auth = () => Object.assign(Error('private upstream error'), { response: { status: 401 } });
  for (const failure of ['none', 'upload-auth', 'submit-auth', 'upload-500', 'submit-timeout', 'missing-id', 'poll-auth', 'poll-failed']) {
    let submits = 0, polls = 0;
    const deps: P2ProviderDeps = {
      cookies: async () => [{ id: 1, cookie: 'test-one' }, { id: 2, cookie: 'test-two' }],
      markDead: async () => {},
      upload: async (cookie, ref) => {
        if (failure === 'upload-auth' && cookie === 'test-one') throw auth();
        if (failure === 'upload-500') throw Error('upload failed');
        return { kind: ref.kind, url: `https://example.test/${ref.fileId}` };
      },
      submit: async (cookie, body) => {
        submits++; assert.equal(body.fields.duration, 30);
        if (failure === 'submit-auth' && cookie === 'test-one') throw auth();
        if (failure === 'submit-timeout') throw Error('ETIMEDOUT');
        return failure === 'missing-id' ? '' : 'accepted';
      },
      poll: async () => {
        polls++;
        if (failure === 'poll-auth') throw auth();
        if (failure === 'poll-failed') throw Error('paid job failed');
        return 'https://example.test/result.mp4';
      },
    };
    const result = generateSeedance25P2('move', '16:9', refs, deps);
    if (['none', 'upload-auth', 'submit-auth'].includes(failure)) await result;
    else await assert.rejects(result);
    assert.equal(submits, failure === 'upload-500' ? 0 : failure === 'submit-auth' ? 2 : 1, failure);
    if (failure === 'submit-timeout' || failure === 'missing-id') assert.equal(polls, 0);
  }
  console.log('Legacy Edan transport passed; public P2 uses separate Mage tests.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
