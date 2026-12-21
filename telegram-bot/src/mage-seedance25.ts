import axios, { type AxiosInstance } from 'axios';
import { createHash } from 'node:crypto';
import { validateSeedance25Prompt } from './seedance25-prompt';
import { validateP2References, type P2Reference, type P2Ratio } from './seedance25-edan';
import { validateSeedanceImageMentions } from './seedance-reference-labels';
import { MageDiagnosticError } from './mage-p2-diagnostic';

export const MAGE_P2_MAX_GEMS = 4635;
export class MageKeyError extends MageDiagnosticError {
  constructor(readonly kind: 'invalid' | 'low_credit' | 'cooldown' | 'unavailable',
    readonly safeToRotate = false, error?: unknown) { super(`MAGE_${kind.toUpperCase()}`, error); }
}
export function mageApiFailure(error: any, preflight: boolean): MageKeyError {
  const status = error?.response?.status, body = error?.response?.data;
  // Never infer a rejection from an ambiguous 5xx, timeout or paid envelope.
  if (body?.status && ['in_progress', 'queued', 'completed'].includes(body.status)
    || Number(body?.billing?.gems_charged) > 0 || body?.result) return new MageKeyError('unavailable', false, error);
  const code = body?.error?.code;
  if (status === 401 && code === 'unauthorized') return new MageKeyError('invalid', preflight, error);
  if (status === 402 && code === 'insufficient_gems') return new MageKeyError('low_credit', preflight, error);
  if (status === 402 && code === 'payment_required') return new MageKeyError('invalid', preflight, error);
  if (status === 429 && code === 'too_many_requests' && !body?.request_id) return new MageKeyError('cooldown', preflight, error);
  return new MageKeyError('unavailable', false, error);
}
export function validateMageP2References(refs: P2Reference[]) {
  if (refs.some(ref => ref.kind !== 'image')) throw Error('P2 hanya menerima gambar JPG/PNG, bukan video atau audio.');
  validateP2References(refs);
}

export function mageP2Prompt(prompt: string, imageCount: number) {
  const text = validateSeedanceImageMentions(validateSeedance25Prompt(prompt), imageCount)
    .replace(/(?<![\p{L}\p{N}_])@(\d+)(?![\p{L}\p{N}_])/gu, (_, n) => `@image${n}`);
  for (const mention of text.matchAll(/@([\p{L}\p{N}_-]+)/gu)) {
    const image = /^image([1-9]\d*)$/i.exec(mention[1]);
    if (!image || Number(image[1]) > imageCount) {
      throw Error('Gunakan @1 sampai nomor gambar yang dikirim; referensi akun lain tidak didukung.');
    }
  }
  return validateSeedance25Prompt(text);
}

export function mageP2Config(prompt: string, ratio: P2Ratio, images: string[]) {
  return mageSeedanceConfig(prompt, ratio, images, 'seedance-2.5', 30);
}

export function mageP2FlashConfig(prompt: string, ratio: P2Ratio, images: string[], duration: 15 | 30) {
  if (duration !== 15 && duration !== 30) throw Error('MAGE_INPUT_INVALID');
  return mageSeedanceConfig(prompt, ratio, images, 'seedance-2.5-flash', duration);
}

function mageSeedanceConfig(
  prompt: string,
  ratio: P2Ratio,
  images: string[],
  modelId: 'seedance-2.5' | 'seedance-2.5-flash',
  duration: 15 | 30,
) {
  if (!['16:9', '9:16'].includes(ratio) || !images.length || images.length > 10) throw Error('MAGE_INPUT_INVALID');
  for (const image of images) mageUrl(image);
  return {
    model_id: modelId, prompt: mageP2Prompt(prompt, images.length),
    duration: String(duration), resolution: '480p', aspect_ratio: ratio,
    image: images[0], additional_images: images.slice(1), use_character_voices: false,
  };
}

export type MageSeedanceConfig = ReturnType<typeof mageSeedanceConfig>;

export function mageUrl(value: unknown): string {
  try {
    if (typeof value !== 'string') throw Error();
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !(url.hostname === 'mage.space' || url.hostname.endsWith('.mage.space'))) throw Error();
    return url.href;
  } catch { throw Error('MAGE_MEDIA_URL_INVALID'); }
}
export function mageRequestId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/i.test(value)) throw Error('MAGE_REQUEST_ID_INVALID');
  return value;
}

