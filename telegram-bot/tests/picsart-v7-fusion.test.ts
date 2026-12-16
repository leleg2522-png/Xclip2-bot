import assert from 'node:assert/strict';
import {
  buildPixverseV7FusionRequest,
  executePixverseV7Fusion,
  PIXVERSE_V7_FUSION,
} from '../src/picsart-v7-fusion';

const prompt = 'A short cinematic scene';
const imageUrls = ['https://cdn.example.test/ref-1.jpg', 'https://cdn.example.test/ref-2.jpg'];
assert.equal(PIXVERSE_V7_FUSION.durationSeconds, 25);
assert.equal(PIXVERSE_V7_FUSION.resolution, '480p');
assert.equal(PIXVERSE_V7_FUSION.maxImages, 30);
assert.deepEqual(buildPixverseV7FusionRequest(prompt, imageUrls, '9:16'), {
  params: {
    model: 'pixverse-v7-fusion',
    params: {
      prompt,
      quality: '480p',
      duration: 25,
      aspectRatio: '9:16',
      generateAudio: false,
      imageUrls,
    },
  },
});
assert.throws(() => buildPixverseV7FusionRequest(prompt, [], 'auto'), /INVALID_IMAGES/);
assert.throws(
  () => buildPixverseV7FusionRequest(prompt, Array.from({ length: 31 }, (_, i) => `https://cdn.example.test/${i}.jpg`)),
  /INVALID_IMAGES/,
);
assert.throws(() => buildPixverseV7FusionRequest(' ', imageUrls), /INVALID_PROMPT/);

async function main() {
  const requests: Array<{ url: string; body?: any; config?: any }> = [];
  const http = {
    async post(url: string, body: any, config: any) {
      requests.push({ url, body, config });
      return { status: 202, data: { response: { id: 'task_123' } } };
    },
    async get(url: string, config: any) {
      requests.push({ url, config });
      return {
        status: 200,
        data: { response: { status: 'COMPLETED', result: { url: 'https://cdn.example.test/result.mp4' }, usage: { credits: 0.42 } } },
      };
    },
  };
  const result = await executePixverseV7Fusion({
    apiKey: 'unit-test-key',
    prompt,
    imageUrls,
    http,
    pollIntervalMs: 0,
  });
  assert.deepEqual(result, { url: 'https://cdn.example.test/result.mp4', credits: 0.42 });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, 'https://api.picsart.com/workflows/v1/models/submit');
  assert.equal(requests[0].config.headers.authorization, 'Bearer unit-test-key');
  assert.equal(requests[1].url, 'https://api.picsart.com/workflows/v1/models/task_123/result');

  let submitCount = 0;
  await assert.rejects(executePixverseV7Fusion({
    apiKey: 'unit-test-key',
    prompt,
    imageUrls,
    http: {
      async post() {
        submitCount++;
        throw new Error('ambiguous network failure');
      },
      async get() {
        throw new Error('must not poll after uncertain submit');
      },
    },
    pollIntervalMs: 0,
    maxPolls: 1,
  }), /SUBMIT_UNCERTAIN/);
  assert.equal(submitCount, 1, 'uncertain paid submit is never replayed');

  console.log('PixVerse V7 Fusion tests passed: fixed 25s/480p payload, 30-image validation, API submit/poll and no replay.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
