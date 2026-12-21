import { MageSeedance25, mageUrl } from './mage-seedance25';

export const MAGE_PIXVERSE7_ARCHITECTURE = 'pixverse_video';
export const MAGE_PIXVERSE7_MODEL = 'pixverse-7.0';
export const MAGE_PIXVERSE7_PRICE = 12_000;
export const MAGE_PIXVERSE7_DURATION = 60;
export const MAGE_PIXVERSE7_RESOLUTION = '480p';
export const MAGE_PIXVERSE7_MAX_PROMPT_CHARS = 20_000;
export const MAGE_PIXVERSE7_RATIOS = ['21:9', '16:9', '3:2', '4:3', '1:1', '3:4', '2:3', '9:16'] as const;
export type MagePixverse7Ratio = typeof MAGE_PIXVERSE7_RATIOS[number];

export type MagePixverse7Config = {
  model_id: typeof MAGE_PIXVERSE7_MODEL;
  prompt: string;
  aspect_ratio: MagePixverse7Ratio;
  resolution: typeof MAGE_PIXVERSE7_RESOLUTION;
  duration: '60';
  first_image?: string;
};

export function magePixverse7Config(prompt: string, ratio: MagePixverse7Ratio, firstImage?: string): MagePixverse7Config {
  const cleanPrompt = prompt.replace(/\r\n?/g, '\n').trim();
  if (!cleanPrompt || cleanPrompt.length > MAGE_PIXVERSE7_MAX_PROMPT_CHARS
    || !(MAGE_PIXVERSE7_RATIOS as readonly string[]).includes(ratio)) {
    throw Error('MAGE_PIXVERSE7_INPUT_INVALID');
  }
  return {
    model_id: MAGE_PIXVERSE7_MODEL,
    prompt: cleanPrompt,
    aspect_ratio: ratio,
    resolution: MAGE_PIXVERSE7_RESOLUTION,
    duration: '60',
    ...(firstImage ? { first_image: mageUrl(firstImage) } : {}),
  };
}

export class MagePixverse7Client extends MageSeedance25 {
  quotePixverse7(config: MagePixverse7Config) {
    return this.quoteArchitecture(MAGE_PIXVERSE7_ARCHITECTURE, config, Number.MAX_SAFE_INTEGER);
  }
  submitPixverse7(config: MagePixverse7Config, idempotencyKey: string) {
    return this.submitArchitecture(MAGE_PIXVERSE7_ARCHITECTURE, config, idempotencyKey);
  }
}
