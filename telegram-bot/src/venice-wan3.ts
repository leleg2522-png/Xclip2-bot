import sharp from 'sharp';
import { VeniceSeedance25, veniceResponseFailure, type VeniceJob } from './venice-seedance25';

const BASE = 'https://api.venice.ai/api/v1';
export const VENICE_WAN3_MODEL = 'wan-3-0-image-to-video';
export const VENICE_WAN3_PROMPT_LIMIT = 20_000;
export interface VeniceWan3Input {
  prompt: string;
  imageUrl: string;
  ratio: '9:16' | '16:9';
}

export function validateVeniceWan3Prompt(value: string): string {
  const prompt = value.trim();
  if (!prompt || prompt.length > VENICE_WAN3_PROMPT_LIMIT) {
    throw Error('Prompt Wan 3.0 maksimal 20.000 karakter dan tidak boleh kosong. Isi tidak dipotong.');
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(prompt)) {
    throw Error('Prompt mengandung karakter kontrol. Gunakan teks biasa UTF-8.');
  }
  return prompt;
}

export function buildVeniceWan3(input: VeniceWan3Input) {
  const prompt = validateVeniceWan3Prompt(input.prompt);
  if (!['9:16', '16:9'].includes(input.ratio)) throw Error('VENICE_WAN_INVALID_RATIO');
  let url: URL;
  try { url = new URL(input.imageUrl); } catch { throw Error('VENICE_INVALID_IMAGE'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.hostname === 'api.telegram.org') {
    throw Error('VENICE_INVALID_IMAGE');
  }
  const quote = {
    model: VENICE_WAN3_MODEL, duration: '30s', resolution: '480p',
    aspect_ratio: input.ratio, audio: true,
  };
  return { quote, queue: { ...quote, image_url: input.imageUrl, prompt } };
}

/** Match the selected first-frame ratio, and host PNG bytes rather than Telegram URLs. */
export async function prepareVeniceWan3Image(bytes: Buffer, ratio: VeniceWan3Input['ratio']) {
  if (!bytes.length || bytes.length > 19 * 1024 * 1024) throw Error('VENICE_MEDIA_SIZE_LIMIT');
  if (!['9:16', '16:9'].includes(ratio)) throw Error('VENICE_WAN_INVALID_RATIO');
  const result = await sharp(bytes, { limitInputPixels: 25_000_000 }).rotate()
    .resize(ratio === '9:16' ? 720 : 1280, ratio === '9:16' ? 1280 : 720, { fit: 'cover' })
    .png().toBuffer();
  if (result.length > 19 * 1024 * 1024) throw Error('VENICE_MEDIA_SIZE_LIMIT');
  return result;
}

/** Wan uses the shared Venice queue/retrieve protocol; never rotate or replay. */
export class VeniceWan3 {
  private readonly reader: VeniceSeedance25;
  constructor(
    private readonly key: string | undefined,
    private readonly request: typeof fetch = fetch,
    sleep?: (ms: number) => Promise<void>,
    maxPolls = 180,
  ) {
    this.reader = new VeniceSeedance25(key, request, sleep, maxPolls);
  }
  private headers() {
    if (!this.key) throw Error('VENICE_KEY_MISSING');
    return { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' };
  }
  async quote(input: VeniceWan3Input): Promise<number> {
    const payload = buildVeniceWan3(input);
    const catalog = await this.request(`${BASE}/models?type=video`, {
      headers: this.headers(), signal: AbortSignal.timeout(30_000),
    });
    if (!catalog.ok) throw await veniceResponseFailure(catalog, 'MODELS');
    const data: any = await catalog.json();
    const model = data?.data?.find((row: any) => row.id === VENICE_WAN3_MODEL);
    if (!model || model.model_spec?.offline === true || model.model_spec?.uncensored !== true) {
      throw Error('VENICE_MODEL_UNAVAILABLE');
    }
    const response = await this.request(`${BASE}/video/quote`, {
      method: 'POST', headers: this.headers(), body: JSON.stringify(payload.quote),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw await veniceResponseFailure(response, 'QUOTE');
    const result: any = await response.json();
    if (typeof result.quote !== 'number' || !Number.isFinite(result.quote) || result.quote <= 0) {
      throw Error('VENICE_QUOTE_INVALID');
    }
    return result.quote;
  }
  async generate(input: VeniceWan3Input, quoteUsd: number, persist: (job: VeniceJob) => Promise<void>) {
    const payload = buildVeniceWan3(input);
    if (!Number.isFinite(quoteUsd) || quoteUsd <= 0) throw Error('VENICE_QUOTE_INVALID');
    const job: VeniceJob = { model: VENICE_WAN3_MODEL, stage: 'submitting', quoteUsd };
    await persist({ ...job });
    let response: Response;
    try {
      response = await this.request(`${BASE}/video/queue`, {
        method: 'POST', headers: this.headers(), body: JSON.stringify(payload.queue),
        signal: AbortSignal.timeout(120_000),
      });
    } catch { throw Error('VENICE_SUBMIT_AMBIGUOUS'); }
    if (!response.ok) throw await veniceResponseFailure(response, 'SUBMIT');
    const result: any = await response.json().catch(() => null);
    if (typeof result?.queue_id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(result.queue_id)) {
      throw Error('VENICE_SUBMIT_AMBIGUOUS');
    }
    job.stage = 'submitted';
    job.queueId = result.queue_id;
    await persist({ ...job }); // Keep accepted ID even if later validation fails.
    if (typeof result.download_url === 'string') {
      let url: URL;
      try { url = new URL(result.download_url); } catch { throw Error('VENICE_DOWNLOAD_URL_INVALID'); }
      if (url.protocol !== 'https:' || url.username || url.password) throw Error('VENICE_DOWNLOAD_URL_INVALID');
      job.downloadUrl = url.href;
      await persist({ ...job });
    }
    if (result.model !== VENICE_WAN3_MODEL) throw Error('VENICE_MODEL_MISMATCH');
    const bytes = await this.retrieve(job);
    job.stage = 'completed';
    await persist({ ...job });
    return bytes;
  }
  retrieve(job: VeniceJob) { return this.reader.retrieve(job); }
}

export interface VeniceWan3OrderDependencies {
  client: Pick<VeniceWan3, 'quote' | 'generate'>;
  price: number;
  persist(job: VeniceJob): Promise<void>;
  charge(price: number): Promise<boolean>;
  refund(price: number): Promise<void>;
  release(): void;
  publish(bytes: Buffer): Promise<string>;
  finish(url: string): Promise<{ url: string; upscaled: boolean }>;
  deliver(url: string, upscaled: boolean): Promise<boolean>;
  status(stage: string): void;
}

/** Preserve Wan Uncensored's existing optional-upscale/native-delivery policy. */
export async function executeVeniceWan3(input: VeniceWan3Input, deps: VeniceWan3OrderDependencies) {
  if (!Number.isSafeInteger(deps.price) || deps.price <= 0) throw Error('VENICE_INVALID_PRICE');
  deps.status('quote');
  const quoteUsd = await deps.client.quote(input);
  await deps.persist({ model: VENICE_WAN3_MODEL, stage: 'prepared', quoteUsd });
  if (!await deps.charge(deps.price)) return false;
  let delivered = false;
  try {
    deps.status('submit');
    const bytes = await deps.client.generate(input, quoteUsd, deps.persist);
    const nativeUrl = await deps.publish(bytes);
    deps.status('finishing');
    const result = await deps.finish(nativeUrl);
    if (!result.url) throw Error('VENICE_OUTPUT_MISSING');
    deps.status('delivery');
    delivered = await deps.deliver(result.url, result.upscaled);
    if (!delivered && result.upscaled) delivered = await deps.deliver(nativeUrl, false);
    if (!delivered) throw Error('VENICE_DELIVERY_FAILED');
    return true;
  } finally {
    try { if (!delivered) await deps.refund(deps.price); }
    finally { deps.release(); }
  }
}
