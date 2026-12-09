import axios, { type AxiosInstance } from 'axios';
import { randomUUID } from 'node:crypto';
import { MageKeyError } from './mage-seedance25';
import { MageDiagnosticError } from './mage-p2-diagnostic';
import type { MageKeyPool } from './mage-key-pool';

export const MAGE_HAPPYWAN_ASPECT_RATIOS = ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'] as const;
export type MageHappyWanAspectRatio = typeof MAGE_HAPPYWAN_ASPECT_RATIOS[number];

export const MAGE_HAPPYWAN_45 = {
  label: 'HappyWAN 45s P2',
  model: 'happywan',
  duration: '45',
  resolution: '480p',
  aspectRatios: MAGE_HAPPYWAN_ASPECT_RATIOS,
  maxImages: 10,
  maxImageBytes: 19 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
  maxPromptChars: 20_000,
  maxGems: 6_000,
  pollIntervalMs: 5_000,
  pollTimeoutMs: 25 * 60 * 1000,
} as const;

export type MageHappyWanImageInput = { bytes: Buffer; mime: 'image/jpeg' | 'image/png' };

export function isMageHappyWanAspectRatio(value: unknown): value is MageHappyWanAspectRatio {
  return typeof value === 'string' && (MAGE_HAPPYWAN_ASPECT_RATIOS as readonly string[]).includes(value);
}

export function validateMageHappyWanPrompt(raw: string): string {
  const prompt = raw.replace(/\r\n?/g, '\n').trim();
  if (!prompt) {
    throw new Error('Prompt tidak boleh kosong. Kirim deskripsi video atau file .txt UTF-8.');
  }
  if (prompt.length > MAGE_HAPPYWAN_45.maxPromptChars) {
    throw new Error(
      `Prompt terlalu panjang (${prompt.length.toLocaleString('id-ID')} karakter). ` +
      `Maksimal ${MAGE_HAPPYWAN_45.maxPromptChars.toLocaleString('id-ID')} karakter.`,
    );
  }
  return prompt;
}

export function mageHappyWanPrompt(raw: string, imageCount: number): string {
  let text = validateMageHappyWanPrompt(raw);
  if (imageCount > 0) {
    // Translate Indonesian/numbered aliases (@gambar1, @image1, @1) into Mage HappyWan's "Image N" reference style
    // so Mage does not reject them as unresolved saved @handles.
    text = text.replace(
      /(?<![\p{L}\p{N}_])@(?:(?:gambar|image)\s*)?([1-9]\d*)(?![\p{L}\p{N}_])/giu,
      (match, num) => {
        const index = Number(num);
        if (index < 1 || index > imageCount) {
          throw new Error(`Referensi gambar ${match} melebihi jumlah gambar yang dikirim (${imageCount}).`);
        }
        return `Image ${index}`;
      },
    );
  }
  return validateMageHappyWanPrompt(text);
}

function mageUrl(value: unknown): string {
  try {
    if (typeof value !== 'string') throw Error();
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !(url.hostname === 'mage.space' || url.hostname.endsWith('.mage.space'))) throw Error();
    return url.href;
  } catch {
    throw new Error('MAGE_MEDIA_URL_INVALID');
  }
}

function requestId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/i.test(value)) {
    throw new Error('MAGE_REQUEST_ID_INVALID');
  }
  return value;
}

function apiFailure(error: any, preflight: boolean): MageKeyError {
  const status = error?.response?.status;
  const body = error?.response?.data;
  if (body?.status && ['in_progress', 'queued', 'completed'].includes(body.status)
    || Number(body?.billing?.gems_charged) > 0 || body?.result) {
    return new MageKeyError('unavailable', false, error);
  }
  const code = body?.error?.code;
  if (status === 401 && code === 'unauthorized') return new MageKeyError('invalid', preflight, error);
  if (status === 402 && code === 'insufficient_gems') return new MageKeyError('low_credit', preflight, error);
  if (status === 402 && code === 'payment_required') return new MageKeyError('invalid', preflight, error);
  if (status === 429 && code === 'too_many_requests' && !body?.request_id) {
    return new MageKeyError('cooldown', preflight, error);
  }
  return new MageKeyError('unavailable', false, error);
}

export function mageHappyWanConfig(
  prompt: string,
  aspectRatio: MageHappyWanAspectRatio,
  images: string[],
) {
  if (!isMageHappyWanAspectRatio(aspectRatio) || images.length > MAGE_HAPPYWAN_45.maxImages) {
    throw new Error('MAGE_HAPPYWAN_INPUT_INVALID');
  }
  const safeImages = images.map(image => mageUrl(image));
  return {
    model_id: MAGE_HAPPYWAN_45.model,
    prompt: mageHappyWanPrompt(prompt, safeImages.length),
    duration: MAGE_HAPPYWAN_45.duration,
    resolution: MAGE_HAPPYWAN_45.resolution,
    aspect_ratio: aspectRatio,
    audio: true,
    use_character_voices: false,
    ...(safeImages.length > 0 ? {
      image: safeImages[0],
      ...(safeImages.length > 1 ? { additional_images: safeImages.slice(1) } : {}),
    } : {}),
  };
}

