import { validateSeedanceImageMentions } from './seedance-reference-labels';

export const VENICE_SEEDANCE25_PRICE = 20_000;
export const VENICE_SEEDANCE25_PROMPT_LIMIT = 15_000;
export const VENICE_SEEDANCE25_MODELS = {
  t2v: 'seedance-2-5-text-to-video-basic',
  reference: 'seedance-2-5-reference-to-video-basic',
} as const;
const BASE = 'https://api.venice.ai/api/v1';
const MAX_OUTPUT_BYTES = 250 * 1024 * 1024;

export interface VeniceReference { url: string; duration?: number }
export interface VeniceSeedanceInput {
  prompt: string;
  ratio: '9:16' | '16:9';
  audio: boolean;
  duration?: number;
  images: VeniceReference[];
  videos: VeniceReference[];
  audios: VeniceReference[];
}
export interface VeniceJob {
  model: string;
  stage: 'prepared' | 'submitting' | 'submitted' | 'completed';
  quoteUsd: number;
  queueId?: string;
  downloadUrl?: string;
  keyId?: number;
}

export function validateVenicePrompt(raw: string): string {
  const prompt = raw.trim();
  if (!prompt || prompt.length > VENICE_SEEDANCE25_PROMPT_LIMIT) {
    throw Error('Prompt Seedance 2.5 maksimal 15.000 karakter dan tidak boleh kosong. Isi tidak dipotong.');
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(prompt)) {
    throw Error('Prompt mengandung karakter kontrol. Gunakan teks biasa UTF-8.');
  }
  return prompt;
}

export function buildVeniceSeedance25(input: VeniceSeedanceInput) {
  const prompt = validateVenicePrompt(input.prompt);
  validateSeedanceImageMentions(prompt, input.images.length);
  const duration = input.duration ?? 30;
  if (!Number.isInteger(duration) || duration < 4 || duration > 30
    || !['9:16', '16:9'].includes(input.ratio) || typeof input.audio !== 'boolean'
    || input.images.length > 30 || input.videos.length > 10 || input.audios.length > 10
    || (input.audios.length > 0 && input.images.length + input.videos.length === 0)) {
    throw Error('VENICE_INVALID_INPUT');
  }
  for (const refs of [input.videos, input.audios]) {
    if (refs.some(ref => !Number.isFinite(ref.duration) || ref.duration! < 2 || ref.duration! > 30)
      || refs.reduce((sum, ref) => sum + ref.duration!, 0) > 30) {
      throw Error('VENICE_REFERENCE_DURATION_LIMIT');
    }
  }
  for (const ref of [...input.images, ...input.videos, ...input.audios]) {
    let url: URL;
    try { url = new URL(ref.url); } catch { throw Error('VENICE_INVALID_REFERENCE'); }
    // The caller publishes validated bytes on our host, never Telegram-token URLs.
    if (url.protocol !== 'https:' || url.username || url.password
      || url.hostname === 'api.telegram.org') throw Error('VENICE_INVALID_REFERENCE');
  }
  const reference = input.images.length + input.videos.length + input.audios.length > 0;
  // Venice binds positional references with <Image N>, not Picsart's @N syntax.
  const boundPrompt = prompt.replace(/(?<![\p{L}\p{N}_])@(\d+)(?![\p{L}\p{N}_])/gu, '<Image $1>');
  for (const match of boundPrompt.matchAll(/<(Image|Video|Audio) (\d+)>/g)) {
    const count = match[1] === 'Image' ? input.images.length
      : match[1] === 'Video' ? input.videos.length : input.audios.length;
    if (Number(match[2]) < 1 || Number(match[2]) > count) throw Error('VENICE_INVALID_REFERENCE');
  }
  if (boundPrompt.length > VENICE_SEEDANCE25_PROMPT_LIMIT) {
    throw Error('Prompt beserta penomoran referensi melebihi 15.000 karakter. Pendekkan prompt; isi tidak dipotong.');
  }
  const common = {
    model: reference ? VENICE_SEEDANCE25_MODELS.reference : VENICE_SEEDANCE25_MODELS.t2v,
    duration: `${duration}s`, resolution: '480p', aspect_ratio: input.ratio, audio: input.audio,
  };
  return {
    quote: {
      ...common,
      ...(input.videos.length ? {
        reference_video_total_duration: input.videos.reduce((sum, ref) => sum + ref.duration!, 0),
      } : {}),
    },
    queue: {
      ...common, prompt: boundPrompt,
      ...(reference ? { omni_reference_task_type: 'reference' } : {}),
      ...(input.images.length ? { reference_image_urls: input.images.map(ref => ref.url) } : {}),
      ...(input.videos.length ? { reference_video_urls: input.videos.map(ref => ref.url) } : {}),
      ...(input.audios.length ? { reference_audio_urls: input.audios.map(ref => ref.url) } : {}),
    },
  };
}

