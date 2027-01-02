import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { Markup } from 'telegraf';
import { CHINA_VIDEO_MODELS } from '../src/chinaapi-video';
import { buildVideoMenuScreen, VIDEO_FAMILIES, videoFamilyForCallback } from '../src/video-menu';
import { isRetiredVideoCallback } from '../src/retired-video-models';
import { BUDGET_VIDEO_MODELS, isBudgetVideoModel } from '../src/budget-video-api';
import { GENJUTSU_PRICES } from '../src/genjutsu';
import { NEWTAKE_LABEL, NEWTAKE_PRICE, newtakeModel } from '../src/newtake-video';
import { octopusxMenuModel } from '../src/octopusx';
import { filterModelRows, modelControlKeyForCallback } from '../src/model-availability';
import { SEEDANCE12 } from '../src/seedance12';
import { SML_P4 } from '../src/sml-seedance25';
import { SEEDANCE25_EDAN_480 } from '../src/seedance25-edan-480';
import { HAPPYWAN_ALRIZ } from '../src/happywan-edan-45';
import { NEWTAKE_MODELS } from '../src/newtake-video';
import { ONEOVER_SEEDANCE25_MAX_IMAGES } from '../src/seedance25-picsart';
import { FLORA_KLING45_RATIOS } from '../src/flora-kling45';
import { API_FINDER_SEEDANCE26_FLASH_RATIOS } from '../src/api-finder-seedance26-flash';

// Evaluate only pure menu functions, never import the running bot or connect to its DB.
const source = fs.readFileSync(path.resolve(__dirname, '../src/index.ts'), 'utf8');
assert.match(source, /picsart_happywan:\s*5000/);
assert.match(source, /if \(model === 'happywan'\) return MODEL_PRICES\.picsart_happywan/);
assert.match(source, /line\('video_seedance25_flash_p2_15', `Seedance 2\.5 Flash P2.*MODEL_PRICES\.seedance25_flash_p2_15/);
assert.match(source, /line\('video_seedance25_flash_p2_30', `Seedance 2\.5 Flash P2.*MODEL_PRICES\.seedance25_flash_p2_30/);
assert.match(source, /seedance26_flash:\s*15000/);
assert.match(source, /kling_mc_std:\s*3000/);
assert.match(source, /line\('video_kling_mc_std'.*Kling MC V3 STD.*MODEL_PRICES\.kling_mc_std/);
assert.match(source, /Kling MC V3 STD.*mode_klingmcstd/);
assert.match(source, /line\('video_seedance26_flash'.*MODEL_PRICES\.seedance26_flash/);
assert.match(source, /mage_seedance26_flash:\s*MAGE_SEEDANCE26_FLASH_PRICE/);
assert.match(source, /line\('video_mage_seedance26_flash'.*MODEL_PRICES\.mage_seedance26_flash/);
const ast = ts.createSourceFile('index.ts', source, ts.ScriptTarget.ES2022, true);
const functionNames = ['isKlingMotionControlAvailable', 'videoModelRows', 'mainMenuKeyboard',
  'generationDraftKindForStart', 'generationDraftKindForContinuation', 'isGenerationEntryCallback',
  'kling45IntroText', 'kling45InputKeyboard', 'seedance26IntroText', 'seedance26InputKeyboard'];
const functions = ast.statements.filter(s => ts.isFunctionDeclaration(s)
  && functionNames.includes(s.name?.text || '')).map(s => s.getText(ast)).join('\n');
assert.equal(functions.match(/function /g)?.length, functionNames.length);
const disabledModelKeys = new Set<string>();
const context = vm.createContext({
  SEEDANCE12,
  SML_P4,
  SEEDANCE25_EDAN_480,
  HAPPYWAN_ALRIZ,
  MAGE_HAPPYWAN_45: NEWTAKE_MODELS.happywan,
  ONEOVER_SEEDANCE25_MAX_IMAGES,
  FLORA_KLING45_RATIOS,
  API_FINDER_SEEDANCE26_FLASH_RATIOS,
  NEWTAKE_LABEL, NEWTAKE_PRICE, newtakeModel, octopusxMenuModel,
  Markup, CHINA_VIDEO_MODELS, buildVideoMenuScreen, isRetiredVideoCallback, BUDGET_VIDEO_MODELS, isBudgetVideoModel, GENJUTSU_PRICES,
  filterModelRows, modelControlKeyForCallback,
  picsart: { isPixverseV7FusionReady: () => true, PIXVERSE_V7_FUSION_MAX_IMAGES: 30 },
  modelAvailability: { isEnabled: (key: string) => !disabledModelKeys.has(key) },
  SEEDANCE25_P3_I2V_LABEL: 'Seedance 2.5 P3',
  MODEL_PRICES: {
    vgenv_h3: 4000,
    seedance25_12: SEEDANCE12.price,
    seedance25_p4: SML_P4.price,
    seedance25_p2: 20000, seedance25_flash_p2_15: 5000, seedance25_flash_p2_30: 9000,
    oneover_seedance25_primary: 10000,
    picsart_seedance_25_flash: 6000,
    picsart_pixverse_v7_fusion: 3500,
      seedance25_p3_i2v: 8500, seedance25_edan_480: 10000, happywan_45s: 3500, mage_happywan_45s: 12000,
      flora_happywan45: 15000, mage_pixverse7: 12000, posbot_seedance25: 20000,
    kling45_flora: 16000,
    seedance26_flash: 15000,
      mage_seedance26_flash: 10000,
  },
  KLING_V3_PRO: { label: 'Kling v3 Pro' },
  formatRupiah: (value: number) => `Rp${Math.round(value).toLocaleString('id-ID')}`,
  getPicsartI2vPrice: () => 5000,
  getSession: () => ({ dbUserId: 77 }),
  seedance25P2WeekendPromoStatus: async () => ({ active: false, eligible: false }),
  seedance25P2WeekendPromoPrice: (_model: string, normal: number) => normal,
  db: {},
});
vm.runInContext(ts.transpileModule(functions, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText, context);
const modelRows = JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)));
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_pi2v_pixverse_v7_fusion').text,
  /PixVerse V7 Fusion.*25 detik.*480p.*Rp3\.500/);
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_mage_pixverse7').text,
  /^🎨 PixVerse 7 · 60 detik · 480p · Rp12\.000$/);
