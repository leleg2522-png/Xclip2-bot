import { randomUUID } from 'node:crypto';
import type { OneOverWan3KeyPool } from './oneover-wan3-key-pool';
import { ONEOVER_SEEDANCE25_MAX_IMAGES } from './seedance25-picsart';

const ONEOVER_REST_BASE = 'https://api.oneover.com/functions/v1';
export const ONEOVER_SEEDANCE25_MODEL = 'seedance-2.5';
export const ONEOVER_SEEDANCE25_DURATION_SECONDS = 30;
export const ONEOVER_SEEDANCE25_RESOLUTION = '480p';
export const ONEOVER_SEEDANCE25_PROMPT_LIMIT = 15_000;
const MAX_PRE_SUBMIT_KEY_ATTEMPTS = 5;

export type OneOverSeedance25Ratio = '9:16' | '16:9';

export interface OneOverSeedance25Image {
  buffer: Buffer;
  mime: string;
}

export interface OneOverSeedance25Input {
  prompt: string;
  ratio: OneOverSeedance25Ratio;
  audio: boolean;
  referenceImages?: OneOverSeedance25Image[];
  onStatus?: (stage: 'submit' | 'poll') => void;
  onPoll?: (elapsedSeconds: number) => void;
  onAccepted?: (result: { requestId: string; creditsEstimate?: number }) => Promise<void> | void;
}

export interface OneOverSeedance25Result {
  url: string;
  requestId: string;
  creditsEstimate?: number;
  credits?: number;
}

export class OneOverSeedance25Error extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'OneOverSeedance25Error';
  }
}

