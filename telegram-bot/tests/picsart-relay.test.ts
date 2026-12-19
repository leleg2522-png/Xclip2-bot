import assert from 'node:assert/strict';
import http from 'node:http';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { createPicsartConnection } from '../src/picsart-connection';

// Import the standalone relay server handler from picsart-relay/server.mjs
async function loadRelayHandler() {
  const mod = await import('../../picsart-relay/server.mjs');
  return mod.createRelayHandler as (opts: {
    secret: string;
    timeoutMs?: number;
    upstreamRequest?: any;
  }) => http.RequestListener;
}

function makeResponse(config: InternalAxiosRequestConfig, status = 200, data: unknown = { ok: true }, headers: Record<string, string> = {}): AxiosResponse {
  return { status, statusText: String(status), headers, config, data };
}

async function testRelayServerSecurityAndForwarding() {
  const createRelayHandler = await loadRelayHandler();
  const capturedUpstream: Array<{ url: string; method: string; headers: Record<string, unknown>; body: string }> = [];

  const mockUpstreamRequest = (url: URL, opts: { method?: string; headers?: Record<string, unknown> }, cb: (res: any) => void) => {
    const reqStream = new PassThrough();
    const chunks: Buffer[] = [];
    reqStream.on('data', (c: Buffer) => chunks.push(c));
    reqStream.on('end', () => {
      capturedUpstream.push({
        url: url.toString(),
        method: opts.method || 'GET',
        headers: opts.headers || {},
        body: Buffer.concat(chunks).toString('utf8'),
      });
      const resStream = new PassThrough() as PassThrough & { statusCode: number; headers: Record<string, string> };
      resStream.statusCode = 200;
      resStream.headers = { 'content-type': 'application/json', 'x-upstream': 'picsart-mock' };
      cb(resStream);
      resStream.end(JSON.stringify({ forwarded: true, host: url.host }));
    });
    return reqStream;
  };

  const secret = 'test-relay-secret-never-log-me';
  const server = http.createServer(createRelayHandler({ secret, upstreamRequest: mockUpstreamRequest }));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. /health returns 200 without auth
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json() as any;
    assert.equal(healthJson.ok, true);

    // 2. Missing or wrong secret returns 401
    const unauthRes = await fetch(`${baseUrl}/relay`, {
      method: 'POST',
      headers: { 'x-relay-target': 'https://api.picsart.com/oauth2/refresh' },
    });
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.headers.get('x-relay-error'), 'unauthorized');

    const badSecretRes = await fetch(`${baseUrl}/relay`, {
      method: 'POST',
      headers: { 'x-relay-secret': 'wrong', 'x-relay-target': 'https://api.picsart.com/oauth2/refresh' },
    });
    assert.equal(badSecretRes.status, 401);

    // 3. Non-Picsart target is blocked (403)
    const ssrfRes = await fetch(`${baseUrl}/relay`, {
      method: 'GET',
      headers: { 'x-relay-secret': secret, 'x-relay-target': 'https://example.com/private' },
    });
    assert.equal(ssrfRes.status, 403);
    assert.equal(ssrfRes.headers.get('x-relay-error'), 'target_not_allowed');

    // 4. Plain http:// target is blocked (403)
    const httpRes = await fetch(`${baseUrl}/relay`, {
      method: 'GET',
      headers: { 'x-relay-secret': secret, 'x-relay-target': 'http://api.picsart.com/oauth2/refresh' },
    });
    assert.equal(httpRes.status, 403);

    // 5. Valid Picsart target forwards method, body, and strips x-relay-* headers
    const okRes = await fetch(`${baseUrl}/relay`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'authorization': 'Bearer sample-token',
        'x-relay-secret': secret,
        'x-relay-target': 'https://api.picsart.com/oauth2/refresh?foo=bar',
      },
      body: JSON.stringify({ refresh_token: 'abc' }),
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get('x-upstream'), 'picsart-mock');
    const okJson = await okRes.json() as any;
    assert.equal(okJson.forwarded, true);
    assert.equal(capturedUpstream.length, 1);
    assert.equal(capturedUpstream[0].url, 'https://api.picsart.com/oauth2/refresh?foo=bar');
    assert.equal(capturedUpstream[0].method, 'POST');
    assert.equal(capturedUpstream[0].body, JSON.stringify({ refresh_token: 'abc' }));
    assert.equal(capturedUpstream[0].headers['x-relay-secret'], undefined);
    assert.equal(capturedUpstream[0].headers['x-relay-target'], undefined);
    assert.equal(capturedUpstream[0].headers['host'], 'api.picsart.com');
  } finally {
    server.close();
  }
}

