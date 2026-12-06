export const API_FINDER_VIDEO_BASE_URL = 'https://api-finder.com/v1';
export const API_FINDER_SEEDANCE25_FLAT_MODEL = 'seedance-2.5-deal2-YH';
export const API_FINDER_SEEDANCE25_SECONDS = 30;
export const API_FINDER_SEEDANCE25_POLL_INTERVAL_MS = 5_000;
export const API_FINDER_SEEDANCE25_MAX_POLL_ATTEMPTS = 360;
export const API_FINDER_SEEDANCE25_MAX_IMAGES = 10;
export const API_FINDER_SEEDANCE25_MAX_AUDIOS = 10;
export const API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS = 5_000;
const MAX_VIDEO_DOWNLOAD_BYTES = 250 * 1024 * 1024;

export type ApiFinderSeedance25Ratio = '16:9' | '9:16';
export type ApiFinderSeedance25Input = {
  prompt: string;
  ratio: ApiFinderSeedance25Ratio;
  imageUrls: string[];
  audioUrls: string[];
  // Explicitly reject this field so this route cannot accidentally become R2V.
  videoUrls?: string[];
  videos?: string[];
};
export type ApiFinderSeedance25Request = {
  model: typeof API_FINDER_SEEDANCE25_FLAT_MODEL;
  prompt: string;
  seconds: typeof API_FINDER_SEEDANCE25_SECONDS;
  resolution: '480p';
  ratio: ApiFinderSeedance25Ratio;
  images?: string[];
  audios?: string[];
};
export type ApiFinderSeedance25Status = 'queued' | 'in_progress' | 'completed' | 'failed';
export type ApiFinderSeedance25Options = {
  apiKey: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPollAttempts?: number;
  onSubmitted?: (taskId: string) => void;
  onPoll?: (status: ApiFinderSeedance25Status, progress?: number) => void;
};

function assertPublicHttpsUrl(value: string): void {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || value.length > 4096) {
      throw new Error();
    }
  } catch {
    throw new Error('API_FINDER_INVALID_REFERENCE_URL');
  }
}

export function buildApiFinderSeedance25Request(input: ApiFinderSeedance25Input): ApiFinderSeedance25Request {
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  const images = input.imageUrls;
  const audios = input.audioUrls;
  if (!prompt) throw new Error('API_FINDER_INVALID_SEEDANCE25_REQUEST');
  if ([...prompt].length > API_FINDER_SEEDANCE25_MAX_PROMPT_CHARS) {
    throw new Error('API_FINDER_PROMPT_TOO_LONG');
  }
  if (!['16:9', '9:16'].includes(input.ratio)
    || !Array.isArray(images) || images.length > API_FINDER_SEEDANCE25_MAX_IMAGES
    || !Array.isArray(audios) || audios.length > API_FINDER_SEEDANCE25_MAX_AUDIOS
    || (input.videoUrls?.length ?? 0) > 0
    || (input.videos?.length ?? 0) > 0
    || images.length + audios.length < 1) {
    throw new Error('API_FINDER_INVALID_SEEDANCE25_REQUEST');
  }
  for (const url of [...images, ...audios]) assertPublicHttpsUrl(url);
  return {
    model: API_FINDER_SEEDANCE25_FLAT_MODEL,
    prompt,
    seconds: API_FINDER_SEEDANCE25_SECONDS,
    resolution: '480p',
    ratio: input.ratio,
    ...(images.length ? { images: [...images] } : {}),
    ...(audios.length ? { audios: [...audios] } : {}),
  };
}

async function readJson(response: Response, stage: string): Promise<any> {
  try {
    return await response.json();
  } catch {
    throw new Error(`API_FINDER_${stage}_INVALID_RESPONSE`);
  }
}

function parseTaskId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(value)) {
    throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
  }
  return value;
}

async function readLimitedVideo(response: Response): Promise<Buffer> {
  const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType && contentType !== 'video/mp4' && contentType !== 'application/octet-stream') {
    throw new Error('API_FINDER_DOWNLOAD_NOT_VIDEO');
  }
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_DOWNLOAD_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw new Error('API_FINDER_VIDEO_TOO_LARGE');
  }
  if (!response.body) throw new Error('API_FINDER_DOWNLOAD_EMPTY');

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_VIDEO_DOWNLOAD_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Error('API_FINDER_VIDEO_TOO_LARGE');
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw new Error('API_FINDER_DOWNLOAD_EMPTY');
  return Buffer.concat(chunks, total);
}