export class MageHappyWanClient {
  constructor(
    private readonly key: string | undefined,
    private readonly http: Pick<AxiosInstance, 'request'> = axios,
  ) {}

  configured() {
    return !!this.key?.trim();
  }

  private async api(method: string, path: string, data?: unknown, extra: Record<string, string> = {}) {
    if (!this.configured() || !/^\/(?:account|uploads|happywan\/generate|requests\/[a-f0-9-]{36}\/status)$/.test(path)) {
      throw new Error('MAGE_CONFIGURATION_INVALID');
    }
    try {
      return (await this.http.request({
        method,
        url: `https://api.mage.space/v1${path}`,
        data,
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json', ...extra },
        timeout: 60_000,
        maxRedirects: 0,
        maxContentLength: 2 * 1024 * 1024,
      })).data;
    } catch (error) {
      throw apiFailure(error, path === '/account' || path === '/uploads');
    }
  }

  async check(): Promise<number> {
    const balance = (await this.api('GET', '/account'))?.gems?.balance;
    if (!Number.isFinite(balance) || balance < 0) throw new MageKeyError('unavailable');
    return balance as number;
  }

  async upload(bytes: Buffer, mime: 'image/jpeg' | 'image/png'): Promise<string> {
    if (!bytes.length || bytes.length > MAGE_HAPPYWAN_45.maxImageBytes) {
      throw new Error('MAGE_IMAGE_SIZE_INVALID');
    }
    const ticket = await this.api('POST', '/uploads', { content_type: mime });
    let upload: URL;
    try {
      upload = new URL(ticket.upload_url);
    } catch {
      throw new Error('MAGE_UPLOAD_TICKET_INVALID');
    }
    if (upload.protocol !== 'https:' || upload.username || upload.password || upload.port
      || !(upload.hostname === 'storage.googleapis.com' || upload.hostname.endsWith('.storage.googleapis.com'))) {
      throw new Error('MAGE_UPLOAD_TICKET_INVALID');
    }
    if (!ticket.headers || typeof ticket.headers !== 'object' || Array.isArray(ticket.headers)
      || Object.entries(ticket.headers).some(([name, value]) =>
        /authorization|cookie|proxy|host/i.test(name) || typeof value !== 'string')) {
      throw new Error('MAGE_UPLOAD_TICKET_INVALID');
    }
    const result = mageUrl(ticket.url);
    try {
      await this.http.request({
        method: 'PUT',
        url: upload.href,
        data: bytes,
        headers: ticket.headers,
        maxRedirects: 0,
        timeout: 60_000,
        maxBodyLength: MAGE_HAPPYWAN_45.maxImageBytes,
        maxContentLength: 1024 * 1024,
      });
    } catch (error) {
      throw new MageDiagnosticError('MAGE_UPLOAD_FAILED', error);
    }
    return result;
  }

  async quote(config: ReturnType<typeof mageHappyWanConfig>): Promise<number> {
    let raw: unknown;
    try {
      raw = (await this.http.request({
        method: 'POST',
        url: 'https://mcp.mage.space/mcp',
        headers: {
          Authorization: `Bearer ${this.key}`,
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        data: {
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'estimate_cost',
            arguments: { architecture: 'happywan', config },
          },
        },
        timeout: 60_000,
        maxRedirects: 0,
        maxContentLength: 2 * 1024 * 1024,
      })).data;
      if (typeof raw === 'string') {
        const payload = raw.trim().startsWith('{') ? raw
          : raw.split('\n').find(line => line.startsWith('data: '))?.slice(6);
        raw = JSON.parse(payload ?? '');
      }
    } catch (error) {
      throw apiFailure(error, true);
    }
    const quote = (raw as any)?.result?.structuredContent?.estimate;
    if (quote?.status === 'priced' && Number.isFinite(quote.balance) && Number.isSafeInteger(quote.gems)
      && quote.gems > 0 && quote.balance < quote.gems) {
      throw new MageKeyError('low_credit', true);
    }
    if (quote?.status !== 'priced' || !Number.isSafeInteger(quote.gems)
      || quote.gems <= 0 || quote.gems > MAGE_HAPPYWAN_45.maxGems
      || !quote.enough_gems || !Number.isFinite(quote.balance) || quote.balance < quote.gems) {
      throw new Error('MAGE_QUOTE_OR_BALANCE_REJECTED');
    }
    return quote.gems as number;
  }

  async submit(config: ReturnType<typeof mageHappyWanConfig>, idempotencyKey: string): Promise<string> {
    // Attempted once only; never retried on uncertain network responses.
    return requestId((await this.api('POST', '/happywan/generate', config, {
      'Idempotency-Key': idempotencyKey,
    })).request_id);
  }

