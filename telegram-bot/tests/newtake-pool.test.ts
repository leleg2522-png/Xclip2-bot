import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NewtakeCrypto } from '../src/newtake-crypto';
import { NewtakeSessionApi, NewtakeSessionError, parseNewtakeAccounts } from '../src/newtake-session';
import { NewtakeAccountPool } from '../src/newtake-account-pool';
import { registerNewtakeAdmin } from '../src/newtake-admin';

const secret = 'test-only-newtake-encryption-key-123456';
const accountA = { label: 'A', refreshToken: 'mock-refresh-A-123456', webid: 'mock-webid-A', fpRequestId: 'mock-device-proof-A' };
const accountB = { label: 'B', refreshToken: 'mock-refresh-B-123456', webid: 'mock-webid-B' };

async function unitTests() {
  const c = new NewtakeCrypto(secret), ciphertext = c.encrypt(accountA.refreshToken);
  assert.equal(c.decrypt(ciphertext), accountA.refreshToken);
  assert.notEqual(ciphertext, c.encrypt(accountA.refreshToken));
  assert.ok(!ciphertext.includes(accountA.refreshToken));
  assert.throws(() => new NewtakeCrypto(undefined));
  assert.throws(() => new NewtakeCrypto('short'));
  assert.throws(() => new NewtakeCrypto('a-different-test-encryption-key').decrypt(ciphertext));
  const parts = ciphertext.split('.');
  parts[2] = Buffer.alloc(16).toString('base64url');
  assert.throws(() => c.decrypt(parts.join('.')), /CREDENTIAL_DECRYPT_FAILED/);
  assert.notEqual(c.fingerprint(accountA.refreshToken, accountA.webid), c.fingerprint(accountA.refreshToken, accountB.webid));
  assert.deepEqual(parseNewtakeAccounts(JSON.stringify([accountA])), [accountA]);
  assert.deepEqual(parseNewtakeAccounts(JSON.stringify([{ ...accountA, webid: '' }])), [{ ...accountA, webid: '' }]);
  for (const raw of [undefined, '{}', '[]', 'not json', JSON.stringify([{ refreshToken: 'bad', webid: 'a' }]),
    JSON.stringify([{ ...accountA, webid: 'bad\r\nheader' }]), JSON.stringify(Array(101).fill(accountA))]) {
    assert.throws(() => parseNewtakeAccounts(raw));
  }
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const request = (async (url: any, init: any) => {
    calls.push({ url: String(url), init });
    const data = String(url).endsWith('/token/refresh')
      ? { accessToken: 'mock-access-A', refreshToken: 'mock-rotated-refresh-A',
        accessTokenExpireAt: Date.now() + 3600000, refreshTokenExpireAt: Date.now() + 86400000 }
      : { ownerUuid: 'mock-provider-A', attr: { usablePower: 150, totalPower: 2100 } };
    return new Response(JSON.stringify({ code: 0, data }), { status: 200 });
  }) as typeof fetch;
  const api = new NewtakeSessionApi(request);
  const session = await api.refresh(accountA.refreshToken, accountA.webid, accountA.fpRequestId);
  assert.equal(session.accessToken, 'mock-access-A');
  assert.equal(session.refreshToken, 'mock-rotated-refresh-A');
  assert.equal(calls[0].url, 'https://api2.newtake.tv/api/www/tv/login/v2/token/refresh');
  assert.deepEqual(JSON.parse(calls[0].init.body as string), { refreshToken: accountA.refreshToken });
  assert.equal((calls[0].init.headers as any).token, undefined, 'Refresh token is never sent as an access header');
  assert.equal(calls[0].init.redirect, 'error', 'Session credentials must not follow third-party redirects');
  assert.equal((calls[0].init.headers as any)['X-LVT-FP-REQUEST-ID'], accountA.fpRequestId);
  assert.equal((calls[0].init.headers as any).webid, accountA.webid);
  const noWebidCalls: RequestInit[] = [];
  const noWebidApi = new NewtakeSessionApi((async (url, init) => {
    noWebidCalls.push(init!);
    return request(url, init);
  }) as typeof fetch);
  await noWebidApi.refresh(accountA.refreshToken, '', accountA.fpRequestId);
  await noWebidApi.wallet('mock-access-A', '');
  assert.equal(noWebidCalls.length, 2);
  for (const init of noWebidCalls) {
    assert.equal(Object.hasOwn(init.headers!, 'webid'), false, 'Absent webid is omitted, never fabricated');
  }
  const wallet = await api.wallet(session.accessToken, accountA.webid);
  assert.deepEqual(wallet, { accountId: 'mock-provider-A', power: 150 });
  assert.equal((calls.at(-1)!.init.headers as any).token, session.accessToken);
  assert.ok(calls.every(c => !c.url.includes('generation/create')));
  for (const [status, code, expected] of [[200, 10001, 'SESSION_EXPIRED'], [200, 1200000136, 'LOW_POWER'], [503, 0, 'API_UNAVAILABLE']] as const) {
    const broken = new NewtakeSessionApi((async () => new Response(JSON.stringify({ code, data: {} }), { status })) as typeof fetch);
    await assert.rejects(() => broken.wallet('mock-access-A', accountA.webid), new RegExp(expected));
  }
  const challenge = new NewtakeSessionApi((async () =>
    new Response(JSON.stringify({ code: 0, data: { requireChallenge: true } }))) as typeof fetch);
  await assert.rejects(() => challenge.refresh(accountA.refreshToken, accountA.webid), /AUTH_CHALLENGE/);
  const device = new NewtakeSessionApi((async () =>
    new Response(JSON.stringify({ code: 1500000400, msg: 'token refresh error: fpRequestId is empty' }))) as typeof fetch);
  await assert.rejects(() => device.refresh(accountA.refreshToken, accountA.webid), /DEVICE_VERIFICATION_REQUIRED/);
  const network = new NewtakeSessionApi((async () => { throw Error('raw-credential-must-not-leak'); }) as typeof fetch);
  await assert.rejects(() => network.wallet('mock-access-A', accountA.webid), error =>
    error instanceof Error && error.message === 'NEWTAKE_API_UNAVAILABLE');

  const handlers = new Map<string, (ctx: any) => Promise<any>>();
  let adminPoolCalls = 0, imports = 0;
  const fakePool: any = {
    stats: async () => { adminPoolCalls++; return { total: 1, enabled: 1, ready: 1, busy: 0, power: 150 }; },
    list: async () => [{ id: 1, label: 'A', enabled: true, status: 'ready', usable_power: 150 }],
    addAccounts: async (inputs: any[]) => { imports++; assert.deepEqual(inputs, [accountA]); return { added: 1, duplicate: 0 }; },
    check: async () => ({ power: 150, status: 'ready' }),
  };
  registerNewtakeAdmin({ command: (name: string, fn: any) => handlers.set(name, fn) } as any,
    fakePool, async ctx => ctx.admin === true, () => JSON.stringify([accountA]));
  const context = (text: string, admin = true, type = 'private') => {
    const replies: string[] = [];
    const ctx: any = { admin, chat: { type }, message: { text }, replies, deleted: 0,
      reply: async (s: string) => replies.push(s), deleteMessage: async () => { ctx.deleted++; } };
    return ctx;
  };
  await handlers.get('newtakepool')!(context('/newtakepool', false));
  await handlers.get('newtakepool')!(context('/newtakepool', true, 'group'));
  assert.equal(adminPoolCalls, 0);
  const list = context('/newtakepool');
  await handlers.get('newtakepool')!(list);
  assert.equal(adminPoolCalls, 1);
  assert.ok(!list.replies.join().includes(accountA.refreshToken));
  const leak = context('/importnewtakeakun raw-secret-value');
  await handlers.get('importnewtakeakun')!(leak);
  assert.equal(leak.deleted, 1);
  assert.equal(imports, 0);
  assert.ok(!leak.replies.join().includes('raw-secret-value'));
  await handlers.get('importnewtakeakun')!(context('/importnewtakeakun'));
  assert.equal(imports, 1);
  const badId = context('/ceknewtakeakun mock-refresh-private');
  await handlers.get('ceknewtakeakun')!(badId);
  assert.equal(badId.deleted, 1);
  const source = readFileSync('src/index.ts', 'utf8');
  assert.match(source, /registerNewtakeAdmin\(bot, newtakeAccountPool, requireAdmin\)/);
  assert.match(source, /await newtakeAccountPool\.ensureSchema\(\)/);
  const poolSource = readFileSync('src/newtake-account-pool.ts', 'utf8');
  assert.doesNotMatch(poolSource, /generation\/create/);
  console.log('Newtake unit tests: encryption/tamper protection, refresh/wallet contracts, redaction and private admin commands passed.');
}