assert.equal(videoFamilyForCallback('mode_mage_pixverse7'), 'pixverse');
assert.equal(modelControlKeyForCallback('mode_mage_pixverse7'), 'video_mage_pixverse7');
assert.equal(videoFamilyForCallback('mode_mage_seedance26_flash'), 'seedance');
assert.equal(modelControlKeyForCallback('mode_mage_seedance26_flash'), 'video_mage_seedance26_flash');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_mage_seedance26_flash')", context), 'mage_seedance26_flash');
assert.equal(vm.runInContext("generationDraftKindForContinuation('mage_s26f_ratio_9_16')", context), 'mage_seedance26_flash');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_mage_seedance26_flash').text,
  /Seedance 2\.6 Flash.*30 detik.*720p.*rasio opsional.*Rp10\.000/);
assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance25_p4')", context), 'seedance25_p4');
assert.equal(vm.runInContext("generationDraftKindForContinuation('s25p4_done:token')", context), 'seedance25_p4');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance25_flash_p2_15')", context), 'seedance25_p2');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance25_flash_p2_30')", context), 'seedance25_p2');
assert.equal(videoFamilyForCallback('mode_seedance25_flash_p2_15'), 'seedance');
assert.equal(videoFamilyForCallback('mode_seedance25_flash_p2_30'), 'seedance');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance25_edan_480')", context), 'seedance25_edan_480');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_p4').text,
  /^SD 2,5 P4.*30s.*720p.*Rp18\.000$/);
