import { randomUUID } from 'node:crypto';

const ONEOVER_REST_BASE = 'https://api.oneover.com/functions/v1';
export const ONEOVER_WAN3_MODEL = 'wan-3.0';
export const ONEOVER_WAN3_DURATION_SECONDS = 30;
export const ONEOVER_WAN3_RESOLUTION = '480p';
export const ONEOVER_WAN3_ESTIMATED_CREDITS = 360;
export const ONEOVER_WAN3_PROMPT_LIMIT = 15_000;

export type OneOverWan3Ratio = '9:16' | '16:9';

export class OneOverWan3Error extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'OneOverWan3Error';
  }
}

export interface OneOverWan3Input {
  prompt: string;
  ratio: OneOverWan3Ratio;
  onStatus?: (stage: 'submit' | 'poll') => void;
  onPoll?: (elapsedSeconds: number) => void;
}

export interface OneOverWan3Result {
  url: string;
  requestId: string;
  creditsEstimate?: number;
  credits?: number;
}

export function validateOneOverWan3Prompt(value: string): string {
  const prompt = value.trim();
  if (!prompt || prompt.length > ONEOVER_WAN3_PROMPT_LIMIT) {
    throw new OneOverWan3Error('ONEOVER_WAN3_PROMPT_INVALID');
  }
  return prompt;
}

export function buildOneOverWan3Payload(input: OneOverWan3Input) {
  const prompt = validateOneOverWan3Prompt(input.prompt);
  if (!['9:16', '16:9'].includes(input.ratio)) {
    throw new OneOverWan3Error('ONEOVER_WAN3_INVALID_RATIO');
  }
  return {
    model: ONEOVER_WAN3_MODEL,
    prompt,
    duration: ONEOVER_WAN3_DURATION_SECONDS,
    resolution: ONEOVER_WAN3_RESOLUTION,
    aspect_ratio: input.ratio,
    generate_audio: false,
    omni_task: 'text_to_video' as const,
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

export class OneOverWan3Client {
  constructor(
    private readonly apiKey: string,
    private readonly transport: typeof fetch = fetch,
    private readonly pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
    private readonly now = () => Date.now(),
  ) {
    if (!/^oo_live_[^\s]+$/.test(apiKey.trim())) {
      throw new OneOverWan3Error('ONEOVER_WAN3_UNCONFIGURED');
    }
    this.apiKey = apiKey.trim();
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return { Authorization: `Bearer ${this.apiKey}`, ...extra };
  }

  async generate(input: OneOverWan3Input): Promise<OneOverWan3Result> {
    const payload = buildOneOverWan3Payload(input);
    const idempotencyKey = randomUUID();
    input.onStatus?.('submit');

    let response: Response;
    try {
      response = await this.transport(`${ONEOVER_REST_BASE}/api-v1-video`, {
        method: 'POST',
        headers: this.headers({
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        }),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      // The submit may have been accepted upstream; never create a second job here.
      throw new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_AMBIGUOUS');
    }

    if (!response.ok) throw new OneOverWan3Error(`ONEOVER_WAN3_SUBMIT_HTTP_${response.status}`);
    const submitted = await response.json().catch(() => undefined) as any;
    const requestId = typeof submitted?.request_id === 'string' ? submitted.request_id : '';
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(requestId)) {
      throw new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_AMBIGUOUS');
    }
    const creditsEstimate = Number.isFinite(submitted?.credits_estimate)
      ? Number(submitted.credits_estimate) : undefined;

    console.log(`[oneover-wan3] accepted request=${requestId} estimate=${creditsEstimate ?? '?'}`);
    input.onStatus?.('poll');
    const result = await this.poll(requestId, input.onPoll);
    return { ...result, requestId, creditsEstimate };
  }

  private async poll(
    requestId: string,
    onPoll?: OneOverWan3Input['onPoll'],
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
        if (++transientFailures >= 6) throw new OneOverWan3Error('ONEOVER_WAN3_POLL_NETWORK');
        continue;
      }

      if (response.status === 429 || response.status >= 500) {
        if (++transientFailures >= 6) {
          throw new OneOverWan3Error(`ONEOVER_WAN3_POLL_HTTP_${response.status}`);
        }
        const retryAfter = Number(response.headers.get('retry-after'));
        await this.pause(Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(60_000, retryAfter * 1000) : 8_000);
        continue;
      }
      if (!response.ok) throw new OneOverWan3Error(`ONEOVER_WAN3_POLL_HTTP_${response.status}`);

      const body = await response.json().catch(() => undefined) as any;
      if (!body || typeof body.status !== 'string') {
        throw new OneOverWan3Error('ONEOVER_WAN3_POLL_INVALID_RESPONSE');
      }
      transientFailures = 0;
      const status = body.status.toLowerCase();
      if (status === 'complete') {
        if (!isSafeHttpsUrl(body.video_url)) throw new OneOverWan3Error('ONEOVER_WAN3_RESULT_INVALID');
        return {
          url: body.video_url,
          credits: Number.isFinite(body.credits_charged) ? Number(body.credits_charged) : undefined,
        };
      }
      if (status === 'failed') throw new OneOverWan3Error('ONEOVER_WAN3_GENERATION_FAILED');
      if (status !== 'processing') throw new OneOverWan3Error('ONEOVER_WAN3_UNKNOWN_STATUS');
    }

    throw new OneOverWan3Error('ONEOVER_WAN3_TIMEOUT');
  }
}

export function generateOneOverWan3(
  input: OneOverWan3Input,
  options: { transport?: typeof fetch; pause?: (ms: number) => Promise<void> } = {},
): Promise<OneOverWan3Result> {
  return new OneOverWan3Client(
    process.env.ONEOVER_API_KEY ?? '',
    options.transport,
    options.pause,
  ).generate(input);
}
