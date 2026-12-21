// Never serialize upstream messages, request configs, bodies, keys or URLs.
const codes = new Set([
  'MAGE_INVALID', 'MAGE_LOW_CREDIT', 'MAGE_COOLDOWN', 'MAGE_UNAVAILABLE', 'MAGE_UNCLASSIFIED',
  'MAGE_INPUT_INVALID', 'MAGE_MEDIA_URL_INVALID', 'MAGE_REQUEST_ID_INVALID', 'MAGE_KEY_REQUIRED',
  'MAGE_CONFIGURATION_INVALID', 'MAGE_IMAGE_SIZE_INVALID', 'MAGE_UPLOAD_TICKET_INVALID',
  'MAGE_UPLOAD_FAILED', 'MAGE_QUOTE_OR_BALANCE_REJECTED', 'MAGE_STATUS_INVALID',
  'MAGE_DOWNLOAD_FAILED', 'MAGE_KEYS_INVALID', 'MAGE_KEYS_REQUIRED', 'MAGE_KEY_NOT_FOUND',
  'MAGE_KEY_INTEGRITY_FAILED', 'MAGE_KEY_ID_INVALID', 'MAGE_KEY_STATUS_INVALID',
  'MAGE_POOL_EMPTY', 'MAGE_POOL_FACTORY_REQUIRED', 'MAGE_POOL_ATTEMPT_LIMIT',
  'MAGE_GENERATION_FAILED', 'MAGE_GENERATION_TIMEOUT', 'MAGE_1080_FINISH_FAILED',
  'MAGE_RESULT_PUBLISH_FAILED', 'MAGE_DELIVERY_FAILED', 'MAGE_DEBIT_FAILED',
  'MAGE_ORDER_ALREADY_SUBMITTED', 'MAGE_KEY_CHANGE_AFTER_SUBMIT_REFUSED',
  'MAGE_ACCEPTANCE_NOT_SAVED', 'MAGE_ORDER_STATE_LOST', 'MAGE_REFUND_USER_MISSING',
  'MAGE_PIXVERSE7_INPUT_INVALID', 'MAGE_PIXVERSE7_POOL_ATTEMPT_LIMIT',
  'MAGE_PIXVERSE7_DEBIT_FAILED', 'MAGE_PIXVERSE7_ORDER_NOT_CONFIRMED',
  'MAGE_PIXVERSE7_ORDER_ALREADY_SUBMITTED', 'MAGE_PIXVERSE7_KEY_CHANGE_AFTER_SUBMIT_REFUSED',
  'MAGE_PIXVERSE7_ACCEPTANCE_NOT_SAVED', 'MAGE_PIXVERSE7_ORDER_STATE_LOST',
  'MAGE_PIXVERSE7_REFUND_USER_MISSING', 'MAGE_PIXVERSE7_GENERATION_TIMEOUT',
  'MAGE_PIXVERSE7_DELIVERY_FAILED',
  'OCTOPUSX_DECRYPT_FAILED', 'SESSION_SECRET_REQUIRED', 'INVALID_IMAGE',
  'RENDERFUL_UPSCALE_INVALID_VIDEO', 'RENDERFUL_UPSCALE_AMBIGUOUS_SUBMIT', 'RENDERFUL_POOL_EMPTY',
]);
const providerCodes = new Set(['unauthorized', 'insufficient_gems', 'payment_required', 'too_many_requests',
  'content_blocked', 'invalid_request', 'invalid_api_key', 'insufficient_credits',
  'billing_not_enough_credits', 'internal_error', 'generation_failed', 'moderation_failed',
  'content_policy_violation', 'safety_check_failed', 'invalid_input', 'request_not_found']);
const networkCodes = new Set(['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EPIPE', 'EAI_AGAIN',
  'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'ENOTFOUND', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT']);
const databaseCodes = new Set(['42P01', '42703', '23505', '23503', '53300', '57P01',
  '40001', '40P01', '57014', '08006', '25P02']);
const statuses = new Set(['in_progress', 'queued', 'pending', 'completed', 'failed', 'cancelled',
  'canceled', 'processing', 'running', 'starting', 'succeeded', 'success', 'error', 'expired']);