// Fixed labels only; unknown wording must never authorize paid-request replay.
function rejectionCategory(body: any): string | undefined {
  const allowed = new Set([
    'INSUFFICIENT_BALANCE', 'API_KEY_USD_SPEND_LIMIT_EXCEEDED',
    'API_KEY_DIEM_SPEND_LIMIT_EXCEEDED', 'AUTHENTICATION_REQUIRED',
    'AUTHENTICATION_FAILED', 'PRO_ONLY_MODEL', 'RATE_LIMIT_EXCEEDED',
  ]);
  for (const code of [body?.code, body?.error?.code]) {
    if (typeof code === 'string' && allowed.has(code)) return code;
  }
  const message = typeof body?.error === 'string' ? body.error
    : typeof body?.error?.message === 'string' ? body.error.message : '';
  if (/^API key USD spend limit exceeded\b/i.test(message)) return 'API_KEY_USD_SPEND_LIMIT_EXCEEDED';
  if (/^API key DIEM spend limit exceeded\b/i.test(message)) return 'API_KEY_DIEM_SPEND_LIMIT_EXCEEDED';
  if (/^Insufficient USD or Diem balance\b/i.test(message)) return 'INSUFFICIENT_BALANCE';
  if (/^Authentication required\b/i.test(message)) return 'AUTHENTICATION_REQUIRED';
  if (/^Authentication failed\b/i.test(message)) return 'AUTHENTICATION_FAILED';
  if (/^Rate limit exceeded\b/i.test(message)) return 'RATE_LIMIT_EXCEEDED';
  return undefined;
}

/** A pool may rotate only on a positively identified unaccepted rejection. */
export class VeniceHttpError extends Error {
  constructor(
    message: string,
    readonly phase: string,
    readonly httpStatus: number,
    readonly canRotate: boolean,
    readonly retryAt?: number,
  ) { super(message); }
}

/** Retain only fixed diagnostic labels, never upstream bodies, URLs or auth. */
async function failure(response: Response, phase: string): Promise<Error> {
  const body: any = await response.json().catch(() => null);
  const category = rejectionCategory(body);
  const accepted = [body, body?.data, body?.error].some(item => item
    && (item.queue_id || item.run_id || item.job_id || item.id || item.accepted === true));
  const contentPolicy = body?.error?.type === 'provider_content_policy';
  const keyRejection = [401, 402, 403, 429].includes(response.status);
  const canRotate = !accepted && !contentPolicy && keyRejection && (
    ['MODELS', 'QUOTE'].includes(phase) || (phase === 'SUBMIT' && !!category)
  );
  const retry = response.headers.get('retry-after');
  const parsedRetry = retry && /^\d+(?:\.\d+)?$/.test(retry)
    ? Date.now() + Number(retry) * 1000 : retry ? Date.parse(retry) : NaN;
  return new VeniceHttpError(contentPolicy
    ? 'VENICE_CONTENT_POLICY'
    : `VENICE_${phase}_HTTP_${response.status}${category ? `_${category}` : ''}`,
  phase, response.status, canRotate, Number.isFinite(parsedRetry) ? parsedRetry : undefined);
}

export { failure as veniceResponseFailure };

export class VeniceSeedance25 {
  constructor(
    private readonly key: string | undefined,
    private readonly request: typeof fetch = fetch,
    private readonly sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
    private readonly maxPolls = 180,
  ) {}

