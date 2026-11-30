import { buildKling4Params, KLING4_MODEL, type Kling4Duration } from './picsart-kling4';

export const KLING4_OMNI_MODEL = KLING4_MODEL;

export function buildKling4OmniParams(input: {
  prompt: string;
  ratio: '9:16' | '16:9';
  imageUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  referType?: 'feature' | 'base';
  duration?: Kling4Duration;
  outputName?: string;
}): Record<string, unknown> {
  return buildKling4Params({
    ...input, mode: 'i2v',
    outputName: input.outputName || 'kling-4-omni-ai-playground.mp4',
  });
}
