import assert from 'node:assert/strict';
import { MageDiagnosticError, mageP2Diagnostic } from '../src/mage-p2-diagnostic';
import { MageKeyError, MageSeedance25 } from '../src/mage-seedance25';

async function main() {
  const secret = 'sk-synthetic-secret-not-for-logs', prompt = 'private synthetic prompt';
  const raw = { message: `${secret} ${prompt} https://private.example/?signature=hidden`,
    config: { headers: { Authorization: `Bearer ${secret}` }, data: { prompt } },
    response: { status: 403, data: { error: { code: 'content_blocked', message: secret }, prompt } } };
  const wrapper = new MageKeyError('unavailable', false, raw);
  assert.deepEqual(mageP2Diagnostic(wrapper), {
    errorCode: 'MAGE_UNAVAILABLE', category: 'moderation', httpStatus: 403, providerCode: 'content_blocked',
  });
  const dump = JSON.stringify(wrapper);
  for (const value of [secret, prompt, 'signature', 'Authorization', 'private.example']) assert.ok(!dump.includes(value));
  const delivery = new MageDiagnosticError('MAGE_DELIVERY_FAILED', {
    message: secret, response: { error_code: 429, parameters: { retry_after: 12 }, description: prompt },
  });
  assert.equal(mageP2Diagnostic(delivery).telegramCode, 429);
  assert.equal(mageP2Diagnostic(delivery).retryAfter, 12);
  const nested = new MageDiagnosticError('MAGE_1080_FINISH_FAILED', new MageDiagnosticError('MAGE_DOWNLOAD_FAILED', {
    code: 'ECONNRESET', response: { status: 502, data: { error: secret } },
  }));
  assert.equal(mageP2Diagnostic(nested).httpStatus, 502);
  assert.equal(mageP2Diagnostic(nested).transportCode, 'ECONNRESET');
  assert.equal(mageP2Diagnostic(nested).category, 'network');
  const cycle: any = { message: secret, code: '42P01' }; cycle.cause = cycle;
  assert.equal(mageP2Diagnostic(cycle).databaseCode, '42P01');
  const unsafe: any = { message: secret, code: secret, providerStatus: secret,
    diagnostic: { errorCode: secret, causeCode: secret, category: secret, providerCode: secret, providerStatus: secret,
      httpStatus: '401', retryAfter: Infinity, telegramCode: -1, transportCode: secret, databaseCode: secret } };
  assert.deepEqual(mageP2Diagnostic(unsafe), { errorCode: 'MAGE_UNCLASSIFIED', category: 'internal' });
  assert.equal(mageP2Diagnostic(null).category, 'internal');
  assert.equal(mageP2Diagnostic({ message: `MAGE_POOL_EMPTY:${secret}` }).errorCode, 'MAGE_POOL_EMPTY');

  const accepted = 'd47d4a71-f670-478c-83b9-4e923f53a613';
  let mode = 'failed', attempts = 0;
  const client = new MageSeedance25(secret, { request: async () => {
    attempts++;
    if (mode === 'http') throw raw;
    if (mode === 'storage') throw { code: 'ECONNRESET', response: { status: 503 }, message: secret };
    if (mode === 'unknown') return { data: { status: secret } };
    return { data: { status: 'failed', error: { code: 'content_blocked', message: secret } } };
  } } as any);
  await assert.rejects(client.progress(accepted), (error: any) => {
    const safe = mageP2Diagnostic(error);
    return safe.errorCode === 'MAGE_GENERATION_FAILED' && safe.providerStatus === 'failed'
      && safe.httpStatus === 200 && safe.providerCode === 'content_blocked' && !JSON.stringify(error).includes(secret);
  });
  mode = 'http';
  await assert.rejects(client.progress(accepted), (error: any) =>
    !error.safeToRotate && mageP2Diagnostic(error).httpStatus === 403);
  mode = 'unknown';
  await assert.rejects(client.progress(accepted), (error: any) =>
    mageP2Diagnostic(error).errorCode === 'MAGE_STATUS_INVALID' && !JSON.stringify(error).includes(secret));
  mode = 'storage';
  await assert.rejects(client.download('https://cdn3.mage.space/result.mp4'), (error: any) =>
    mageP2Diagnostic(error).httpStatus === 503 && mageP2Diagnostic(error).transportCode === 'ECONNRESET');
  assert.equal(attempts, 4, 'Diagnostics must not add retries');
  console.log('Mage P2 diagnostics passed: HTTP/provider/network/database/Telegram categories, nested wrappers, cyclic errors and strict secret/prompt/URL exclusion.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
