export async function apiFinderSubmitError(response: Response): Promise<Error> {
  let providerCode = '';
  try {
    const body = await response.clone().json() as Record<string, unknown>;
    if (typeof body?.code === 'string') providerCode = body.code;
  } catch {
    // The public error remains a stable code; never log raw provider text.
  }
  if (response.status === 401 || ['unauthorized', 'invalid_api_key', 'invalid_token'].includes(providerCode)) {
    return Error('API_FINDER_KEY_INVALID');
  }
  if (providerCode === 'balance_insufficient_detail') return Error('API_FINDER_INSUFFICIENT_BALANCE');
  return Error(`API_FINDER_SUBMIT_HTTP_${response.status}`);
}