export type MageDiagnostic = {
  errorCode: string; category: string; causeCode?: string; httpStatus?: number; providerCode?: string;
  providerStatus?: string; transportCode?: string; databaseCode?: string;
  telegramCode?: number; retryAfter?: number;
};
function status(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599;
}
export function mageP2Diagnostic(error: unknown): MageDiagnostic {
  const result: MageDiagnostic = { errorCode: 'MAGE_UNCLASSIFIED', category: 'internal' }, seen = new Set<unknown>();
  let current: any = error;
  for (let depth = 0; current && depth < 4 && !seen.has(current); depth++) {
    seen.add(current);
    const code = typeof current.message === 'string' ? current.message.split(':', 1)[0] : undefined;
    if (codes.has(code)) {
      if (depth === 0) result.errorCode = code;
      else result.causeCode = code;
    }
    // Wrappers retain only already-sanitized metadata, revalidated on read.
    const detail = current.diagnostic;
    if (codes.has(detail?.errorCode) && detail.errorCode !== 'MAGE_UNCLASSIFIED') result.causeCode = detail.errorCode;
    if (codes.has(detail?.causeCode)) result.causeCode = detail.causeCode;
    const response = current.response;
    for (const candidate of [detail?.httpStatus, response?.status]) if (status(candidate)) result.httpStatus = candidate;
    for (const candidate of [detail?.providerCode, response?.data?.error?.code, response?.data?.error]) {
      if (providerCodes.has(candidate)) result.providerCode = candidate;
    }
    for (const candidate of [detail?.providerStatus, current.providerStatus, response?.data?.status]) {
      if (statuses.has(candidate)) result.providerStatus = candidate;
    }
    for (const candidate of [detail?.transportCode, current.code]) if (networkCodes.has(candidate)) result.transportCode = candidate;
    for (const candidate of [detail?.databaseCode, current.code]) if (databaseCodes.has(candidate)) result.databaseCode = candidate;
    for (const candidate of [detail?.telegramCode, response?.error_code]) if (status(candidate)) result.telegramCode = candidate;
    const seconds = detail?.retryAfter ?? response?.parameters?.retry_after;
    if (result.telegramCode === 429 && typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 && seconds <= 86400) {
      result.retryAfter = seconds;
    }
    current = current.cause;
  }
  const code = result.causeCode ?? result.errorCode;
  if (['content_blocked', 'moderation_failed', 'content_policy_violation', 'safety_check_failed'].includes(result.providerCode ?? '')) result.category = 'moderation';
  else if (result.transportCode) result.category = 'network';
  else if (result.databaseCode) result.category = 'database';
  else if (result.httpStatus === 429 || result.telegramCode === 429 || code === 'MAGE_COOLDOWN') result.category = 'rate_limit';
  else if (result.httpStatus === 402 || code === 'MAGE_LOW_CREDIT') result.category = 'insufficient_credits';
  else if ([401, 403].includes(result.httpStatus ?? 0) || code === 'MAGE_INVALID') result.category = 'authentication_or_access';
  else if (code.includes('DECRYPT') || code.includes('INTEGRITY') || code === 'SESSION_SECRET_REQUIRED') result.category = 'credential_storage';
  else if (code.includes('STATUS_INVALID') || code.includes('REQUEST_ID_INVALID')) result.category = 'invalid_response';
  else if (code.includes('UPLOAD') || code.includes('IMAGE') || code === 'MAGE_INPUT_INVALID') result.category = 'input';
  else if (code.includes('FINISH') || code.startsWith('RENDERFUL_')) result.category = 'finishing';
  else if (code.includes('DELIVERY')) result.category = 'delivery';
  else if (code.includes('GENERATION')) result.category = 'generation';
  else if ((result.httpStatus ?? 0) >= 500 || code === 'MAGE_UNAVAILABLE') result.category = 'upstream_unavailable';
  if (result.telegramCode !== 429) delete result.retryAfter;
  return result;
}
export class MageDiagnosticError extends Error {
  readonly diagnostic: MageDiagnostic;
  constructor(code: string, error?: unknown) {
    super(codes.has(code) ? code : 'MAGE_UNCLASSIFIED');
    this.diagnostic = mageP2Diagnostic(error);
  }
}
