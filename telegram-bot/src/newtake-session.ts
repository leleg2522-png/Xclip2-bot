export type NewtakeFailure = 'SESSION_EXPIRED' | 'AUTH_CHALLENGE' | 'DEVICE_VERIFICATION_REQUIRED' | 'LOW_POWER' | 'API_UNAVAILABLE' | 'INVALID_RESPONSE';
export class NewtakeSessionError extends Error {
  constructor(readonly code: NewtakeFailure) { super(`NEWTAKE_${code}`); }
}
export interface NewtakeAccountInput { refreshToken: string; webid: string; label?: string; fpRequestId?: string }
export interface NewtakeSession {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string | null;
}
export interface NewtakeWallet { accountId: string; power: number }
export interface NewtakeSessionSource {
  refresh(refreshToken: string, webid: string, fpRequestId?: string): Promise<NewtakeSession>;
  wallet(accessToken: string, webid: string): Promise<NewtakeWallet>;
}

export function validateNewtakeInput(input: NewtakeAccountInput) {
  if (!input || typeof input.refreshToken !== 'string' || typeof input.webid !== 'string'
    || !/^[A-Za-z0-9._~+/=:-]{8,16384}$/.test(input.refreshToken)
    // Some verified browser sessions omit webid entirely. Represent absence
    // as an empty string; never invent a device identity for those sessions.
    || (input.webid !== '' && !/^[A-Za-z0-9._:-]{3,256}$/.test(input.webid))
    || (input.fpRequestId !== undefined && (typeof input.fpRequestId !== 'string' || !/^[A-Za-z0-9._:-]{6,256}$/.test(input.fpRequestId)))
    || (input.label !== undefined && (typeof input.label !== 'string' || input.label.length > 64
      || /[\u0000-\u001f\u007f]/.test(input.label)))) throw Error('NEWTAKE_INVALID_ACCOUNT_INPUT');
}

/** Operator credentials enter via Secrets/stdin, never Telegram messages or logs. */
export function parseNewtakeAccounts(raw: string | undefined): NewtakeAccountInput[] {
  if (!raw || raw.length > 1_000_000) throw Error('NEWTAKE_ACCOUNTS_JSON_REQUIRED');
  let inputs: unknown;
  try { inputs = JSON.parse(raw); } catch { throw Error('NEWTAKE_INVALID_ACCOUNTS_JSON'); }
  if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > 100) throw Error('NEWTAKE_INVALID_ACCOUNT_COUNT');
  for (const input of inputs) validateNewtakeInput(input);
  return inputs.map(input => ({ refreshToken: input.refreshToken, webid: input.webid, label: input.label,
    ...(input.fpRequestId ? { fpRequestId: input.fpRequestId } : {}) }));
}

function expiry(value: unknown, required: boolean): string | null {
  if (value === undefined || value === null) {
    if (required) throw new NewtakeSessionError('INVALID_RESPONSE');
    return null;
  }
  const time = typeof value === 'number'
    ? value < 100_000_000_000 ? value * 1000 : value
    : typeof value === 'string' ? (/^\d+$/.test(value)
      ? Number(value) * (Number(value) < 100_000_000_000 ? 1000 : 1) : Date.parse(value)) : NaN;
  if (!Number.isFinite(time) || time <= Date.now()) throw new NewtakeSessionError('SESSION_EXPIRED');
  return new Date(time).toISOString();
}

/** Observed browser session API only. No generation, checkout or paid requests. */
export class NewtakeSessionApi implements NewtakeSessionSource {
  constructor(private readonly request: typeof fetch = fetch) {}
  private async call(path: string, webid: string, accessToken?: string, refreshToken?: string, fpRequestId?: string): Promise<any> {
    let response: Response;
    try {
      response = await this.request(`https://api2.newtake.tv${path}`, {
        method: refreshToken ? 'POST' : 'GET',
        redirect: 'error',
        headers: {
          'content-type': 'application/json', origin: 'https://www.newtake.ai',
          referer: 'https://www.newtake.ai/', 'user-agent': 'Mozilla/5.0',
          'x-language': 'en', ...(webid ? { webid } : {}), ...(accessToken ? { token: accessToken } : {}),
          ...(fpRequestId ? { 'X-LVT-FP-REQUEST-ID': fpRequestId } : {}),
        },
        ...(refreshToken ? { body: JSON.stringify({ refreshToken }) } : {}),
        signal: AbortSignal.timeout(20000),
      });
    } catch { throw new NewtakeSessionError('API_UNAVAILABLE'); }
    if (response.status === 401 || response.status === 403) throw new NewtakeSessionError('SESSION_EXPIRED');
    let result: any;
    try { result = await response.json(); } catch { throw new NewtakeSessionError('INVALID_RESPONSE'); }
    if (result.data?.requireChallenge || result.data?.challengeToken) throw new NewtakeSessionError('AUTH_CHALLENGE');
    if (result.code !== 0 && typeof result.msg === 'string' && /fpRequestId/i.test(result.msg)) {
      throw new NewtakeSessionError('DEVICE_VERIFICATION_REQUIRED');
    }
    if (result.code === 10001) throw new NewtakeSessionError('SESSION_EXPIRED');
    if (result.code === 1200000136) throw new NewtakeSessionError('LOW_POWER');
    if (!response.ok || result.code !== 0 || !result.data) throw new NewtakeSessionError('API_UNAVAILABLE');
    return result.data;
  }
  async refresh(refreshToken: string, webid: string, fpRequestId?: string): Promise<NewtakeSession> {
    validateNewtakeInput({ refreshToken, webid, fpRequestId });
    const data = await this.call('/api/www/tv/login/v2/token/refresh', webid, undefined, refreshToken, fpRequestId);
    if (typeof data.accessToken !== 'string' || data.accessToken.length < 8
      || (data.refreshToken !== undefined && (typeof data.refreshToken !== 'string' || data.refreshToken.length < 8))) {
      throw new NewtakeSessionError('INVALID_RESPONSE');
    }
    return {
      accessToken: data.accessToken, refreshToken: data.refreshToken || refreshToken,
      accessExpiresAt: expiry(data.accessTokenExpireAt, true)!,
      refreshExpiresAt: expiry(data.refreshTokenExpireAt, false),
    };
  }
  async wallet(accessToken: string, webid: string): Promise<NewtakeWallet> {
    const data = await this.call('/api/www/member/account', webid, accessToken);
    const power = data.attr?.usablePower;
    if (typeof data.ownerUuid !== 'string' || !data.ownerUuid || data.ownerUuid.length > 128
      || typeof power !== 'number' || !Number.isFinite(power) || power < 0) {
      throw new NewtakeSessionError('INVALID_RESPONSE');
    }
    return { accountId: data.ownerUuid, power };
  }
}
