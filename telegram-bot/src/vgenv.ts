import { randomUUID } from 'node:crypto';

export const VGENV_PRICE = 4000;
export const VGENV_LABEL = 'Xclip';
export const VGENV_MAX_MICROS = 600_000;
export type VgenvRatio = '9:16' | '16:9' | '1:1';
export interface VgenvInput { prompt: string; ratio: VgenvRatio; image?: Buffer }
export interface VgenvEvent {
  key: string; stage: string; id?: string; request?: Record<string, unknown>;
  poolKeyId?: number;
}
export type VgenvPersist = (event: VgenvEvent) => Promise<void>;
const BASE = 'https://api.vgenv.com';
const states = ['preparing', 'queued', 'running', 'succeeded', 'failed', 'cancelled'];
const validId = (id: unknown, prefix: string): id is string =>
  typeof id === 'string' && new RegExp(`^${prefix}_[a-zA-Z0-9_-]{1,160}$`).test(id);

export function validateVgenv(input: VgenvInput) {
  if (typeof input.prompt !== 'string' || !input.prompt.trim() || [...input.prompt.trim()].length > 30000
    || !['9:16', '16:9', '1:1'].includes(input.ratio)) throw Error('VGENV_INVALID_INPUT');
  if (input.image && (!Buffer.isBuffer(input.image) || !input.image.length || input.image.length > 10 * 1024 * 1024)) {
    throw Error('VGENV_INVALID_IMAGE');
  }
}
export function vgenvBody(input: VgenvInput, assetId?: string) {
  validateVgenv(input);
  if (assetId && !validId(assetId, 'asset')) throw Error('VGENV_INVALID_ASSET');
  return {
    model: 'base', tier: 'fast', duration: 30, resolution: '768p', aspect_ratio: input.ratio,
    prompt: input.prompt.trim(),
    ...(assetId ? { inputs: [{ asset_id: assetId, role: 'first_frame', position: 0 }] } : {}),
  };
}

