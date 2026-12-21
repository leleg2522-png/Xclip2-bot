import { apiFinderSubmitError } from './api-finder-errors';

export const API_FINDER_SEEDANCE26_FLASH_MODEL = 'seedance-2.6-flash';
export const API_FINDER_SEEDANCE26_FLASH_SECONDS = 30;
export const API_FINDER_SEEDANCE26_FLASH_RESOLUTION = '720p';
export const API_FINDER_SEEDANCE26_FLASH_MAX_IMAGES = 10;
export const API_FINDER_SEEDANCE26_FLASH_MAX_VIDEOS = 5;
export const API_FINDER_SEEDANCE26_FLASH_MAX_AUDIOS = 5;
export const API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS = 5_000;
export const API_FINDER_VIDEO_BASE_URL = 'https://api-finder.com/v1';

export const API_FINDER_SEEDANCE26_FLASH_RATIOS = [
  '16:9', '9:16', '1:1', '4:3', '3:4', '21:9',
] as const;
export type ApiFinderSeedance26FlashRatio = typeof API_FINDER_SEEDANCE26_FLASH_RATIOS[number];
export type ApiFinderSeedance26FlashStatus = 'queued' | 'in_progress' | 'completed' | 'failed';
export type ApiFinderSeedance26FlashInput = {
  prompt: string;
  ratio: ApiFinderSeedance26FlashRatio;
  imageUrls: string[];
  videoUrls: string[];
  audioUrls: string[];
};
export type ApiFinderSeedance26FlashRequest = {
  model: typeof API_FINDER_SEEDANCE26_FLASH_MODEL;
  prompt: string;
  seconds: typeof API_FINDER_SEEDANCE26_FLASH_SECONDS;
  resolution: typeof API_FINDER_SEEDANCE26_FLASH_RESOLUTION;
  ratio: ApiFinderSeedance26FlashRatio;
  images?: string[];
  videos?: string[];
  audios?: string[];
};
export type ApiFinderSeedance26FlashOptions = {
  apiKey: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPollAttempts?: number;
  onSubmitted?: (taskId: string) => void;
  onPoll?: (status: ApiFinderSeedance26FlashStatus, progress?: number) => void;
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

export function buildApiFinderSeedance26FlashRequest(
  input: ApiFinderSeedance26FlashInput,
): ApiFinderSeedance26FlashRequest {
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  const { imageUrls, videoUrls, audioUrls } = input;
  if (!prompt) throw new Error('API_FINDER_INVALID_SEEDANCE26_FLASH_REQUEST');
  if ([...prompt].length > API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS) {
    throw new Error('API_FINDER_PROMPT_TOO_LONG');
  }
  if (!API_FINDER_SEEDANCE26_FLASH_RATIOS.includes(input.ratio)
    || !Array.isArray(imageUrls) || imageUrls.length > API_FINDER_SEEDANCE26_FLASH_MAX_IMAGES
    || !Array.isArray(videoUrls) || videoUrls.length > API_FINDER_SEEDANCE26_FLASH_MAX_VIDEOS
    || !Array.isArray(audioUrls) || audioUrls.length > API_FINDER_SEEDANCE26_FLASH_MAX_AUDIOS) {
    throw new Error('API_FINDER_INVALID_SEEDANCE26_FLASH_REQUEST');
  }
  for (const url of [...imageUrls, ...videoUrls, ...audioUrls]) assertPublicHttpsUrl(url);
  return {
    model: API_FINDER_SEEDANCE26_FLASH_MODEL,
    prompt,
    seconds: API_FINDER_SEEDANCE26_FLASH_SECONDS,
    resolution: API_FINDER_SEEDANCE26_FLASH_RESOLUTION,
    ratio: input.ratio,
    ...(imageUrls.length ? { images: [...imageUrls] } : {}),
    ...(videoUrls.length ? { videos: [...videoUrls] } : {}),
    ...(audioUrls.length ? { audios: [...audioUrls] } : {}),
  };
}

const MAX_VIDEO_DOWNLOAD_BYTES = 250 * 1024 * 1024;
const DEFAULT_POLL_INTERVAL_MS = 5_000;
const DEFAULT_MAX_POLL_ATTEMPTS = 360;

async function readJson(response: Response, stage: string): Promise<any> {
  try {
    return await response.json();
  } catch {
    throw new Error(`API_FINDER_${stage}_INVALID_RESPONSE`);
  }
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

export async function generateApiFinderSeedance26Flash(
  input: ApiFinderSeedance26FlashInput,
  options: ApiFinderSeedance26FlashOptions,
): Promise<{ taskId: string; video: Buffer }> {
  const request = buildApiFinderSeedance26FlashRequest(input);
  const apiKey = options.apiKey.trim();
  if (!apiKey) throw new Error('API_FINDER_API_KEY_MISSING');
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const maxPollAttempts = options.maxPollAttempts ?? DEFAULT_MAX_POLL_ATTEMPTS;
  if (!Number.isInteger(maxPollAttempts) || maxPollAttempts < 1
    || !Number.isFinite(pollIntervalMs) || pollIntervalMs < 0) {
    throw new Error('API_FINDER_INVALID_POLL_SETTINGS');
  }
  const headers = { Authorization: `Bearer ${apiKey}` };

  // Paid submission is exactly once; an ambiguous POST must never be replayed.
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
    throw await apiFinderSubmitError(submitResponse);
  }
  let accepted: any;
  try {
    accepted = await readJson(submitResponse, 'SUBMIT');
  } catch {
    // A malformed successful POST response can still represent an accepted paid job.
    throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
  }
  const taskId = accepted?.id;
  if (typeof taskId !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(taskId)) {
    throw new Error('API_FINDER_SUBMIT_UNCERTAIN');
  }
  options.onSubmitted?.(taskId);
  if (accepted?.status === 'failed') {
    options.onPoll?.('failed', Number(accepted?.progress));
    throw new Error('API_FINDER_GENERATION_FAILED');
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
      continue; // GET is safe to retry; never repeat the paid POST.
    }
    if (response.status === 429 || response.status >= 500) continue;
    if (!response.ok) throw new Error(`API_FINDER_POLL_HTTP_${response.status}`);
    const statusResponse = await readJson(response, 'POLL');
    const status = statusResponse?.status as ApiFinderSeedance26FlashStatus;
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

  let lastError: Error | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetchImpl(
        `${API_FINDER_VIDEO_BASE_URL}/videos/${encodeURIComponent(taskId)}/content`,
        { headers, redirect: 'follow', signal: AbortSignal.timeout(300_000) },
      );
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
