import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import {
  isPermanentPicsartCredentialRejection,
  isPicsartCloudflareChallenge,
} from '../src/picsart-connection';

const source = fs.readFileSync(path.resolve(__dirname, '../src/picsart.ts'), 'utf8');
const challenge = {
  status: 403,
  statusText: 'Forbidden',
  data: '<!DOCTYPE html><html><head><title>Just a moment...</title></head></html>',
  headers: { 'content-type': 'text/html', 'cf-ray': 'fixture-SIN' },
};

function refreshContext(response: typeof challenge | { status: number; data: unknown; headers: Record<string, string> }) {
  const writes: string[] = [];
  const notices: string[] = [];
  const warnings: string[] = [];
  const start = source.indexOf('async function doRefresh(');
  const end = source.indexOf('export async function getAccessToken', start);
  assert.ok(start >= 0 && end > start, 'doRefresh source block exists');
  const compiled = ts.transpileModule(source.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const context = vm.createContext({
    loadCredential: async () => ({
      id: 14431,
      label: 'fixture',
      refresh_token: 'rt:fixture',
    }),
    http: { post: async () => response },
    commonHeaders: () => ({}),
    API_BASE: 'https://api.picsart.com',
    X_APP_AUTHORIZATION: 'fixture',
    ok2xx: (status: number) => status >= 200 && status < 300,
    isPicsartCloudflareChallenge,
    isPermanentPicsartCredentialRejection,
    q: async (sql: string) => { writes.push(sql); return { rows: [] }; },
    notifyOwner: (message: string) => notices.push(message),
    console: { warn: (message: string) => warnings.push(message) },
  });
  vm.runInContext(compiled, context);
  return { context, writes, notices, warnings };
}

async function main() {
  assert.equal(isPicsartCloudflareChallenge(challenge as any), true);
  assert.equal(isPermanentPicsartCredentialRejection(challenge as any), false);

  const blocked = refreshContext(challenge);
  await assert.rejects(
    blocked.context.doRefresh(14431),
    /PICSART_REFRESH_CLOUDFLARE_CHALLENGE status 403/,
  );
  assert.deepEqual(blocked.writes, [], 'Cloudflare challenge does not set the credential dead');
  assert.deepEqual(blocked.notices, [], 'Cloudflare challenge does not tell the owner to replace a token');
  assert.deepEqual(blocked.warnings, [
    '[picsart] Refresh blocked by Cloudflare for #14431; credential remains available',
  ]);

  const empty400 = refreshContext({
    status: 400,
    data: '',
    headers: {},
  });
  await assert.rejects(empty400.context.doRefresh(14431), /PICSART_REFRESH_FAILED status 400/);
  assert.deepEqual(empty400.writes, [], 'Empty-body HTTP 400 (e.g. proxy error) does not mark the credential dead');
  assert.deepEqual(empty400.notices, [], 'Empty-body HTTP 400 does not notify owner of a dead token');

  const invalid = refreshContext({
    status: 403,
    data: { error: 'invalid_refresh_token' },
    headers: { 'content-type': 'application/json' },
  });
  await assert.rejects(invalid.context.doRefresh(14431), /PICSART_REFRESH_DEAD/);
  assert.equal(invalid.writes.length, 1, 'Real token rejection still quarantines the credential');
  assert.equal(invalid.notices.length, 1, 'Owner is still notified for a real token rejection');

  const pollStart = source.indexOf('class PollDiag {');
  const pollEnd = source.indexOf('\n}\n', pollStart) + 2;
  assert.ok(pollStart >= 0 && pollEnd > pollStart, 'PollDiag source block exists');
  const pollCode = ts.transpileModule(source.slice(pollStart, pollEnd), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const pollContext = vm.createContext({
    isPicsartCloudflareChallenge,
    ok2xx: (status: number) => status >= 200 && status < 300,
  });
  const PollDiag = vm.runInContext(`${pollCode}\nPollDiag`, pollContext);
  const diag = new PollDiag();
  for (let i = 0; i < 4; i++) {
    assert.equal(diag.note(challenge), false, 'Cloudflare challenge is not counted as a dead-token response');
  }
  assert.match(diag.timeoutError().message, /403 Cloudflare challenge page/);
  assert.doesNotMatch(diag.timeoutError().message, /PICSART_AUTH_DEAD/);

  console.log('Picsart Cloudflare 403: token preserved on challenge, genuine invalid-token response still quarantined, polling does not misclassify Cloudflare as dead auth.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
