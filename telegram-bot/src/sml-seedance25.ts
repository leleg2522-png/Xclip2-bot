export const SML_P4 = {
  label: 'SD 2,5 P4', price: 18_000, duration: 30, resolution: '720p',
  model: 'seedance-2.5-vip', maxProviderCost: 10_000,
  maxImages: 30, maxPrompt: 14_000, maxBytes: 19 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
} as const;
export const SML_P4_RATIOS = ['16:9', '9:16', '1:1', '3:4', '4:3', '21:9', '4:5'] as const;
export type SmlRatio = typeof SML_P4_RATIOS[number];
const BASE = 'https://api.smlgen1.biz.id/sml-api/v1';

export class SmlError extends Error {
  constructor(readonly code: string, readonly httpStatus?: number) { super(code); }
}
export function smlPublicUrl(value: unknown): string {
  try {
    if (typeof value !== 'string') throw Error();
    const u = new URL(value), host = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || u.username || u.password || u.port
      || host === 'localhost' || host.endsWith('.internal') || host.endsWith('.local')
      || host.includes(':') || /^[\d.]+$/.test(host)
      || host === 'api.telegram.org' || host.endsWith('.telegram.org')) throw Error();
    return u.href;
  } catch { throw new SmlError('SML_MEDIA_INVALID'); }
}
export function smlConfig(prompt: string, ratio: SmlRatio, images: string[]) {
  const text = prompt.trim();
  if (text.length < 3 || text.length > SML_P4.maxPrompt
    || !SML_P4_RATIOS.includes(ratio) || images.length > SML_P4.maxImages) {
    throw new SmlError('SML_INPUT_INVALID');
  }
  return { type: SML_P4.model, duration: SML_P4.duration, resolution: SML_P4.resolution,
    aspect_ratio: ratio, prompt: text, images: images.map(smlPublicUrl) };
}
const providerCodes = new Set(['content_blocked', 'insufficient_balance', 'invalid_api_key',
  'model_not_allowed', 'model_quota_exceeded', 'quota_exceeded', 'quota_unavailable',
  'duplicate_in_progress', 'idempotency_conflict', 'worker_unreachable', 'worker_timeout']);
export class SmlSeedance25 {
  constructor(private readonly key: string | undefined, private readonly http: typeof fetch = fetch) {}
  configured() { return Boolean(this.key?.trim()); }
  private async api(path: string, body?: unknown, extra: Record<string, string> = {}) {
    if (!this.configured() || !/^\/(?:balance|prices|render|status\/[a-zA-Z0-9_-]{1,200})$/.test(path)) {
      throw new SmlError('SML_CONFIGURATION_INVALID');
    }
    let response: Response;
    try {
      response = await this.http(BASE + path, { method: body ? 'POST' : 'GET',
        headers: { 'X-SML-Key': this.key!, 'Content-Type': 'application/json', ...extra },
        ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error',
        signal: AbortSignal.timeout(body ? 120_000 : 45_000) });
    } catch { throw new SmlError(path === '/render' ? 'SML_SUBMIT_UNCERTAIN' : 'SML_NETWORK'); }
    let result: any;
    try { result = JSON.parse(await response.text()); }
    catch { throw new SmlError(path === '/render' ? 'SML_SUBMIT_UNCERTAIN' : 'SML_RESPONSE_INVALID', response.status); }
    if (!response.ok || result?.ok === false) {
      const code = result?.error?.code ?? result?.error;
      throw new SmlError(providerCodes.has(code) ? `SML_${String(code).toUpperCase()}` : 'SML_API_REJECTED', response.status);
    }
    return result;
  }
  async check() {
    const account = await this.api('/balance'), catalog = await this.api('/prices');
    // /balance echoes the API key. Never return or log that response.
    const balance = account?.balance, cost = catalog?.prices?.[SML_P4.model]?.[SML_P4.resolution];
    if (!Number.isFinite(balance) || !Number.isSafeInteger(cost) || cost <= 0
      || cost > SML_P4.maxProviderCost) throw new SmlError('SML_PRICE_OR_ACCESS_INVALID');
    if (balance < cost) throw new SmlError('SML_INSUFFICIENT_BALANCE');
    return { balance: balance as number, cost: cost as number };
  }
  async submit(config: ReturnType<typeof smlConfig>, idempotencyKey: string) {
    const result = await this.api('/render', config, { 'Idempotency-Key': idempotencyKey });
    if (typeof result.job_id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(result.job_id)) {
      throw new SmlError('SML_SUBMIT_UNCERTAIN');
    }
    return result.job_id as string;
  }
  async progress(id: string): Promise<{ status: 'pending' | 'completed'; url?: string }> {
    const result = await this.api(`/status/${id}`);
    if (result.status === 'done') return { status: 'completed', url: smlPublicUrl(result.output_url) };
    if (['failed', 'error', 'cancelled', 'canceled'].includes(result.status)) {
      throw new SmlError('SML_GENERATION_FAILED');
    }
    if (!['accepted', 'submitted', 'processing', 'queued', 'pending', 'running', 'in_progress'].includes(result.status)) {
      throw new SmlError('SML_STATUS_INVALID');
    }
    return { status: 'pending' };
  }
  async download(url: string): Promise<Buffer> {
    // A different CDN may host the result. Never forward the API key to it.
    let target = smlPublicUrl(url);
    for (let attempt = 0; attempt < 4; attempt++) {
      let response: Response;
      try { response = await this.http(target, { redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(120_000) }); }
      catch { throw new SmlError('SML_DOWNLOAD_FAILED'); }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        target = smlPublicUrl(new URL(response.headers.get('location') ?? '', target).href);
        continue;
      }
      if (!response.ok || !response.body) throw new SmlError('SML_DOWNLOAD_FAILED');
      const max = 100 * 1024 * 1024;
      if (Number(response.headers.get('content-length')) > max) throw new SmlError('SML_OUTPUT_TOO_LARGE');
      const reader = response.body.getReader(), chunks: Buffer[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > max) { await reader.cancel(); throw new SmlError('SML_OUTPUT_TOO_LARGE'); }
          chunks.push(Buffer.from(value));
        }
      } catch { throw new SmlError('SML_DOWNLOAD_FAILED'); }
      if (!size) throw new SmlError('SML_DOWNLOAD_FAILED');
      return Buffer.concat(chunks);
    }
    throw new SmlError('SML_DOWNLOAD_FAILED');
  }
}
