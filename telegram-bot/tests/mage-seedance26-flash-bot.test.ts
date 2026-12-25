import assert from 'node:assert/strict';
import { createMageSeedance26FlashBot } from '../src/mage-seedance26-flash-bot';

async function main() {
  const state: any = { mode: 'idle', dbUserId: 77 };
  const jobs: any[] = [];
  let nextMessage = 100;
  const bot = createMageSeedance26FlashBot({
    getSession: () => state,
    setSession: (_id, patch) => Object.assign(state, patch),
    available: () => true,
    cooldownMs: () => 0,
    formatCooldown: () => '',
    download: async () => Buffer.from('image'),
    inspect: async () => {},
    run: async job => { jobs.push(job); },
    failed: () => { throw Error('unexpected failure'); },
  });
  const ctx: any = {
    from: { id: 1 }, chat: { id: 2 }, message: { message_id: 3 },
    editMessageText: async () => {},
    reply: async () => ({ message_id: nextMessage++ }),
  };

  await bot.callback(ctx, 'mode_mage_seedance26_flash');
  await bot.callback(ctx, 'mage_s26f_ratio_default');
  await bot.message({ ...ctx, message: { text: 'A cinematic city at sunrise' } });
  assert.equal(jobs[0].ratio, undefined);
  assert.deepEqual(jobs[0].imageFileIds, []);
  assert.equal(jobs[0].prompt, 'A cinematic city at sunrise');
  assert.equal(jobs[0].product, 'seedance26_flash');

  await bot.callback(ctx, 'mode_mage_seedance26_flash');
  await bot.callback(ctx, 'mage_s26f_ratio_1_1');
  await bot.message({ ...ctx, message: { photo: [{ file_id: 'ref-1', file_size: 100 }] } });
  await bot.message({ ...ctx, message: { document: {
    file_id: 'ref-2', file_size: 200, mime_type: 'image/png', file_name: 'second.png',
  } } });
  await bot.message({ ...ctx, message: { text: 'The person waves at camera' } });
  assert.equal(jobs.length, 2);
  assert.equal(jobs[1].ratio, '1:1');
  assert.deepEqual(jobs[1].imageFileIds, ['ref-1', 'ref-2']);
  assert.equal(jobs[1].product, 'seedance26_flash');
  assert.equal(state.mode, 'idle');

  await bot.callback(ctx, 'mode_mage_seedance26_flash');
  await bot.callback(ctx, 'mage_s26f_ratio_16_9');
  state.mageSeedance26FlashDraft.imageFileIds = Array(10).fill(0).map((_, i) => `existing-${i}`);
  const capReply: string[] = [];
  await bot.message({
    ...ctx,
    reply: async (text: string) => { capReply.push(text); },
    message: { photo: [{ file_id: 'too-many', file_size: 100 }] },
  });
  assert.match(capReply[0], /Maksimal 10 gambar/);
  assert.equal(jobs.length, 2);
  console.log('Mage Seedance 2.6 Flash bot passed: optional ratio, T2V, multi-image I2V, and 10-image cap.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
