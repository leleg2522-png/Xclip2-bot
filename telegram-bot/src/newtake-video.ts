import { randomUUID } from 'node:crypto';
export const NEWTAKE_LABEL = 'Seedance 2.5 Flash';
export const NEWTAKE_PRICE = 20_000;
export const NEWTAKE_MAX_POWER = 390;
export type NewtakeRatio = '16:9' | '9:16' | '1:1';
export interface NewtakeImage { bytes: string; width: number; height: number }
export interface NewtakeVideoInput { prompt: string; ratio: NewtakeRatio; images: NewtakeImage[] }
export interface NewtakeAsset { url: string; id: string; width: number; height: number }
export function newtakePrice(raw = String(NEWTAKE_PRICE)): number | null {
  const value = Number(raw);
  return /^\d+$/.test(raw ?? '') && Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : null;
}
export function validateNewtakeVideo(input: NewtakeVideoInput) {
  if (!input || typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 30_000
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
  if (assets.length !== input.images.length || assets.some(a => !a.id || !a.url)) throw Error('NEWTAKE_ASSETS_INCOMPLETE');
  return {
    provider: 'star-video2.5', model: 'star-video2.5-flash', taskType: 'video', requestId, metadata: {},
    params: {
      prompt: input.prompt.trim(), model: 'star-video2.5-flash', modeType: assets.length ? 'mixed2video' : 'text2video',
      count: 1, ratio: input.ratio, resolution: '480p', duration: 30, enableSound: 'on',
      enablePortraitCheck: 1, search_enabled: 1, autoCompliance: 1, infiniteSwitch: 0,
      textList: [], imageList: [], imageLabelList: [], videoList: [], audioList: [],
      imageListV2: assets.map(a => ({ url: a.url, actualUrl: a.url, assetId: `asset://${a.id}`, width: a.width, height: a.height })),
      mixedList: assets.map(a => ({ url: `asset://${a.id}`, type: 'image', actualUrl: a.url })),
    },
  };
}