disabledModelKeys.add('video_seedance25_p4');
assert(!JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)))
  .flat().some((b: any) => b.callback_data === 'mode_seedance25_p4'));
disabledModelKeys.delete('video_seedance25_p4');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance12')", context), 'seedance12');
assert.equal(vm.runInContext("generationDraftKindForContinuation('s12_done:token')", context), 'seedance12');
assert.equal(vm.runInContext("isGenerationEntryCallback('mode_seedance12')", context), true);
assert.equal(videoFamilyForCallback('mode_seedance12'), 'seedance');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance12').text,
  /12 detik · 480p · 1–10 gambar · Rp4\.499/);
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_oneover_seedance25').text,
  /Seedance 2\.5.*hingga 10 Foto Referensi/);
disabledModelKeys.add('video_seedance25_12');
assert(!JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)))
  .flat().some((b: any) => b.callback_data === 'mode_seedance12'));
disabledModelKeys.delete('video_seedance25_12');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_ntvideo_standard').text,
  /Seedance 2\.5 Biasa · 30 detik · 480p · Rp15\.000/);
disabledModelKeys.add('video_seedance25_standard_30');
const withoutStandard = JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)));
assert(!withoutStandard.flat().some((b: any) => b.callback_data === 'mode_ntvideo_standard'));
assert(withoutStandard.flat().some((b: any) => b.callback_data === 'mode_ntvideo'));
disabledModelKeys.delete('video_seedance25_standard_30');
for (const button of modelRows.flat()) {
  if (button.callback_data !== 'menu_kling_list') {
    assert.ok(modelControlKeyForCallback(button.callback_data), button.callback_data);
  }
}
disabledModelKeys.add('video_kling_mc_p2');
const availableVideoRows = JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)));
assert(!availableVideoRows.flat().some((button: any) => button.callback_data === 'mode_klingp2'));
assert(availableVideoRows.flat().some((button: any) => button.callback_data === 'menu_kling_list'));
for (const key of ['video_kling_mc_p1', 'video_kling_mc_p3', 'video_kling_mc_p4', 'video_kling_mc_p5', 'video_kling_mc_p6', 'video_kling_mc_std', 'video_xclip_motion']) disabledModelKeys.add(key);
const noMotionControlRows = JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)));
assert(!noMotionControlRows.flat().some((button: any) => button.callback_data === 'menu_kling_list'));
disabledModelKeys.clear();
assert.equal(modelControlKeyForCallback('mode_klingmcstd'), 'video_kling_mc_std');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_klingmcstd')", context), 'klingp3');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_p2').text, /Rp20\.000/);
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_flash_p2_15').text,
  /Seedance 2\.5 Flash P2.*15s.*1080p.*Rp5\.000/);
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_flash_p2_30').text,
  /Seedance 2\.5 Flash P2.*30s.*1080p.*Rp9\.000/);
disabledModelKeys.add('video_seedance25_flash_p2_15');
assert(!JSON.parse(JSON.stringify(vm.runInContext('videoModelRows()', context)))
  .flat().some((b: any) => b.callback_data === 'mode_seedance25_flash_p2_15'));
