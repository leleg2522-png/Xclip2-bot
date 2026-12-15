export const PIXVERSE_V7_FUSION = {
  modelId: 'pixverse-v7-fusion',
  durationSeconds: 25,
  resolution: '480p',
  maxImages: 30,
} as const;

export type PixverseFusionHttp = {
  post(url: string, body: unknown, config?: Record<string, unknown>): Promise<{ status: number; data: any }>;
  get(url: string, config?: Record<string, unknown>): Promise<{ status: number; data: any }>;
};

export function buildPixverseV7FusionRequest(
  prompt: string,
  imageUrls: string[],
  aspectRatio: string = 'auto',
): Record<string, unknown> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt || cleanPrompt.length > 5000) throw new Error('PICSART_PIXVERSE_V7_FUSION_INVALID_PROMPT');
  if (!Array.isArray(imageUrls) || imageUrls.length < 1 || imageUrls.length > PIXVERSE_V7_FUSION.maxImages
    || imageUrls.some(url => typeof url !== 'string' || !/^https?:\/\//i.test(url))) {
    throw new Error('PICSART_PIXVERSE_V7_FUSION_INVALID_IMAGES');
  }
  if (!['auto', '16:9', '4:3', '1:1', '3:4', '9:16', '2:3', '3:2', '21:9'].includes(aspectRatio)) {
    throw new Error('PICSART_PIXVERSE_V7_FUSION_INVALID_RATIO');
  }
  return {
    params: {
      model: PIXVERSE_V7_FUSION.modelId,
      params: {
        prompt: cleanPrompt,
        quality: PIXVERSE_V7_FUSION.resolution,
        duration: PIXVERSE_V7_FUSION.durationSeconds,
        aspectRatio,
        generateAudio: false,
        imageUrls,
      },
    },
  };
}

function safeProviderCode(data: any): string {
  const candidate = data?.response?.error?.code ?? data?.error?.code ?? data?.code;
  return typeof candidate === 'string' && /^[A-Z0-9_-]{1,64}$/i.test(candidate)
    ? candidate.toUpperCase()
    : 'UNKNOWN';
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function executePixverseV7Fusion(input: {
  apiKey: string;
  prompt: string;
  imageUrls: string[];
  aspectRatio?: string;
  http: PixverseFusionHttp;
  pollIntervalMs?: number;
  maxPolls?: number;
  onSubmitted?: () => void;
  onPoll?: (elapsedSeconds: number) => void;
}): Promise<{ url: string; credits?: number }> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) throw new Error('PICSART_API_PLATFORM_KEY_MISSING');

  const request = buildPixverseV7FusionRequest(input.prompt, input.imageUrls, input.aspectRatio);
  let submitted: { status: number; data: any };
  try {
    submitted = await input.http.post(
      'https://api.picsart.com/workflows/v1/models/submit',
      request,
      {
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        timeout: 60_000,
        validateStatus: () => true,
      },
    );
  } catch {
    // Never replay a submit whose acceptance is ambiguous.
    throw new Error('PICSART_PIXVERSE_V7_FUSION_SUBMIT_UNCERTAIN');
  }
  if (submitted.status < 200 || submitted.status >= 300) {
    throw new Error(`PICSART_PIXVERSE_V7_FUSION_SUBMIT_HTTP_${submitted.status}`);
  }
  const taskId = submitted.data?.response?.id;
  if (typeof taskId !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(taskId)) {
    throw new Error('PICSART_PIXVERSE_V7_FUSION_SUBMIT_UNCERTAIN');
  }

  input.onSubmitted?.();
  const maxPolls = input.maxPolls ?? 360;
  const pollIntervalMs = input.pollIntervalMs ?? 5000;
  const startedAt = Date.now();
  for (let attempt = 0; attempt < maxPolls; attempt++) {
    let polled: { status: number; data: any };
    try {
      polled = await input.http.get(
        `https://api.picsart.com/workflows/v1/models/${encodeURIComponent(taskId)}/result`,
        {
          headers: { authorization: `Bearer ${apiKey}` },
          timeout: 60_000,
          validateStatus: () => true,
        },
      );
    } catch {
      if (attempt === maxPolls - 1) throw new Error('PICSART_PIXVERSE_V7_FUSION_POLL_FAILED');
      await wait(pollIntervalMs);
      continue;
    }

    if (polled.status === 429 || polled.status >= 500) {
      if (attempt === maxPolls - 1) throw new Error(`PICSART_PIXVERSE_V7_FUSION_POLL_HTTP_${polled.status}`);
      await wait(pollIntervalMs);
      continue;
    }
    if (polled.status < 200 || polled.status >= 300) {
      throw new Error(`PICSART_PIXVERSE_V7_FUSION_POLL_HTTP_${polled.status}`);
    }

    const response = polled.data?.response;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'FAILED') {
      throw new Error(`PICSART_PIXVERSE_V7_FUSION_FAILED_${safeProviderCode(response)}`);
    }
    if (status === 'COMPLETED') {
      const url = response?.result?.url;
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
        throw new Error('PICSART_PIXVERSE_V7_FUSION_RESULT_MISSING');
      }
      const charged = response?.usage?.credits ?? polled.data?.usage?.credits;
      return {
        url,
        ...(typeof charged === 'number' && Number.isFinite(charged) ? { credits: charged } : {}),
      };
    }
    input.onPoll?.(Math.round((Date.now() - startedAt) / 1000));
    if (attempt < maxPolls - 1) await wait(pollIntervalMs);
  }
  throw new Error('PICSART_PIXVERSE_V7_FUSION_TIMEOUT');
}