  private headers() {
    if (!this.key) throw Error('VENICE_KEY_MISSING');
    return { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' };
  }

  async quote(input: VeniceSeedanceInput): Promise<number> {
    const payload = buildVeniceSeedance25(input);
    // Verify availability against the authenticated live catalog, not a guessed ID.
    const models = await this.request(`${BASE}/models?type=video`, {
      headers: this.headers(), signal: AbortSignal.timeout(30_000),
    });
    if (!models.ok) throw await failure(models, 'MODELS');
    const catalog: any = await models.json();
    const model = catalog?.data?.find((item: any) => item.id === payload.queue.model);
    if (!model || model.model_spec?.offline === true) throw Error('VENICE_MODEL_UNAVAILABLE');
    const response = await this.request(`${BASE}/video/quote`, {
      method: 'POST', headers: this.headers(), body: JSON.stringify(payload.quote),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw await failure(response, 'QUOTE');
    const result: any = await response.json();
    if (typeof result.quote !== 'number' || !Number.isFinite(result.quote) || result.quote <= 0) {
      throw Error('VENICE_QUOTE_INVALID');
    }
    return result.quote;
  }

  async generate(
    input: VeniceSeedanceInput,
    quoteUsd: number,
    persist: (job: VeniceJob) => Promise<void>,
    status: (stage: 'submit' | 'poll') => void = () => {},
  ): Promise<Buffer> {
    const { queue } = buildVeniceSeedance25(input);
    if (!Number.isFinite(quoteUsd) || quoteUsd <= 0) throw Error('VENICE_QUOTE_INVALID');
    const job: VeniceJob = { stage: 'submitting', model: queue.model, quoteUsd };
    // Durable marker must succeed before the ONLY paid queue call.
    await persist({ ...job });
    status('submit');
    let response: Response;
    try {
      response = await this.request(`${BASE}/video/queue`, {
        method: 'POST', headers: this.headers(), body: JSON.stringify(queue),
        signal: AbortSignal.timeout(120_000),
      });
    } catch { throw Error('VENICE_SUBMIT_AMBIGUOUS'); }
    if (!response.ok) throw await failure(response, 'SUBMIT');
    const result: any = await response.json().catch(() => null);
    if (typeof result?.queue_id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(result.queue_id)) {
      throw Error('VENICE_SUBMIT_AMBIGUOUS');
    }
    job.stage = 'submitted';
    job.queueId = result.queue_id;
    let invalidDownload = false;
    if (typeof result.download_url === 'string') {
      try {
        const url = new URL(result.download_url);
        if (url.protocol !== 'https:' || url.username || url.password) invalidDownload = true;
        else job.downloadUrl = result.download_url;
      } catch { invalidDownload = true; }
    }
    // Save the accepted ID even if the returned model disagrees. Never resubmit.
    await persist({ ...job });
    if (invalidDownload) throw Error('VENICE_DOWNLOAD_URL_INVALID');
    if (result.model !== queue.model) throw Error('VENICE_MODEL_MISMATCH');
    status('poll');
    const bytes = await this.retrieve(job);
    job.stage = 'completed';
    await persist({ ...job });
    return bytes;
  }

  /** Resume reads of a known queue ID; this method never queues generation. */
  async retrieve(job: VeniceJob): Promise<Buffer> {
    if (!job.queueId) throw Error('VENICE_QUEUE_ID_MISSING');
    for (let attempt = 0; attempt < this.maxPolls; attempt++) {
      await this.sleep(10_000);
      let response: Response;
      try {
        response = await this.request(`${BASE}/video/retrieve`, {
          method: 'POST', headers: this.headers(),
          body: JSON.stringify({ queue_id: job.queueId, delete_media_on_completion: false }),
          signal: AbortSignal.timeout(120_000),
        });
      } catch { continue; } // Read-only polling is safe to repeat.
      if (response.status === 429 || response.status >= 500) {
        await response.body?.cancel();
        await this.sleep(20_000);
        continue;
      }
      if (!response.ok) throw await failure(response, 'POLL');
      if (response.headers.get('content-type')?.includes('video/')) return this.videoBytes(response);
      const result: any = await response.json().catch(() => null);
      if (result?.status === 'PROCESSING' || result?.status === 'QUEUED') continue;
      if (result?.status === 'COMPLETED' && job.downloadUrl) return this.download(job.downloadUrl);
      throw Error(result?.error?.type === 'provider_content_policy'
        ? 'VENICE_CONTENT_POLICY' : 'VENICE_GENERATION_FAILED');
    }
    throw Error('VENICE_POLL_TIMEOUT');
  }

  private async download(url: string): Promise<Buffer> {
    // No API authorization header is sent to a signed media URL.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await this.request(url, { signal: AbortSignal.timeout(180_000) });
        if (response.ok) return await this.videoBytes(response);
        const retry = response.status === 429 || response.status >= 500;
        await response.body?.cancel();
        if (!retry) throw Error('VENICE_DOWNLOAD_FAILED');
      } catch (error) {
        if (error instanceof Error && /VENICE_(?:INVALID_VIDEO|MEDIA_SIZE_LIMIT|DOWNLOAD_FAILED)/.test(error.message)) throw error;
      }
      await this.sleep(10_000);
    }
    throw Error('VENICE_DOWNLOAD_FAILED');
  }

  private async videoBytes(response: Response): Promise<Buffer> {
    if (Number(response.headers.get('content-length')) > MAX_OUTPUT_BYTES) {
      await response.body?.cancel();
      throw Error('VENICE_MEDIA_SIZE_LIMIT');
    }
    const reader = response.body?.getReader();
    if (!reader) throw Error('VENICE_INVALID_VIDEO');
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_OUTPUT_BYTES) throw Error('VENICE_MEDIA_SIZE_LIMIT');
        chunks.push(Buffer.from(value));
      }
    } finally { await reader.cancel().catch(() => {}); }
    const bytes = Buffer.concat(chunks);
    if (bytes.subarray(4, 8).toString('ascii') !== 'ftyp') throw Error('VENICE_INVALID_VIDEO');
    return bytes;
  }
}