disabledModelKeys.delete('video_seedance25_flash_p2_15');
const promoModelRows = JSON.parse(JSON.stringify(vm.runInContext('videoModelRows(6500)', context)));
assert.match(promoModelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_p2').text, /Rp6\.500.*PROMO/);
const flashButton = modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_flash').text;
const p3I2vButton = modelRows.flat().find((b: any) => b.callback_data === 'mode_posbot_s25_i2v').text;
assert.match(flashButton, /Rp6\.000/);
assert.match(p3I2vButton, /Seedance 2\.5 P3 · 30s · 1–10 gambar · Rp8\.500 · 720p/);
const edan480Button = modelRows.flat().find((b: any) => b.callback_data === 'mode_seedance25_edan_480').text;
assert.match(edan480Button, /Seedance 2\.5 P3 Hemat · 30 detik · 1080p · 1–10 gambar · Rp10\.000/);
assert.equal(videoFamilyForCallback('mode_seedance25_edan_480'), 'seedance');
assert.equal(modelControlKeyForCallback('mode_seedance25_edan_480'), 'video_seedance25_edan_480');
for (const publicLabel of [flashButton, p3I2vButton]) {
  assert.doesNotMatch(publicLabel, /Picsart|Renderful|Edanbot|Posbot|Alriz|provider|upscale/i);
}
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_posbot_s25_r2v').text, /Rp20\.000/);
assert.equal(vm.runInContext("generationDraftKindForStart('mode_posbot_s25_i2v')", context), 'seedance25_flash');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_posbot_s25_r2v')", context), 'posbot_seedance25');
assert.equal(vm.runInContext("generationDraftKindForContinuation('seedance25_p3_i2v_duration_15')", context), 'seedance25_flash');
assert.equal(vm.runInContext("generationDraftKindForContinuation('seedance25_p3_i2v_ratio_916')", context), 'seedance25_flash');
assert(!modelRows.flat().some((b: any) => b.callback_data === 'mode_seedance25_flash_edanbot'),
  'The former extra Edanbot Flash menu entry is folded into Seedance 2.5 P3');
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_genjutsu').text, /15s Rp4\.500 · 30s Rp8\.000/);
  assert.equal(videoFamilyForCallback('mode_pi2v_happywan'), 'wan');
  assert.equal(modelControlKeyForCallback('mode_pi2v_happywan'), 'video_happywan');
  assert.equal(videoFamilyForCallback('mode_happywan_45s'), 'wan');
  assert.equal(modelControlKeyForCallback('mode_happywan_45s'), 'video_happywan_45s');
  assert.equal(vm.runInContext("generationDraftKindForStart('mode_happywan_45s')", context), 'happywan_45s');
  assert.equal(vm.runInContext("generationDraftKindForContinuation('happywan_45s_ratio_9_16')", context), 'happywan_45s');
  assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_happywan_45s').text, /HappyWAN.*43 detik.*480p.*Rp3\.500/);
  assert.equal(videoFamilyForCallback('mode_mage_happywan_45s'), 'wan');
  assert.equal(modelControlKeyForCallback('mode_mage_happywan_45s'), 'video_mage_happywan_45s');
  assert.equal(videoFamilyForCallback('mode_mage_pixverse7'), 'pixverse');
  assert.equal(modelControlKeyForCallback('mode_mage_pixverse7'), 'video_mage_pixverse7');
  assert.equal(vm.runInContext("generationDraftKindForStart('mode_mage_pixverse7')", context), 'mage_pixverse7');
  assert.equal(vm.runInContext("generationDraftKindForContinuation('mage_pixverse7_ratio_16_9')", context), 'mage_pixverse7');
  assert.equal(vm.runInContext("generationDraftKindForStart('mode_mage_happywan_45s')", context), 'mage_happywan_45s');
  assert.equal(videoFamilyForCallback('mode_flora_happywan45'), 'wan');
  assert.equal(modelControlKeyForCallback('mode_flora_happywan45'), 'video_flora_happywan45');
  assert.equal(vm.runInContext("generationDraftKindForStart('mode_flora_happywan45')", context), 'flora_happywan45');
  assert.equal(vm.runInContext("generationDraftKindForContinuation('flora_happywan45_ratio_21_9')", context), 'flora_happywan45');
  assert.equal(vm.runInContext("generationDraftKindForStart('mode_seedance26_flash')", context), 'seedance25_flash');
assert.equal(vm.runInContext("generationDraftKindForContinuation('seedance26_flash_ratio_169')", context), 'seedance25_flash');
  assert.equal(vm.runInContext("generationDraftKindForContinuation('mage_hw45_ratio_9_16')", context), 'mage_happywan_45s');
  assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_mage_happywan_45s').text, /HappyWAN 45s P2.*45 detik.*480p.*Rp12\.000/);
  assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_flora_happywan45').text,
    /^🌀 HappyWAN · 45 detik · 480p · audio · Rp15\.000$/);
