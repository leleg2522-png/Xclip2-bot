import axios, { type AxiosInstance } from 'axios';
import { createHash, randomUUID } from 'node:crypto';
import { MageDiagnosticError } from './mage-p2-diagnostic';
import { MageKeyError, MageSeedance25, mageApiFailure, mageRequestId, mageUrl } from './mage-seedance25';

export type MageImageProduct = 'banana3_8k' | 'seedream55_4k';
export type MageImageRatio = '1:1' | '16:9' | '9:16';
export interface MageImageInput {
  model: MageImageProduct;
  prompt: string;
  ratio: MageImageRatio;
  imageUrls: string[];
}

const MAGE_IMAGE_MODELS = {
  banana3_8k: {
    label: 'Nano Banana 3 8K', architecture: 'nano_banana_v2',
    modelId: 'nano-banana-v3', resolution: '8K', maxImages: 14,
  },
  seedream55_4k: {
    label: 'Seedream 5.5 4K', architecture: 'seedream',
    modelId: 'seedream-5.5', resolution: '4K', maxImages: 10,
  },
} as const;

export function mageImageModel(model: MageImageProduct) {
  return MAGE_IMAGE_MODELS[model];
}

export function mageImageConfig(input: MageImageInput, imageUrls: string[] = input.imageUrls) {
  const model = MAGE_IMAGE_MODELS[input.model];
  if (!model || typeof input.prompt !== 'string' || !input.prompt.trim()
    || input.prompt.length > 20_000 || !['1:1', '16:9', '9:16'].includes(input.ratio)
    || !Array.isArray(imageUrls) || imageUrls.length > model.maxImages) {
    throw Error('MAGE_IMAGE_INPUT_INVALID');
  }
  const images = imageUrls.map(mageUrl);
  return {
    architecture: model.architecture,
    config: {
      prompt: input.prompt.trim(),
      model_id: model.modelId,
      resolution: model.resolution,
      aspect_ratio: input.ratio,
      ...(images.length ? { image: images[0], ...(images.length > 1 ? { additional_images: images.slice(1) } : {}) } : {}),
    },
  };
}

type MageRequest = Pick<AxiosInstance, 'request'>;
type MageProgress = { status: 'pending' | 'completed' | 'failed'; url?: string };

export class MageImageApi {
  private readonly media: MageSeedance25;
  private readonly fingerprintValue: string;
  constructor(private readonly key: string, private readonly http: MageRequest = axios) {
    if (!key.trim()) throw Error('MAGE_KEY_REQUIRED');
    this.media = new MageSeedance25(key, http);
    this.fingerprintValue = createHash('sha256').update(key).digest('hex');
  }
  fingerprint() { return this.fingerprintValue; }
  check() { return this.media.check(); }
  upload(bytes: Buffer, mime: 'image/jpeg' | 'image/png') { return this.media.upload(bytes, mime); }
  download(url: string) { return this.media.download(url); }

  async quote(request: ReturnType<typeof mageImageConfig>) {
    let raw: unknown;
    try {
      raw = (await this.http.request({
        method: 'POST', url: 'https://mcp.mage.space/mcp',
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream' },
        data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: {
          name: 'estimate_cost', arguments: request,
        } },
        timeout: 60_000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
      })).data;
      if (typeof raw === 'string') {
        const payload = raw.trim().startsWith('{') ? raw
          : raw.split('\n').find(line => line.startsWith('data: '))?.slice(6);
        raw = JSON.parse(payload ?? '');
      }
    } catch (error) { throw mageApiFailure(error, true); }
    const quote = (raw as any)?.result?.structuredContent?.estimate;
    if ((quote?.status === 'priced' || quote?.status === 'insufficient')
      && Number.isFinite(quote.balance) && Number.isSafeInteger(quote.gems)
      && quote.gems > 0 && quote.balance < quote.gems) throw new MageKeyError('low_credit', true);
    if (quote?.status !== 'priced' || !Number.isSafeInteger(quote.gems)
      || quote.gems <= 0 || quote.enough_gems !== true
      || !Number.isFinite(quote.balance) || quote.balance < quote.gems) {
      throw Error('MAGE_IMAGE_QUOTE_OR_BALANCE_REJECTED');
    }
    return quote.gems as number;
  }

  async submit(request: ReturnType<typeof mageImageConfig>, idempotencyKey: string = randomUUID()) {
    const architecture = request.architecture;
    if (architecture !== 'nano_banana_v2' && architecture !== 'seedream') throw Error('MAGE_IMAGE_ARCHITECTURE_INVALID');
    try {
      const response = await this.http.request({
        method: 'POST', url: `https://api.mage.space/v1/${architecture}/generate`,
        headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json',
          'Idempotency-Key': mageRequestId(idempotencyKey) },
        data: request.config, timeout: 90_000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
      });
      return mageRequestId(response.data?.request_id);
    } catch (error) { throw mageApiFailure(error, false); }
  }

  async progress(id: string): Promise<MageProgress> {
    let result: any;
    try {
      result = (await this.http.request({
        method: 'GET', url: `https://api.mage.space/v1/requests/${mageRequestId(id)}/status`,
        headers: { Authorization: `Bearer ${this.key}` },
        timeout: 60_000, maxRedirects: 0, maxContentLength: 2 * 1024 * 1024,
      })).data;
    } catch (error) { throw mageApiFailure(error, false); }
    if (result?.status === 'completed') {
      const url = result.result?.url ?? result.results?.[0]?.url;
      return { status: 'completed', url: mageUrl(url) };
    }
    if (['failed', 'cancelled'].includes(result?.status)) {
      throw new MageDiagnosticError('MAGE_IMAGE_GENERATION_FAILED', {
        response: { status: 200, data: { status: result.status, error: result.error?.code } },
      });
    }
    if (!['pending', 'in_progress', 'queued'].includes(result?.status)) {
      throw new MageDiagnosticError('MAGE_IMAGE_STATUS_INVALID');
    }
    return { status: 'pending' };
  }
}