export async function generateApiFinderSeedance25(
  input: ApiFinderSeedance25Input,
  options: ApiFinderSeedance25Options,
): Promise<{ taskId: string; video: Buffer }> {
  const request = buildApiFinderSeedance25Request(input);
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error('API_FINDER_API_KEY_MISSING');
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const pollIntervalMs = options.pollIntervalMs ?? API_FINDER_SEEDANCE25_POLL_INTERVAL_MS;
  const maxPollAttempts = options.maxPollAttempts ?? API_FINDER_SEEDANCE25_MAX_POLL_ATTEMPTS;
  if (!Number.isInteger(maxPollAttempts) || maxPollAttempts < 1
    || !Number.isFinite(pollIntervalMs) || pollIntervalMs < 0) {
    throw new Error('API_FINDER_INVALID_POLL_SETTINGS');
  }
  const headers = { Authorization: `Bearer ${apiKey}` };

  // Paid POST: submit exactly once. An ambiguous network response is never replayed.
  let submitResponse: Response;
  try {
    submitResponse = await fetchImpl(`${API_FINDER_VIDEO_BASE_URL}/videos`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
  }
  if (!submitResponse.ok) {
    if (submitResponse.status >= 500) throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
    throw new Error(`API_FINDER_SUBMIT_HTTP_${submitResponse.status}`);
  }
  let accepted: any;
  try {
    accepted = await readJson(submitResponse, 'SUBMIT');
  } catch {
    throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
  }
  const taskId = parseTaskId(accepted?.id);
  options.onSubmitted?.(taskId);
  if (accepted?.status === 'failed') {
    options.onPoll?.('failed', Number(accepted?.progress));
    throw new Error('API_FINDER_SUBMIT_FAILED');
  }

  let completed = false;
  for (let attempt = 0; attempt < maxPollAttempts; attempt++) {
    await sleep(pollIntervalMs);
    let response: Response;
    try {
      response = await fetchImpl(`${API_FINDER_VIDEO_BASE_URL}/videos/${encodeURIComponent(taskId)}`, {
        headers,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      continue; // GET is safe to retry; do not repeat the generation POST.
    }
    if (response.status === 429 || response.status >= 500) continue;
    if (!response.ok) throw new Error(`API_FINDER_POLL_HTTP_${response.status}`);
    const statusResponse = await readJson(response, 'POLL');
    const status = statusResponse?.status as ApiFinderSeedance25Status;
    if (status === 'failed') {
      options.onPoll?.(status, Number(statusResponse?.progress));
      throw new Error('API_FINDER_GENERATION_FAILED');
    }
    if (status === 'completed') {
      completed = true;
      options.onPoll?.(status, Number(statusResponse?.progress));
      break;
    }
    if (status !== 'queued' && status !== 'in_progress') {
      throw new Error('API_FINDER_POLL_INVALID_STATUS');
    }
    options.onPoll?.(status, Number(statusResponse?.progress));
  }
  if (!completed) throw new Error('API_FINDER_POLL_TIMEOUT');

  // The content endpoint may redirect to temporary storage. Fetch follows the
  // redirect and strips Authorization on cross-origin redirects.
  let lastError: Error | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetchImpl(`${API_FINDER_VIDEO_BASE_URL}/videos/${encodeURIComponent(taskId)}/content`, {
        headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(300_000),
      });
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`API_FINDER_DOWNLOAD_HTTP_${response.status}`);
        continue;
      }
      if (!response.ok) throw new Error(`API_FINDER_DOWNLOAD_HTTP_${response.status}`);
      return { taskId, video: await readLimitedVideo(response) };
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('API_FINDER_')
        && !/API_FINDER_DOWNLOAD_HTTP_(?:429|5\d\d)$/.test(error.message)) throw error;
      lastError = error instanceof Error ? error : new Error('API_FINDER_DOWNLOAD_FAILED');
    }
  }
  throw lastError ?? new Error('API_FINDER_DOWNLOAD_FAILED');
}
