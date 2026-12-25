export const SEAVI_API_BASE = 'https://api.seavilabs.site/v1';

export class SeaviError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus?: number,
    readonly stage?: 'metadata' | 'submit' | 'poll',
  ) {
    super(code);
    this.name = 'SeaviError';
  }
}

type JsonObject = Record<string, unknown>;
type FetchLike = typeof fetch;

function object(value: unknown): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonObject : undefined;
}

function nestedData(value: unknown): JsonObject | undefined {
  const root = object(value);
  return object(root?.data) ?? root;
}

function safeProviderCode(body: unknown): string | undefined {
  const root = object(body);
  const error = object(root?.error);
  const code = error?.code ?? root?.code ?? root?.error_code;
  return typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : undefined;
}

function numeric(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value
    : typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function requestId(body: unknown): string | undefined {
  const data = nestedData(body);
  const candidate = data?.request_id ?? data?.id;
  return typeof candidate === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(candidate)
    ? candidate : undefined;
}

function resultUrl(body: unknown): string | undefined {
  const data = nestedData(body);
  const result = object(data?.result);
  const candidate = data?.result_url ?? data?.output_url ?? result?.url;
  if (typeof candidate !== 'string' || candidate.length > 4_000) return undefined;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export type SeaviModelQuote = {
  modelId: string;
  tokenCost?: number;
  balance?: number;
};

export class SeaviClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetcher: FetchLike = fetch,
    private readonly apiBase = SEAVI_API_BASE,
  ) {
    if (!apiKey.startsWith('sea-')) throw new SeaviError('SEAVI_KEY_FORMAT_INVALID');
  }

  private async request(path: string, init: RequestInit = {}, stage: SeaviError['stage'] = 'metadata') {
    let response: Response;
    try {
      response = await this.fetcher(`${this.apiBase}${path}`, {
        ...init,
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${this.apiKey}`,
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...init.headers,
        },
        signal: init.signal ?? AbortSignal.timeout(30_000),
        redirect: 'error',
      });
    } catch {
      throw new SeaviError(stage === 'submit' ? 'SEAVI_SUBMIT_AMBIGUOUS' : 'SEAVI_NETWORK_ERROR', undefined, stage);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new SeaviError('SEAVI_RESPONSE_INVALID', response.status, stage);
    }
    if (!response.ok) {
      const providerCode = safeProviderCode(body);
      const code = providerCode ? `SEAVI_${providerCode}` : `SEAVI_HTTP_${response.status}`;
      throw new SeaviError(code, response.status, stage);
    }
    return body;
  }

  async checkModel(modelId: string): Promise<SeaviModelQuote> {
    const [modelBody, balanceBody] = await Promise.all([
      this.request(`/models/${encodeURIComponent(modelId)}`, {}, 'metadata'),
      this.request('/balance', {}, 'metadata'),
    ]);
    const modelData = nestedData(modelBody);
    const model = object(modelData?.model) ?? modelData;
    const balance = nestedData(balanceBody);
    const returnedId = model?.model_id ?? model?.id;
    if (typeof returnedId === 'string' && returnedId !== modelId) {
      throw new SeaviError('SEAVI_MODEL_ID_MISMATCH', undefined, 'metadata');
    }
    const balanceObject = object(balance?.balance);
    const pricing = object(model?.pricing);
    const cost = object(model?.cost);
    return {
      modelId,
      tokenCost: numeric(model?.token_cost ?? model?.tokens_cost ?? model?.cost_tokens
        ?? model?.price_tokens ?? pricing?.token_cost ?? cost?.tokens),
      balance: numeric(balanceObject?.tokens ?? balanceObject?.token_balance
        ?? balance?.token_balance ?? balance?.tokens ?? balance?.balance),
    };
  }

  async generateMotionControl(
    input: { imageUrl: string; videoUrl: string; prompt: string },
    onAccepted: () => void,
    onStatus?: (status: 'queued' | 'processing') => void,
    options: { pollIntervalMs?: number; timeoutMs?: number } = {},
  ): Promise<{ resultUrl: string; requestId: string }> {
    for (const url of [input.imageUrl, input.videoUrl]) {
      let parsed: URL;
      try { parsed = new URL(url); } catch { throw new SeaviError('SEAVI_INPUT_URL_INVALID', undefined, 'submit'); }
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        throw new SeaviError('SEAVI_INPUT_URL_INVALID', undefined, 'submit');
      }
    }
    if (input.prompt.length > 15_000) throw new SeaviError('SEAVI_PROMPT_TOO_LONG', undefined, 'submit');

    const submitted = await this.request('/generate', {
      method: 'POST',
      body: JSON.stringify({
        model: 'mc26pro_server25',
        input: { image_url: input.imageUrl, video_url: input.videoUrl },
        params: input.prompt.trim() ? { prompt: input.prompt.trim() } : {},
      }),
    }, 'submit');

    // Any successful HTTP response may represent an accepted paid job. From here,
    // an incomplete response or polling failure must never trigger another submit.
    onAccepted();
    const id = requestId(submitted);
    if (!id) throw new SeaviError('SEAVI_SUBMIT_ACCEPTED_WITHOUT_ID', undefined, 'submit');

    const deadline = Date.now() + (options.timeoutMs ?? 20 * 60_000);
    const pollIntervalMs = Math.max(1_000, options.pollIntervalMs ?? 8_000);
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
      const statusBody = await this.request(
        `/generate/${encodeURIComponent(id)}/status`, {}, 'poll',
      );
      const data = nestedData(statusBody);
      const status = typeof data?.status === 'string' ? data.status.toLowerCase() : '';
      if (status === 'completed') {
        const url = resultUrl(statusBody);
        if (!url) throw new SeaviError('SEAVI_COMPLETED_WITHOUT_RESULT', undefined, 'poll');
        return { resultUrl: url, requestId: id };
      }
      if (status === 'failed' || status === 'cancelled') {
        const code = safeProviderCode(statusBody) ?? `SEAVI_JOB_${status.toUpperCase()}`;
        throw new SeaviError(code, undefined, 'poll');
      }
      if (status === 'queued' || status === 'processing') {
        onStatus?.(status);
        continue;
      }
      throw new SeaviError('SEAVI_JOB_STATUS_INVALID', undefined, 'poll');
    }
    throw new SeaviError('SEAVI_JOB_TIMEOUT', undefined, 'poll');
  }
}