export class VgenvClient {
  availableCreditMicros: number | null = null;
  constructor(
    private readonly key: string,
    private readonly transport: typeof fetch = fetch,
    private readonly pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms)),
  ) { if (!key?.trim()) throw Error('VGENV_UNCONFIGURED'); }

  private async request(path: string, body?: unknown): Promise<any> {
    let response: Response;
    try {
      response = await this.transport(BASE + path, {
        method: body ? 'POST' : 'GET', redirect: 'error',
        headers: { Authorization: `Bearer ${this.key.trim()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(45000),
      });
    } catch { throw Error('VGENV_NETWORK_ERROR'); }
    return this.json(response);
  }
  private async json(response: Response) {
    let data: any;
    try { data = await response.json(); } catch { throw Error('VGENV_INVALID_RESPONSE'); }
    if (!response.ok) {
      const code = data?.error?.code;
      throw Error(`VGENV_HTTP_${response.status}${typeof code === 'string' && /^[A-Z_]{1,64}$/.test(code) ? `_${code}` : ''}`);
    }
    if (!data || typeof data !== 'object') throw Error('VGENV_INVALID_RESPONSE');
    return data;
  }
  async capabilities(image: boolean) {
    const c = await this.request('/v3/long-videos/capabilities');
    if (!c.enabled || c.minSeconds > 30 || c.maxSeconds < 30 || !c.resolutions?.includes('768p')
      || !c.models?.includes('base') || !c.tiers?.includes('fast') || (image && !c.materialsEnabled)) {
      throw Error('VGENV_LONG_VIDEO_UNAVAILABLE');
    }
    return c;
  }
  async upload(image: Buffer) {
    const data = await this.request('/v1/assets/uploads', {
      fileName: 'first-frame.jpg', contentType: 'image/jpeg', sizeBytes: image.length,
    });
    const id = data.asset?.id;
    if (!validId(id, 'asset')) throw Error('VGENV_INVALID_ASSET');
    let url: URL;
    try { url = new URL(data.upload?.url); } catch { throw Error('VGENV_UPLOAD_URL_INVALID'); }
    if (url.protocol !== 'https:' || url.username || url.password
      || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(url.hostname)) throw Error('VGENV_UPLOAD_URL_INVALID');
    const headers = data.upload?.headers;
    if (!headers || typeof headers !== 'object'
      || Object.entries(headers).some(([k, v]) => /^(authorization|cookie|host)$/i.test(k)
        || typeof v !== 'string' || /[\r\n]/.test(v))) throw Error('VGENV_UPLOAD_HEADERS_INVALID');
    let uploaded: Response;
    try {
      // Only storage-supplied headers; never forward the project key or Telegram URLs.
      uploaded = await this.transport(url.href, {
        method: 'PUT', headers, body: new Uint8Array(image),
        redirect: 'error', signal: AbortSignal.timeout(120000),
      });
    } catch { throw Error('VGENV_UPLOAD_FAILED'); }
    if (!uploaded.ok) throw Error('VGENV_UPLOAD_FAILED');
    const asset = await this.request(`/v1/assets/${id}/complete`, {});
    if (asset.id !== id || asset.status !== 'ready') throw Error('VGENV_ASSET_NOT_READY');
    return id;
  }
  async quote(body: ReturnType<typeof vgenvBody>) {
    const { prompt: _prompt, ...request } = body;
    const q = await this.request('/v3/long-videos/quote', request);
    if (q.object !== 'video.long.quote' || q.duration !== 30 || q.resolution !== '768p'
      || q.model !== 'base' || q.tier !== 'fast' || q.price?.currency !== 'CNY'
      || !Number.isSafeInteger(q.price.amount_micros) || q.price.amount_micros <= 0
      || q.price.amount_micros > VGENV_MAX_MICROS || typeof q.price.catalog_version !== 'string') {
      throw Error('VGENV_QUOTE_LIMIT_EXCEEDED');
    }
    const credits = await this.request('/v1/credits');
    const balance = Array.isArray(credits.data) ? credits.data.find((b: any) =>
      b.currency === q.price.currency && Number.isSafeInteger(b.availableMicros) && b.availableMicros >= 0) : undefined;
    this.availableCreditMicros = balance?.availableMicros ?? null;
    if (!balance || balance.availableMicros < q.price.amount_micros) throw Error('VGENV_INSUFFICIENT_CREDITS');
    return { currency: q.price.currency, max_amount_micros: q.price.amount_micros,
      price_catalog_version: q.price.catalog_version };
  }
  async create(body: Record<string, unknown>, key: string): Promise<string> {
    if (!/^[a-zA-Z0-9_-]{8,128}$/.test(key)) throw Error('VGENV_INVALID_REQUEST_KEY');
    let response: Response;
    try {
      // One paid POST. An ambiguous response is never retried with a new key.
      response = await this.transport(`${BASE}/v3/long-videos`, {
        method: 'POST', redirect: 'error',
        headers: { Authorization: `Bearer ${this.key.trim()}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body: JSON.stringify(body), signal: AbortSignal.timeout(120000),
      });
    } catch { throw Error('VGENV_SUBMIT_AMBIGUOUS'); }
    let result;
    try { result = await this.json(response); }
    catch (error) {
      if (response.ok) throw Error('VGENV_SUBMIT_AMBIGUOUS');
      throw error;
    }
    if (!validId(result.id, 'job')) throw Error('VGENV_SUBMIT_AMBIGUOUS');
    return result.id;
  }
  async poll(id: string, onProgress?: (progress: number) => void, maxAttempts = 540): Promise<string> {
    if (!validId(id, 'job')) throw Error('VGENV_INVALID_JOB');
    let errors = 0;
    for (let n = 0; n < maxAttempts; n++) {
      let task;
      try { task = await this.request(`/v3/long-videos/${id}`); errors = 0; }
      catch (e) {
        if (/HTTP_40[134]/.test(String(e)) || ++errors >= 6) throw e;
        await this.pause(10000); continue;
      }
      if (!states.includes(task.status) || task.id !== id) throw Error('VGENV_INVALID_STATUS');
      if (task.status === 'succeeded') {
        if (task.duration !== 30 || task.resolution !== '768p'
          || typeof task.output?.url !== 'string' || !task.output.url.startsWith('https://')) {
          throw Error('VGENV_INVALID_OUTPUT');
        }
        return task.output.url;
      }
      if (task.status === 'failed' || task.status === 'cancelled') throw Error('VGENV_GENERATION_FAILED');
      if (Number.isFinite(task.progress)) onProgress?.(Math.max(0, Math.min(99, task.progress)));
      await this.pause(5000);
    }
    throw Error('VGENV_POLL_TIMEOUT');
  }
  async generate(input: VgenvInput, persist: VgenvPersist, progress?: (n: number) => void, key: string = randomUUID()) {
    validateVgenv(input);
    await persist({ key, stage: 'preparing' });
    const c = await this.capabilities(!!input.image);
    if (!c.aspectRatios?.includes(input.ratio)) throw Error('VGENV_RATIO_UNAVAILABLE');
    const assetId = input.image ? await this.upload(input.image) : undefined;
    const body = vgenvBody(input, assetId);
    const request = { ...body, price_limit: await this.quote(body) };
    // Journal exact parameters before the paid call, not just a transient log.
    await persist({ key, stage: 'submitting', request });
    const id = await this.create(request, key);
    console.log(`[vgenv] accepted job=${id} request=${key}`);
    await persist({ key, stage: 'accepted', id });
    const url = await this.poll(id, progress);
    await persist({ key, stage: 'succeeded', id });
    return url;
  }
}
