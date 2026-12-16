import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GEMINI_OMNI_12_DURATION_SECONDS,
  GEMINI_OMNI_12_MAX_IMAGES,
  GEMINI_OMNI_12_MODEL,
  GEMINI_OMNI_12_RESOLUTION,
  GEMINI_OMNI_MODEL,
  KLING_MOTION_CONTROL_POOL,
  MINIMAX_H3_DURATION_SECONDS,
  MINIMAX_H3_MODEL,
  MINIMAX_H3_NATIVE_RESOLUTION,
  MINIMAX_H3_REFERENCE_MODEL,
  VEO_31_LITE_DURATION_SECONDS,
  VEO_31_LITE_MODEL,
  VEO_31_LITE_RESOLUTION,
  PICSART_I2V_MAX_IMAGES,
  PIXVERSE_V7_FUSION_MAX_IMAGES,
  PICSART_I2V_MODELS,
  HAPPYWAN_DURATION_SECONDS,
  HAPPYWAN_RESOLUTION,
  HAPPYWAN_MAX_PROMPT_CHARS,
  HAPPYWAN_MAX_IMAGES,
  HAPPYWAN_ASPECT_RATIOS,
  buildHappyWanModelV1OptionsRequest,
  buildHappyWanModelV1SubmitRequest,
  SEEDANCE_2_MINI_EDIT_DURATION_SECONDS,
  SEEDANCE_2_MINI_EDIT_MAX_IMAGES,
  SEEDANCE_2_MINI_EDIT_MODEL,
  SEEDANCE_2_MINI_EDIT_RESOLUTION,
  SEEDANCE_2_FAST_EDIT_DURATION_SECONDS,
  SEEDANCE_2_FAST_EDIT_MAX_IMAGES,
  SEEDANCE_2_FAST_EDIT_MODEL,
  SEEDANCE_2_FAST_EDIT_RESOLUTION,
  SEEDANCE_2_EDIT_DURATION_SECONDS,
  SEEDANCE_2_EDIT_MAX_IMAGES,
  SEEDANCE_2_EDIT_MODEL,
  SEEDANCE_2_EDIT_RESOLUTION,
  buildGeminiOmni12Params,
  buildMinimaxH3Params,
  buildMinimaxH3ReferenceParams,
  buildVeo31LiteParams,
  buildPicsartI2vParams,
  buildSeedanceMiniVideoEditParams,
  buildSeedanceFastVideoEditParams,
  buildSeedance2VideoEditParams,
  extractPicsartVideoUrl,
  getPicsartExportSize,
  getPicsartI2vExportSize,
  isPicsartPostSubmitAuthFailure,
  shouldExportPicsartI2v,
} from '../src/picsart';

const imageUrl = 'https://cdn.example.test/reference.jpg';
const prompt = 'A subject moves gracefully through the scene';
const videoUrl = 'https://cdn.example.test/reference.mp4';

