import assert from 'node:assert/strict';
import {
  API_FINDER_SEEDANCE26_FLASH_MODEL,
  API_FINDER_SEEDANCE26_FLASH_RATIOS,
  API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS,
  API_FINDER_VIDEO_BASE_URL,
  buildApiFinderSeedance26FlashRequest,
  generateApiFinderSeedance26Flash,
} from '../src/api-finder-seedance26-flash';

async function main() {
  const image = 'https://bot.example/dl/image-1.jpg';
  const video = 'https://bot.example/dl/video-1.mp4';
  const audio = 'https://bot.example/dl/audio-1.ogg';
  assert.deepEqual(buildApiFinderSeedance26FlashRequest({
    prompt: ' Animate the scene ',
    ratio: '9:16',
    imageUrls: [image],
    videoUrls: [video],
    audioUrls: [audio],
  }), {
    model: API_FINDER_SEEDANCE26_FLASH_MODEL,
    prompt: 'Animate the scene',
    seconds: 30,
    resolution: '720p',
    ratio: '9:16',
    images: [image],
    videos: [video],
    audios: [audio],
  });
  for (const ratio of API_FINDER_SEEDANCE26_FLASH_RATIOS) {
    assert.equal(buildApiFinderSeedance26FlashRequest({
      prompt: 'Create a scene', ratio, imageUrls: [], videoUrls: [], audioUrls: [],
    }).ratio, ratio);
  }
  assert.deepEqual(buildApiFinderSeedance26FlashRequest({
    prompt: 'Create a scene', ratio: '21:9', imageUrls: [], videoUrls: [], audioUrls: [],
  }), {
    model: API_FINDER_SEEDANCE26_FLASH_MODEL,
    prompt: 'Create a scene',
    seconds: 30,
    resolution: '720p',
    ratio: '21:9',
  });
  const maxPrompt = '😀'.repeat(API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS);
  assert.equal([...buildApiFinderSeedance26FlashRequest({
    prompt: maxPrompt, ratio: '1:1', imageUrls: [], videoUrls: [], audioUrls: [],
  }).prompt].length, API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS);
  assert.throws(() => buildApiFinderSeedance26FlashRequest({
    prompt: `${maxPrompt}😀`, ratio: '1:1', imageUrls: [], videoUrls: [], audioUrls: [],
  }), /API_FINDER_PROMPT_TOO_LONG/);
  assert.throws(() => buildApiFinderSeedance26FlashRequest({
    prompt: 'Test', ratio: '1:1', imageUrls: Array(11).fill(image), videoUrls: [], audioUrls: [],
  }), /API_FINDER_INVALID_SEEDANCE26_FLASH_REQUEST/);
  assert.throws(() => buildApiFinderSeedance26FlashRequest({
    prompt: 'Test', ratio: '1:1', imageUrls: [], videoUrls: Array(6).fill(video), audioUrls: [],
  }), /API_FINDER_INVALID_SEEDANCE26_FLASH_REQUEST/);
  assert.throws(() => buildApiFinderSeedance26FlashRequest({
    prompt: 'Test', ratio: '1:1', imageUrls: [], videoUrls: [], audioUrls: ['http://bot.example/a.ogg'],
  }), /API_FINDER_INVALID_REFERENCE_URL/);

  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const media = Buffer.from('mock mp4 bytes');
  const statuses: string[] = [];
  let pollCount = 0;
  const result = await generateApiFinderSeedance26Flash({
    prompt: 'Animate the scene', ratio: '16:9',
    imageUrls: [], videoUrls: [], audioUrls: [audio],
  }, {
    apiKey: 'test-key',
    sleep: async () => {},
    onPoll: status => statuses.push(status),
    fetchImpl: async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (init?.method === 'POST') return Response.json({ id: 'task_26', status: 'queued' });
      if (url.endsWith('/content')) return new Response(media, { headers: { 'Content-Type': 'video/mp4' } });
      pollCount++;
      return Response.json({ id: 'task_26', status: pollCount === 1 ? 'in_progress' : 'completed' });
    },
  });
  assert.equal(result.taskId, 'task_26');
  assert.deepEqual(result.video, media);
  assert.deepEqual(statuses, ['in_progress', 'completed']);
  assert.equal(calls.filter(call => call.init?.method === 'POST').length, 1);
  assert.equal(calls[0].url, `${API_FINDER_VIDEO_BASE_URL}/videos`);
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    model: API_FINDER_SEEDANCE26_FLASH_MODEL,
    prompt: 'Animate the scene',
    seconds: 30,
    resolution: '720p',
    ratio: '16:9',
    audios: [audio],
  });
  assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer test-key');

  let submitCalls = 0;
  await assert.rejects(generateApiFinderSeedance26Flash({
    prompt: 'Test', ratio: '9:16', imageUrls: [], videoUrls: [], audioUrls: [],
  }, {
    apiKey: 'test-key',
    fetchImpl: async () => { submitCalls++; throw new Error('connection lost'); },
  }), /API_FINDER_SUBMIT_UNCERTAIN/);
  assert.equal(submitCalls, 1, 'ambiguous paid submission is never replayed');
  console.log('API Finder Seedance 2.6 request, refs, polling, and no-replay tests passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
