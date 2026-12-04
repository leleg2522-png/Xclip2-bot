import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newtakeModel, newtakeProposal, validateNewtakeVideo, type NewtakeVideoInput } from '../src/newtake-video';
import { prepareNewtakeDelivery, validateNewtakeFacts } from '../src/newtake-video-media';
import { createNewtakeVideoBot } from '../src/newtake-video-bot';
import { buildVideoMenuScreen, videoFamilyForCallback } from '../src/video-menu';
import { modelControlKeyForCallback } from '../src/model-availability';

const run = promisify(execFile);
const input: NewtakeVideoInput = { model: 'magi', prompt: 'A river at dawn', ratio: '16:9', images: [] };
async function main() {
  assert.equal(newtakeModel('magi').price, 15000);
  assert.equal(newtakeModel('magi').maxPower, 360);
  assert.equal(newtakeModel().model, 'star-video2.5-flash', 'Old persisted jobs remain Flash');
  assert.equal(newtakeModel().price, 20000);
  assert.throws(() => newtakeModel('untrusted-model'));
  const proposal = newtakeProposal(input, [], 'magi-test');
  assert.equal(proposal.provider, 'SandAI');
  assert.equal(proposal.model, 'magi-2');
  assert.equal(proposal.params.resolution, '1080p');
  assert.equal(proposal.params.duration, 15);
  assert.equal(newtakeProposal({ ...input, duration: 30 }, []).params.duration, 30, 'Legacy orders retain their duration');
  assert.equal(newtakeProposal({ ...input, model: 'flash' }, []).params.duration, 30);
  assert.equal(newtakeProposal({ ...input, model: 'standard' }, []).params.duration, 30);
  assert.equal(proposal.params.count, 1);
  assert.equal(proposal.params.modeType, 'text2video');
  assert.equal('enableSound' in proposal.params, false, 'Do not invent MAGI audio settings');
  assert.equal(newtakeProposal({ ...input, model: undefined }, []).params.resolution, '480p');
  validateNewtakeVideo({ ...input, prompt: 'a'.repeat(15000) });
  assert.throws(() => validateNewtakeVideo({ ...input, prompt: 'a'.repeat(15001) }));
  validateNewtakeVideo({ ...input, model: 'flash', prompt: 'a'.repeat(30000) });
  const image = { bytes: Buffer.from('image').toString('base64'), width: 512, height: 512 };
  const mixed = newtakeProposal({ ...input, images: Array(10).fill(image) },
    Array.from({ length: 10 }, (_, i) => ({ id: `asset-${i}`, url: `https://assets.newtake.cloud/${i}.jpg`, width: 512, height: 512 })));
  assert.equal(mixed.params.modeType, 'mixed2video');
  assert.equal(mixed.params.mixedList.length, 10);
  assert.equal(new Set(mixed.params.mixedList.map(a => a.url)).size, 10);
  assert.throws(() => validateNewtakeVideo({ ...input, images: Array(11).fill(image) }));
  assert.equal(videoFamilyForCallback('mode_ntvideo_magi'), 'magi');
  assert.equal(modelControlKeyForCallback('mode_ntvideo_magi'), 'video_magi_30');
  const menu = buildVideoMenuScreen('menu_video_family_magi', [[{ text: 'MAGI-2', callback_data: 'mode_ntvideo_magi' }]])!;
  assert.ok(menu.rows.flat().some(b => b.callback_data === 'mode_ntvideo_magi'));

  let session: any = { mode: 'idle', dbUserId: 1 }, submissions: NewtakeVideoInput[] = [];
  const replies: string[] = [];
  const ctx = () => ({ from: { id: 1 }, message: { text: input.prompt },
    reply: async (text: string) => { replies.push(text); },
    editMessageText: async (text: string) => { replies.push(text); } });
  const flow = createNewtakeVideoBot({
    session: () => session, set: (_, patch) => { session = { ...session, ...patch }; },
    available: () => true, download: async () => image,
    run: async (_, _user, _key, value) => { submissions.push(value); },
    error: () => assert.fail('Unexpected bot flow error'),
  });
  await flow.callback(ctx(), 'mode_ntvideo_magi');
  assert.match(replies.at(-1)!, /MAGI-2.*15 detik.*480p/);
  assert.match(replies.at(-1)!, /15\.000/);
  assert.doesNotMatch(replies.at(-1)!, /audio/);
  const token = session.newtakeDraft.id;
  await flow.callback(ctx(), `ntvideo_169:${token}`);
  await flow.callback(ctx(), `ntvideo_done:${token}`);
  assert.match(replies.at(-1)!, /15\.000 karakter/);
  await flow.message(ctx());
  assert.equal(submissions[0].model, 'magi');
  assert.equal(submissions[0].ratio, '16:9');
  // A new Flash draft invalidates stale MAGI callbacks instead of crossing orders.
  await flow.callback(ctx(), 'mode_ntvideo');
  await flow.callback(ctx(), `ntvideo_169:${token}`);
  assert.equal(session.newtakeDraft.model, 'flash');
  assert.equal(session.mode, 'ntvideo_ratio');
  assert.equal(submissions.length, 1);

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'newtake-magi-test-'));
  try {
    for (const [ratio, size, audio] of [['16:9', '1920x1080', true], ['9:16', '1080x1920', false], ['1:1', '1080x1080', false]] as const) {
      const source = path.join(dir, 'native.mp4'), result = path.join(dir, 'result.mp4');
      await run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=blue:s=${size}:r=2:d=15`,
        ...(audio ? ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=15'] : []),
        '-c:v', 'libx264', '-preset', 'ultrafast', '-threads', '2', '-pix_fmt', 'yuv420p',
        ...(audio ? ['-c:a', 'aac', '-shortest'] : []), source], { timeout: 60000 });
      const converted = await prepareNewtakeDelivery(await fs.readFile(source), { ...input, ratio });
      await fs.writeFile(result, converted);
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', result]);
      const facts = JSON.parse(stdout);
      validateNewtakeFacts(facts, ratio, { requireAudio: audio, duration: 15 });
      assert.throws(() => validateNewtakeFacts(facts, ratio, { requireAudio: audio, duration: 30 }));
      assert.equal(facts.streams.some((s: any) => s.codec_type === 'audio'), audio);
      assert.equal(facts.streams.find((s: any) => s.codec_type === 'video').codec_name, 'h264');
      assert.ok(converted.length > 0);
      await assert.rejects(() => prepareNewtakeDelivery(converted, { ...input, ratio }), /NEWTAKE_MAGI_FINISHING_FAILED/,
        'A source already at 480p cannot masquerade as native MAGI 1080p');
    }
    await assert.rejects(() => prepareNewtakeDelivery(Buffer.from('corrupt media'), input), /NEWTAKE_MAGI_FINISHING_FAILED/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
  console.log('MAGI passed: separate Rp15.000/360-power cap, native 1080p/15s, 10 references, draft/menu isolation, real landscape/portrait/square conversion to 480p with optional audio.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
