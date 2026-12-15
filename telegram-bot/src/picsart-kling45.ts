export const KLING45_MODEL = 'kling-v4-5-preview';
export const KLING45_DURATION_SECONDS = 25;
export const KLING45_RESOLUTION = '480p';

export type Kling45Mode = 'i2v' | 't2v';
export type Kling45Params = {
  prompt: string;
  aspectRatio: '9:16' | '16:9';
  duration: number;
  resolution: string;
  startFrame?: string;
};

export function buildKling45Params(input: {
  mode: Kling45Mode;
  prompt: string;
  ratio: '9:16' | '16:9';
  imageUrl?: string;
}): Kling45Params {
  const prompt = input.prompt.trim();
  if (!prompt || prompt.length > 52_000 || !['9:16', '16:9'].includes(input.ratio)) {
    throw Error('PICSART_KLING45_INVALID_INPUT');
  }

  if (input.mode === 'i2v') {
    try {
      const url = new URL(input.imageUrl ?? '');
      if (url.protocol !== 'https:' || url.username || url.password) throw Error();
    } catch {
      throw Error('PICSART_KLING45_IMAGE_REQUIRED');
    }
  } else if (input.mode !== 't2v' || input.imageUrl) {
    throw Error('PICSART_KLING45_UNEXPECTED_IMAGE');
  }

  return {
    prompt,
    aspectRatio: input.ratio,
    duration: KLING45_DURATION_SECONDS,
    resolution: KLING45_RESOLUTION,
    ...(input.mode === 'i2v' ? { startFrame: input.imageUrl } : {}),
  };
}

export function buildKling45ModelV1OptionsRequest(params: Kling45Params): Record<string, unknown> {
  return { params: { model: KLING45_MODEL, params } };
}

export function buildKling45ModelV1SubmitRequest(
  params: Kling45Params,
  outputName: string,
): Record<string, unknown> {
  const prompt = params.prompt;
  const { prompt: _prompt, ...metadataParams } = params;
  return {
    params: {
      model: KLING45_MODEL,
      params,
      options: {
        inputs_transformation: { downscale_oversized_images: true },
        drive: {
          name: outputName,
          attributes: {
            model: KLING45_MODEL,
            aiSDKPayload: JSON.stringify(metadataParams),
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
  };
}
