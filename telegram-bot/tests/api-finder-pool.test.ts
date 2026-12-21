import assert from 'node:assert/strict';
import { ApiFinderKeyPool, parseApiFinderKeys, withApiFinderCredential } from '../src/api-finder-key-pool';
import { apiFinderSubmitError } from '../src/api-finder-errors';
import { OctopusxCrypto } from '../src/octopusx-crypto';
import { registerApiFinderAdmin } from '../src/api-finder-admin';

async function main() {
  const secret = 'unit-test-session-secret-long-enough';
  const cipher = new OctopusxCrypto(secret, 'api-finder');
  const rows: any[] = [];
  const db: any = { query: async (sql: string, params: any[] = []) => {
    if (sql.includes('jsonb_to_recordset')) {
      let inserted = 0;
      for (const item of JSON.parse(params[0])) {
        if (!rows.some(row => row.key_hash === item.hash)) rows.push({
          id: rows.length + 1, key_hash: item.hash, key_cipher: item.cipher, enabled: true,
          status: 'available', created_at: new Date(), last_used_at: null,
        }), inserted++;
      }
      return { rowCount: inserted };
    }
    if (sql.startsWith('SELECT id,key_hash,key_cipher')) return { rows: rows.map(({ id, key_hash, key_cipher }) => ({ id, key_hash, key_cipher })) };
    if (sql.startsWith('UPDATE api_finder_key_pool SET last_used_at')) {
      const excluded = params[0];
      const row = rows.find(item => item.enabled && item.status === 'available' && !excluded.includes(item.key_hash));
      if (!row) return { rows: [] };
      row.last_used_at = new Date();
      return { rows: [{ id: row.id, key_hash: row.key_hash, key_cipher: row.key_cipher }] };
    }
    if (sql.includes('SELECT COUNT(*)::int AS n')) {
      return { rows: [{ n: rows.filter(item => item.enabled && item.status === 'available' && !params[0].includes(item.key_hash)).length }] };
    }
    if (sql.startsWith('UPDATE api_finder_key_pool SET status=')) {
      const row = rows.find(item => item.key_hash === params[0]);
      if (row) row.status = params[1];
      return { rowCount: row ? 1 : 0 };
    }
    if (sql.startsWith('SELECT COUNT(*)::int AS total')) {
      return { rows: [{ total: rows.length, available: rows.filter(r => r.enabled && r.status === 'available').length,
        low_credit: rows.filter(r => r.status === 'low_credit').length, invalid: rows.filter(r => r.status === 'invalid').length }] };
    }
    if (sql.startsWith('SELECT id,enabled,status,created_at')) return { rows: rows.map(({ id, enabled, status, created_at, checked_at, last_used_at }) =>
      ({ id, enabled, status, created_at, checked_at, last_used_at })) };
    if (sql.startsWith('UPDATE api_finder_key_pool SET enabled=')) {
      const row = rows.find(item => item.id === params[0]);
      if (row) { row.enabled = params[1]; if (params[1]) row.status = 'available'; }
      return { rowCount: row ? 1 : 0 };
    }
    throw Error(`Unexpected SQL ${sql}`);
  } };
  const pool = new ApiFinderKeyPool(db, secret, () => '');
  assert.deepEqual(parseApiFinderKeys('first-key-value\nsecond-key-value\nfirst-key-value'), ['first-key-value', 'second-key-value']);
  assert.throws(() => parseApiFinderKeys('bad key with space'), /API_FINDER_KEYS_INVALID/);
  assert.equal(await pool.addKeys(['fake-api-finder-key-one', 'fake-api-finder-key-two']), 2);
  await pool.verifyEncryption();
  assert.equal(rows[0].key_cipher.includes('fake-api-finder-key-one'), false);
  assert.equal(cipher.decrypt(rows[0].key_cipher), 'fake-api-finder-key-one');

  const used: string[] = [];
  let calls = 0;
  const result = await withApiFinderCredential(pool, async (credential) => {
    calls++; used.push(credential.key);
    if (credential.key === 'fake-api-finder-key-one') throw Error('API_FINDER_INSUFFICIENT_BALANCE');
    return 'done';
  });
  assert.equal(result, 'done');
  assert.equal(calls, 2);
  assert.equal(rows.find(row => row.key_hash === cipher.fingerprint('fake-api-finder-key-one')).status, 'low_credit');
  let acceptedCalls = 0;
  await assert.rejects(withApiFinderCredential(pool, async (_credential, accepted) => {
    accepted(); acceptedCalls++; throw Error('API_FINDER_INSUFFICIENT_BALANCE');
  }), /API_FINDER_INSUFFICIENT_BALANCE/);
  assert.equal(acceptedCalls, 1, 'no credential rotation after an accepted job');

  const handlers = new Map<string, (ctx: any) => Promise<any>>(), replies: string[] = [];
  let deleted = 0;
  registerApiFinderAdmin({ command: (name: string, fn: any) => handlers.set(name, fn) } as any,
    pool, async () => true);
  await handlers.get('addapifinderkey')!({
    chat: { type: 'private' }, message: { text: '/addapifinderkey fake-api-finder-key-three' },
    deleteMessage: async () => { deleted++; }, reply: async (text: string) => { replies.push(text); },
  });
  assert.equal(deleted, 1);
  assert.equal(await pool.availableCount(), 2);
  assert.ok(replies.every(text => !text.includes('fake-api-finder-key-three')));

  assert.equal((await apiFinderSubmitError(new Response('{"code":"balance_insufficient_detail"}', { status: 403 }))).message,
    'API_FINDER_INSUFFICIENT_BALANCE');
  assert.equal((await apiFinderSubmitError(new Response('{"code":"invalid_api_key"}', { status: 403 }))).message,
    'API_FINDER_KEY_INVALID');
  assert.equal((await apiFinderSubmitError(new Response('{}', { status: 400 }), 'API_FINDER_KLING45_')).message,
    'API_FINDER_KLING45_SUBMIT_HTTP_400');
  console.log('API Finder pool passed: encrypted keys, pre-submit rotation, no post-accept replay, admin import, and safe error classification.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