assert.equal(GEMINI_OMNI_MODEL, 'gemini-omni-flash-preview', 'legacy Gemini Omni model must remain unchanged');
assert.equal(GEMINI_OMNI_12_MODEL, 'gemini-omni-1.1-flash-preview');
assert.equal(GEMINI_OMNI_12_DURATION_SECONDS, 10);
assert.equal(GEMINI_OMNI_12_RESOLUTION, '360p');
assert.equal(GEMINI_OMNI_12_MAX_IMAGES, 5);
assert.equal(MINIMAX_H3_MODEL, 'minimax-h3-max');
assert.equal(MINIMAX_H3_REFERENCE_MODEL, 'minimax-h3-max-r2v');
assert.equal(MINIMAX_H3_DURATION_SECONDS, 15);
assert.equal(MINIMAX_H3_NATIVE_RESOLUTION, '768p');
const minimaxH3Params = buildMinimaxH3Params({
  prompt,
  startFrameUrl: imageUrl,
  endFrameUrl: 'https://cdn.example.test/end-frame.jpg',
  aspectRatio: '9:16',
  outputName: 'minimax-h3-test.mp4',
}) as any;
assert.equal(minimaxH3Params.prompt, prompt);
assert.equal(minimaxH3Params.prompt_expansion_mode, 'balanced');
assert.equal(minimaxH3Params.duration, 15);
assert.equal(minimaxH3Params.resolution, '768p');
assert.equal(minimaxH3Params.image_url, imageUrl);
assert.equal(minimaxH3Params.end_image_url, 'https://cdn.example.test/end-frame.jpg');
assert.equal(minimaxH3Params.enable_safety_checker, true);
assert.equal(minimaxH3Params.options.drive.attributes.model, 'minimax-h3-max');
assert.equal(minimaxH3Params.options.drive.name, 'minimax-h3-test.mp4');
assert.deepEqual(JSON.parse(minimaxH3Params.options.drive.attributes.aiSDKPayload), {
  prompt,
  resolution: '768p',
  duration: 15,
  aspectRatio: '9:16',
  promptExpansionMode: 'balanced',
  seed: -1,
  enableSafetyChecker: true,
  startFrame: imageUrl,
  outputMegapixels: 1.048576,
  endFrame: 'https://cdn.example.test/end-frame.jpg',
});
assert.equal(
  extractPicsartVideoUrl({
    id: 'b96a9f92-c255-478a-8b73-cb2bc805ac20',
    status: 'COMPLETED',
    result: {
      video: {
        url: 'https://gcdn.picsart.com/editing-temp/minimax-h3-result.mp4',
        content_type: 'video/mp4',
      },
    },
  }),
  'https://gcdn.picsart.com/editing-temp/minimax-h3-result.mp4',
  'MiniMax H3 returns its completed URL at result.video.url'
);
const minimaxH3ReferenceParams = buildMinimaxH3ReferenceParams({
  prompt,
  imageUrl,
  videoUrl,
  aspectRatio: '9:16',
  outputName: 'minimax-h3-reference-test.mp4',
}) as any;
assert.equal(minimaxH3ReferenceParams.resolution, '768p');
assert.equal(minimaxH3ReferenceParams.duration, 15);
assert.equal(minimaxH3ReferenceParams.aspect_ratio, '9:16');
assert.deepEqual(minimaxH3ReferenceParams.reference_image_urls, [imageUrl]);
assert.deepEqual(minimaxH3ReferenceParams.reference_video_urls, [videoUrl]);
assert.equal(minimaxH3ReferenceParams.options.drive.attributes.model, 'minimax-h3-max-r2v');
assert.deepEqual(JSON.parse(minimaxH3ReferenceParams.options.drive.attributes.aiSDKPayload), {
  prompt,
  resolution: '768p',
  duration: 15,
  aspectRatio: '9:16',
  promptExpansionMode: 'balanced',
  seed: -1,
  enableSafetyChecker: true,
  imageUrls: [imageUrl],
  videoUrls: [videoUrl],
});
assert.equal(VEO_31_LITE_MODEL, 'veo-3.1-lite-generate-preview');
assert.equal(VEO_31_LITE_DURATION_SECONDS, 8);
assert.equal(VEO_31_LITE_RESOLUTION, '720p');
assert.deepEqual(buildVeo31LiteParams({
  prompt,
  imageReference: { url: imageUrl, mimeType: 'image/jpeg' },
  aspectRatio: '9:16',
}), {
  model: 'veo-3.1-lite-generate-preview',
  prompt,
  count: 1,
  image: { url: imageUrl, mimeType: 'image/jpeg' },
  parameters: {
    resolution: '720p',
    aspectRatio: '9:16',
    durationSeconds: 8,
  },
});
assert.equal(KLING_MOTION_CONTROL_POOL, null);
assert.equal(PICSART_I2V_MODELS.seedance_2_mini.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.seedance_2_fast.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.seedance_2.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.wan_v2.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.wan_v3.pool, null);
assert.equal(PICSART_I2V_MODELS.happywan.workflowPath, 'v1/models');
assert.equal(PICSART_I2V_MODELS.happywan.pool, null);
assert.equal(HAPPYWAN_DURATION_SECONDS, 25);
assert.equal(HAPPYWAN_RESOLUTION, '480P');
assert.equal(HAPPYWAN_MAX_PROMPT_CHARS, 20_000);
assert.equal(HAPPYWAN_MAX_IMAGES, 10);
assert.deepEqual(HAPPYWAN_ASPECT_RATIOS, ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16']);
assert.equal(
  (buildPicsartI2vParams('happywan', prompt, '') as { aspectRatio: string }).aspectRatio,
  'adaptive',
  'HappyWAN defaults to provider-controlled aspect ratio'
);
for (const aspectRatio of HAPPYWAN_ASPECT_RATIOS) {
  assert.equal(
    (buildPicsartI2vParams('happywan', prompt, '', { happyWanAspectRatio: aspectRatio }) as { aspectRatio: string }).aspectRatio,
    aspectRatio
  );
}
assert.deepEqual(buildPicsartI2vParams('happywan', prompt, '', { ratio: '16:9' }), {
  prompt,
  taskType: 'auto',
  duration: 25,
  resolution: '480P',
  aspectRatio: '16:9',
  generateAudio: true,
  outputFormat: 'mp4',
  watermark: false,
});
const happywanReferences = Array.from({ length: HAPPYWAN_MAX_IMAGES }, (_, index) =>
  `https://cdn.example.test/happywan-${index + 1}.jpg`);
assert.deepEqual(buildPicsartI2vParams('happywan', prompt, '', {
  ratio: '9:16',
  imageUrls: happywanReferences,
}), {
  prompt,
  taskType: 'auto',
  duration: 25,
  resolution: '480P',
  aspectRatio: '9:16',
  imageUrls: happywanReferences,
  generateAudio: true,
  outputFormat: 'mp4',
  watermark: false,
});
const happywanParams = buildPicsartI2vParams('happywan', prompt, '', {
  happyWanAspectRatio: '16:9',
  imageUrls: [imageUrl],
});
assert.deepEqual(buildHappyWanModelV1OptionsRequest(happywanParams), {
  params: {
    model: 'happywan',
    params: happywanParams,
  },
});
assert.deepEqual(buildHappyWanModelV1SubmitRequest(happywanParams, 'happywan-test.mp4'), {
  params: {
    model: 'happywan',
    params: happywanParams,
    options: {
      inputs_transformation: { downscale_oversized_images: true },
      drive: {
        name: 'happywan-test.mp4',
        attributes: {
          model: 'happywan',
          aiSDKPayload: JSON.stringify(happywanParams),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  },
  notification: {
    enabled: true,
    templateVariables: { prompt },
  },
});
assert.equal(shouldExportPicsartI2v('grok_imagine'), false);
assert.equal(SEEDANCE_2_MINI_EDIT_MODEL, 'seedance_2_0_mini');
assert.equal(SEEDANCE_2_MINI_EDIT_DURATION_SECONDS, 15);
assert.equal(SEEDANCE_2_MINI_EDIT_RESOLUTION, '480p');
assert.equal(SEEDANCE_2_MINI_EDIT_MAX_IMAGES, 5);
assert.equal(SEEDANCE_2_FAST_EDIT_MODEL, 'seedance_2_0_fast');
assert.equal(SEEDANCE_2_FAST_EDIT_DURATION_SECONDS, 15);
assert.equal(SEEDANCE_2_FAST_EDIT_RESOLUTION, '480p');
assert.equal(SEEDANCE_2_FAST_EDIT_MAX_IMAGES, 5);
assert.equal(SEEDANCE_2_EDIT_MODEL, 'seedance_2_0');
assert.equal(SEEDANCE_2_EDIT_DURATION_SECONDS, 15);
assert.equal(SEEDANCE_2_EDIT_RESOLUTION, '480p');
assert.equal(SEEDANCE_2_EDIT_MAX_IMAGES, 5);
const gemini12Images = Array.from({ length: 6 }, (_, index) => ({
  url: `https://cdn.example.test/gemini-${index + 1}.jpg`,
  mimeType: 'image/jpeg',
}));
const gemini12Video = { url: 'https://cdn.example.test/motion.mp4', mimeType: 'video/mp4' };
assert.deepEqual(buildGeminiOmni12Params({
  prompt,
  imageReferences: gemini12Images,
  videoReference: gemini12Video,
  aspectRatio: '16:9',
}), {
  prompt,
  model: 'gemini-omni-1.1-flash-preview',
  aspectRatio: '16:9',
  durationSeconds: 10,
  resolution: '360p',
  referenceImages: gemini12Images.slice(0, 5),
  referenceVideos: [gemini12Video],
});

const expectedModels = [
  'ltx_pro',
  'ltx_fast',
  'creatify_boreal',
  'seedance_2_mini',
  'seedance_2_fast',
  'seedance_2',
  'grok_imagine',
  'kling_v3_turbo',
  'kling_v26_pro',
  'kling_v21_pro',
  'kling_v3',
  'kling_v4',
  'kling_v45_i2v',
  'kling_v45_t2v',
  'kling_v4_t2v',
  'kling_v4_omni',
  'kling_v4_regular',
  'kling_v4_frames',
  'kling_omni',
  'wan_v2',
  'wan_v3',
  'happywan',
  'pixverse_v6',
  'pixverse_v7_fusion',
] as const;

assert.deepEqual(Object.keys(PICSART_I2V_MODELS).sort(), [...expectedModels].sort());
assert.equal('pika' in PICSART_I2V_MODELS, false);
assert.equal(PICSART_I2V_MODELS.wan_v3.pool, null);
assert.equal(PICSART_I2V_MODELS.kling_v26_pro.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.kling_v26_pro.strictPool, true);
assert.equal(PICSART_I2V_MODELS.kling_v21_pro.pool, 'p500');
assert.equal(PICSART_I2V_MODELS.kling_v21_pro.strictPool, true);
assert.equal(PICSART_I2V_MAX_IMAGES, 5);
assert.equal(PIXVERSE_V7_FUSION_MAX_IMAGES, 30);
assert.equal(PICSART_I2V_MODELS.ltx_pro.workflowPath, 'lightricks/ltx-2.5/image-to-video/pro');
assert.equal(PICSART_I2V_MODELS.ltx_pro.pollWorkflowPath, 'lightricks/ltx-2.5/text-to-video/pro');
assert.equal(PICSART_I2V_MODELS.ltx_pro.pool, null);
assert.equal(PICSART_I2V_MODELS.ltx_fast.workflowPath, 'lightricks/ltx-2.5/image-to-video/fast');
assert.equal(PICSART_I2V_MODELS.ltx_fast.pollWorkflowPath, 'lightricks/ltx-2.5/text-to-video/fast');
assert.equal(PICSART_I2V_MODELS.ltx_fast.pool, null);
const ltxFast = buildPicsartI2vParams('ltx_fast', prompt, imageUrl, {
  ratio: '9:16',
  outputName: 'ltx-fast-test.mp4',
}) as any;
assert.deepEqual(ltxFast, {
  prompt,
  image_url: imageUrl,
  duration: 20,
  resolution: '1080p',
  aspect_ratio: '9:16',
  fps: 25,
  generate_audio: true,
  options: {
    inputs_transformation: { downscale_oversized_images: true },
    drive: {
      name: 'ltx-fast-test.mp4',
      attributes: {
        model: 'ltx-v2.5-fast',
        aiSDKPayload: JSON.stringify({
          prompt,
          duration: 20,
          resolution: '1080p',
          aspectRatio: '9:16',
          fps: 25,
          cameraMotion: 'none',
          generateAudio: true,
          startFrame: imageUrl,
        }),
        appId: 'com.picsart.ai-playground',
        appType: 'miniapp',
      },
      folder: { path: 'AI Playground' },
    },
  },
});
const ltxFastLandscape = buildPicsartI2vParams('ltx_fast', prompt, imageUrl, {
  ratio: '16:9',
}) as any;
assert.equal(ltxFastLandscape.aspect_ratio, '16:9');
assert.equal(JSON.parse(ltxFastLandscape.options.drive.attributes.aiSDKPayload).aspectRatio, '16:9');
assert.equal(ltxFastLandscape.fps, 25);
assert.equal(ltxFastLandscape.duration, 20);
assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { video: { url: 'https://gcdn.picsart.com/editing-temp/ltx-fast.mp4' } } }),
  'https://gcdn.picsart.com/editing-temp/ltx-fast.mp4'
);
const ltxPro = buildPicsartI2vParams('ltx_pro', prompt, imageUrl, {
  ratio: '9:16',
  outputName: 'ltx-pro-test.mp4',
}) as any;
assert.deepEqual(ltxPro, {
  prompt,
  image_url: imageUrl,
  duration: 10,
  resolution: '1080p',
  aspect_ratio: '9:16',
  fps: 50,
  generate_audio: true,
  options: {
    inputs_transformation: { downscale_oversized_images: true },
    drive: {
      name: 'ltx-pro-test.mp4',
      attributes: {
        model: 'ltx-v2.5-pro',
        aiSDKPayload: JSON.stringify({
          prompt,
          duration: 10,
          resolution: '1080p',
          aspectRatio: '9:16',
          fps: 50,
          cameraMotion: 'none',
          generateAudio: true,
          startFrame: imageUrl,
          outputMegapixels: 1.032192,
        }),
        appId: 'com.picsart.ai-playground',
        appType: 'miniapp',
      },
      folder: { path: 'AI Playground' },
    },
  },
});
const ltxProLandscape = buildPicsartI2vParams('ltx_pro', prompt, imageUrl, {
  ratio: '16:9',
}) as any;
assert.equal(ltxProLandscape.aspect_ratio, '16:9');
assert.equal(JSON.parse(ltxProLandscape.options.drive.attributes.aiSDKPayload).aspectRatio, '16:9');
assert.equal(ltxProLandscape.fps, 50);
assert.equal(ltxProLandscape.duration, 10);
assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { video: { url: 'https://gcdn.picsart.com/editing-temp/ltx-pro.mp4' } } }),
  'https://gcdn.picsart.com/editing-temp/ltx-pro.mp4'
);
assert.equal(PICSART_I2V_MODELS.creatify_boreal.workflowPath, 'creatify/boreal');
assert.equal(PICSART_I2V_MODELS.creatify_boreal.pool, null);
const creatify = buildPicsartI2vParams('creatify_boreal', prompt, imageUrl, {
  ratio: '9:16',
  outputName: 'creatify-test.mp4',
}) as any;
assert.deepEqual(creatify, {
  prompt,
  image_url: imageUrl,
  negative_prompt: '',
  resolution: '1080p',
  aspect_ratio: '9:16',
  duration: 20,
  manifest_disclosure: false,
  options: {
    inputs_transformation: { downscale_oversized_images: true },
    drive: {
      name: 'creatify-test.mp4',
      attributes: {
        model: 'creatify-boreal',
        aiSDKPayload: JSON.stringify({
          prompt,
          resolution: '1080p',
          aspectRatio: '9:16',
          duration: 20,
          manifestDisclosure: false,
          imageUrls: [imageUrl],
          outputMegapixels: 1.032192,
        }),
        appId: 'com.picsart.ai-playground',
        appType: 'miniapp',
      },
      folder: { path: 'AI Playground' },
    },
  },
});
const creatifyLandscape = buildPicsartI2vParams('creatify_boreal', prompt, imageUrl, {
  ratio: '16:9',
}) as any;
assert.equal(creatifyLandscape.aspect_ratio, '16:9');
assert.equal(JSON.parse(creatifyLandscape.options.drive.attributes.aiSDKPayload).aspectRatio, '16:9');
assert.equal(creatifyLandscape.image_url, imageUrl);
assert.equal(creatifyLandscape.duration, 20);
assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { video: { url: 'https://gcdn.picsart.com/editing-temp/creatify.mp4' } } }),
  'https://gcdn.picsart.com/editing-temp/creatify.mp4'
);

