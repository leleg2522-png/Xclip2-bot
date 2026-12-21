import assert from 'node:assert/strict';
import { createMagePixverse7Bot } from '../src/mage-pixverse7-bot';

async function main() {
  const state: any = { mode: 'idle', dbUserId: 77 }, jobs: any[] = [];
  let nextMessage = 10;
  const bot = createMagePixverse7Bot({
    getSession: () => state, setSession: (_id, patch) => Object.assign(state, patch),
    available: () => true, cooldownMs: () => 0, formatCooldown: () => '',
    download: async () => Buffer.from('image'), inspect: async () => {},
    run: async job => { jobs.push(job); }, failed: () => { throw Error('unexpected'); },
  });
  const ctx: any = {
    from: { id: 1 }, chat: { id: 2 }, message: { message_id: 3 },
    editMessageText: async () => {}, reply: async () => ({ message_id: nextMessage++ }),
  };
  await bot.callback(ctx, 'mode_mage_pixverse7');
  await bot.callback(ctx, 'mage_pixverse7_ratio_16_9');
  await bot.message({ ...ctx, message: { text: 'A fox runs through a forest' } });
  assert.equal(jobs[0].ratio, '16:9');
  assert.equal(jobs[0].imageFileId, undefined);
  await bot.callback(ctx, 'mode_mage_pixverse7');
  await bot.callback(ctx, 'mage_pixverse7_ratio_9_16');
  await bot.message({ ...ctx, message: { photo: [{ file_id: 'first-frame', file_size: 100 }] } });
  await bot.message({ ...ctx, message: { text: 'Character enters a bright room' } });
  assert.equal(jobs.length, 2);
  assert.equal(jobs[1].ratio, '9:16');
  assert.equal(jobs[1].imageFileId, 'first-frame');
  assert.equal(state.mode, 'idle');
  console.log('Mage PixVerse 7 bot passed: T2V, optional first frame, and ratio selection.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
