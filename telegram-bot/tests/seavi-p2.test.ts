import assert from 'node:assert/strict';
import { SeaviClient, SeaviError } from '../src/seavi-client';
import { SeaviKeyPool, parseSeaviKeys, withSeaviCredential } from '../src/seavi-key-pool';
import { generateSeaviKlingP2, SEAVI_KLING_P2, validateSeaviKlingP2Media } from '../src/seavi-kling-p2';
import { registerSeaviAdmin } from '../src/seavi-admin';
import { OctopusxCrypto } from '../src/octopusx-crypto';

async function main() {
  const secret = 'unit-test-session-secret-long-enough';
  const crypto = new OctopusxCrypto(secret, 'seavi');
  const rows: any[] = [];
  const db: any = {
    query: async (sql: string, params: any[] = []) => {
      if (sql.includes('jsonb_to_recordset')) {
        let inserted = 0;
        for (const item of JSON.parse(params[0])) {
          if (!rows.some(row => row.key_hash === item.hash)) {
            rows.push({
              id: rows.length + 1, key_hash: item.hash, key_cipher: item.cipher,
              enabled: true, status: 'available', cooldown_until: null, last_used_at: null,
            });
            inserted++;
          }
        }
        return { rowCount: inserted };
      }
      if (sql.startsWith('SELECT id,key_hash,key_cipher FROM seavi_key_pool WHERE id=')) {
        const row = rows.find(item => item.id === params[0]);
        return { rows: row ? [{ id: row.id, key_hash: row.key_hash, key_cipher: row.key_cipher }] : [] };
      }
      if (sql.startsWith('SELECT id,key_hash,key_cipher')) {
        return { rows: rows.map(({ id, key_hash, key_cipher }) => ({ id, key_hash, key_cipher })) };
      }
      if (sql.startsWith('UPDATE seavi_key_pool SET last_used_at=')) {
        const excluded = params[0];
        const row = rows.find(item => item.enabled
          && !excluded.includes(item.key_hash)
          && (item.status === 'available'
            || (item.status === 'rate_limited' && item.cooldown_until <= Date.now())));
        if (!row) return { rows: [] };
        row.last_used_at = new Date();
        return { rows: [{ id: row.id, key_hash: row.key_hash, key_cipher: row.key_cipher }] };
      }
      if (sql.includes('SELECT COUNT(*)::int AS n')) {
        return { rows: [{ n: rows.filter(item => item.enabled
          && (item.status === 'available'
            || (item.status === 'rate_limited' && item.cooldown_until <= Date.now()))).length }] };
      }
      if (sql.startsWith('UPDATE seavi_key_pool SET status=')) {
        const row = rows.find(item => item.key_hash === params[0]);
        if (row) {
          row.status = params[1];
          row.cooldown_until = params[1] === 'rate_limited' ? Date.now() + 60_000 : null;
        }
        return { rowCount: row ? 1 : 0 };
      }
      if (sql.startsWith('SELECT id,enabled,status,checked_at,last_used_at')) {
        return { rows: rows.map(({ id, enabled, status, checked_at, last_used_at }) =>
          ({ id, enabled, status, checked_at, last_used_at })) };
      }
      if (sql.startsWith('UPDATE seavi_key_pool SET enabled=')) {
        const row = rows.find(item => item.id === params[0]);
        if (row) {
          row.enabled = params[1];
          if (params[1]) row.status = 'available';
        }
        return { rowCount: row ? 1 : 0 };
      }
      throw new Error(`Unexpected SQL ${sql}`);
    },
  };
  const pool = new SeaviKeyPool(db, secret);
  assert.deepEqual(parseSeaviKeys('sea-first-test-key\nsea-second-test-key\nsea-first-test-key'),
    ['sea-first-test-key', 'sea-second-test-key']);
  assert.throws(() => parseSeaviKeys('not-a-seavi-key'), /SEAVI_KEYS_INVALID/);
  assert.throws(() => parseSeaviKeys('sea-key with spaces'), /SEAVI_KEYS_INVALID/);
  assert.equal(await pool.addKeys(['sea-first-test-key', 'sea-second-test-key']), 2);
  await pool.verifyEncryption();
  assert.equal(rows[0].key_cipher.includes('sea-first-test-key'), false);
  assert.equal(crypto.decrypt(rows[0].key_cipher), 'sea-first-test-key');

  const requestCalls: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    requestCalls.push(url);
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer sea-unit-test-key');
    if (url.endsWith('/models/mc26pro_server25')) {
      return Response.json({ model_id: 'mc26pro_server25', token_cost: 2 });
    }
    if (url.endsWith('/balance')) return Response.json({ balance: 22 });
    if (url.endsWith('/generate')) {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'mc26pro_server25');
      assert.deepEqual(body.input, {
        image_url: 'https://bot.example/dl/image-token.jpg',
        video_url: 'https://bot.example/dl/video-token.mp4',
      });
      assert.deepEqual(body.params, { prompt: 'follow this motion' });
      return Response.json({ request_id: 'req_seavi_1' });
    }
    if (url.endsWith('/generate/req_seavi_1/status')) {
      return Response.json({ status: 'completed', result_url: 'https://cdn.example/result.mp4' });
    }
    throw new Error(`Unexpected request ${url}`);
  };
  const client = new SeaviClient('sea-unit-test-key', fetcher);
  const quote = await client.checkModel('mc26pro_server25');
  assert.deepEqual(quote, { modelId: 'mc26pro_server25', tokenCost: 2, balance: 22 });
  assert.deepEqual(requestCalls.slice(0, 2), [
    'https://api.seavilabs.site/v1/models/mc26pro_server25',
    'https://api.seavilabs.site/v1/balance',
  ]);

  let accepted = false;
  const generated = await client.generateMotionControl({
    imageUrl: 'https://bot.example/dl/image-token.jpg',
    videoUrl: 'https://bot.example/dl/video-token.mp4',
    prompt: 'follow this motion',
  }, () => { accepted = true; }, undefined, { pollIntervalMs: 1 });
  assert.equal(accepted, true);
  assert.deepEqual(generated, {
    requestId: 'req_seavi_1',
    resultUrl: 'https://cdn.example/result.mp4',
  });
  assert.equal(requestCalls.filter(url => url.endsWith('/generate')).length, 1);
  assert.equal(requestCalls.filter(url => url.endsWith('/generate/req_seavi_1/status')).length, 1);

  const failoverKeys: string[] = [];
  const failover = await generateSeaviKlingP2({
    imageUrl: 'https://bot.example/dl/image-token.jpg',
    videoUrl: 'https://bot.example/dl/video-token.mp4',
    prompt: '',
  }, pool, {
    clientFor: key => ({
      generateMotionControl: async (_input, onAccepted) => {
        failoverKeys.push(key);
        if (key === 'sea-first-test-key') throw new SeaviError('SEAVI_UNAUTHORIZED', 401, 'submit');
        onAccepted();
        return { requestId: 'req_ok', resultUrl: 'https://cdn.example/ok.mp4' };
      },
    }),
  });
  assert.equal(failover.requestId, 'req_ok');
  assert.deepEqual(failoverKeys, ['sea-first-test-key', 'sea-second-test-key']);
  assert.equal(rows.find(row => row.key_hash === crypto.fingerprint('sea-first-test-key')).status, 'invalid');

  let acceptedFailureCalls = 0;
  await assert.rejects(withSeaviCredential(pool, async (_credential, onAccepted) => {
    onAccepted();
    acceptedFailureCalls++;
    throw new SeaviError('SEAVI_NETWORK_ERROR', undefined, 'poll');
  }), /SEAVI_NETWORK_ERROR/);
  assert.equal(acceptedFailureCalls, 1, 'accepted jobs must never be resubmitted with another key');

  validateSeaviKlingP2Media({
    imageBytes: 1_000, imageMime: 'image/jpeg', videoBytes: 2_000,
    videoMime: 'video/mp4', videoSeconds: 30, prompt: '',
  });
  assert.equal(SEAVI_KLING_P2.salePrice, 4_000);
  assert.throws(() => validateSeaviKlingP2Media({
    imageBytes: SEAVI_KLING_P2.maxImageBytes + 1, imageMime: 'image/jpeg',
    videoBytes: 2_000, videoMime: 'video/mp4', videoSeconds: 10, prompt: '',
  }), /SEAVI_IMAGE_SIZE_INVALID/);

  const handlers = new Map<string, (ctx: any) => Promise<any>>();
  const replies: string[] = [];
  let deleted = 0;
  registerSeaviAdmin({ command: (name: string, fn: any) => handlers.set(name, fn) } as any,
    pool, async () => true, () => ({
      checkModel: async () => ({ modelId: 'mc26pro_server25', tokenCost: 2, balance: 22 }),
    } as any));
  await handlers.get('addseavikey')!({
    chat: { type: 'private' },
    message: { text: '/addseavikey sea-third-test-key' },
    deleteMessage: async () => { deleted++; },
    reply: async (text: string) => { replies.push(text); },
  });
  assert.equal(deleted, 1);
  assert.ok(replies.every(text => !text.includes('sea-third-test-key')));
  await handlers.get('checkseavikey')!({
    chat: { type: 'private' },
    message: { text: '/checkseavikey 1' },
    reply: async (text: string) => { replies.push(text); },
  });
  assert.match(replies.at(-1) ?? '', /2 token per video/);
  assert.match(replies.at(-1) ?? '', /tidak membuat video/i);

  let acceptedWithoutId = false;
  const malformedClient = new SeaviClient('sea-unit-test-key', async input => {
    if (String(input).endsWith('/generate')) return Response.json({ status: 'queued' });
    throw new Error('unexpected');
  });
  await assert.rejects(malformedClient.generateMotionControl({
    imageUrl: 'https://bot.example/image.jpg', videoUrl: 'https://bot.example/video.mp4', prompt: '',
  }, () => { acceptedWithoutId = true; }), /SEAVI_SUBMIT_ACCEPTED_WITHOUT_ID/);
  assert.equal(acceptedWithoutId, true, 'successful submit response is treated as accepted before validating its ID');

  console.log('SeaVi P2 passed: account metadata lookup, encrypted pool, safe pre-submit rotation, no post-accept replay, 4 MB validation, admin key handling, and request/poll contract.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
