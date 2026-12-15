import axios from 'axios';
import type { AlrizKeySource } from './alriz-key-pool';

export const HAPPYWAN_45_ASPECT_RATIOS = ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'] as const;
export type HappyWan45AspectRatio = typeof HAPPYWAN_45_ASPECT_RATIOS[number];

export const HAPPYWAN_ALRIZ = {
  label: 'HappyWAN',
  model: 'happy-wan',
  duration: 43,
  resolution: 480,
  defaultAspectRatio: '9:16' as HappyWan45AspectRatio,
  aspectRatios: HAPPYWAN_45_ASPECT_RATIOS,
  maxImages: 1,
  maxImageBytes: 10 * 1024 * 1024,
  maxTotalBytes: 10 * 1024 * 1024,
  maxPromptChars: 25_000,
  pollTimeoutMs: 25 * 60 * 1000,
} as const;

export type HappyWan45Image = { buffer: Buffer; name: string; mime: string };
type Response = { status: number; data: any };
type Http = {
  post: (url: string, body: any, config: any) => Promise<Response>;
  get: (url: string, config: any) => Promise<Response>;
};
type Dependencies = {
  pool: AlrizKeySource;
  publish(bytes: Buffer): Promise<string>;
  status?(text: string): Promise<void>;
  http?: Http;
  wait?(ms: number): Promise<void>;
  maxPolls?: number;
};

const API_BASE = 'https://alrizmotion.my.id/api';
const directHttp = axios.create({ proxy: false, timeout: 120_000 });

function safeMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password
      && !/(^|\.)telegram\.org$/i.test(url.hostname)
      && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(url.hostname)
      && !/^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname);
  } catch {
    return false;
  }
}

export function isHappyWan45AspectRatio(value: unknown): value is HappyWan45AspectRatio {
  return typeof value === 'string'
    && (HAPPYWAN_45_ASPECT_RATIOS as readonly string[]).includes(value);
}

export function validateHappyWan45Prompt(raw: string): string {
  const prompt = raw.replace(/\r\n?/g, '\n').trim();
  if (!prompt) {
    throw new Error('Prompt tidak boleh kosong. Kirim deskripsi video atau file .txt UTF-8.');
  }
  if (prompt.length > HAPPYWAN_ALRIZ.maxPromptChars) {
    throw new Error(
      `Prompt terlalu panjang (${prompt.length.toLocaleString('id-ID')} karakter). ` +
      `Maksimal ${HAPPYWAN_ALRIZ.maxPromptChars.toLocaleString('id-ID')} karakter.`,
    );
  }
  return prompt;
}

export function happyWanAlrizRequest(
  prompt: string,
  aspectRatio: HappyWan45AspectRatio,
  imageUrl?: string,
) {
  const text = validateHappyWan45Prompt(prompt);
  if (!isHappyWan45AspectRatio(aspectRatio)) {
    throw new Error('ALRIZ_HAPPYWAN_INVALID_RATIO');
  }
  if (imageUrl !== undefined && !safeMediaUrl(imageUrl)) {
    throw new Error('ALRIZ_HAPPYWAN_INVALID_IMAGE_URL');
  }
  return {
    model: HAPPYWAN_ALRIZ.model,
    op: imageUrl ? 'i2v' : 't2v',
    prompt: text,
    ...(imageUrl ? { image_url: imageUrl } : {}),
    duration: HAPPYWAN_ALRIZ.duration,
    resolution: HAPPYWAN_ALRIZ.resolution,
    audio: true,
    aspect_ratio: aspectRatio,
  };
}