  async progress(id: string): Promise<{ status: 'pending' | 'completed' | 'failed'; url?: string }> {
    const result = await this.api('GET', `/requests/${requestId(id)}/status`);
    if (result.status === 'completed') return { status: 'completed', url: mageUrl(result.result?.url) };
    if (['failed', 'cancelled'].includes(result.status)) {
      throw new MageDiagnosticError('MAGE_GENERATION_FAILED', { response: { status: 200, data: result } });
    }
    if (!['in_progress', 'queued', 'pending'].includes(result.status)) {
      throw new MageDiagnosticError('MAGE_STATUS_INVALID', { providerStatus: result.status });
    }
    return { status: 'pending' };
  }

  async download(url: string): Promise<Buffer> {
    try {
      const response = await this.http.request({
        method: 'GET',
        url: mageUrl(url),
        responseType: 'arraybuffer',
        timeout: 90_000,
        maxRedirects: 0,
        maxContentLength: 150 * 1024 * 1024,
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.mage.space/' },
      });
      const bytes = Buffer.from(response.data);
      if (!bytes.length) throw Error();
      return bytes;
    } catch (error) {
      throw new MageDiagnosticError('MAGE_DOWNLOAD_FAILED', error);
    }
  }
}

export async function generateMageHappyWan45(
  prompt: string,
  aspectRatio: MageHappyWanAspectRatio,
  images: MageHappyWanImageInput[],
  deps: {
    pool: Pick<MageKeyPool, 'reserve' | 'mark'>;
    clientFor(key: string): Pick<MageHappyWanClient, 'check' | 'upload' | 'quote' | 'submit' | 'progress' | 'download'>;
    onStatus?(stage: 'upload' | 'submit' | 'poll' | 'download'): void;
    sleep?(ms: number): Promise<void>;
    now?(): number;
  },
): Promise<{ bytes: Buffer; url: string; requestId: string; gems: number }> {
  const sleep = deps.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const now = deps.now ?? (() => Date.now());
  const totalBytes = images.reduce((sum, img) => sum + img.bytes.length, 0);
  if (!isMageHappyWanAspectRatio(aspectRatio)
    || images.length > MAGE_HAPPYWAN_45.maxImages
    || images.some(img => !img.bytes.length || img.bytes.length > MAGE_HAPPYWAN_45.maxImageBytes)
    || totalBytes > MAGE_HAPPYWAN_45.maxTotalBytes) {
    throw new Error('MAGE_HAPPYWAN_INPUT_INVALID');
  }
  mageHappyWanPrompt(prompt, images.length);

  const tried: string[] = [];
  let acceptedClient: Pick<MageHappyWanClient, 'progress' | 'download'> | undefined;
  let acceptedId: string | undefined;
  let acceptedGems = 0;

  while (tried.length < 100) {
    const entry = await deps.pool.reserve(tried);
    if (!entry) throw new Error('MAGE_POOL_EMPTY');
    tried.push(entry.hash);
    const client = deps.clientFor(entry.key);
    let submitStarted = false;
    try {
      const gemsBalance = await client.check();
      await deps.pool.mark(entry.hash, 'available', gemsBalance);
      const uploadedUrls: string[] = [];
      if (images.length > 0) {
        deps.onStatus?.('upload');
        for (const image of images) {
          uploadedUrls.push(await client.upload(image.bytes, image.mime));
        }
      }
      const config = mageHappyWanConfig(prompt, aspectRatio, uploadedUrls);
      const gems = await client.quote(config);
      // From this point onward, never rotate keys or resubmit.
      submitStarted = true;
      deps.onStatus?.('submit');
      const id = await client.submit(config, randomUUID());
      acceptedClient = client;
      acceptedId = id;
      acceptedGems = gems;
      break;
    } catch (error) {
      if (!submitStarted && error instanceof MageKeyError && error.kind !== 'unavailable' && error.safeToRotate) {
        await deps.pool.mark(entry.hash, error.kind).catch(() => {});
        continue;
      }
      throw error;
    }
  }

  if (!acceptedClient || !acceptedId) {
    throw new Error('MAGE_POOL_ATTEMPT_LIMIT');
  }

  deps.onStatus?.('poll');
  const deadline = now() + MAGE_HAPPYWAN_45.pollTimeoutMs;
  let videoUrl: string | undefined;
  while (now() < deadline) {
    const state = await acceptedClient.progress(acceptedId);
    if (state.status === 'completed' && state.url) {
      videoUrl = state.url;
      break;
    }
    await sleep(MAGE_HAPPYWAN_45.pollIntervalMs);
  }
  if (!videoUrl) {
    throw new Error(`MAGE_HAPPYWAN_TIMEOUT ${acceptedId}`);
  }

  deps.onStatus?.('download');
  let lastDownloadError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const bytes = await acceptedClient.download(videoUrl);
      return { bytes, url: videoUrl, requestId: acceptedId, gems: acceptedGems };
    } catch (error) {
      lastDownloadError = error;
      if (attempt === 0) await sleep(2_000);
    }
  }
  throw lastDownloadError;
}