const main = JSON.parse(JSON.stringify(vm.runInContext('mainMenuKeyboard().reply_markup.inline_keyboard', context)));
const seedance26 = modelRows.flat().find((button: any) => button.callback_data === 'mode_seedance26_flash');
assert.match(seedance26.text, /^⚡ Seedance 2\.6\b/);
assert.doesNotMatch(seedance26.text, /Flash/);
assert.match(vm.runInContext("seedance26IntroText('16:9')", context), /rasio \*16:9\*/);
const seedance26Keyboard = JSON.parse(JSON.stringify(vm.runInContext("seedance26InputKeyboard('16:9')", context)));
assert(seedance26Keyboard.reply_markup.inline_keyboard.flat().some((button: any) =>
  button.callback_data === 'seedance26_flash_ratio_169' && button.text.startsWith('✓ Rasio 16:9')));
assert(seedance26Keyboard.reply_markup.inline_keyboard.flat().some((button: any) =>
  button.callback_data === 'seedance26_flash_ratio_916' && !button.text.startsWith('✓')));
assert(seedance26Keyboard.reply_markup.inline_keyboard.flat().some((button: any) =>
  button.callback_data === 'seedance26_flash_refs_done'));
const kling45ApiFinder = modelRows.flat().find((button: any) => button.callback_data === 'mode_api_finder_kling45');
assert.match(kling45ApiFinder.text, /^🎬 Kling 4\.5 · 45 detik · 480p · Rp16\.000$/);
assert.equal(videoFamilyForCallback('mode_api_finder_kling45'), 'kling');
assert.equal(modelControlKeyForCallback('mode_api_finder_kling45'), 'video_kling45_api_finder');
assert.equal(vm.runInContext("generationDraftKindForStart('mode_api_finder_kling45')", context), 'kling45');
assert.equal(vm.runInContext("generationDraftKindForContinuation('kling45_ratio_219')", context), 'kling45');
assert.equal(vm.runInContext("generationDraftKindForContinuation('kling45_refs_done')", context), 'kling45');
assert.match(vm.runInContext("kling45IntroText('21:9')", context), /^🎬 \*Kling 4\.5\*/);
assert.doesNotMatch(vm.runInContext("kling45IntroText('21:9')", context), /Seedance/);
assert.match(vm.runInContext("kling45IntroText('21:9')", context), /45 detik.*480p/);
assert.match(vm.runInContext("kling45IntroText('21:9')", context), /hasil mengikuti rasio gambar/);
const kling45Keyboard = JSON.parse(JSON.stringify(vm.runInContext("kling45InputKeyboard('21:9')", context)));
assert(kling45Keyboard.reply_markup.inline_keyboard.flat().some((button: any) =>
  button.callback_data === 'kling45_ratio_219' && button.text.startsWith('✓ Rasio 21:9')));
assert(kling45Keyboard.reply_markup.inline_keyboard.flat().some((button: any) =>
  button.callback_data === 'kling45_refs_done'));
