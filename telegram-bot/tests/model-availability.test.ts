import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  filterModelRows,
  isModelControlKey,
  MODEL_CONTROL_ITEMS,
  ModelAvailabilityStore,
  modelControlKeyForCallback,
} from '../src/model-availability';

async function main() {
  const keys = MODEL_CONTROL_ITEMS.map(item => item.key);
  assert.equal(new Set(keys).size, keys.length, 'control keys must be unique');
  const callbacks = MODEL_CONTROL_ITEMS.flatMap(item => item.callbacks.filter(value => !value.endsWith('_')));
  assert.equal(new Set(callbacks).size, callbacks.length, 'a public callback must belong to one control');
  for (const callback of callbacks) assert.ok(modelControlKeyForCallback(callback), callback);
  assert.equal(modelControlKeyForCallback('cm_3'), 'chat_ai');
  assert.equal(modelControlKeyForCallback('audio_select_1'), 'audio_generation');
  assert.equal(modelControlKeyForCallback('lipsync_select_0'), 'audio_lipsync');
  assert.equal(modelControlKeyForCallback('floraimg_select_0_2'), 'image_flora');
  assert.equal(modelControlKeyForCallback('mode_mage_banana3'), 'image_mage_banana3_8k');
  assert.equal(modelControlKeyForCallback('mode_mage_seedream55'), 'image_mage_seedream55_4k');
  assert.equal(modelControlKeyForCallback('mode_bvideo_muse2'), 'video_muse2');
  assert.equal(modelControlKeyForCallback('mode_pi2v_pixverse_v7_fusion'), 'video_pixverse_v7_fusion');
  assert.equal(modelControlKeyForCallback('mode_mage_pixverse7'), 'video_mage_pixverse7');
  assert.equal(modelControlKeyForCallback('mode_mage_seedance26_flash'), 'video_mage_seedance26_flash');
  assert.equal(MODEL_CONTROL_ITEMS.find(item => item.key === 'video_mage_seedance26_flash')?.label, 'Seedance 2.6 Flash');
  assert.equal(modelControlKeyForCallback('mode_flora_happywan45'), 'video_flora_happywan45');
  assert.equal(MODEL_CONTROL_ITEMS.find(item => item.key === 'video_flora_happywan45')?.label, 'HappyWAN 45 detik · 480p');
  assert.equal(MODEL_CONTROL_ITEMS.find(item => item.key === 'video_seedance26_flash')?.label, 'Seedance 2.6');
  assert.equal(modelControlKeyForCallback('mode_api_finder_kling45'), 'video_kling45_api_finder');
  assert.equal(MODEL_CONTROL_ITEMS.find(item => item.key === 'video_kling45_api_finder')?.label, 'Kling 4.5 · 45 detik · 480p');

  const rows = [
    [{ text: 'Video', callback_data: 'menu_video' }],
    [{ text: '── 🎨 Generate Gambar ──', callback_data: 'noop' }],
    [{ text: 'Seedream', callback_data: 'mode_seedream' }],
    [{ text: 'GPT Image', callback_data: 'mode_gptimg' }],
  ];
  const visible = filterModelRows(rows, key => key !== 'image_seedream' && key !== 'image_gpt2');
  assert.deepEqual(visible.map(row => row[0].callback_data), ['menu_video'],
    'disabled models and their now-empty section header must be hidden');

  type Row = { model_key: string };
  const persisted = new Map<string, { enabled: boolean; updated_by: number }>();
  const query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('CREATE TABLE')) return { rows: [], rowCount: 0 };
    if (sql.startsWith('SELECT model_key')) {
      return {
        rows: [...persisted.entries()].filter(([, value]) => !value.enabled).map(([model_key]) => ({ model_key } satisfies Row)),
        rowCount: [...persisted.values()].filter(value => !value.enabled).length,
      };
    }
    if (sql.startsWith('INSERT INTO bot_model_availability')) {
      const [key, enabled, updatedBy] = params as [string, boolean, number];
      persisted.set(key, { enabled, updated_by: updatedBy });
      return { rows: [], rowCount: 1 };
    }
    throw new Error(`Unexpected query: ${sql}`);
  };

  const store = new ModelAvailabilityStore(query);
  assert.equal(store.isEnabled('video_kling_mc_p2'), false, 'fail closed before loading state');
  await store.initialize();
  assert.equal(store.isEnabled('video_kling_mc_p2'), true, 'models default to enabled');
  await store.setEnabled('video_kling_mc_p2', false, 123);
  assert.equal(store.isEnabled('video_kling_mc_p2'), false);
  assert.deepEqual(persisted.get('video_kling_mc_p2'), { enabled: false, updated_by: 123 });

  const afterRestart = new ModelAvailabilityStore(query);
  await afterRestart.initialize();
  assert.equal(afterRestart.isEnabled('video_kling_mc_p2'), false, 'disabled state survives a process restart');
  await afterRestart.setEnabled('video_kling_mc_p2', true, 123);
  assert.equal(afterRestart.isEnabled('video_kling_mc_p2'), true);
  await assert.rejects(afterRestart.setEnabled('unknown_model', false, 123), /UNKNOWN_KEY/);
  assert.equal(isModelControlKey('video_kling_mc_p2'), true);
  assert.equal(isModelControlKey('not_a_model'), false);

  const botSource = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.match(botSource, /mage_banana3_8k:\s*500/);
  assert.match(botSource, /mode_mage_banana3:[\s\S]*?backend:\s*'snapgen'/);
  assert.match(botSource, /mage_seedream55_4k:\s*500/);
  assert.match(botSource, /Nano Banana 3 8K/);
  assert.match(botSource, /Seedream 5\.5 4K/);
  assert.match(botSource, /bot\.command\('model', openModelControlPanel\)/);
  const helpStart = botSource.indexOf('bot.help(');
  const helpEnd = botSource.indexOf('// ─── Callback queries', helpStart);
  assert(helpStart >= 0 && helpEnd > helpStart, 'public help handler is present');
  assert.doesNotMatch(botSource.slice(helpStart, helpEnd), /\/model(?:ctl)?\b/,
    'private controls stay out of public help');
  assert.match(botSource, /async function openModelControlPanel\(ctx: any\)[\s\S]*?ctx\.chat\?\.type !== 'private'[\s\S]*?isAdmin\(session\.dbUserId\)/);
  console.log('Model availability passed: unique controls, callback mapping, hidden menu rows, persisted toggles and fail-closed defaults.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
