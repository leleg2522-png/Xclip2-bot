import assert from 'node:assert/strict';
import {
  API_FINDER_SEEDANCE25_FLAT_MODEL,
  API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS,
  API_FINDER_VIDEO_BASE_URL,
  buildApiFinderSeedance25Request,
  generateApiFinderSeedance25,
} from '../src/api-finder-seedance25';

async function main() {
  const image = 'https://bot.example/dl/image-1.jpg';
  const audio = 'https://bot.example/dl/audio-1.ogg';
  const payload = buildApiFinderSeedance25Request({
    prompt: '  Animate the subject in @1.  ',
    ratio: '9:16',
    imageUrls: [image],
    audioUrls: [audio],
  });
  assert.deepEqual(payload, {
    model: API_FINDER_SEEDANCE25_FLAT_MODEL,
    prompt: 'Animate the subject in @1.',
    seconds: 30,
    resolution: '480p',
    ratio: '9:16',
    images: [image],
    audios: [audio],
  });
  const maxPrompt = '😀'.repeat(API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS);
  const maxPromptRequest = buildApiFinderSeedance25Request({
    prompt: maxPrompt,
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
  });
  assert.equal([...maxPromptRequest.prompt].length, API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS);
  assert.throws(() => buildApiFinderSeedance25Request({
    prompt: `${maxPrompt}😀`,
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
  }), /API_FINDER_PROMPT_TOO_LONG/);
  assert.throws(() => buildApiFinderSeedance25Request({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
    videoUrls: ['https://bot.example/dl/reference.mp4'],
  }), /API_FINDER_INVALID_SEEDANCE25_REQUEST/);
  assert.throws(() => buildApiFinderSeedance25Request({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
    videos: ['https://bot.example/dl/reference.mp4'],
  }), /API_FINDER_INVALID_SEEDANCE25_REQUEST/);
  const audioOnly = buildApiFinderSeedance25Request({
    prompt: 'Use the audio reference',
    ratio: '16:9',
    imageUrls: [],
    audioUrls: [audio],
  });
  assert.deepEqual(audioOnly.audios, [audio]);
  assert.throws(() => buildApiFinderSeedance25Request({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: ['http://bot.example/image.jpg'],
    audioUrls: [],
  }), /API_FINDER_INVALID_REFERENCE_URL/);
  assert.throws(() => buildApiFinderSeedance25Request({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: [],
    audioUrls: [],
  }), /API_FINDER_INVALID_SEEDANCE25_REQUEST/);

  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const pollingStatuses: string[] = [];
  const media = Buffer.from('simulated mp4 bytes');
  let pollCount = 0;
  const generated = await generateApiFinderSeedance25({
    prompt: 'Animate the subject in @1.',
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
  }, {
    apiKey: 'test-key',
    sleep: async () => {},
    onPoll: status => pollingStatuses.push(status),
    fetchImpl: async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (init?.method === 'POST') {
        return Response.json({ id: 'video_test_123', object: 'video', status: 'queued', progress: 0 });
      }
      if (url.endsWith('/content')) {
        return new Response(media, { headers: { 'Content-Type': 'video/mp4' } });
      }
      pollCount++;
      return Response.json(pollCount === 1
        ? { id: 'video_test_123', status: 'in_progress', progress: 42 }
        : { id: 'video_test_123', status: 'completed', progress: 100 });
    },
  });
  assert.equal(generated.taskId, 'video_test_123');
  assert.deepEqual(generated.video, media);
  assert.deepEqual(pollingStatuses, ['in_progress', 'completed']);
  assert.equal(calls.filter(call => call.init?.method === 'POST').length, 1);
  assert.equal(calls[0].url, `${API_FINDER_VIDEO_BASE_URL}/videos`);
  assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer test-key');
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    model: API_FINDER_SEEDANCE25_FLAT_MODEL,
    prompt: 'Animate the subject in @1.',
    seconds: 30,
    resolution: '480p',
    ratio: '16:9',
    images: [image],
  });
  assert.equal(calls.at(-1)?.url, `${API_FINDER_VIDEO_BASE_URL}/videos/video_test_123/content`);

  let submitCount = 0;
  await assert.rejects(generateApiFinderSeedance25({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
  }, {
    apiKey: 'test-key',
    fetchImpl: async () => {
      submitCount++;
      throw new Error('connection closed');
    },
  }), /API_FINDER_SUBMIT_UNCERTAIN/);
  assert.equal(submitCount, 1, 'an ambiguous paid submit must not be replayed');

  let failedJobContentRequested = false;
  await assert.rejects(generateApiFinderSeedance25({
    prompt: 'Animate the subject',
    ratio: '16:9',
    imageUrls: [image],
    audioUrls: [],
  }, {
    apiKey: 'test-key',
    sleep: async () => {},
    fetchImpl: async (input, init) => {
      const url = String(input);
      if (init?.method === 'POST') return Response.json({ id: 'video_failed', status: 'queued' });
      if (url.endsWith('/content')) failedJobContentRequested = true;
      return Response.json({ id: 'video_failed', status: 'failed' });
    },
  }), /API_FINDER_GENERATION_FAILED/);
  assert.equal(failedJobContentRequested, false);

  console.log('API Finder Seedance 2.5 Flat request, polling, download, and no-replay behavior passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
