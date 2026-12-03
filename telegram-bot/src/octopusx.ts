import { newtakeModel, validateNewtakeVideo, type NewtakeVideoInput } from './newtake-video';

export const OCTOPUSX_PRICE = 18_000;
export const OCTOPUSX_LABEL = 'Seedance 2.5 Biasa';
export function octopusxMenuModel() {
  return { ...newtakeModel('standard'), label: OCTOPUSX_LABEL, price: OCTOPUSX_PRICE };
}
export class OctopusxError extends Error {
  constructor(readonly kind: 'invalid' | 'low_credit' | 'cooldown' | 'rejected' | 'ambiguous' | 'unavailable',
    readonly rejectedBeforeAcceptance: boolean = false) { super(`OCTOPUSX_${kind.toUpperCase()}`); }
}
function layers(data: any): any[] {
  const rows = [];
  for (let i = 0; data && typeof data === 'object' && i < 5; i++, data = data.data) rows.push(data);
  return rows;
}
export function octopusxResultUrl(value: unknown) {
  if (typeof value !== 'string') throw Error('OCTOPUSX_RESULT_MISSING');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || ![
    'volces.com', 'byteplus.com', 'byteoc.com', 'bytedanceapi.com', 'octopusx.ai',
  ].some(host => url.hostname === host || url.hostname.endsWith('.' + host))) throw Error('OCTOPUSX_MEDIA_HOST_REFUSED');
  return url.href;
}
export function octopusxPayload(input: NewtakeVideoInput, references: string[]) {
  validateNewtakeVideo(input);
  if (input.model !== 'standard' || references.length !== input.images.length) throw Error('OCTOPUSX_INVALID_INPUT');
  for (const value of references) {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('OCTOPUSX_REFERENCE_URL_INVALID');
  }
  return {
    model: 'seedance-2.5',
    content: [
      { type: 'text', text: input.prompt.trim() },
      ...references.map(url => ({ type: 'image_url', image_url: { url }, role: 'reference_image' })),
    ],
    metadata: { duration: 30, resolution: '480p', ratio: input.ratio, generate_audio: true, watermark: false },
  };
}
export interface OctopusxProgress { status: 'pending' | 'completed' | 'failed'; url?: string; tokens?: number }
export class OctopusxClient {
  constructor(private readonly apiKey: string, private readonly send: typeof fetch = fetch) {}
  private async request(path: string, body?: unknown, paid = false): Promise<any> {
    let response: Response;
    try {
      response = await this.send('https://octopusx.ai' + path, {
        method: body === undefined ? 'GET' : 'POST', redirect: 'error',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(paid ? 90000 : 45000),
      });
    } catch { throw new OctopusxError(paid ? 'ambiguous' : 'unavailable'); }
    let data: any;
    try { data = await response.json(); }
    catch { throw new OctopusxError(paid ? 'ambiguous' : 'unavailable'); }
    const nodes = layers(data);
    const errorCode = nodes.map(item => item.error?.code ?? item.error?.type ?? item.code)
      .find(code => ['insufficient_quota', 'insufficient_balance', 'invalid_api_key', 'invalid_token', 'unauthorized'].includes(code));
    const accepted = nodes.some(item => typeof item.task_id === 'string' && item.task_id);
    // An accepted ID is stronger evidence than a contradictory HTTP/error wrapper.
    if (paid && accepted) return data;
    if (!response.ok || errorCode) {
      // Only explicit credential/quota rejections without an accepted ID permit another key.
      if (!accepted && [401, 402, 403].includes(response.status)) {
        if (['insufficient_quota', 'insufficient_balance'].includes(errorCode)) throw new OctopusxError('low_credit', true);
        if (response.status === 401 || ['invalid_api_key', 'invalid_token', 'unauthorized'].includes(errorCode)) {
          throw new OctopusxError('invalid', true);
        }
      }
      if (!paid && response.status === 429) throw new OctopusxError('cooldown', true);
      if (!accepted && [400, 422].includes(response.status)) throw new OctopusxError('rejected', true);
      throw new OctopusxError(paid ? 'ambiguous' : 'unavailable');
    }
    return data;
  }
  async check() {
    const data = await this.request('/v1/models');
    if (!Array.isArray(data.data) || !data.data.some((model: any) => model.id === 'seedance-2.5')) {
      throw new OctopusxError('rejected', true);
    }
    // Authentication and model visibility do not prove positive funds.
    return { modelVisible: true };
  }
  async submit(payload: unknown): Promise<string> {
    const data = await this.request('/v1/video/generations', payload, true);
    const id = layers(data).map(item => item.task_id).find(value => typeof value === 'string' && /^task_[\w-]{1,160}$/.test(value));
    if (!id) throw new OctopusxError('ambiguous');
    return id;
  }
  async progress(id: string): Promise<OctopusxProgress> {
    if (!/^task_[\w-]{1,160}$/.test(id)) throw Error('OCTOPUSX_INVALID_TASK_ID');
    const data = await this.request('/v1/video/generations/' + encodeURIComponent(id));
    const nodes = layers(data);
    const terminal = [...nodes].reverse().find(item => ['completed', 'succeeded', 'success', 'failed', 'error', 'cancelled', 'canceled', 'expired']
      .includes(String(item.status).toLowerCase()));
    if (terminal && ['failed', 'error', 'cancelled', 'canceled', 'expired'].includes(String(terminal.status).toLowerCase())) {
      return { status: 'failed' };
    }
    const url = nodes.map(item => item.content?.video_url).find(value => typeof value === 'string' && value);
    if (url) {
      const tokens = nodes.map(item => item.usage?.completion_tokens).find(Number.isSafeInteger);
      return { status: 'completed', url: octopusxResultUrl(url), tokens };
    }
    return { status: 'pending' };
  }
}
