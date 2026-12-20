import assert from 'node:assert/strict';
import {
  API_FINDER_KLING45_BASE_URL,
  API_FINDER_KLING45_MODEL,
  API_FINDER_KLING45_MAX_PROMPT_CHARS,
  buildApiFinderKling45Request,
  generateApiFinderKling45,
} from '../src/api-finder-kling45';
import { modelControlKeyForCallback } from '../src/model-availability';

async function main() {
  const first = 'https://cdn.example.test/start.jpg';
  const last = 'https://cdn.example.test/end.jpg';
  assert.deepEqual(buildApiFinderKling45Request({
    prompt: '  A cinematic sunrise  ', ratio: '16:9',
  }), {
    model: API_FINDER_KLING45_MODEL,
    prompt: 'A cinematic sunrise',
    count: 1,
    seconds: 45,
    resolution: '480p',
    ratio: '16:9',
  });
  assert.deepEqual(buildApiFinderKling45Request({
    prompt: 'Animate the frame', ratio: '9:16', firstImageUrl: first,
  }), {
    model: API_FINDER_KLING45_MODEL,
    prompt: 'Animate the frame',
    count: 1,
    seconds: 45,
    resolution: '480p',
    ratio: '9:16',
    first_image_url: first,
  });
  assert.deepEqual(buildApiFinderKling45Request({
    prompt: 'Move from the opening to final frame', ratio: '21:9',
    firstImageUrl: first, lastImageUrl: last,
  }), {
    model: API_FINDER_KLING45_MODEL,
    prompt: 'Move from the opening to final frame',
    count: 1,
    seconds: 45,
    resolution: '480p',
    ratio: '21:9',
    first_image_url: first,
    last_image_url: last,
  });
  assert.throws(() => buildApiFinderKling45Request({
    prompt: 'animate', ratio: '16:9', lastImageUrl: last,
  }), /FIRST_FRAME_REQUIRED/);
  assert.throws(() => buildApiFinderKling45Request({
    prompt: 'animate', ratio: '16:9', firstImageUrl: 'http://cdn.example.test/a.jpg',
  }), /INVALID_FRAME_URL/);
  assert.throws(() => buildApiFinderKling45Request({
    prompt: '😀'.repeat(API_FINDER_KLING45_MAX_PROMPT_CHARS + 1), ratio: '16:9',
  }), /PROMPT_TOO_LONG/);

  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const video = Buffer.from('mock mp4 bytes');
  let poll = 0;
  const statuses: string[] = [];
  const result = await generateApiFinderKling45({
    prompt: 'Animate the frame', ratio: '16:9', firstImageUrl: first, lastImageUrl: last,
  }, {
    apiKey: 'test-key',
    sleep: async () => {},
    onPoll: status => statuses.push(status),
    fetchImpl: async (input, init) => {
      const url = String(input);
      calls.push({ url, init });
      if (init?.method === 'POST') return Response.json({ id: 'kling45_job', status: 'queued' });
      if (url.endsWith('/content')) return new Response(video, { headers: { 'Content-Type': 'video/mp4' } });
      poll++;
      return Response.json({ id: 'kling45_job', status: poll === 1 ? 'in_progress' : 'completed' });
    },
  });
  assert.equal(result.taskId, 'kling45_job');
  assert.deepEqual(result.video, video);
  assert.deepEqual(statuses, ['in_progress', 'completed']);
  assert.equal(calls.filter(call => call.init?.method === 'POST').length, 1);
  assert.equal(calls[0].url, `${API_FINDER_KLING45_BASE_URL}/videos`);
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
    model: API_FINDER_KLING45_MODEL,
    prompt: 'Animate the frame',
    count: 1,
    seconds: 45,
    resolution: '480p',
    ratio: '16:9',
    first_image_url: first,
    last_image_url: last,
  });
  assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer test-key');

  let submits = 0;
  await assert.rejects(generateApiFinderKling45({ prompt: 'test', ratio: '9:16' }, {
    apiKey: 'test-key',
    fetchImpl: async () => { submits++; throw new Error('connection lost'); },
  }), /SUBMIT_UNCERTAIN/);
  assert.equal(submits, 1, 'ambiguous paid submissions are never replayed');

  const indexSource = (await import('node:fs')).readFileSync('src/index.ts', 'utf8');
  assert.match(indexSource, /kling45_api_finder:\s*16000/);
  assert.match(indexSource, /runApiFinderKling45/);
  assert.match(indexSource, /Math\.min\(facts\.width, facts\.height\) < 480/);
  assert.match(indexSource, /facts\.duration < 44 \|\| facts\.duration > 46/);
  assert.match(indexSource, /addSaldo\(dbUserId, price\)/);
  assert.equal(modelControlKeyForCallback('mode_api_finder_kling45'), 'video_kling45_api_finder');
  console.log('API Finder Kling 4.5: 45s/480p, T2V/frame payloads, output/refund checks and no-replay safety passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