const botSource = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
assert.match(botSource, /picsart_ltx_pro:\s*2500/);
assert.match(botSource, /model === 'ltx_pro'\) return MODEL_PRICES\.picsart_ltx_pro/);
assert.match(botSource, /picsart_ltx_fast:\s*3000/);
assert.match(botSource, /model === 'ltx_fast'\) return MODEL_PRICES\.picsart_ltx_fast/);
assert.match(botSource, /model === 'ltx_pro'[\s\S]*mode: 'picsart_i2v_wait_ratio'/);
assert.match(botSource, /'ltx_pro',\s*'ltx_fast',\s*'creatify_boreal'/);
assert.match(botSource, /HappyWAN T2V/);
assert.match(botSource, /mode_pi2v_happywan/);
assert.match(botSource, /handleHappyWanTxt/);
assert.match(botSource, /opts\.model === 'ltx_pro' \|\| opts\.model === 'ltx_fast' \|\| opts\.model === 'creatify_boreal'/);
assert.match(botSource, /picsart_creatify_boreal:\s*2500/);
assert.match(botSource, /model === 'creatify_boreal'\) return MODEL_PRICES\.picsart_creatify_boreal/);
assert.match(botSource, /model === 'creatify_boreal'[\s\S]*mode: 'picsart_i2v_wait_ratio'/);
assert.match(botSource, /'creatify_boreal',\s*'seedance_2_mini'/);
assert.match(botSource, /runNewtakeWan3\(/, 'Wan 3.0 dispatches to its Newtake queue');
assert.match(botSource, /Kirim \*prompt teks\* untuk video kamu/);
assert.equal(botSource.includes('menu_picsart_i2v'), false);
assert.equal(botSource.includes('Picsart I2V (8 Model)'), false);
assert.equal(botSource.includes("Markup.button.callback('🧩 Picsart"), false);
assert.equal(botSource.includes('`🧩 *Picsart'), false);
for (const model of expectedModels.filter(model => model !== 'kling_v21_pro' && model !== 'kling_v4_omni' && model !== 'wan_v2')) {
  assert.equal(botSource.includes(`mode_pi2v_${model}`), true);
}

const seedanceMini = buildPicsartI2vParams('seedance_2_mini', prompt, imageUrl);
assert.deepEqual(seedanceMini, {
  model: 'seedance_2_0_mini',
  content: [
    { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
    { type: 'text', text: prompt },
  ],
  ratio: '9:16',
  duration: 15,
  resolution: '480p',
  generate_audio: true,
  options: {},
});
assert.equal(buildPicsartI2vParams('seedance_2_mini', prompt, imageUrl, { ratio: '16:9' }).ratio, '16:9');
const seedanceMiniMulti = buildPicsartI2vParams('seedance_2_mini', prompt, imageUrl, {
  imageUrls: ['https://cdn.example.test/mini-1.jpg', 'https://cdn.example.test/mini-2.jpg'],
});
assert.deepEqual(seedanceMiniMulti.content, [
  { type: 'image_url', image_url: { url: 'https://cdn.example.test/mini-1.jpg' }, role: 'reference_image' },
  { type: 'image_url', image_url: { url: 'https://cdn.example.test/mini-2.jpg' }, role: 'reference_image' },
  { type: 'text', text: prompt },
]);

const seedanceMiniEdit = buildSeedanceMiniVideoEditParams({
  prompt,
  videoUrl,
  imageUrl,
  ratio: '16:9',
  outputName: 'seedance-mini-edit.mp4',
});
assert.equal(seedanceMiniEdit.model, 'seedance_2_0_mini');
assert.equal(seedanceMiniEdit.ratio, '16:9');
assert.equal(seedanceMiniEdit.resolution, '480p');
assert.equal(seedanceMiniEdit.duration, 15);
assert.equal(seedanceMiniEdit.generate_audio, true);
assert.deepEqual(seedanceMiniEdit.content, [
  { type: 'text', text: prompt },
  { type: 'video_url', video_url: { url: videoUrl }, role: 'reference_video' },
  { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
]);
const seedanceMiniEditDrive = (seedanceMiniEdit.options as {
  drive: { name: string; attributes: { model: string; aiSDKPayload: string } };
}).drive;
assert.equal(seedanceMiniEditDrive.name, 'seedance-mini-edit.mp4');
assert.equal(seedanceMiniEditDrive.attributes.model, 'seedance-2.0-mini-video-edit');
assert.deepEqual(JSON.parse(seedanceMiniEditDrive.attributes.aiSDKPayload), {
  prompt,
  aspectRatio: '16:9',
  resolution: '480p',
  duration: 15,
  generateAudio: true,
  returnLastFrame: false,
  videoUrl,
  imageUrls: [imageUrl],
});
const seedanceMiniEditWithoutImage = buildSeedanceMiniVideoEditParams({
  prompt,
  videoUrl,
  ratio: '9:16',
});
assert.deepEqual(seedanceMiniEditWithoutImage.content, [
  { type: 'text', text: prompt },
  { type: 'video_url', video_url: { url: videoUrl }, role: 'reference_video' },
]);
assert.equal(
  'imageUrls' in JSON.parse(
    ((seedanceMiniEditWithoutImage.options as { drive: { attributes: { aiSDKPayload: string } } })
      .drive.attributes.aiSDKPayload)
  ),
  false
);

// Captured Seedance 2 Fast Video Edit HAR contract.
const seedanceFastEdit = buildSeedanceFastVideoEditParams({
  prompt,
  videoUrl,
  imageUrl,
  ratio: '9:16',
  outputName: 'seedance-fast-edit.mp4',
});
assert.equal(seedanceFastEdit.model, 'seedance_2_0_fast');
assert.equal(seedanceFastEdit.ratio, '9:16');
assert.equal(seedanceFastEdit.resolution, '480p');
assert.equal(seedanceFastEdit.duration, 15);
assert.equal(seedanceFastEdit.generate_audio, true);
assert.deepEqual(seedanceFastEdit.content, [
  { type: 'text', text: prompt },
  { type: 'video_url', video_url: { url: videoUrl }, role: 'reference_video' },
  { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
]);
const seedanceFastEditDrive = (seedanceFastEdit.options as {
  drive: { name: string; attributes: { model: string; aiSDKPayload: string } };
}).drive;
assert.equal(seedanceFastEditDrive.name, 'seedance-fast-edit.mp4');
assert.equal(seedanceFastEditDrive.attributes.model, 'seedance-2.0-fast-video-edit');
assert.deepEqual(JSON.parse(seedanceFastEditDrive.attributes.aiSDKPayload), {
  prompt,
  aspectRatio: '9:16',
  resolution: '480p',
  duration: 15,
  generateAudio: true,
  returnLastFrame: false,
  videoUrl,
  imageUrls: [imageUrl],
});

// Captured Seedance 2 Video Edit HAR contract.
const seedance2Edit = buildSeedance2VideoEditParams({
  prompt,
  videoUrl,
  imageUrl,
  ratio: '9:16',
  outputName: 'seedance-2-edit.mp4',
});
assert.equal(seedance2Edit.model, 'seedance_2_0');
assert.equal(seedance2Edit.ratio, '9:16');
assert.equal(seedance2Edit.resolution, '480p');
assert.equal(seedance2Edit.duration, 15);
assert.equal(seedance2Edit.generate_audio, true);
assert.deepEqual(seedance2Edit.content, [
  { type: 'text', text: prompt },
  { type: 'video_url', video_url: { url: videoUrl }, role: 'reference_video' },
  { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
]);
const seedance2EditDrive = (seedance2Edit.options as {
  drive: { name: string; attributes: { model: string; aiSDKPayload: string } };
}).drive;
assert.equal(seedance2EditDrive.name, 'seedance-2-edit.mp4');
assert.equal(seedance2EditDrive.attributes.model, 'seedance-2.0-video-edit');
assert.deepEqual(JSON.parse(seedance2EditDrive.attributes.aiSDKPayload), {
  prompt,
  aspectRatio: '9:16',
  resolution: '480p',
  duration: 15,
  generateAudio: true,
  returnLastFrame: false,
  videoUrl,
  imageUrls: [imageUrl],
});

const sixEditImageUrls = Array.from(
  { length: 6 },
  (_, index) => `https://cdn.example.test/edit-reference-${index + 1}.jpg`
);
for (const [builder, expectedModel] of [
  [buildSeedanceMiniVideoEditParams, 'seedance_2_0_mini'],
  [buildSeedanceFastVideoEditParams, 'seedance_2_0_fast'],
  [buildSeedance2VideoEditParams, 'seedance_2_0'],
] as const) {
  const params = builder({ prompt, videoUrl, imageUrls: sixEditImageUrls, ratio: '16:9' });
  assert.equal(params.model, expectedModel);
  const imageContent = (params.content as Array<{ type: string }>).filter((item) => item.type === 'image_url');
  assert.equal(imageContent.length, 5);
  const drive = (params.options as { drive: { attributes: { aiSDKPayload: string } } }).drive;
  assert.deepEqual(JSON.parse(drive.attributes.aiSDKPayload).imageUrls, sixEditImageUrls.slice(0, 5));
}

const seedanceFast = buildPicsartI2vParams('seedance_2_fast', prompt, imageUrl);
assert.deepEqual(seedanceFast, {
  model: 'seedance_2_0_fast',
  content: [
    { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
    { type: 'text', text: prompt },
  ],
  ratio: '9:16',
  duration: 15,
  resolution: '480p',
  generate_audio: true,
  options: {},
});
assert.equal(buildPicsartI2vParams('seedance_2_fast', prompt, imageUrl, { ratio: '16:9' }).ratio, '16:9');
assert.equal(
  (buildPicsartI2vParams('seedance_2_fast', prompt, imageUrl, {
    imageUrls: Array.from({ length: 6 }, (_, index) => `https://cdn.example.test/fast-${index + 1}.jpg`),
  }).content as unknown[]).length,
  6,
);

const seedance = buildPicsartI2vParams('seedance_2', prompt, imageUrl);
assert.deepEqual(seedance, {
  model: 'seedance_2_0',
  content: [
    { type: 'image_url', image_url: { url: imageUrl }, role: 'reference_image' },
    { type: 'text', text: prompt },
  ],
  ratio: '9:16',
  duration: 15,
  resolution: '480p',
  generate_audio: true,
  options: {},
});
assert.equal(buildPicsartI2vParams('seedance_2', prompt, imageUrl, { ratio: '16:9' }).ratio, '16:9');
assert.equal(
  (buildPicsartI2vParams('seedance_2', prompt, imageUrl, {
    imageUrls: Array.from({ length: 6 }, (_, index) => `https://cdn.example.test/standard-${index + 1}.jpg`),
  }).content as unknown[]).length,
  6,
);

const grok = buildPicsartI2vParams('grok_imagine', prompt, imageUrl, { ratio: '16:9' });
assert.deepEqual(grok, {
  model: 'grok-imagine-video',
  prompt,
  image: { url: imageUrl },
  duration: 15,
  aspect_ratio: '16:9',
  options: {},
});

const klingTurbo = buildPicsartI2vParams('kling_v3_turbo', prompt, imageUrl);
assert.deepEqual(klingTurbo, {
  prompt,
  aspect_ratio: '9:16',
  duration: '12',
  model_name: 'kling-v3-turbo',
  resolution: '720p',
  image: imageUrl,
  options: {},
});

const klingPro = buildPicsartI2vParams('kling_v26_pro', prompt, imageUrl);
assert.deepEqual(klingPro, {
  prompt,
  aspect_ratio: '9:16',
  duration: '10',
  model_name: 'kling-v2-6',
  image: imageUrl,
  sound: 'on',
  mode: 'pro',
  cfg_scale: 0.5,
  options: {},
});

const kling21 = buildPicsartI2vParams('kling_v21_pro', prompt, imageUrl);
assert.deepEqual(kling21, {
  prompt,
  aspect_ratio: '9:16',
  duration: '10',
  model_name: 'kling-v2-6',
  image: imageUrl,
  sound: 'off',
  mode: 'pro',
  cfg_scale: 0.5,
  options: {},
});

assert.throws(() => buildPicsartI2vParams('kling_v3', prompt, imageUrl), /KLING_V3_PRO_USES_EDANBOT/);
assert.equal(PICSART_I2V_MODELS.kling_v3.label, 'Kling v3 Pro 1080');

const klingOmni = buildPicsartI2vParams('kling_omni', prompt, imageUrl);
assert.deepEqual(klingOmni, {
  prompt,
  model_name: 'kling-v3-omni',
  aspect_ratio: '9:16',
  duration: '12',
  mode: 'std',
  multi_shot: false,
  shot_type: 'customize',
  image_list: [{ image_url: imageUrl }],
  sound: 'on',
  options: {
    drive: {
      name: 'storyboard-creation-kling-v3-omni-ai-playground.mp4',
      attributes: {
        model: 'kling-v3-omni',
        aiSDKPayload: JSON.stringify({
          prompt,
          aspectRatio: '9:16',
          duration: 12,
          resolution: '720p',
          generateAudio: true,
          referType: 'feature',
          keepOriginalSound: 'yes',
          multiShot: false,
          shotType: 'customize',
          imageUrls: [imageUrl],
        }),
        appId: 'com.picsart.ai-playground',
        appType: 'miniapp',
      },
      folder: { path: 'AI Playground' },
    },
  },
});
assert.equal(PICSART_I2V_MODELS.kling_omni.workflowPath, 'kling-omni-video');
assert.equal(PICSART_I2V_MODELS.kling_omni.pool, 'p100');
assert.equal(shouldExportPicsartI2v('kling_omni'), false);
const klingOmniLandscape = buildPicsartI2vParams('kling_omni', prompt, imageUrl, { ratio: '16:9' }) as any;
assert.equal(klingOmniLandscape.aspect_ratio, '16:9');
assert.equal(JSON.parse(klingOmniLandscape.options.drive.attributes.aiSDKPayload).aspectRatio, '16:9');
assert.equal(
  extractPicsartVideoUrl({
    status: 'COMPLETED',
    result: { url: 'https://gcdn.picsart.com/editing-temp/kling-omni.mp4' },
    usage: { credits: 48 },
  }),
  'https://gcdn.picsart.com/editing-temp/kling-omni.mp4',
);

const wan = buildPicsartI2vParams('wan_v2', prompt, imageUrl);
assert.deepEqual(wan, {
  media: [{ type: 'first_frame', url: imageUrl }],
  resolution: '720P',
  duration: 15,
  prompt_extend: true,
  prompt,
  options: {},
});

const wan3Portrait = buildPicsartI2vParams('wan_v3', prompt, imageUrl, { ratio: '9:16' });
assert.equal(PICSART_I2V_MODELS.wan_v3.settingsLabel, '30 detik · 480p source → 1080p');
assert.equal(PICSART_I2V_MODELS.wan_v3.label, 'Wan 3.0');
assert.doesNotMatch(JSON.stringify(wan3Portrait), /prime/i);
assert.deepEqual(wan3Portrait, {
  model: 'wan3.0-video',
  resolution: '720P',
  duration: 30,
  ratio: '9:16',
  audio: true,
  enable_thinking: true,
  watermark: false,
  media: [{ type: 'reference_image', url: imageUrl }],
  prompt,
  options: {
    drive: {
      name: 'storyboard-creation-wan-3-0-ai-playground.mp4',
      attributes: {
        model: 'wan-3.0-video',
        aiSDKPayload: JSON.stringify({
          prompt,
          duration: 30,
          resolution: '720P',
          aspectRatio: '9:16',
          generateAudio: true,
          enableThinking: true,
          watermark: false,
          imageUrls: [imageUrl],
        }),
        appId: 'com.picsart.ai-playground',
        appType: 'miniapp',
      },
      folder: { path: 'AI Playground' },
    },
  },
});

const wan3Landscape = buildPicsartI2vParams('wan_v3', prompt, imageUrl, { ratio: '16:9' });
assert.equal(wan3Landscape.ratio, '16:9');
assert.equal(wan3Landscape.resolution, '720P');

const wan3InputUrls = Array.from({ length: 6 }, (_, index) => `https://cdn.example.test/reference-${index + 1}.jpg`);
const wan3MultiImage = buildPicsartI2vParams('wan_v3', prompt, imageUrl, {
  ratio: '16:9',
  imageUrls: wan3InputUrls,
});
assert.deepEqual(
  wan3MultiImage.media,
  [{ type: 'reference_image', url: wan3InputUrls[0] }]
);
const wan3MultiDrive = (wan3MultiImage.options as {
  drive: { attributes: { aiSDKPayload: string } };
}).drive;
assert.deepEqual(JSON.parse(wan3MultiDrive.attributes.aiSDKPayload).imageUrls, [wan3InputUrls[0]]);

const pixverse = buildPicsartI2vParams('pixverse_v6', prompt, imageUrl);
assert.equal(pixverse.model, 'v6');
assert.equal(pixverse.prompt, prompt);
assert.equal(pixverse.quality, '720p');
assert.equal(pixverse.duration, 15);
assert.equal(pixverse.generate_audio_switch, true);
assert.equal(pixverse.image_url, imageUrl);
const pixverseDrive = (pixverse.options as { drive: { name: string; attributes: { model: string; aiSDKPayload: string; appId: string; appType: string }; folder: { path: string } } }).drive;
assert.equal(pixverseDrive.name, 'pixverse-v6-image-ai-playground.mp4');
assert.equal(pixverseDrive.attributes.model, 'pixverse-v6-image');
assert.equal(pixverseDrive.attributes.appId, 'com.picsart.ai-playground');
assert.equal(pixverseDrive.attributes.appType, 'miniapp');
assert.equal(pixverseDrive.folder.path, 'AI Playground');
assert.deepEqual(JSON.parse(pixverseDrive.attributes.aiSDKPayload), {
  prompt,
  quality: '720p',
  duration: 15,
  generateAudio: true,
  imageUrls: [imageUrl],
  outputMegapixels: 1.032192,
});
assert.equal(shouldExportPicsartI2v('pixverse_v6'), false);
assert.deepEqual(buildPicsartI2vParams('pixverse_v7_fusion', prompt, imageUrl, {
  imageUrls: [imageUrl],
  ratio: '9:16',
}), {
  params: {
    model: 'pixverse-v7-fusion',
    params: {
      prompt,
      quality: '480p',
      duration: 25,
      aspectRatio: '9:16',
      generateAudio: false,
      imageUrls: [imageUrl],
    },
  },
});
const portraitExport = getPicsartI2vExportSize('9:16');
const landscapeExport = getPicsartI2vExportSize('16:9');
assert.deepEqual(getPicsartExportSize('9:16', '4K'), { width: 2160, height: 3840 });
assert.deepEqual(getPicsartExportSize('16:9', '4K'), { width: 3840, height: 2160 });
assert.deepEqual(getPicsartExportSize('9:16', '1080p'), { width: 1080, height: 1920 });
assert.deepEqual(getPicsartExportSize('16:9', '1080p'), { width: 1920, height: 1080 });
assert.deepEqual(portraitExport, { width: 1080, height: 1920 });
assert.deepEqual(landscapeExport, { width: 1920, height: 1080 });
assert.equal(portraitExport.width * 16, portraitExport.height * 9, 'portrait export must remain exact 9:16');
assert.equal(landscapeExport.width * 9, landscapeExport.height * 16, 'landscape export must remain exact 16:9');
assert.match(botSource, /mode_pi2v_wan_v3/);
assert.match(botSource, /mode_pi2v_pixverse_v6/);
assert.match(botSource, /mode_pi2v_kling_omni/);
assert.match(botSource, /picsart_kling_omni: 3500/);
assert.match(botSource, /picsart_wan_v3: 4500/);
assert.match(botSource, /picsart_seedance_2_mini: 3500/);
assert.match(botSource, /picsart_seedance_2: 4000/);
assert.match(botSource, /gemini_omni: 2500/);
assert.match(botSource, /gemini_omni_12: 3500/);
assert.match(botSource, /mode_gomni12/);
assert.match(botSource, /mode_veo31/);
assert.match(botSource, /mode_minimax_h3/);
assert.match(botSource, /picsart_minimax_h3:\s*4000/);
assert.match(botSource, /mh3_mode_i2v/);
assert.match(botSource, /mh3_mode_start_end/);
assert.match(botSource, /mh3_mode_reference_video/);
assert.match(botSource, /mh3_ratio_916/);
assert.match(botSource, /mh3_ratio_169/);
assert.match(botSource, /mh3_res_1k/);
assert.doesNotMatch(botSource, /mh3_res_4k/);
assert.match(botSource, /Hasil: \*hingga 1K\*/);
assert.doesNotMatch(botSource, /hampir selesai menyiapkan video/);
assert.doesNotMatch(botSource, /MiniMax H3: menyiapkan hasil \$\{opts\.resolution\}/);
assert.match(botSource, /minimax_h3_wait_start_frame/);
assert.match(botSource, /minimax_h3_wait_end_frame/);
assert.match(botSource, /minimax_h3_wait_reference_video/);
assert.match(botSource, /minimax_h3_wait_prompt/);
assert.match(botSource, /picsart_veo31_4k:\s*2500/);
assert.match(botSource, /Veo 3\.1 Lite 720p/);
assert.match(botSource, /v31_ratio_916/);
assert.match(botSource, /v31_ratio_169/);
assert.match(botSource, /gemini_omni_12_4k:\s*4000/);
assert.match(botSource, /go12_res_1080/);
assert.match(botSource, /go12_res_4k/);
assert.match(botSource, /gomniResolution/);
assert.match(botSource, /GEMINI_OMNI_12_MAX_IMAGES/);
assert.doesNotMatch(botSource, /menyiapkan video akhir \$\{opts\.exportResolution\}/);
assert.match(botSource, /Wan 3\.0 T2V • 30 detik • 1080p/);
assert.match(botSource, /Seedance 2\.0 Mini 1080p/);
assert.match(botSource, /Seedance 2 Mini Video Edit 480p/);
assert.match(botSource, /mode_seedance_mini_edit/);
assert.match(botSource, /seedance_edit_ratio_916/);
assert.match(botSource, /seedance_edit_ratio_169/);
assert.match(botSource, /seedance_edit_skip_image/);
assert.match(botSource, /picsart_seedance_2_mini_edit: 3500/);
assert.match(botSource, /Seedance 2 Fast Video Edit 480p/);
assert.match(botSource, /mode_seedance_fast_edit/);
assert.match(botSource, /seedance_fast_edit_wait_ratio/);
assert.match(botSource, /seedance_fast_edit_wait_video/);
assert.match(botSource, /seedance_fast_edit_wait_image/);
assert.match(botSource, /seedance_fast_edit_wait_prompt/);
assert.match(botSource, /seedance_fast_edit_ratio_916/);
assert.match(botSource, /seedance_fast_edit_ratio_169/);
assert.match(botSource, /seedance_fast_edit_skip_image/);
assert.match(botSource, /picsart_seedance_2_fast_edit: 4000/);
assert.match(botSource, /Seedance 2 Video Edit 480p/);
assert.match(botSource, /mode_seedance_2_edit/);
assert.match(botSource, /seedance_2_edit_wait_ratio/);
assert.match(botSource, /seedance_2_edit_wait_video/);
assert.match(botSource, /seedance_2_edit_wait_image/);
assert.match(botSource, /seedance_2_edit_wait_prompt/);
assert.match(botSource, /seedance_2_edit_ratio_916/);
assert.match(botSource, /seedance_2_edit_ratio_169/);
assert.match(botSource, /seedance_2_edit_skip_image/);
assert.match(botSource, /picsart_seedance_2_video_edit: 4500/);
assert.match(botSource, /Seedance 2\.0 Fast 1080p/);
assert.match(botSource, /Seedance 2\.0 1080p/);
assert.match(botSource, /picsart_ratio_916/);
assert.match(botSource, /picsart_ratio_169/);
assert.match(botSource, /supportsMultiplePicsartI2vImages/);
const multipleI2vImagesHelper = botSource.match(
  /function supportsMultiplePicsartI2vImages\(model\?: picsart\.PicsartI2vModelKey\): boolean \{([\s\S]*?)\n\}/
)?.[1] ?? '';
assert.doesNotMatch(multipleI2vImagesHelper, /wan_v3/, 'regular Wan 3.0 remains text-to-video only');
assert.match(multipleI2vImagesHelper, /happywan/);
assert.match(botSource, /model === 'happywan' \? picsart\.HAPPYWAN_MAX_IMAGES/);
assert.match(botSource, /imageUrls\.length > picsart\.HAPPYWAN_MAX_IMAGES/);
assert.match(botSource, /happywan_ratio_adaptive/);
assert.match(botSource, /happywan_ratio_21_9/);
assert.match(botSource, /picsart_i2v_add_photo/);
assert.match(botSource, /PICSART_I2V_MAX_IMAGES/);
assert.match(botSource, /mode_oneover_seedance25[\s\S]*oneover_wait_image/);
assert.doesNotMatch(botSource, /Markup\.button\.callback\('720p', 'seedance25_res_720'\)/);
assert.match(botSource, /seedance_2_mini[\s\S]*picsart_i2v_wait_ratio/);
assert.match(botSource, /seedance_2_fast[\s\S]*picsart_i2v_wait_ratio/);
assert.match(botSource, /seedance_2[\s\S]*picsart_i2v_wait_ratio/);
const picsartSource = readFileSync(new URL('../src/picsart.ts', import.meta.url), 'utf8');
assert.match(picsartSource, /const decodoPrimaryPort = process\.env\.DECODO_PROXY_PORT \|\| '10003'/);
assert.match(picsartSource, /decodoPorts\.map\(createDecodoProxyAgent\)/);
assert.match(picsartSource, /\[picsart:proxy\] Decodo ISP active host=\$\{decodoPrimaryAgent\.proxy\.hostname\}/);
assert.match(picsartSource, /agent: decodoPrimaryAgent/);
assert.match(picsartSource, /PICSART_PROXY_MODE \?\? 'auto'/);
assert.match(picsartSource, /SEEDANCE_MAX_REF_IMAGES = 30/);
assert.match(picsartSource, /type: 'video_url'[\s\S]*role: 'reference_video'/);
assert.match(picsartSource, /video\?: \{ buffer: Buffer/);
assert.doesNotMatch(picsartSource, /submitPicsartI2vExport/);
assert.doesNotMatch(picsartSource, /pollPicsartI2vExportResult/);
assert.doesNotMatch(picsartSource, /onStatus\?\.\('export'\)/);
assert.match(picsartSource, /gw-v2\/workflows\/minimax\/h3-max\/image-to-video\/submit/);
assert.match(picsartSource, /gw-v2\/workflows\/minimax\/h3-max\/reference-to-video\/submit/);
assert.match(picsartSource, /model === 'kling_omni'/);
assert.match(picsartSource, /storyboard-creation-kling-v3-omni-ai-playground/);
assert.match(picsartSource, /reference_image_urls: \[input\.imageUrl\]/);
assert.match(picsartSource, /reference_video_urls: \[input\.videoUrl\]/);
assert.match(picsartSource, /gw-v2\/workflows\/veo-t2v\/submit/);
assert.match(picsartSource, /seedance-2\.0-mini-video-edit/);
assert.match(picsartSource, /seedance-2\.0-fast-video-edit/);
assert.match(picsartSource, /generateSeedanceFastVideoEdit/);
assert.match(picsartSource, /seedance-2\.0-video-edit/);
assert.match(picsartSource, /generateSeedance2VideoEdit/);
assert.match(picsartSource, /\/gw-v2\/workflows\/\$\{cfg\.workflowPath\}/);
assert.match(picsartSource, /x-sub-package-id': 'subscription_pro_monthly'/);
assert.match(picsartSource, /x-app-authorization/);

assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { video_url: 'https://video.example.test/a.mp4' } }),
  'https://video.example.test/a.mp4'
);
assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { videoUrl: 'https://video.example.test/b.mp4' } }),
  'https://video.example.test/b.mp4'
);
assert.equal(
  extractPicsartVideoUrl({ status: 'COMPLETED', result: { urls: ['https://video.example.test/c.mp4'] } }),
  'https://video.example.test/c.mp4'
);
assert.equal(extractPicsartVideoUrl({ status: 'COMPLETED', result: {} }), null);

assert.equal(isPicsartPostSubmitAuthFailure(new Error('PICSART_AUTH_DEAD status 401')), true);
assert.equal(isPicsartPostSubmitAuthFailure(new Error('PICSART_REFRESH_DEAD status 403')), true);
assert.equal(isPicsartPostSubmitAuthFailure(new Error('PICSART_SUBMIT_FAILED status 422')), false);

console.log('Picsart I2V HAR contract tests passed.');