export class MageSeedance25 {
  constructor(private readonly key: string | undefined, private readonly http: Pick<AxiosInstance, 'request'> = axios) {}
  configured() { return !!this.key?.trim(); }
  fingerprint() {
    if (!this.configured()) throw Error('MAGE_KEY_REQUIRED');
    return createHash('sha256').update(this.key!).digest('hex');
  }
  private async api(method: string, path: string, data?: unknown, extra: Record<string, string> = {}) {
    if (!this.configured() || !/^\/(?:account|uploads|seedance\/generate|pixverse_video\/generate|requests\/[a-f0-9-]{36}\/status)$/.test(path)) {
      throw Error('MAGE_CONFIGURATION_INVALID');
    }
    try {
      return (await this.http.request({
        method, url: `https://api.mage.space/v1${path}`, data,
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json', ...extra },
        timeout: 60000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
      })).data;
    } catch (error) { throw mageApiFailure(error, path === '/account' || path === '/uploads'); }
  }
  async check() {
    const balance = (await this.api('GET', '/account'))?.gems?.balance;
    if (!Number.isFinite(balance) || balance < 0) throw new MageKeyError('unavailable');
    return balance as number;
  }
  async upload(bytes: Buffer, mime: 'image/jpeg' | 'image/png') {
    if (!bytes.length || bytes.length > 19 * 1024 * 1024) throw Error('MAGE_IMAGE_SIZE_INVALID');
    const ticket = await this.api('POST', '/uploads', { content_type: mime });
    let upload: URL;
    try { upload = new URL(ticket.upload_url); } catch { throw Error('MAGE_UPLOAD_TICKET_INVALID'); }
    if (upload.protocol !== 'https:' || upload.username || upload.password || upload.port
      || !(upload.hostname === 'storage.googleapis.com' || upload.hostname.endsWith('.storage.googleapis.com'))) {
      throw Error('MAGE_UPLOAD_TICKET_INVALID');
    }
    if (!ticket.headers || typeof ticket.headers !== 'object' || Array.isArray(ticket.headers)
      || Object.entries(ticket.headers).some(([name, value]) =>
        /authorization|cookie|proxy|host/i.test(name) || typeof value !== 'string')) throw Error('MAGE_UPLOAD_TICKET_INVALID');
    const result = mageUrl(ticket.url);
    try {
      // Use only signed storage headers, never the Mage key or a Telegram token.
      await this.http.request({ method: 'PUT', url: upload.href, data: bytes,
        headers: ticket.headers, maxRedirects: 0, timeout: 60000,
        maxBodyLength: 19 * 1024 * 1024, maxContentLength: 1024 * 1024 });
    } catch (error) { throw new MageDiagnosticError('MAGE_UPLOAD_FAILED', error); }
    return result;
  }
  async quote(config: MageSeedanceConfig) {
    return this.quoteArchitecture('seedance', config, MAGE_P2_MAX_GEMS);
  }
  async quoteArchitecture(architecture: 'seedance' | 'pixverse_video', config: unknown, maxGems: number) {
    let raw: unknown;
    try {
      raw = (await this.http.request({
        method: 'POST', url: 'https://mcp.mage.space/mcp',
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream' },
        data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: {
          name: 'estimate_cost', arguments: { architecture, config },
        } }, timeout: 60000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
      })).data;
      if (typeof raw === 'string') {
        const payload = raw.trim().startsWith('{') ? raw
          : raw.split('\n').find(line => line.startsWith('data: '))?.slice(6);
        raw = JSON.parse(payload ?? '');
      }
    } catch (error) { throw mageApiFailure(error, true); }
    const quote = (raw as any)?.result?.structuredContent?.estimate;
    if (quote?.status === 'priced' && Number.isFinite(quote.balance) && Number.isSafeInteger(quote.gems)
      && quote.gems > 0 && quote.balance < quote.gems) throw new MageKeyError('low_credit', true);
    if (quote?.status !== 'priced' || !Number.isSafeInteger(quote.gems)
      || quote.gems <= 0 || quote.gems > maxGems
      || !quote.enough_gems || !Number.isFinite(quote.balance) || quote.balance < quote.gems) {
      throw Error('MAGE_QUOTE_OR_BALANCE_REJECTED');
    }
    return quote.gems as number;
  }
  async submit(config: MageSeedanceConfig, idempotencyKey: string) {
    return this.submitArchitecture('seedance', config, idempotencyKey);
  }
  async submitArchitecture(architecture: 'seedance' | 'pixverse_video', config: unknown, idempotencyKey: string) {
    // A POST is attempted once only, even after timeouts or lost responses.
    return mageRequestId((await this.api('POST', `/${architecture}/generate`, config,
      { 'Idempotency-Key': idempotencyKey })).request_id);
  }
  async progress(id: string): Promise<{ status: 'pending' | 'completed' | 'failed'; url?: string }> {
    const result = await this.api('GET', `/requests/${mageRequestId(id)}/status`);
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
        method: 'GET', url: mageUrl(url), responseType: 'arraybuffer', timeout: 90000,
        maxRedirects: 0, maxContentLength: 100 * 1024 * 1024,
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.mage.space/' },
      });
      const bytes = Buffer.from(response.data);
      if (!bytes.length) throw Error();
      return bytes;
    } catch (error) { throw new MageDiagnosticError('MAGE_DOWNLOAD_FAILED', error); }
  }
}
