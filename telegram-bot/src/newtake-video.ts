import { randomUUID } from 'node:crypto';
export const NEWTAKE_LABEL = 'Seedance 2.5 Flash';
export const NEWTAKE_PRICE = 20_000;
export const NEWTAKE_MAX_POWER = 390;
export const NEWTAKE_MODELS = {
  flash: { label: NEWTAKE_LABEL, price: NEWTAKE_PRICE, maxPower: NEWTAKE_MAX_POWER,
    provider: 'star-video2.5', model: 'star-video2.5-flash', resolution: '480p', maxPrompt: 30_000, audio: true, duration: 30 },
  magi: { label: 'MAGI-2', price: 15_000, maxPower: 360,
    provider: 'SandAI', model: 'magi-2', resolution: '1080p', maxPrompt: 15_000, audio: false, duration: 15 },
  standard: { label: 'Seedance 2.5 Biasa', price: 23_000, maxPower: 600,
    provider: 'star-video2.5', model: 'star-video2.5', resolution: '480p', maxPrompt: 30_000, audio: true, duration: 30 },
} as const;
export type NewtakeModel = keyof typeof NEWTAKE_MODELS;
export function newtakeModel(model: unknown = 'flash') {
  // Old encrypted orders have no model field and MUST remain Flash on recovery.
  if (model !== 'flash' && model !== 'magi' && model !== 'standard') throw Error('NEWTAKE_INVALID_MODEL');
  return NEWTAKE_MODELS[model];
}
export type NewtakeRatio = '16:9' | '9:16' | '1:1';
export interface NewtakeImage { bytes: string; width: number; height: number }
export interface NewtakeVideoInput { model?: NewtakeModel; duration?: 15 | 30; prompt: string; ratio: NewtakeRatio; images: NewtakeImage[] }
export interface NewtakeAsset { url: string; id: string; width: number; height: number }
export function newtakePrice(raw = String(NEWTAKE_PRICE)): number | null {
  const value = Number(raw);
  return /^\d+$/.test(raw ?? '') && Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : null;
}
export function validateNewtakeVideo(input: NewtakeVideoInput) {
  const config = newtakeModel(input?.model);
  if (!input || typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > config.maxPrompt
    || (input.duration !== undefined && input.duration !== config.duration && !(input.model === 'magi' && input.duration === 30))
    || !['16:9', '9:16', '1:1'].includes(input.ratio) || !Array.isArray(input.images) || input.images.length > 10) {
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
  if (assets.length !== input.images.length || assets.some(a => !a.id || !a.url)) throw Error('NEWTAKE_ASSETS_INCOMPLETE');
  return {
    provider: config.provider, model: config.model, taskType: 'video', requestId, metadata: {},
    params: {
      prompt: input.prompt.trim(), model: config.model, modeType: assets.length ? 'mixed2video' : 'text2video',
      count: 1, ratio: input.ratio, resolution: config.resolution, duration: input.duration ?? config.duration,
      ...(input.model === 'magi' ? {} : {
        enableSound: 'on', search_enabled: 1, autoCompliance: 1,
        ...(input.model === 'standard' ? {} : { enablePortraitCheck: 1, infiniteSwitch: 0 }),
      }),
      textList: [], imageList: [], imageLabelList: [], videoList: [], audioList: [],
      imageListV2: assets.map(a => ({ url: a.url, actualUrl: a.url, assetId: `asset://${a.id}`, width: a.width, height: a.height })),
      mixedList: assets.map(a => ({ url: `asset://${a.id}`, type: 'image', actualUrl: a.url })),
    },
  };
}