/** Uses one Alriz key for one paid submit; never replays an accepted or ambiguous job. */
export async function generateHappyWanAlriz(
  prompt: string,
  aspectRatio: HappyWan45AspectRatio,
  images: HappyWan45Image[],
  deps: Dependencies,
): Promise<{ url: string; jobId: string }> {
  const text = validateHappyWan45Prompt(prompt);
  if (!isHappyWan45AspectRatio(aspectRatio)) {
    throw new Error('ALRIZ_HAPPYWAN_INVALID_RATIO');
  }
  if (images.length > HAPPYWAN_ALRIZ.maxImages
    || images.some(image => !image.buffer.length || image.buffer.length > HAPPYWAN_ALRIZ.maxImageBytes)) {
    throw new Error('ALRIZ_HAPPYWAN_INVALID_REFERENCES');
  }

  let imageUrl: string | undefined;
  if (images.length) {
    try {
      imageUrl = await deps.publish(images[0].buffer);
    } catch {
      throw new Error('ALRIZ_HAPPYWAN_IMAGE_PUBLISH_FAILED');
    }
    if (!safeMediaUrl(imageUrl)) throw new Error('ALRIZ_HAPPYWAN_PUBLIC_IMAGE_URL_REQUIRED');
  }
  const body = happyWanAlrizRequest(text, aspectRatio, imageUrl);
  const http = deps.http ?? directHttp;
  const wait = deps.wait ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const skipped: number[] = [];

  while (skipped.length < 20) {
    const key = await deps.pool.next(skipped);
    if (!key) throw new Error('ALRIZ_POOL_NO_AVAILABLE_KEY');
    skipped.push(key.id);
    const config = {
      headers: { 'X-API-Key': key.apiKey, Accept: 'application/json', 'Content-Type': 'application/json' },
      validateStatus: () => true,
      timeout: 120_000,
      proxy: false,
    };

    await deps.status?.('⏳ HappyWAN: mengirim permintaan...');
    let submitted: Response;
    try {
      submitted = await http.post(`${API_BASE}/jobs`, body, config);
    } catch {
      throw new Error('ALRIZ_SUBMIT_AMBIGUOUS_NO_REPLAY');
    }
    if ([401, 402, 403].includes(submitted.status)) {
      await deps.pool.disable(key.id);
      continue;
    }
    if (submitted.status < 200 || submitted.status >= 300) {
      throw new Error(`ALRIZ_SUBMIT_HTTP_${submitted.status}`);
    }
    const jobId = submitted.data?.job_id;
    if (typeof jobId !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(jobId)) {
      throw new Error('ALRIZ_SUBMIT_MISSING_JOB_NO_REPLAY');
    }

    await deps.status?.('⏳ HappyWAN: video sedang dibuat. Hasil dikirim otomatis.');
    for (let attempt = 0; attempt < (deps.maxPolls ?? 300); attempt++) {
      await wait(5_000);
      let response: Response;
      try {
        response = await http.get(`${API_BASE}/jobs/${jobId}`, config);
      } catch {
        continue;
      }
      if (response.status === 429 || response.status >= 500) continue;
      if ([401, 403].includes(response.status)) await deps.pool.disable(key.id);
      if (response.status !== 200) throw new Error(`ALRIZ_POLL_HTTP_${response.status} job=${jobId}`);
      const job = response.data?.job ?? response.data;
      const state = String(job?.status ?? '').toUpperCase();
      if (state === 'DONE') {
        if (job.result_expired) throw new Error(`ALRIZ_RESULT_EXPIRED job=${jobId}`);
        let resultUrl = job.result_url;
        if (!resultUrl) {
          let result: Response;
          try {
            result = await http.get(`${API_BASE}/jobs/${jobId}/result`, config);
          } catch {
            continue;
          }
          if (result.status === 409 || result.status === 429 || result.status >= 500) continue;
          if ([401, 403].includes(result.status)) await deps.pool.disable(key.id);
          if (result.status !== 200) throw new Error(`ALRIZ_RESULT_HTTP_${result.status} job=${jobId}`);
          resultUrl = result.data?.result_url;
        }
        if (!safeMediaUrl(resultUrl)) throw new Error(`ALRIZ_INVALID_RESULT_URL job=${jobId}`);
        return { url: resultUrl, jobId };
      }
      if (state === 'FAILED' || state === 'NO_STOCK') {
        const code = typeof job.error_code === 'string' && /^[A-Z0-9_]{1,48}$/.test(job.error_code)
          ? ` code=${job.error_code}` : '';
        throw new Error(`ALRIZ_JOB_${state} job=${jobId}${code}`);
      }
      if (!['QUEUED', 'CLAIMING', 'UPLOADING', 'PROCESSING', 'SAVING'].includes(state)) {
        throw new Error(`ALRIZ_INVALID_JOB_STATUS job=${jobId}`);
      }
    }
    throw new Error(`ALRIZ_JOB_TIMEOUT job=${jobId}`);
  }
  throw new Error('ALRIZ_POOL_NO_AVAILABLE_KEY');
}