const expected = [
  'mode_seedance12',
  'mode_ntvideo', 'mode_ntvideo_magi', 'mode_ntvideo_standard',
  'mode_genjutsu',
  'mode_bvideo_vela', 'mode_bvideo_muse', 'mode_bvideo_muse2', 'mode_bvideo_deapi_ltx', 'mode_bvideo_deapi_h3',
  'menu_kling_list', 'mode_har_heygen',
  'mode_pi2v_seedance_2_mini', 'mode_pi2v_seedance_2_fast', 'mode_pi2v_seedance_2',
  'mode_oneover_seedance25', 'mode_seedance25_flash', 'mode_seedance26_flash', 'mode_api_finder_kling45', 'mode_seedance25_p2',
  'mode_seedance25_flash_p2_15', 'mode_seedance25_flash_p2_30',
  'mode_seedance25_p4', 'mode_seedance25_edan_480', 'mode_posbot_s25_i2v', 'mode_posbot_s25_r2v', 'mode_pi2v_grok_imagine', 'mode_pi2v_happywan', 'mode_happywan_45s', 'mode_mage_happywan_45s', 'mode_flora_happywan45',
  'mode_mage_pixverse7', 'mode_mage_seedance26_flash',
  'mode_pi2v_creatify_boreal', 'mode_pi2v_ltx_pro', 'mode_pi2v_ltx_fast', 'mode_pi2v_pixverse_v6', 'mode_pi2v_pixverse_v7_fusion',
  'mode_pi2v_kling_v3_turbo', 'mode_pi2v_kling_v26_pro', 'mode_pi2v_kling_v3',
   'mode_pi2v_kling_v4', 'mode_pi2v_kling_v4_t2v', 'mode_pi2v_kling_v4_regular',
   'mode_pi2v_kling_v45_i2v', 'mode_pi2v_kling_v45_t2v',
  'mode_pi2v_kling_v4_frames', 'mode_pi2v_kling_omni',
  'mode_china_minimax_h3',
  'mode_pi2v_wan_v3', 'mode_flora_minimax_h3_480',
  'mode_flora_wan_v3_480', 'mode_flora_seedance_2_480', 'mode_flora_seedance_2_5_480', 'mode_kling21', 'mode_kling21p2', 'mode_kgg_k45',
  'mode_gomni11_flora', 'mode_rw', 'mode_sora', 'mode_veofast', 'mode_veolite', 'mode_veo31',
  'mode_minimax_h3', 'mode_vgenv_h3', 'mode_gomni', 'mode_gomni12',
];
const muse2Button = modelRows.flat().find((button: any) => button.callback_data === 'mode_bvideo_muse2');
assert.equal(muse2Button.text, 'MUSE 2 · 30 detik · 720p · Rp3.000');
assert.doesNotMatch(muse2Button.text, /SnapGen/i, 'Customer-facing menu hides the backend name');
assert.deepEqual(modelRows.flat().map((b: any) => b.callback_data).sort(), [...expected].sort());
assert.equal(main.flat().filter((b: any) => b.callback_data === 'menu_video').length, 1);
assert(!main.flat().some((b: any) => expected.includes(b.callback_data)), 'No flat video list in main menu');
for (const callback of ['menu_topup', 'menu_saldo', 'menu_harga', 'menu_referral',
  'mode_bytedance_upscale', 'menu_lipsync', 'menu_audio', 'mode_chat', 'mode_nb2']) {
  assert(main.flat().some((b: any) => b.callback_data === callback), `${callback} remains available`);
}
assert(!main.flat().some((b: any) => b.callback_data === 'menu_flora_image'), 'Flora images removed');

const root = buildVideoMenuScreen('menu_video', modelRows)!;
assert.equal(root.rows.flat().length, VIDEO_FAMILIES.length + 1);
assert(root.rows.every(row => row.length <= 2), 'Compact two-column family menu');
assert.equal(root.rows.at(-1)![0].callback_data, 'back_main');
const reached: string[] = [];
const counts: Record<string, number> = {};
for (const family of VIDEO_FAMILIES) {
  const callback = `menu_video_family_${family.id}`;
  assert(root.rows.flat().some(b => b.callback_data === callback));
  const screen = buildVideoMenuScreen(callback, modelRows)!;
  assert(screen.text.includes(family.label));
  const models = screen.rows.flat().filter(b => expected.includes(b.callback_data));
  counts[family.id] = models.length;
  assert(models.length > 0, 'No empty families');
  for (const model of models) {
    assert.equal(videoFamilyForCallback(model.callback_data), family.id);
    const original = modelRows.flat().find((b: any) => b.callback_data === model.callback_data);
    assert.equal(model.text, original.text.replace(/\s+[•·]\s+/g, ' · '), 'Names, prices, durations and quality preserved');
    reached.push(model.callback_data);
  }
  assert.equal(screen.rows.at(-2)![0].callback_data, 'menu_video');
  assert.equal(screen.rows.at(-1)![0].callback_data, 'back_main');
  for (const b of screen.rows.flat()) assert(Buffer.byteLength(b.callback_data) <= 64);
  // Browsing never reserves or restarts a generation draft.
  assert.equal(vm.runInContext(`generationDraftKindForStart(${JSON.stringify(callback)})`, context), undefined);
  assert.equal(vm.runInContext(`generationDraftKindForContinuation(${JSON.stringify(callback)})`, context), undefined);
  assert.equal(vm.runInContext(`isGenerationEntryCallback(${JSON.stringify(callback)})`, context), false);
}
assert.deepEqual(reached.sort(), [...expected].sort(), 'All model entries reachable exactly once');
assert.deepEqual(counts, { kling: 15, seedance: 19, magi: 1, genjutsu: 1, veo: 3, wan: 6, minimax: 4, xclip: 1,
  gemini: 3, ltx: 3, grok: 1, pixverse: 3, runway: 1, sora: 1, heygen: 1, creatify: 1, vela: 1, muse: 2 });