export function buildOneOverSeedance25Payload(input: OneOverSeedance25Input) {
  const prompt = input.prompt.trim();
  const referenceImages = input.referenceImages ?? [];
  if (!prompt || prompt.length > ONEOVER_SEEDANCE25_PROMPT_LIMIT) {
    throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_PROMPT_INVALID');
  }
  if (!['9:16', '16:9'].includes(input.ratio) || typeof input.audio !== 'boolean') {
    throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_SETTINGS_INVALID');
  }
  if (referenceImages.length > ONEOVER_SEEDANCE25_MAX_IMAGES
    || referenceImages.some(image => !Buffer.isBuffer(image.buffer)
      || !image.buffer.length
      || !['image/jpeg', 'image/png', 'image/webp'].includes(image.mime))) {
    throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_REFERENCE_INVALID');
  }

  const [primaryImage, ...additionalImages] = referenceImages;
  // The account catalog allows multiple references. The video OpenAPI schema
  // only documents reference_image; reference_images follows OneOver's
  // additional-reference naming convention and still needs a live verification.
  return {
    model: ONEOVER_SEEDANCE25_MODEL,
    prompt,
    duration: ONEOVER_SEEDANCE25_DURATION_SECONDS,
    resolution: ONEOVER_SEEDANCE25_RESOLUTION,
    aspect_ratio: input.ratio,
    generate_audio: input.audio,
    omni_task: referenceImages.length ? 'reference_to_video' as const : 'text_to_video' as const,
    ...(primaryImage ? {
      reference_image: primaryImage.buffer.toString('base64'),
      ...(additionalImages.length
        ? { reference_images: additionalImages.map(image => image.buffer.toString('base64')) }
        : {}),
    } : {}),
  };
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function getProviderFailureCode(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const root = body as Record<string, unknown>;
  const error = root.error && typeof root.error === 'object'
    ? root.error as Record<string, unknown> : undefined;
  const data = root.data && typeof root.data === 'object'
    ? root.data as Record<string, unknown> : undefined;
  const nestedError = data?.error && typeof data.error === 'object'
    ? data.error as Record<string, unknown> : undefined;
  const candidates = [
    root.error_code, root.failure_code, root.code,
    error?.error_code, error?.failure_code, error?.code,
    data?.error_code, data?.failure_code, data?.code,
    nestedError?.error_code, nestedError?.failure_code, nestedError?.code,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const code = candidate.trim();
    if (code.length <= 120
      && /^[A-Za-z0-9]+(?:[._:-][A-Za-z0-9]+)+$/.test(code)
      && !/(?:oo_live_|bearer|https?:\/\/|data:|authorization)/i.test(code)) {
      return code;
    }
  }
  return undefined;
}

export class OneOverSeedance25Client {
  constructor(
    private readonly apiKey: string,
    private readonly transport: typeof fetch = fetch,
    private readonly pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
    private readonly now = () => Date.now(),
  ) {
    if (!/^oo_live_[^\s]+$/.test(apiKey.trim())) {
      throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_UNCONFIGURED');
    }
    this.apiKey = apiKey.trim();
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { Authorization: `Bearer ${this.apiKey}`, ...extra };
  }

  async generate(input: OneOverSeedance25Input): Promise<OneOverSeedance25Result> {
    const payload = buildOneOverSeedance25Payload(input);
    input.onStatus?.('submit');
    let response: Response;
    try {
      response = await this.transport(`${ONEOVER_REST_BASE}/api-v1-video`, {
        method: 'POST',
        headers: this.headers({
          'Content-Type': 'application/json',
          'Idempotency-Key': randomUUID(),
        }),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      // A transport failure may happen after OneOver accepts the paid request.
      // Do not replay or switch credentials after an ambiguous submit.
      throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_SUBMIT_AMBIGUOUS');
    }

    if (!response.ok) {
      throw new OneOverSeedance25Error(`ONEOVER_SEEDANCE25_SUBMIT_HTTP_${response.status}`);
    }
    const submitted = await response.json().catch(() => undefined) as any;
    const requestId = typeof submitted?.request_id === 'string' ? submitted.request_id : '';
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestId)) {
      throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_SUBMIT_AMBIGUOUS');
    }
    const creditsEstimate = Number.isFinite(submitted?.credits_estimate)
      ? Number(submitted.credits_estimate) : undefined;
    try {
      await input.onAccepted?.({ requestId, creditsEstimate });
    } catch {
      // Persistence is best effort after acceptance; never abandon an accepted
      // paid job before polling it for the result.
      console.error(`[oneover-seedance25] accepted request=${requestId} tracking_update_failed`);
    }
    console.log(`[oneover-seedance25] accepted request=${requestId} estimate=${creditsEstimate ?? '?'}`);

    input.onStatus?.('poll');
    const result = await this.poll(requestId, input.onPoll);
    return { ...result, requestId, creditsEstimate };
  }

  private async poll(
    requestId: string,
    onPoll?: OneOverSeedance25Input['onPoll'],
    maxDurationMs = 45 * 60 * 1000,
  ): Promise<{ url: string; credits?: number }> {
    const startedAt = this.now();
    let transientFailures = 0;
    while (this.now() - startedAt < maxDurationMs) {
      await this.pause(8_000);
      onPoll?.(Math.floor((this.now() - startedAt) / 1000));
      let response: Response;
      try {
        const url = new URL(`${ONEOVER_REST_BASE}/api-v1-video`);
        url.searchParams.set('request_id', requestId);
        response = await this.transport(url, {
          headers: this.headers(),
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        if (++transientFailures >= 6) throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_POLL_NETWORK');
        continue;
      }
      if (response.status === 429 || response.status >= 500) {
        if (++transientFailures >= 6) {
          throw new OneOverSeedance25Error(`ONEOVER_SEEDANCE25_POLL_HTTP_${response.status}`);
        }
        const retryAfter = Number(response.headers.get('retry-after'));
        await this.pause(Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(60_000, retryAfter * 1000) : 8_000);
        continue;
      }
      if (!response.ok) throw new OneOverSeedance25Error(`ONEOVER_SEEDANCE25_POLL_HTTP_${response.status}`);
      const body = await response.json().catch(() => undefined) as any;
      if (!body || typeof body.status !== 'string') {
        throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_POLL_INVALID_RESPONSE');
      }
      transientFailures = 0;
      const status = body.status.toLowerCase();
      if (status === 'complete') {
        if (!isSafeHttpsUrl(body.video_url)) {
          throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_RESULT_INVALID');
        }
        return {
          url: body.video_url,
          credits: Number.isFinite(body.credits_charged) ? Number(body.credits_charged) : undefined,
        };
      }
      if (status === 'failed') {
        const providerCode = getProviderFailureCode(body) ?? 'unavailable';
        console.error(`[oneover-seedance25] failed request=${requestId} provider_code=${providerCode}`);
        throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_GENERATION_FAILED');
      }
      if (status !== 'processing') throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_UNKNOWN_STATUS');
    }
    throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_TIMEOUT');
  }
}

export async function generateOneOverSeedance25FromPool(
  input: OneOverSeedance25Input,
  pool: Pick<OneOverWan3KeyPool, 'reserve' | 'mark'>,
  createClient: (key: string) => Pick<OneOverSeedance25Client, 'generate'> =
    key => new OneOverSeedance25Client(key),
): Promise<OneOverSeedance25Result> {
  const excluded: string[] = [];
  let lastPreSubmitError: unknown;
  while (excluded.length < MAX_PRE_SUBMIT_KEY_ATTEMPTS) {
    const credential = await pool.reserve(excluded);
    if (!credential) {
      if (lastPreSubmitError) throw lastPreSubmitError;
      throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_NO_AVAILABLE_KEY');
    }
    try {
      return await createClient(credential.key).generate(input);
    } catch (error) {
      const code = error instanceof OneOverSeedance25Error ? error.code : '';
      if (code === 'ONEOVER_SEEDANCE25_SUBMIT_HTTP_401') {
        await pool.mark(credential.hash, 'invalid');
        excluded.push(credential.hash);
        lastPreSubmitError = error;
        continue;
      }
      if (code === 'ONEOVER_SEEDANCE25_SUBMIT_HTTP_429') {
        await pool.mark(credential.hash, 'cooldown');
        excluded.push(credential.hash);
        lastPreSubmitError = error;
        continue;
      }
      if (code === 'ONEOVER_SEEDANCE25_SUBMIT_HTTP_402'
        || code === 'ONEOVER_SEEDANCE25_SUBMIT_HTTP_403') {
        // Billing/model allowlists can differ per account; do not disable a key
        // globally because the same pool also serves Wan 3.0.
        excluded.push(credential.hash);
        lastPreSubmitError = error;
        continue;
      }
      // This includes ambiguous submits and every error after acceptance.
      throw error;
    }
  }
  if (lastPreSubmitError) throw lastPreSubmitError;
  throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_NO_AVAILABLE_KEY');
}