async function testRelayClientAutoFallbackAndNoPaidReplay() {
  let now = 10_000;
  let relayHealthy = true;
  const logs: string[] = [];
  const calls: Array<{ url: string; target?: string; secret?: string }> = [];
  const secret = 'super-secret-relay-key';

  const client = createPicsartConnection({
    mode: 'relay-auto',
    relayUrls: ['https://relay1.up.railway.app'],
    relaySecret: secret,
    now: () => now,
    log: msg => logs.push(msg),
    recoveryDelayMs: 60_000,
    relayProbe: async () => relayHealthy,
    adapter: async (config) => {
      const target = String((config.headers as any)?.get?.('x-relay-target') ?? (config.headers as any)?.['x-relay-target'] ?? '');
      const sentSecret = String((config.headers as any)?.get?.('x-relay-secret') ?? (config.headers as any)?.['x-relay-secret'] ?? '');
      calls.push({ url: String(config.url), target: target || undefined, secret: sentSecret || undefined });
      if (!relayHealthy && String(config.url).startsWith('https://relay1.up.railway.app')) {
        return makeResponse(config, 503, { error: 'relay down' }, { 'x-relay-error': 'upstream_error' });
      }
      return makeResponse(config, 200, { ok: true });
    },
  });

  // 1. Healthy relay rewrites URL and sets target + secret headers (with params preserved)
  const r1 = await client.get('https://api.picsart.com/gw-v2/credits', { params: { a: '1' } });
  assert.equal(r1.status, 200);
  assert.equal(calls[0].url, 'https://relay1.up.railway.app/relay');
  assert.equal(calls[0].target, 'https://api.picsart.com/gw-v2/credits?a=1');
  assert.equal(calls[0].secret, secret);

  // 2. Relay down on safe /oauth2/refresh -> falls back to direct and replays
  relayHealthy = false;
  const r2 = await client.post('https://api.picsart.com/oauth2/refresh', { refresh_token: 'x' });
  assert.equal(r2.status, 200);
  assert.equal(calls[1].url, 'https://relay1.up.railway.app/relay');
  assert.equal(calls[2].url, 'https://api.picsart.com/oauth2/refresh');
  assert.equal(calls[2].target, undefined);
  assert.equal(calls[2].secret, undefined);

  // 3. After 60s when relay recovers -> probes /health and returns to relay
  relayHealthy = true;
  now += 61_000;
  const r3 = await client.get('https://api.picsart.com/gw-v2/credits');
  assert.equal(r3.status, 200);
  assert.equal(calls[3].url, 'https://relay1.up.railway.app/relay');

  // 4. Paid /submit NEVER replays on relay failure
  relayHealthy = false;
  const submitCallsBefore = calls.length;
  const r4 = await client.post('https://api.picsart.com/workflows/seedream/submit', { prompt: 'cat' }, { validateStatus: () => true });
  assert.equal(r4.status, 503);
  assert.equal(calls.length, submitCallsBefore + 1, 'Paid /submit must never replay');

  // Logs must never leak secret
  assert(logs.every(l => !l.includes(secret)), 'Logs must never leak relay secret');
}

async function testRelayStrictModeNeverFallsBackToDirect() {
  const calls: string[] = [];
  const client = createPicsartConnection({
    mode: 'relay',
    relayUrls: ['https://relay-strict.up.railway.app'],
    relaySecret: 'strict-secret',
    log: () => {},
    adapter: async (config) => {
      calls.push(String(config.url));
      return makeResponse(config, 503, { error: 'relay down' }, { 'x-relay-error': 'upstream_error' });
    },
  });

  const res = await client.post('https://api.picsart.com/oauth2/refresh', { refresh_token: 'x' }, { validateStatus: () => true });
  assert.equal(res.status, 503);
  assert.deepEqual(calls, ['https://relay-strict.up.railway.app/relay']);
}

(async () => {
  await testRelayServerSecurityAndForwarding();
  await testRelayClientAutoFallbackAndNoPaidReplay();
  await testRelayStrictModeNeverFallsBackToDirect();
  console.log('Picsart relay: server auth/whitelist, streaming forward, relay-auto fallback/recovery, strict mode, and no paid replay passed.');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