assert(!root.rows.flat().some(b => b.callback_data === 'menu_video_family_happyhorse'));
assert.equal(buildVideoMenuScreen('menu_video_family_happyhorse', modelRows), undefined);
assert.equal(buildVideoMenuScreen('menu_video_family_invalid', modelRows), undefined);
assert.equal(buildVideoMenuScreen('menu_video_family_toString', modelRows), undefined);
assert.equal(buildVideoMenuScreen('mode_rw', modelRows), undefined);
assert.match(modelRows.flat().find((b: any) => b.callback_data === 'mode_vgenv_h3').text, /^Xclip · 30 detik · 768p · Rp4\.000$/);
assert.throws(() => buildVideoMenuScreen('menu_video', [[{ text: 'Unknown', callback_data: 'unknown_model' }]]), /UNMAPPED/);
assert.throws(() => buildVideoMenuScreen('menu_video', [modelRows[0], modelRows[0]]), /DUPLICATE/);

// Exercise the exact callback branch with a fake Telegram context, without paid calls.
let navigationBranch: ts.Statement | undefined;
function visit(node: ts.Node) {
  if (ts.isIfStatement(node) && node.expression.getText(ast) === "data === 'menu_video' || data.startsWith('menu_video_family_')") {
    navigationBranch = node.thenStatement;
  }
  ts.forEachChild(node, visit);
}
visit(ast);
assert(navigationBranch, 'New navigation callback is wired into the bot');
vm.runInContext(`async function navigate(ctx, data) { const userId = 1; ${navigationBranch!.getText(ast)} }`, context);
async function mainTest() {
  for (const data of ['menu_video', ...VIDEO_FAMILIES.map(f => `menu_video_family_${f.id}`), 'menu_video_family_invalid']) {
    let edits = 0; let replies = 0;
    const ctx = {
      editMessageText: async (text: string, markup: any) => {
        edits++; assert(text.length > 0); assert(markup.reply_markup.inline_keyboard.length > 0);
      },
      reply: async () => { replies++; },
    };
    context.testCtx = ctx; context.testData = data;
    await vm.runInContext('navigate(testCtx, testData)', context);
    assert.equal(edits, data.endsWith('_invalid') ? 0 : 1);
    assert.equal(replies, data.endsWith('_invalid') ? 1 : 0);
  }
  const mcStart = source.indexOf("if (data === 'menu_kling_list')");
  const mcBranch = source.slice(mcStart, source.indexOf('\n  }\n', mcStart));
  for (const back of ['menu_video_family_kling', 'menu_video', 'back_main']) assert(mcBranch.includes(`'${back}'`));
  console.log(`Video menu passed: ${VIDEO_FAMILIES.length} families, all ${expected.length} entries including five budget packages, navigation and draft guards; no paid API calls.`);
}
mainTest().catch(error => { console.error(error); process.exitCode = 1; });
