import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { AxiosError, type AxiosAdapter } from 'axios';
import {
  createPicsartConnection,
  isPermanentPicsartCredentialRejection,
  isPicsartCloudflareChallenge,
} from '../src/picsart-connection';

const source = fs.readFileSync(path.resolve(__dirname, '../src/picsart.ts'), 'utf8');
const start = source.indexOf('const PICSART_PROXY_MODE =');
const end = source.indexOf('// Picsart returns any 2xx', start);
const code = ts.transpileModule(source.slice(start, end), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

function startup(env: Record<string, string> = {}) {
  const agents: any[] = [], configs: any[] = [], logs: string[] = [];
  vm.runInNewContext(code, {
    process: { env }, encodeURIComponent,
    HttpsProxyAgent: class {
      proxy: URL;
      constructor(url: string) { this.proxy = new URL(url); agents.push(this); }
    },
    createPicsartConnection: (config: any) => { configs.push(config); return {}; },
    console: { log: (message: string) => logs.push(message) },
  });
  return { agents, config: configs[0], logs };
}

function harness(failure: '407' | 'reset' | 'timeout' | 'rejected407' | 'proxy503' | 'rejectedProxy503' | 'cf503' | 'cf403' | 'rejectedCf403' | '403' | '500' = '407') {
  const agent = {}, reads: Array<{ route: string; url: string; data: any }> = [], logs: string[] = [];
  let clock = 0, probes = 0, recovered = false, directFails = false;
  const adapter: AxiosAdapter = async config => {
    assert.equal(config.proxy, false);
    const route = config.httpsAgent === agent ? 'isp' : 'direct';
    assert.equal(config.httpAgent, route === 'isp' ? agent : undefined);
    reads.push({ route, url: config.url!, data: config.data });
    if (route === 'isp' && !recovered) {
      if (failure === 'reset' || failure === 'timeout') {
        throw new AxiosError('network failure', failure === 'reset' ? 'ECONNRESET' : 'ETIMEDOUT', config);
      }
      if (failure === 'proxy503' || failure === 'rejectedProxy503') {
        const response = {
          status: 503,
          statusText: 'Service Unavailable',
          data: '<html><body><h1>503 Service Unavailable</h1>\nNo server is available to handle this request.\n</body></html>\n\n',
          headers: { 'content-type': 'text/html' },
          config,
        };
        if (failure === 'rejectedProxy503') throw new AxiosError('proxy 503', 'ERR_BAD_RESPONSE', config, undefined, response);
        return response;
      }
      if (failure === 'cf503') {
        return {
          status: 503,
          statusText: 'Service Unavailable',
          data: '<html><body><h1>503 Service Unavailable</h1>\nNo server is available to handle this request.\n</body></html>\n\n',
          headers: { 'content-type': 'text/html', 'cf-ray': 'abc123-SIN' },
          config,
        };
      }
      if (failure === 'cf403' || failure === 'rejectedCf403') {
        const response = {
          status: 403,
          statusText: 'Forbidden',
          data: '<!DOCTYPE html><html><head><title>Just a moment...</title></head></html>',
          headers: { 'content-type': 'text/html', 'cf-ray': 'abc123-SIN' },
          config,
        };
        if (failure === 'rejectedCf403') {
          throw new AxiosError('Cloudflare challenge', 'ERR_BAD_REQUEST', config, undefined, response);
        }
        return response;
      }
      const response = { status: failure === '403' ? 403 : failure === '500' ? 500 : 407,
        statusText: 'fixture', data: {}, headers: {}, config };
      if (failure === 'rejected407') throw new AxiosError('proxy rejected', 'ERR_BAD_REQUEST', config, undefined, response);
      return response;
    }
    if (route === 'direct' && directFails) throw new AxiosError('direct failure', 'ECONNRESET', config);
    return { status: 200, statusText: 'OK', data: { ok: true }, headers: {}, config };
  };
  const client = createPicsartConnection({
    mode: 'auto', agent, adapter, now: () => clock,
    log: text => logs.push(text),
    probe: async () => { probes++; return recovered; },
  });
  return {
    client, reads, logs, probes: () => probes,
    advance: () => { clock += 60_000; },
    recover: () => { recovered = true; },
    failDirect: () => { directFails = true; },
  };
}

async function main() {
  const secrets = { DECODO_PROXY_USERNAME: 'fixture:user', DECODO_PROXY_PASSWORD: 'fixture@password' };
  const challengeResponse = {
    status: 403,
    data: '<!DOCTYPE html><html><head><title>Just a moment...</title></head></html>',
    headers: { 'content-type': 'text/html', 'cf-ray': 'fixture-SIN' },
  } as any;
  assert.equal(isPicsartCloudflareChallenge(challengeResponse), true);
  assert.equal(isPermanentPicsartCredentialRejection(challengeResponse), false);
  assert.equal(isPermanentPicsartCredentialRejection({
    status: 403, data: { code: 'invalid_refresh_token' }, headers: { 'content-type': 'application/json' },
  } as any), true);
  const directDefault = startup();
  assert.equal(directDefault.config.mode, 'direct', 'Direct Railway egress is the default');
  assert.equal(directDefault.agents.length, 0);
  assert.ok(directDefault.logs.some(text => text.includes('Direct Railway egress active')));

  const auto = startup({ ...secrets, PICSART_PROXY_MODE: 'auto' });
  assert.equal(auto.config.mode, 'auto', 'Auto mode uses ISP with direct fallback');
  assert.equal(auto.agents.length, 10);
  assert.equal(auto.agents[0].proxy.hostname, 'isp.decodo.com');
  assert.equal(auto.agents[0].proxy.port, '10003');
  assert.equal(auto.config.agent, auto.agents[0]);
  assert.deepEqual(Array.from(auto.agents, agent => agent.proxy.port),
    ['10003', '10001', '10002', '10004', '10005', '10006', '10007', '10008', '10009', '10010']);
  assert.equal(auto.config.agents.length, 10);
  assert.equal(auto.config.ispAgentCount, 10);
  const rotating = startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_PORT: '10000' });
  assert.equal(rotating.config.agents.length, 3, 'One rotating gateway gets one route per selected country');
  assert.equal(rotating.config.ispAgentCount, 3);
  assert.equal(rotating.config.rotatingIspGateway, true);
  assert.equal(rotating.config.rotateIspRequests, true);
  assert.equal(rotating.agents[0].proxy.port, '10000');
  assert.equal(rotating.agents[0].proxy.hostname, 'isp.decodo.com');
  assert.deepEqual(Array.from(rotating.agents, agent => decodeURIComponent(agent.proxy.username)),
    ['user-fixture:user-country-hk', 'user-fixture:user-country-sg', 'user-fixture:user-country-de']);
  const rotatingPrefixed = startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_USERNAME: 'user-fixture:user-country-us', DECODO_PROXY_PORT: '10000' });
  assert.deepEqual(Array.from(rotatingPrefixed.agents, agent => decodeURIComponent(agent.proxy.username)),
    ['user-fixture:user-country-hk', 'user-fixture:user-country-sg', 'user-fixture:user-country-de']);
  assert.ok(rotating.agents.every(agent => agent.proxy.port === '10000'));
  assert.doesNotMatch(rotating.logs.join(' '), /fixture|password/);
  const rotatingExplicit = startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_PORTS: '10000,10000' });
  assert.deepEqual(Array.from(rotatingExplicit.agents, agent => agent.proxy.port), ['10000', '10000', '10000']);
  assert.throws(() => startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_PORTS: '10000,10001' }), /DECODO_PROXY_PORTS_INVALID/);
  const dcSecrets = { DECODO_TEST_USERNAME: 'dc-fixture:user', DECODO_TEST_PASSWORD: 'dc-fixture@password' };
  const withDc = startup({ ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'auto' });
  assert.equal(withDc.config.agents.length, 10, 'Datacenter credentials must never create routes');
  assert.equal(withDc.config.ispAgentCount, 10);
  assert.ok(withDc.agents.every(agent => agent.proxy.hostname === 'isp.decodo.com'));
  assert.doesNotMatch(withDc.logs.join(' '), /fixture|password/);
  assert.ok(withDc.logs.some(text => text.includes('DATACENTER backup disabled')));
  const dedicated = startup({
    ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'auto', DECODO_DC_PROXY_USERNAME: 'production-fixture',
    DECODO_DC_PROXY_PASSWORD: 'production-password', DECODO_DC_PROXY_PORTS: '10006,10009',
  });
  assert.equal(dedicated.config.agents.length, 10, 'Dedicated datacenter credentials are ignored too');
  assert.ok(dedicated.agents.every(agent => agent.proxy.hostname === 'isp.decodo.com'));
  assert.equal(startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_TEST_USERNAME: 'incomplete' }).config.agents.length, 10);
  assert.equal(startup({
    ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'auto', DECODO_DC_PROXY_USERNAME: 'incomplete',
  }).config.agents.length, 10);
  assert.equal(startup({ ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'auto', DECODO_DC_PROXY_PORTS: '10000' }).config.agents.length, 10);
  assert.equal(startup({ ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'isp' }).config.agents.length, 10);
  assert.equal(startup({ ...secrets, ...dcSecrets, PICSART_PROXY_MODE: 'direct' }).config.mode, 'direct');
  const custom = startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_PORTS: '10008,10005,10008' });
  assert.deepEqual(Array.from(custom.agents, agent => agent.proxy.port), ['10008', '10005']);
  for (const ports of ['', '10000,10001', '63001', 'bad', Array.from({ length: 11 }, (_, i) => 10001 + i).join(',')]) {
    assert.throws(() => startup({ ...secrets, PICSART_PROXY_MODE: 'auto', DECODO_PROXY_PORTS: ports }), /DECODO_PROXY_PORTS_INVALID/);
  }
  assert.doesNotMatch(auto.logs.join(' '), /fixture|password/);
  assert.equal(startup({ ...secrets, PICSART_PROXY_MODE: 'isp' }).config.mode, 'isp');
  assert.equal(startup({ PICSART_PROXY_MODE: 'direct' }).config.mode, 'direct');
  assert.throws(() => startup({ PICSART_PROXY_MODE: 'auto' }), /DECODO_PROXY_CONFIG_MISSING/);
  assert.throws(() => startup({ PICSART_PROXY_MODE: 'invalid' }), /PICSART_PROXY_MODE_INVALID/);

  for (const failure of ['407', 'reset', 'timeout', 'rejected407', 'proxy503', 'rejectedProxy503'] as const) {
    const h = harness(failure);
    const result = await h.client.get('https://api.picsart.com/guard/credits');
    assert.equal(result.status, 200);
    assert.deepEqual(h.reads.map(read => read.route), ['isp', 'direct'], 'Auto mode falls back to direct when ISP fails');
    const poll = await h.client.get('https://api.picsart.com/workflows/model/job-id/result');
    assert.equal(poll.status, 200);
    assert.equal(h.reads.at(-1)!.route, 'direct');
    h.advance(); h.recover();
    const recovered = await h.client.get('https://api.picsart.com/guard/credits');
    assert.equal(recovered.status, 200);
    assert.equal(h.probes(), 1, 'Recovery checks a proxy before resuming ISP');
    assert.equal(h.reads.at(-1)!.route, 'isp');
    assert.ok(h.logs.some(text => text.includes('switching back')));
  }
  // Destination errors (including Cloudflare-backed 503s) do not cause network switching or replay.
  for (const failure of ['403', '500', 'cf503'] as const) {
    const h = harness(failure);
    assert.equal((await h.client.get('https://api.picsart.com/')).status, failure === 'cf503' ? 503 : Number(failure));
    assert.deepEqual(h.reads.map(read => read.route), ['isp']);
    assert.equal(h.logs.length, 0);
  }
  // Cloudflare challenge falls back to direct for safe free calls, never replays a paid submit.
  const cfRefresh = harness('cf403');
  assert.equal((await cfRefresh.client.post('https://api.picsart.com/oauth2/refresh', { refresh_token: 'rt:fixture' })).status, 200);
  assert.deepEqual(cfRefresh.reads.map(read => read.route), ['isp', 'direct']);
  const rejectedCfRefresh = harness('rejectedCf403');
  assert.equal((await rejectedCfRefresh.client.post('https://api.picsart.com/oauth2/refresh', { refresh_token: 'rt:fixture' })).status, 200);
  assert.deepEqual(rejectedCfRefresh.reads.map(read => read.route), ['isp', 'direct']);
  const cfSubmit = harness('cf403');
  assert.equal((await cfSubmit.client.post('https://api.picsart.com/gw-v2/workflows/model/submit', { params: {} })).status, 403);
  assert.deepEqual(cfSubmit.reads.map(read => read.route), ['isp'], 'Cloudflare challenge cannot replay a paid submit');
  const cfPoll = await cfSubmit.client.get('https://api.picsart.com/workflows/model/accepted-job/result');
  assert.equal(cfPoll.status, 200);
  assert.equal(cfSubmit.reads.at(-1)!.route, 'direct', 'Polling an already accepted job uses the active direct fallback');
  // Proxy HAProxy 503 falls back to direct for free refresh, never replays a paid /submit.
  const refresh503 = harness('proxy503');
  const refreshed = await refresh503.client.post('https://api.picsart.com/oauth2/refresh', { refresh_token: 'rt:fixture' });
  assert.equal(refreshed.status, 200);
  assert.deepEqual(refresh503.reads.map(read => read.route), ['isp', 'direct']);
  const submit503 = harness('proxy503');
  const submitResp = await submit503.client.post('https://api.picsart.com/gw-v2/workflows/model/submit', { params: {} });
  assert.equal(submitResp.status, 503);
  assert.equal(submit503.reads.length, 1, 'Never replay paid /submit on proxy 503');
  assert.equal((await submit503.client.get('https://api.picsart.com/guard/credits')).status, 200);
  // Explicit proxy rejection is safe to replay on direct: it never reached the provider.
  const rejected = harness('407');
  assert.equal((await rejected.client.post('https://api.picsart.com/gw-v2/workflows/model/submit', { params: { prompt: 'test' } })).status, 200);
  assert.deepEqual(rejected.reads.map(read => read.route), ['isp', 'direct']);
  // An ambiguous paid POST must NEVER be replayed, even when direct fallback activates.
  for (const failure of ['reset', 'timeout'] as const) {
    const h = harness(failure);
    await assert.rejects(h.client.post('https://api.picsart.com/gw-v2/workflows/model/submit', { params: {} }));
    assert.equal(h.reads.length, 1);
    assert.equal((await h.client.get('https://api.picsart.com/gw-v2/workflows/model/accepted-job/result')).status, 200);
    assert.equal(h.reads.at(-1)!.route, 'direct');
  }
  for (const url of ['/oauth2/refresh', '/gw-v2/workflows/model/options']) {
    const h = harness('reset');
    assert.equal((await h.client.post(`https://api.picsart.com${url}`, {})).status, 200);
    assert.deepEqual(h.reads.map(read => read.route), ['isp', 'direct']);
  }

  // Multipart bodies cannot be reused. The caller must rebuild the stream.
  const multipart = harness('407');
  const stream = { pipe() {}, on() {}, once() {}, emit() {} };
  const response = await multipart.client.post('https://upload.picsart.com/v2/files', stream, { transformRequest: [data => data] });
  assert.equal(response.status, 407);
  assert.equal(multipart.reads.length, 1);
  assert.equal((await multipart.client.post('https://upload.picsart.com/v2/files', 'fresh-upload')).status, 200);
  assert.equal(multipart.reads.at(-1)!.route, 'direct');

  // ISP-only mode never falls back to direct; direct mode always routes directly.
  let calls = 0;
  const ispOnly = createPicsartConnection({
    mode: 'isp', agent: {}, probe: async () => { assert.fail('ISP-only mode does not probe'); },
    adapter: async config => {
      calls++;
      assert.ok(config.httpsAgent);
      return { status: 407, statusText: '', headers: {}, data: {}, config };
    },
  });
  assert.equal((await ispOnly.get('https://api.picsart.com/')).status, 407);
  assert.equal(calls, 1);

  let directCalls = 0;
  const directOnly = createPicsartConnection({
    mode: 'direct',
    adapter: async config => {
      directCalls++;
      assert.equal(config.httpsAgent, undefined);
      assert.equal(config.httpAgent, undefined);
      return { status: 200, statusText: 'OK', headers: {}, data: { ok: true }, config };
    },
  });
  assert.equal((await directOnly.get('https://api.picsart.com/guard/credits')).status, 200);
  assert.equal(directCalls, 1);
  console.log('Picsart connection: direct default, auto ISP->direct fallback, shared recovery probes, no paid replay, stream safety and secret-safe startup passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