async function postgresTests() {
  const { Client, Pool } = await import('pg');
  if (!process.env.DATABASE_URL) throw Error('A development DATABASE_URL is required for --postgres');
  const schema = `newtake_pool_test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  assert.match(schema, /^newtake_pool_test_[a-z0-9_]+$/);
  const connectionString = process.env.DATABASE_URL;
  const ssl = ['localhost', '127.0.0.1', '::1'].includes(new URL(connectionString).hostname)
    ? undefined : { rejectUnauthorized: false };
  const root = new Client({ connectionString, ssl, connectionTimeoutMillis: 10000 });
  await root.connect();
  await root.query(`CREATE SCHEMA "${schema}"`);
  const db = new Pool({ connectionString, ssl, options: `-c search_path=${schema}`, max: 5, connectionTimeoutMillis: 10000 });
  const powers: Record<string, number> = { A: 500, B: 150, D: 500 };
  let refreshCount = 0, badWallet = false, unavailable = false;
  const api = {
    async refresh(refresh: string, _webid: string, fp?: string) {
      if (refresh.includes('needs-device')) throw new NewtakeSessionError('DEVICE_VERIFICATION_REQUIRED');
      const account = refresh.match(/refresh-([ABD])/)?.[1];
      if (!account) throw new NewtakeSessionError('SESSION_EXPIRED');
      if (account === 'A') assert.equal(fp, accountA.fpRequestId);
      refreshCount++;
      return { accessToken: `mock-access-${account}`, refreshToken: `mock-refresh-${account}-rotated`,
        accessExpiresAt: new Date(Date.now() + 3600000).toISOString(),
        refreshExpiresAt: new Date(Date.now() + 86400000).toISOString() };
    },
    async wallet(access: string) {
      await new Promise(r => setTimeout(r, 15));
      if (unavailable) throw new NewtakeSessionError('API_UNAVAILABLE');
      if (badWallet) throw new NewtakeSessionError('SESSION_EXPIRED');
      const key = access.match(/access-([ABD])/)![1];
      return { accountId: `provider-${key === 'D' ? 'A' : key}`, power: powers[key] };
    },
  };
  const pool = new NewtakeAccountPool(db, secret, api);
  try {
    await pool.ensureSchema();
    await pool.ensureSchema();
    const added = await pool.addAccounts([accountA, accountB, accountA]);
    assert.equal(added.added, 2);
    assert.equal(added.duplicate, 1);
    const rows = await pool.list(), a = rows[0].id, b = rows[1].id;
    assert.deepEqual(Object.keys(rows[0]).sort(), [
      'id', 'label', 'status', 'enabled', 'usable_power', 'checked_at',
      'access_expires_at', 'busy', 'pinned', 'slots_in_use',
    ].sort());
    const stored = (await db.query('SELECT refresh_cipher,webid_cipher,fp_cipher FROM newtake_account_pool WHERE id=$1', [a])).rows[0];
    assert.ok(!stored.refresh_cipher.includes(accountA.refreshToken));
    assert.equal(new NewtakeCrypto(secret).decrypt(stored.refresh_cipher), accountA.refreshToken);
    assert.ok(!stored.fp_cipher.includes(accountA.fpRequestId));
    assert.equal(new NewtakeCrypto(secret).decrypt(stored.fp_cipher), accountA.fpRequestId);
    await pool.check(a); await pool.check(b);
    const count = refreshCount;
    await pool.check(a);
    assert.equal(refreshCount, count, 'Valid access tokens are cached');
    const persistedRefresh = (await db.query('SELECT refresh_cipher FROM newtake_account_pool WHERE id=$1', [a])).rows[0].refresh_cipher;
    assert.equal(new NewtakeCrypto(secret).decrypt(persistedRefresh), 'mock-refresh-A-rotated');
    assert.equal((await pool.addAccounts([accountA])).added, 0);
    assert.equal((await db.query('SELECT refresh_cipher FROM newtake_account_pool WHERE id=$1', [a])).rows[0].refresh_cipher, persistedRefresh,
      'Reimporting the original seed never overwrites a rotated refresh token');
    const race = await Promise.allSettled([pool.check(a), pool.check(a)]);
    assert.equal(race.filter(r => r.status === 'fulfilled').length, 1, 'Refresh lock is cross-process safe');
    const leases = await Promise.all([pool.acquire(200), pool.acquire(200)]);
    const acquired = leases.filter((l): l is NonNullable<typeof l> => !!l);
    assert.equal(acquired.length, 1);
    assert.equal(acquired[0].lease.accountId, a);
    const lease = acquired[0].lease;
    await assert.rejects(() => pool.replace(a, accountA), /MISSING_OR_BUSY/);
    await pool.beginSubmit(lease);
    await assert.rejects(() => pool.beginSubmit(lease), /ALREADY_STARTED/);
    await pool.markAccepted(lease, 'test-existing-task');
    await assert.rejects(() => pool.rejectSubmit(lease, 'low_power'), /TASK_ALREADY_ACCEPTED/);
    await pool.setEnabled(a, false);
    assert.equal((await pool.credentialsForTask('test-existing-task')).providerAccountId, 'provider-A',
      'Disabling an account never reroutes an existing task');
    await db.query("UPDATE newtake_account_pool SET lease_until=NOW()-INTERVAL '1 hour' WHERE id=$1", [a]);
    await pool.setEnabled(a, true);
    assert.equal(await pool.acquire(200), null, 'Accepted task remains pinned after lease expiry');
    await assert.rejects(() => pool.release(lease), /SUBMIT_PINNED/);
    await pool.finishTask('test-existing-task');
    assert.equal((await pool.list()).find(r => r.id === a)?.status, 'unverified');
    const next = await pool.acquire(200);
    assert.ok(next);
    await pool.beginSubmit(next.lease);
    await assert.rejects(() => pool.rejectSubmit(next.lease, 'network_error' as any), /REJECTION_PROOF_REQUIRED/);
    await pool.rejectSubmit(next.lease, 'validation_rejected');
    badWallet = true;
    await assert.rejects(() => pool.check(b), /SESSION_EXPIRED/);
    assert.equal((await pool.list()).find(r => r.id === b)?.status, 'session_expired');
    badWallet = false;
    await pool.check(b);
    unavailable = true;
    await assert.rejects(() => pool.check(b), /API_UNAVAILABLE/);
    assert.equal((await pool.list()).find(r => r.id === b)?.status, 'cooldown');
    unavailable = false;
    await pool.check(b);
    const needsDevice = await pool.addAccounts([{ refreshToken: 'mock-needs-device-123456', webid: 'mock-device-webid' }]);
    await assert.rejects(() => pool.check(needsDevice.ids[0]), /DEVICE_VERIFICATION_REQUIRED/);
    assert.equal((await pool.list()).find(r => r.id === needsDevice.ids[0])?.status, 'challenge');
    const duplicate = await pool.addAccounts([{ refreshToken: 'mock-refresh-D-123456', webid: 'mock-webid-D' }]);
    await assert.rejects(() => pool.check(duplicate.ids[0]), /DUPLICATE/);
    assert.equal((await pool.list()).find(r => r.id === duplicate.ids[0])?.status, 'duplicate');
    const ambiguous = await pool.acquire(200);
    assert.ok(ambiguous);
    await pool.beginSubmit(ambiguous.lease);
    await db.query("UPDATE newtake_account_pool SET lease_until=NOW()-INTERVAL '1 hour' WHERE id=$1", [ambiguous.lease.accountId]);
    assert.equal(await pool.acquire(200), null, 'Ambiguous submit cannot be reclaimed even without a task ID');
    await assert.rejects(() => pool.release(ambiguous.lease), /SUBMIT_PINNED/);
    powers.B = 600;
    const toppedUp = await pool.acquire(200);
    assert.equal(toppedUp?.lease.accountId, b, 'Live balance is checked, not just a stale low-power cache');
    await pool.release(toppedUp!.lease);
    console.log('Newtake PostgreSQL tests: encrypted roundtrip, dedup/rotation, concurrent locks, balance checks and accepted/ambiguous task pinning passed.');
  } finally {
    await db.end();
    // Only remove the unique schema created by this test, never application tables.
    await root.query(`DROP SCHEMA "${schema}" CASCADE`);
    await root.end();
  }
}

async function main() {
  await unitTests();
  if (process.argv.includes('--postgres')) await postgresTests();
}
main().catch(error => {
  console.error('Newtake pool tests failed; inspect assertions locally without printing credentials.');
  console.error(error instanceof Error ? error.stack?.split('\n').filter(line =>
    /^\s+at /.test(line) && /tests\/newtake-pool\.test\.ts/.test(line)).join('\n') : 'ERROR');
  process.exitCode = 1;
});
