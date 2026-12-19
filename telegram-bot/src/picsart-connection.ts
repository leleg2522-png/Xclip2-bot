import axios, { type AxiosAdapter, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

export type PicsartConnectionMode = 'auto' | 'isp' | 'direct';
type RouteConfig = InternalAxiosRequestConfig & {
  _picsartRoute?: 'isp' | 'blocked';
  _picsartProxyIndex?: number;
  _picsartTriedProxies?: number[];
};
const NETWORK_CODES = new Set([
  'ECONNRESET', 'ECONNREFUSED', 'ECONNABORTED', 'ETIMEDOUT',
  'EAI_AGAIN', 'ENOTFOUND', 'EPIPE', 'EHOSTUNREACH', 'ENETUNREACH',
]);

function isProxyUnavailable(response: AxiosResponse | undefined): boolean {
  if (!response || response.status !== 503) return false;
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  const hasCfRay = Object.keys(headers).some(key => key.toLowerCase() === 'cf-ray' && Boolean(headers[key]));
  if (hasCfRay) return false;
  const body = Buffer.isBuffer(response.data)
    ? response.data.toString('utf8', 0, 512)
    : typeof response.data === 'string'
      ? response.data
      : '';
  return /no server is available to handle this request/i.test(body);
}

type PicsartResponseSummary = Pick<AxiosResponse, 'status' | 'data' | 'headers'>;

function responseHeader(response: PicsartResponseSummary, name: string): string {
  for (const [key, value] of Object.entries(response.headers ?? {})) {
    if (key.toLowerCase() === name && value != null) return String(value);
  }
  return '';
}

export function isPicsartCloudflareChallenge(response: PicsartResponseSummary | undefined): boolean {
  if (!response || response.status !== 403) return false;
  const contentType = responseHeader(response, 'content-type').toLowerCase();
  const server = responseHeader(response, 'server').toLowerCase();
  const cfMitigated = responseHeader(response, 'cf-mitigated').toLowerCase();
  const body = Buffer.isBuffer(response.data)
    ? response.data.toString('utf8', 0, 4096)
    : typeof response.data === 'string'
      ? response.data.slice(0, 4096)
      : '';
  const isHtml = contentType.includes('text/html') || /^\s*<!doctype html|^\s*<html\b/i.test(body);
  const hasChallengePage = /<title\b[^>]*>\s*just a moment(?:\.{1,3})?\s*<\/title>/i.test(body)
    || /cf-chl-|__cf_chl|cdn-cgi\/challenge/i.test(body);
  const hasCloudflareEvidence = Boolean(responseHeader(response, 'cf-ray'))
    || server.includes('cloudflare')
    || cfMitigated === 'challenge';
  return cfMitigated === 'challenge' || (isHtml && hasCloudflareEvidence && hasChallengePage);
}

function hasNonEmptyResponseBody(data: unknown): boolean {
  if (data === null || data === undefined) return false;
  if (Buffer.isBuffer(data)) return data.length > 0 && data.toString('utf8', 0, 256).trim().length > 0;
  if (typeof data === 'string') return data.trim().length > 0;
  if (typeof data === 'object') return Object.keys(data as Record<string, unknown>).length > 0;
  return true;
}

export function isPermanentPicsartCredentialRejection(response: PicsartResponseSummary): boolean {
  if (![400, 401, 403].includes(response.status) || isPicsartCloudflareChallenge(response)) return false;
  if (response.status === 400 && !hasNonEmptyResponseBody(response.data)) return false;
  return true;
}

/** Switch transport only; never rerun generation orchestration or accepted jobs. */
export function createPicsartConnection(options: {
  mode: PicsartConnectionMode;
  agent?: unknown;
  agents?: readonly unknown[];
  /** ISP agents first; optional datacenter agents follow as the second tier. */
  ispAgentCount?: number;
  adapter?: AxiosAdapter;
  probe?: (agent: unknown, index: number) => Promise<boolean>;
  now?: () => number;
  log?: (message: string) => void;
  recoveryDelayMs?: number;
  rotatingIspGateway?: boolean;
  rotateIspRequests?: boolean;
}): AxiosInstance {
  if (options.mode === 'direct') throw new Error('PICSART_DIRECT_EGRESS_DISABLED');
  const agents = options.agents?.length ? [...options.agents] : options.agent ? [options.agent] : [];
  const ispCount = options.ispAgentCount ?? agents.length;
  if (!Number.isInteger(ispCount) || ispCount < 0 || ispCount > agents.length) throw Error('PROXY_POOL_ORDER_INVALID');
  if (!agents.length) throw new Error('DECODO_PROXY_CONFIG_MISSING');
  const client = axios.create({ timeout: 120_000, proxy: false, ...(options.adapter ? { adapter: options.adapter } : {}) });
  const probeClient = axios.create({ timeout: 10_000, proxy: false });
  const now = options.now ?? Date.now;
  const log = options.log ?? console.log;
  const recoveryDelay = options.recoveryDelayMs ?? 60_000;
  const probe = options.probe ?? (async (agent: unknown) => {
    const response = await probeClient.get('https://api.picsart.com/', {
      httpAgent: agent, httpsAgent: agent, validateStatus: () => true,
    });
    return response.status >= 200 && response.status < 400;
  });
  let route: 'isp' | 'blocked' = 'isp';
  let activeProxy = 0;
  let ispRotationCursor = 0;
  const unavailableUntil = agents.map(() => 0);
  let probeAt = 0;
  let probing: Promise<void> | undefined;
  let lastFailoverSummaryAt = Number.NEGATIVE_INFINITY;
  let suppressedFailoverEvents = 0;

  function fallback() {
    if (route === 'blocked') return;
    route = 'blocked';
    probeAt = now() + recoveryDelay;
    log('[picsart:proxy] No healthy ISP/datacenter endpoint available; blocking Picsart requests; direct Railway egress is disabled; retry proxy recovery after 60s');
  }

  function endpointLabel(index: number): string {
    return index < ispCount
      ? `ISP endpoint #${index + 1}/${ispCount}`
      : `DATACENTER endpoint #${index - ispCount + 1}/${agents.length - ispCount}`;
  }

  function candidatesAfter(index: number): number[] {
    return agents.map((_, offset) => (index + offset + 1) % agents.length)
      .filter(candidate => unavailableUntil[candidate] <= now());
  }

  function nextIspRequestProxy(): number | undefined {
    for (let offset = 0; offset < ispCount; offset++) {
      const candidate = (ispRotationCursor + offset) % ispCount;
      if (unavailableUntil[candidate] <= now()) {
        ispRotationCursor = (candidate + 1) % ispCount;
        return candidate;
      }
    }
    return undefined;
  }

  function logProxySummary(message: string) {
    const current = now();
    if (current - lastFailoverSummaryAt < recoveryDelay) {
      suppressedFailoverEvents++;
      return;
    }
    const suppressed = suppressedFailoverEvents;
    log(`[picsart:proxy] ${message}${suppressed ? `; ${suppressed} repeated events suppressed` : ''}`);
    lastFailoverSummaryAt = current;
    suppressedFailoverEvents = 0;
  }

  function logFailoverSummary(reason: string) {
    const activeRoute = route === 'blocked' ? 'BLOCKED' : endpointLabel(activeProxy);
    logProxySummary(`Failover to ${activeRoute} after ${reason}`);
  }

  async function findHealthy(candidates: number[]): Promise<number | undefined> {
    // ISP must be exhausted before trying datacenter. Only free checks run in
    // parallel within a tier; never replay a paid submit as a health check.
    for (const tier of [
      candidates.filter(index => index < ispCount),
      candidates.filter(index => index >= ispCount),
    ]) {
      const results = await Promise.all(tier.map(async index => {
        try {
          if (await probe(agents[index], index)) return index;
        } catch { /* Never expose credentials, proxy URLs or request configs. */ }
        unavailableUntil[index] = now() + recoveryDelay;
        return undefined;
      }));
      const healthy = results.find(index => index !== undefined && unavailableUntil[index] <= now());
      if (healthy !== undefined) return healthy;
    }
    return undefined;
  }

  async function switchAfterFailure(failedProxy: number, reason: string) {
    if (reason === 'CLOUDFLARE_CHALLENGE_403' && options.rotatingIspGateway && failedProxy < ispCount) {
      // This endpoint fronts a provider-managed pool of exit IPs. A challenge
      // against one exit must not quarantine the whole rotating gateway.
      logProxySummary('Cloudflare challenged a request on the rotating ISP gateway; keeping the gateway active for provider-side rotation');
      return;
    }
    unavailableUntil[failedProxy] = now() + recoveryDelay;
    // Late failures from an older endpoint must not displace a healthy one.
    if (route === 'isp' && activeProxy !== failedProxy && unavailableUntil[activeProxy] <= now()) return;
    if (!probing) {
      probing = (async () => {
        const next = await findHealthy(candidatesAfter(failedProxy));
        if (next === undefined) {
          fallback();
        } else {
          activeProxy = next;
          route = 'isp';
          if (next >= ispCount) probeAt = now() + recoveryDelay;
        }
      })().finally(() => { probing = undefined; });
    }
    await probing;
    logFailoverSummary(reason);
  }

  async function recover() {
    const recoverIsp = route === 'isp' && activeProxy >= ispCount && ispCount > 0;
    if (options.mode !== 'auto' || (route !== 'blocked' && !recoverIsp) || now() < probeAt) return;
    if (!probing) {
      probing = (async () => {
        // Only free connectivity probes go through ISP. No paid job is replayed.
        try {
          const candidates = candidatesAfter(activeProxy);
          const next = await findHealthy(recoverIsp ? candidates.filter(index => index < ispCount) : candidates);
          if (next !== undefined) {
            activeProxy = next;
            route = 'isp';
            log(`[picsart:proxy] Proxy connectivity recovered; switching back to ${endpointLabel(next)}`);
          }
        } catch { /* Stay direct; never log proxy credentials or request configs. */ }
        finally { probeAt = now() + recoveryDelay; }
      })().finally(() => { probing = undefined; });
    }
    await probing;
  }

  client.interceptors.request.use(async (config: RouteConfig) => {
    await recover();
    if (route === 'blocked') throw new Error('PICSART_PROXY_UNAVAILABLE: all configured proxy routes failed; direct Railway egress is disabled');
    if (options.rotateIspRequests && activeProxy < ispCount) {
      const next = nextIspRequestProxy();
      if (next !== undefined) activeProxy = next;
    }
    config._picsartRoute = 'isp';
    config._picsartProxyIndex = activeProxy;
    config._picsartTriedProxies = [...(config._picsartTriedProxies ?? []), activeProxy];
    config.proxy = false;
    config.httpAgent = agents[activeProxy];
    config.httpsAgent = config.httpAgent;
    return config;
  });

  function mayReplay(config: RouteConfig, proxyRejected: boolean): boolean {
    // Multipart streams must be rebuilt by uploadFile's bounded pre-submit retry.
    if (config.data && typeof config.data.pipe === 'function') return false;
    // An explicit proxy 407 rejected the request before it reached Picsart.
    if (proxyRejected) return true;
    const method = String(config.method ?? 'get').toLowerCase();
    if (['get', 'head', 'options'].includes(method)) return true;
    // Only explicitly free POST endpoints may be retried after transport loss.
    // In particular, NEVER replay /submit or any other paid POST on a timeout.
    try {
      const pathname = new URL(config.url!, config.baseURL).pathname;
      return method === 'post' && (pathname === '/oauth2/refresh' || pathname.endsWith('/options'));
    } catch { return false; }
  }

  function handleFailure(
    config: RouteConfig | undefined,
    proxyRejected: boolean,
    networkFailure: boolean,
    reason: string,
  ): Promise<AxiosResponse | undefined> | undefined {
    if (options.mode !== 'auto' || config?._picsartRoute !== 'isp'
      || (!proxyRejected && !networkFailure)) return;
    return (async () => {
      await switchAfterFailure(config._picsartProxyIndex ?? 0, reason);
      if (!mayReplay(config, proxyRejected)) return;
      if (route === 'blocked') return;
      if (route === 'isp' && config._picsartTriedProxies?.includes(activeProxy)) return;
      return client.request({ ...config } as RouteConfig);
    })();
  }

  client.interceptors.response.use(
    async response => {
      if (response.status === 407) {
        return (await handleFailure(response.config as RouteConfig, true, false, 'PROXY_AUTH_407')) ?? response;
      }
      if (isProxyUnavailable(response)) {
        return (await handleFailure(response.config as RouteConfig, false, true, 'PROXY_503')) ?? response;
      }
      if (isPicsartCloudflareChallenge(response)) {
        return (await handleFailure(
          response.config as RouteConfig,
          false,
          true,
          'CLOUDFLARE_CHALLENGE_403',
        )) ?? response;
      }
      return response;
    },
    async error => {
      const code = error?.code ?? error?.cause?.code;
      const proxy407 = error?.response?.status === 407;
      const proxy503 = isProxyUnavailable(error?.response);
      const cloudflareChallenge = isPicsartCloudflareChallenge(error?.response);
      const networkFailure = NETWORK_CODES.has(code) || proxy503 || cloudflareChallenge;
      const reason = proxy407
        ? 'PROXY_AUTH_407'
        : proxy503
          ? 'PROXY_503'
          : cloudflareChallenge
            ? 'CLOUDFLARE_CHALLENGE_403'
            : NETWORK_CODES.has(code) ? code : 'NETWORK_FAILURE';
      const replay = await handleFailure(error?.config, proxy407, networkFailure, reason);
      return replay ?? Promise.reject(error);
    },
  );
  return client;
}
