import { MageSeedance25 } from './mage-seedance25';
import { mageUrl } from './mage-seedance25';

export const MAGE_SEEDANCE26_FLASH_MODEL_ID = 'seedance-2.6-flash';
export const MAGE_SEEDANCE26_FLASH_PRICE = 10_000;
export const MAGE_SEEDANCE26_FLASH_DURATION = '30';
export const MAGE_SEEDANCE26_FLASH_RESOLUTION = '720p';
export const MAGE_SEEDANCE26_FLASH_MAX_IMAGES = 10;
export const MAGE_SEEDANCE26_FLASH_MAX_PROMPT_CHARS = 20_000;
export const MAGE_SEEDANCE26_FLASH_RATIOS = ['16:9', '9:16', '1:1'] as const;
export type MageSeedance26FlashRatio = typeof MAGE_SEEDANCE26_FLASH_RATIOS[number];

export type MageSeedance26FlashConfig = {
  model_id: typeof MAGE_SEEDANCE26_FLASH_MODEL_ID;
  prompt: string;
  duration: typeof MAGE_SEEDANCE26_FLASH_DURATION;
  resolution: typeof MAGE_SEEDANCE26_FLASH_RESOLUTION;
  aspect_ratio?: MageSeedance26FlashRatio;
  image?: string;
  additional_images?: string[];
};

export function mageSeedance26FlashConfig(
  prompt: string,
  ratio?: MageSeedance26FlashRatio,
  images: string[] = [],
): MageSeedance26FlashConfig {
  const cleanPrompt = prompt.replace(/\r\n?/g, '\n').trim();
  if (!cleanPrompt || cleanPrompt.length > MAGE_SEEDANCE26_FLASH_MAX_PROMPT_CHARS
    || (ratio !== undefined && !(MAGE_SEEDANCE26_FLASH_RATIOS as readonly string[]).includes(ratio))
    || images.length > MAGE_SEEDANCE26_FLASH_MAX_IMAGES
    || new Set(images).size !== images.length) {
    throw Error('MAGE_SEEDANCE26_FLASH_INPUT_INVALID');
  }
  const validImages = images.map(image => mageUrl(image));
  return {
    model_id: MAGE_SEEDANCE26_FLASH_MODEL_ID,
    prompt: cleanPrompt,
    duration: MAGE_SEEDANCE26_FLASH_DURATION,
    resolution: MAGE_SEEDANCE26_FLASH_RESOLUTION,
    ...(ratio ? { aspect_ratio: ratio } : {}),
    ...(validImages.length ? {
      image: validImages[0],
      ...(validImages.length > 1 ? { additional_images: validImages.slice(1) } : {}),
    } : {}),
  };
}

export class MageSeedance26FlashClient extends MageSeedance25 {
  quoteSeedance26Flash(config: MageSeedance26FlashConfig) {
    return this.quoteArchitecture('seedance', config, Number.MAX_SAFE_INTEGER);
  }

  submitSeedance26Flash(config: MageSeedance26FlashConfig, idempotencyKey: string) {
    return this.submitArchitecture('seedance', config, idempotencyKey);
  }
}
