import { randomUUID } from 'node:crypto';
export const NEWTAKE_LABEL = 'Seedance 2.5 Flash';
export const NEWTAKE_PRICE = 20_000;
export const NEWTAKE_MAX_POWER = 390;
export const NEWTAKE_MODELS = {
  flash: { label: NEWTAKE_LABEL, price: NEWTAKE_PRICE, maxPower: NEWTAKE_MAX_POWER,
    provider: 'star-video2.5', model: 'star-video2.5-flash', resolution: '480p', maxPrompt: 30_000, audio: true, duration: 30 },
  magi: { label: 'MAGI-2', price: 4_000, maxPower: 360,
    provider: 'SandAI', model: 'magi-2', resolution: '1080p', maxPrompt: 15_000, audio: false, duration: 15 },
  happywan: { label: 'HappyWAN 45s P2', price: 12_000, maxPower: 405,
    provider: 'HappyWan', model: 'happywan', resolution: '480p', maxPrompt: 20_000,
    audio: true, duration: 45, maxImages: 10, maxImageBytes: 10 * 1024 * 1024,
    aspectRatios: ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'] as const },
  wan3: { label: 'Wan 3.0', price: 4_500, maxPower: 2_100,
    provider: 'Wan', model: 'wanx3.0', resolution: '480P', maxPrompt: 15_000,
    audio: false, duration: 30, maxImages: 0, aspectRatios: ['9:16', '16:9'] as const },
  standard: { label: 'Seedance 2.5 Biasa', price: 23_000, maxPower: 600,
    provider: 'star-video2.5', model: 'star-video2.5', resolution: '480p', maxPrompt: 30_000, audio: true, duration: 30 },
  p3_i2v: { label: 'Seedance 2.5 P3 I2V', price: 20_000, maxPower: 600,
    provider: 'star-video2.5', model: 'star-video2.5', resolution: '480p', maxPrompt: 5_000,
    audio: true, duration: 30, maxImages: 10, aspectRatios: ['16:9', '9:16'] as const },
  kling21_p2: { label: 'Kling 2.1 P2', price: 1_500, maxPower: 50,
    provider: 'Kling', model: 'kling-v2-5-turbo-pro', resolution: '1080p', quality: 'high',
    maxPrompt: 30_000, audio: false, duration: 10, maxImages: 1 },
} as const;
export type NewtakeModel = keyof typeof NEWTAKE_MODELS;
export function newtakeModel(model: 'happywan'): typeof NEWTAKE_MODELS.happywan;
export function newtakeModel(model: 'wan3'): typeof NEWTAKE_MODELS.wan3;
export function newtakeModel(model: 'kling21_p2'): typeof NEWTAKE_MODELS.kling21_p2;
export function newtakeModel(model?: unknown): (typeof NEWTAKE_MODELS)[NewtakeModel];
export function newtakeModel(model: unknown = 'flash') {
  // Old encrypted orders have no model field and MUST remain Flash on recovery.
  if (model !== 'flash' && model !== 'magi' && model !== 'standard' && model !== 'happywan'
    && model !== 'wan3' && model !== 'p3_i2v' && model !== 'kling21_p2') {
    throw Error('NEWTAKE_INVALID_MODEL');
  }
  return NEWTAKE_MODELS[model];
}
export type NewtakeRatio = '16:9' | '9:16' | '1:1' | '4:3' | '3:4' | '21:9' | 'auto';
export interface NewtakeImage { bytes: string; width: number; height: number }
export interface NewtakeVideoInput { model?: NewtakeModel; duration?: 10 | 15 | 30 | 45; prompt: string; ratio: NewtakeRatio; images: NewtakeImage[] }
export interface NewtakeAsset { url: string; id?: string; width: number; height: number }
export function newtakePrice(raw = String(NEWTAKE_PRICE)): number | null {
  const value = Number(raw);
  return /^\d+$/.test(raw ?? '') && Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : null;
}
export function validateNewtakeVideo(input: NewtakeVideoInput) {
  const config = newtakeModel(input?.model);
  const allowedRatios = input?.model === 'happywan'
    ? NEWTAKE_MODELS.happywan.aspectRatios
    : input?.model === 'wan3'
      ? NEWTAKE_MODELS.wan3.aspectRatios
      : input?.model === 'p3_i2v'
        ? NEWTAKE_MODELS.p3_i2v.aspectRatios
        : input?.model === 'kling21_p2'
          ? ['auto']
          : ['16:9', '9:16', '1:1'];
  if (!input || typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > config.maxPrompt
    || (input.duration !== undefined && input.duration !== config.duration && !(input.model === 'magi' && input.duration === 30))
    || !(allowedRatios as readonly string[]).includes(input.ratio)
    || !Array.isArray(input.images)
    || input.images.length > (input.model === 'happywan' ? NEWTAKE_MODELS.happywan.maxImages
      : input.model === 'p3_i2v' ? NEWTAKE_MODELS.p3_i2v.maxImages
        : input.model === 'kling21_p2' ? NEWTAKE_MODELS.kling21_p2.maxImages
          : input.model === 'wan3' ? 0 : 10)
    || (input.model === 'kling21_p2' && input.images.length !== 1)
    || (input.model === 'p3_i2v' && input.images.length < 1)) {
    throw Error('NEWTAKE_INVALID_VIDEO');
  }
  for (const image of input.images) {
    if (!image || typeof image.bytes !== 'string' || !image.bytes
      || image.bytes.length > 2_800_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image.bytes)
      || !Number.isInteger(image.width) || image.width < 1 || image.width > 2048
      || !Number.isInteger(image.height) || image.height < 1 || image.height > 2048) throw Error('NEWTAKE_INVALID_IMAGE');
  }
}
export function newtakeProposal(input: NewtakeVideoInput, assets: NewtakeAsset[], requestId: string = randomUUID()) {
  validateNewtakeVideo(input);
  const config = newtakeModel(input.model);
  const singleImageKling = input.model === 'kling21_p2';
  if (assets.length !== input.images.length
    || assets.some(a => !a.url || (!singleImageKling && !a.id))) throw Error('NEWTAKE_ASSETS_INCOMPLETE');
  return {
    provider: config.provider, model: config.model, taskType: 'video', requestId, metadata: {},
    params: {
      prompt: input.prompt.trim(), model: config.model,
      modeType: singleImageKling ? 'singleImage2video' : assets.length ? 'mixed2video' : 'text2video',
      count: 1, ratio: input.ratio,
      ...(singleImageKling
        ? { quality: NEWTAKE_MODELS.kling21_p2.quality }
        : { resolution: config.resolution }),
      duration: input.duration ?? config.duration,
      ...(singleImageKling ? { infiniteSwitch: 0 } : input.model === 'magi' ? {} : input.model === 'happywan' ? {
        enableSound: 'on',
      } : input.model === 'wan3' ? {
        enableSound: 'off', extendPrompt: 1,
      } : {
        enableSound: 'on', search_enabled: 1, autoCompliance: 1,
         ...(input.model === 'standard' || input.model === 'p3_i2v'
           ? {} : { enablePortraitCheck: 1, infiniteSwitch: 0 }),
      }),
      textList: [],
      imageList: singleImageKling ? assets.map(a => a.url) : [],
      imageLabelList: singleImageKling ? assets.map(() => requestId) : [],
      videoList: [], audioList: [],
      imageListV2: assets.map(a => singleImageKling
        ? { url: a.url, width: a.width, height: a.height }
        : { url: a.url, actualUrl: a.url, assetId: `asset://${a.id}`, width: a.width, height: a.height }),
      mixedList: singleImageKling ? [] : assets.map(a => ({ url: `asset://${a.id}`, type: 'image', actualUrl: a.url })),
    },
  };
}
