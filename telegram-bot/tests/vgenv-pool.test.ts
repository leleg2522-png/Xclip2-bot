import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { VgenvKeyPool, parseVgenvKeys, type VgenvKeySource, type VgenvLease } from '../src/vgenv-key-pool';
import { PooledVgenvClient, checkVgenvPoolKey } from '../src/vgenv-pooled';
import { VgenvClient } from '../src/vgenv';
import { VgenvStore } from '../src/vgenv-store';
import { registerVgenvAdmin } from '../src/vgenv-admin';

const secret = 'test-only-vgenv-pool-encryption-secret';
const input = { prompt: 'Three friends smile.', ratio: '16:9' as const, image: Buffer.from('mock-jpeg') };
const caps = { enabled: true, minSeconds: 16, maxSeconds: 30, resolutions: ['768p'],
  models: ['base'], tiers: ['fast'], materialsEnabled: true, aspectRatios: ['16:9', '9:16', '1:1'] };
const quote = { object: 'video.long.quote', duration: 30, resolution: '768p', model: 'base', tier: 'fast',
  price: { currency: 'CNY', amount_micros: 600000, catalog_version: 'test-catalog' } };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

async function scenarios() {
  for (const mode of ['success', 'pre401', 'pre402', 'pre403', 'pre429', 'unsupported',
    'submit400', 'submit408', 'submit500', 'ambiguous', 'poll401', 'poll503', 'failed',
    'accepted_journal_failed', 'before_submit_journal_failed'] as const) {
    let acquired = 0, submits = 0, begun = 0, pinned = 0, released = 0, finished = 0;
    const uploads: string[] = [], submittingKeys: string[] = [], events: any[] = [];
    const source: VgenvKeySource = {
      acquire: async skip => {
        acquired++;
        const id = skip?.includes(1) ? 2 : 1;
        return { id, owner: randomUUID(), apiKey: `mock-vgenv-${id}` };
      },
      beginSubmit: async () => { begun++; },
      pin: async () => { pinned++; },
      releaseBeforeRequest: async () => { released++; },
      finish: async () => { finished++; },
      mark: async () => {},
    };
    const factory = (key: string) => {
      const first = key.endsWith('-1'), suffix = first ? '1' : '2';
      return new VgenvClient(key, (async (url: any, options: any) => {
        const target = new URL(String(url)), path = target.pathname;
        if (target.hostname === 'storage.test') {
          assert.equal(options.headers.Authorization, undefined);
          assert.ok(!JSON.stringify(options.headers).includes(key));
          return new Response('', { status: 200 });
        }
        assert.equal(options.headers.Authorization, `Bearer ${key}`);
        assert.equal(options.redirect, 'error');
        if (path.endsWith('/capabilities')) {
          if (first && /^pre(401|403|429)$/.test(mode)) return json({}, Number(mode.slice(3)));
          return json(first && mode === 'unsupported' ? { ...caps, enabled: false } : caps);
        }
        if (path === '/v1/assets/uploads') {
          uploads.push(key);
          return json({ asset: { id: `asset_${suffix}` },
            upload: { url: `https://storage.test/upload-${suffix}`, headers: { 'Content-Type': 'image/jpeg' } } });
        }
        if (path.endsWith('/complete')) return json({ id: `asset_${suffix}`, status: 'ready' });
        if (path.endsWith('/quote')) {
          const body = JSON.parse(options.body);
          assert.equal(body.inputs[0].asset_id, `asset_${suffix}`, 'Never reuse another project key’s asset');
          return json(quote);
        }
        if (path === '/v1/credits') return json({ data: [{ currency: 'CNY',
          availableMicros: first && mode === 'pre402' ? 0 : 2000000 }] });
        if (path === '/v3/long-videos') {
          submits++; submittingKeys.push(key);
          assert.equal(begun, 1);
          assert.equal(events.at(-1).stage, 'submitting');
          assert.equal(events.at(-1).poolKeyId, Number(suffix));
          if (mode === 'ambiguous') throw Error('private-network-error');
          if (mode.startsWith('submit')) return json({}, Number(mode.slice(6)));
          return json({ id: `job_${suffix}` }, 202);
        }
        if (path.startsWith('/v3/long-videos/job_')) {
          assert.equal(path, `/v3/long-videos/job_${suffix}`);
          if (mode === 'poll401') return json({}, 401);
          if (mode === 'poll503') return json({}, 503);
          if (mode === 'failed') return json({ id: `job_${suffix}`, status: 'failed' });
          return json({ id: `job_${suffix}`, status: 'succeeded',
            duration: 30, resolution: '768p', output: { url: 'https://storage.test/result.mp4' } });
        }
        throw Error('UNEXPECTED_MOCK_REQUEST');
      }) as typeof fetch, async () => {});
    };
    const run = () => new PooledVgenvClient(source, factory).generate(input, async event => {
      if (mode === 'before_submit_journal_failed' && event.stage === 'submitting') throw Error('JOURNAL_FAILED');
      if (mode === 'accepted_journal_failed' && event.stage === 'accepted') throw Error('JOURNAL_FAILED');
      events.push(event);
    });
    const rotated = ['pre401', 'pre402', 'pre403', 'pre429', 'unsupported'].includes(mode);
    if (mode === 'success' || rotated) {
      assert.equal(await run(), 'https://storage.test/result.mp4');
      assert.equal(finished, 1);
      assert.equal(submits, 1);
      assert.equal(acquired, rotated ? 2 : 1);
      assert.equal(submittingKeys[0], rotated ? 'mock-vgenv-2' : 'mock-vgenv-1');
      if (mode === 'pre402') assert.deepEqual(uploads, ['mock-vgenv-1', 'mock-vgenv-2']);
    } else {
      await assert.rejects(run());
      assert.equal(acquired, 1, 'Never rotate after a paid submit or an unknown non-key failure');
      assert.equal(submits, mode === 'before_submit_journal_failed' ? 0 : 1);
      if (['ambiguous', 'submit408', 'submit500', 'poll401', 'poll503', 'accepted_journal_failed'].includes(mode)) {
        assert.equal(released, 0, 'Accepted or ambiguous jobs must keep their key pinned');
        assert.equal(finished, 0);
      }
      if (mode === 'submit400' || mode === 'before_submit_journal_failed') assert.equal(released, 1);
      if (mode === 'failed') assert.equal(finished, 1);
    }
    if (mode === 'accepted_journal_failed') assert.equal(pinned, 1, 'Keep job ID in pool even when the order journal fails');
    assert.ok(!JSON.stringify(events).includes('mock-vgenv-'));
    assert.ok(events.every(e => Number.isInteger(e.poolKeyId)));
  }
  const empty: VgenvKeySource = { acquire: async () => null } as any;
  await assert.rejects(new PooledVgenvClient(empty).generate(input, async () => {}), /EXHAUSTED_OR_BUSY/);
  const unreadable = new VgenvKeyPool({ query: async () => ({ rows: [{ key_cipher: 'v1.invalid.invalid.invalid' }], rowCount: 1 }) }, secret);
  await assert.rejects(unreadable.verifyEncryption(), /DECRYPT_FAILED/);
  const noKeys = new VgenvKeyPool({ query: async () => ({ rows: [], rowCount: 0 }) }, secret);
  assert.equal(await noKeys.verifyEncryption(), 0);
  let sql = '', values: any[] = [];
  await new VgenvStore({ query: async (s, v) => { sql = s; values = v; return { rows: [], rowCount: 1 }; } })
    .persist({ key: randomUUID(), stage: 'accepted', id: 'job_test', poolKeyId: 7 }, 1, 1);
  assert.match(sql, /pool_key_id/);
  assert.equal(values[6], 7);
  const sourceCode = readFileSync('src/index.ts', 'utf8');
  assert.ok(sourceCode.includes('new PooledVgenvClient(vgenvKeyPool)'));
  assert.ok(!sourceCode.includes("new VgenvClient(process.env.VGENV_API_KEY"));
  assert.ok(sourceCode.includes('new VgenvKeyPool(db, process.env.SESSION_SECRET)'));
}

async function admins() {
  const handlers = new Map<string, (ctx: any) => Promise<any>>();
  let touched = 0, isAdmin = true, deleted = 0;
  const replies: string[] = [];
  const pool: any = { stats: async () => { touched++; return { total: 1, enabled: 1, available: 1, busy: 0 }; },
    list: async () => [{ id: 1, enabled: true, status: 'available', credit_micros: 2000000 }],
    addKeys: async keys => { touched++; assert.deepEqual(keys, ['mock-import-key']); return 1; },
    setEnabled: async () => { touched++; return true; } };
  registerVgenvAdmin({ command: (name, handler) => handlers.set(name, handler) } as any,
    pool, async () => isAdmin, () => JSON.stringify(['mock-import-key']));
  const ctx = (text: string, type = 'private') => ({ chat: { type }, message: { text },
    deleteMessage: async () => { deleted++; }, reply: async (s: string) => { replies.push(s); } });
  isAdmin = false; await handlers.get('vgenvpool')!(ctx('/vgenvpool')); assert.equal(touched, 0);
  isAdmin = true; await handlers.get('vgenvpool')!(ctx('/vgenvpool', 'group')); assert.equal(touched, 0);
  await handlers.get('importvgenvkeys')!(ctx('/importvgenvkeys secret-inline-key')); assert.equal(touched, 0);
  await handlers.get('importvgenvkeys')!(ctx('/importvgenvkeys')); assert.equal(touched, 1);
  await handlers.get('vgenvpool')!(ctx('/vgenvpool')); assert.equal(touched, 2);
  await handlers.get('nonaktifvgenvkey')!(ctx('/nonaktifvgenvkey nope')); assert.equal(touched, 2);
  assert.ok(deleted >= 2);
  assert.ok(!replies.join('\n').includes('mock-import-key'));
  assert.ok(!replies.join('\n').includes('secret-inline-key'));
  assert.deepEqual(parseVgenvKeys('["one-valid-key"]'), ['one-valid-key']);
  for (const raw of [undefined, '{}', '[]', 'not-json', '[1]']) assert.throws(() => parseVgenvKeys(raw));

  let finishCount = 0, checkRelease = 0;
  let recovery: 'running' | 'success' | 'failed' | 'unauthorized' = 'running';
  const checkerPaths: string[] = [];
  const lease = { id: 1, owner: randomUUID(), apiKey: 'mock-check-key' };
  const checkPool: any = {
    acquireForCheck: async () => lease, mark: async () => {},
    releaseBeforeRequest: async () => { checkRelease++; },
    pinnedJobs: async () => [{ lease, taskId: 'job_recover' }],
    finish: async () => { finishCount++; },
  };
  const readOnlyFactory = (key: string) => new VgenvClient(key, (async (url: any) => {
    const path = new URL(String(url)).pathname; checkerPaths.push(path);
    if (path.endsWith('/capabilities')) return json(caps);
    if (path.endsWith('/quote')) return json(quote);
    if (path === '/v1/credits') return json({ data: [{ currency: 'CNY', availableMicros: 2000000 }] });
    if (path.endsWith('/job_recover')) {
      if (recovery === 'unauthorized') return json({}, 401);
      return json({ id: 'job_recover', status: recovery === 'running' ? 'running' : recovery === 'failed' ? 'failed' : 'succeeded',
        duration: 30, resolution: '768p', output: { url: 'https://storage.test/recovered.mp4' } });
    }
    throw Error('PAID_OR_UNKNOWN_ENDPOINT_FORBIDDEN');
  }) as typeof fetch, async () => {});
  assert.equal((await checkVgenvPoolKey(checkPool, 1, readOnlyFactory)).creditMicros, 2000000);
  assert.equal(checkRelease, 1);
  const recoveryHandlers = new Map<string, (ctx: any) => Promise<any>>();
  registerVgenvAdmin({ command: (name: string, handler: any) => recoveryHandlers.set(name, handler) } as any,
    checkPool, async () => true, () => undefined, readOnlyFactory);
  for (const state of ['running', 'unauthorized', 'success', 'failed'] as const) {
    recovery = state;
    const before = finishCount;
    await recoveryHandlers.get('pulihkanvgenvkey')!(ctx('/pulihkanvgenvkey 1'));
    assert.equal(finishCount - before, state === 'success' || state === 'failed' ? 1 : 0);
  }
  assert.ok(!checkerPaths.some(path => path === '/v3/long-videos' || path.includes('/uploads')));
  assert.ok(!replies.join('\n').includes('mock-check-key'));
}

async function postgres() {
  const { Client, Pool } = await import('pg');
  if (!process.env.DATABASE_URL) throw Error('DEVELOPMENT_DATABASE_REQUIRED');
  const dev = new URL(process.env.DATABASE_URL);
  const prod = process.env.RAILWAY_DATABASE_URL ? new URL(process.env.RAILWAY_DATABASE_URL) : null;
  if (prod && prod.hostname === dev.hostname && prod.pathname === dev.pathname) throw Error('DEVELOPMENT_DATABASE_REQUIRED');
  const schema = 'test_vgenv_pool_' + randomUUID().replaceAll('-', '');
  const ssl = ['localhost', '127.0.0.1'].includes(dev.hostname) ? false : { rejectUnauthorized: false };
  const root = new Client({ connectionString: process.env.DATABASE_URL, ssl });
  await root.connect();
  await root.query(`CREATE SCHEMA "${schema}"`);
  const db = new Pool({ connectionString: process.env.DATABASE_URL, ssl, max: 8, options: `-c search_path=${schema}` });
  try {
    const pool = new VgenvKeyPool(db, secret);
    await pool.ensureSchema();
    assert.equal(await pool.addKeys(['mock-key-one', 'mock-key-two', 'mock-key-three']), 3);
    assert.equal(await pool.addKeys(['mock-key-one']), 0);
    assert.equal(await pool.verifyEncryption(), 3);
    const stored = await db.query('SELECT key_cipher FROM vgenv_key_pool');
    assert.ok(stored.rows.every(r => r.key_cipher.startsWith('v1.') && !r.key_cipher.includes('mock-key')));
    assert.ok(!JSON.stringify(await pool.list()).includes('mock-key'));
    for (const keys of [[], ['short'], ['key with space']]) await assert.rejects(pool.addKeys(keys), /INVALID_KEY_FORMAT/);
    const wrong = new VgenvKeyPool(db, 'a-different-encryption-secret-123456');
    await assert.rejects(wrong.verifyEncryption(), /DECRYPT_FAILED/);
    await assert.rejects(wrong.acquire(), /DECRYPT_FAILED/);
    await pool.setEnabled(2, false);
    await pool.setEnabled(3, false);
    const leases = (await Promise.all(Array.from({ length: 12 }, () => pool.acquire())))
      .filter((l): l is VgenvLease => !!l);
    assert.equal(leases.length, 12, 'A single key supports many simultaneous independent leases');
    assert.equal(new Set(leases.map(l => l.id)).size, 1);
    assert.equal(new Set(leases.map(l => l.owner)).size, 12);
    assert.ok(leases.every(l => l.apiKey.startsWith('mock-key-')));
    const first = leases[0], others = leases.slice(1);
    await pool.beginSubmit(first, randomUUID());
    await assert.rejects(pool.beginSubmit(first, randomUUID()), /ALREADY_SUBMITTED/);
    await pool.pin(first, 'job_sticky');
    await db.query("UPDATE vgenv_key_leases SET expires_at=NOW()-INTERVAL '1 hour' WHERE owner=$1", [first.owner]);
    const parallel = await pool.acquire();
    assert.ok(parallel, 'An accepted job must not block another request on the same key');
    await pool.releaseBeforeRequest(parallel);
    await assert.rejects(pool.releaseBeforeRequest(first), /PINNED/);
    assert.equal((await pool.pinned(first.id))?.lease.apiKey, first.apiKey);
    await pool.setEnabled(first.id, false); await pool.setEnabled(first.id, true);
    assert.equal((await pool.pinned(first.id))?.lease.owner, first.owner, 'Restore must never unpin a paid job');
    const second = others[0];
    const secondKey = randomUUID();
    await pool.beginSubmit(second, secondKey);
    await pool.pin(second, 'job_second');
    await pool.finish(first);
    assert.equal((await pool.pinned(first.id))?.taskId, 'job_second', 'Finishing one job must not release another');
    await pool.finish(second);
    const again = await pool.acquire();
    assert.equal(again?.id, first.id);
    assert.ok(again);
    await pool.beginSubmit(again, randomUUID());
    const ambiguous = (await db.query('SELECT request_key FROM vgenv_key_leases WHERE owner=$1', [again.owner])).rows[0];
    await db.query("UPDATE vgenv_key_leases SET expires_at=NOW()-INTERVAL '1 hour' WHERE owner=$1", [again.owner]);
    const duringAmbiguous = await pool.acquire();
    assert.ok(duringAmbiguous, 'An ambiguous request stays recorded without blocking other requests');
    assert.equal((await pool.forRequest(ambiguous.request_key))?.submitted, true);
    await assert.rejects(pool.beginSubmit(duringAmbiguous, ambiguous.request_key), /DATABASE_FAILED/);
    await pool.releaseBeforeRequest(duringAmbiguous);
    await pool.releaseBeforeRequest(again); // Test only: no HTTP request actually occurred.
    for (const lease of others.slice(1)) await pool.releaseBeforeRequest(lease);
    assert.equal((await pool.stats()).active_jobs, 0);
    await pool.setEnabled(1, false);
    await pool.addKeys(['mock-key-one']);
    assert.equal((await pool.list()).find(r => Number(r.id) === 1)?.enabled, false);
    assert.equal((await pool.stats()).total, 3);
    const checked = await pool.acquireForCheck(1);
    assert.ok(checked);
    await pool.mark(checked, 'low_credit', 0);
    await pool.releaseBeforeRequest(checked);
    assert.equal((await pool.list()).find(r => Number(r.id) === 1)?.credit_micros, '0');

    // Legacy in-flight jobs survive migration; ensureSchema is idempotent.
    const legacyOwner = randomUUID(), legacyRequest = randomUUID();
    await db.query(`UPDATE vgenv_key_pool SET lease_owner=$2,request_key=$3,pinned_task_id='job_legacy',
      submit_started_at=NOW(),lease_until=NOW()-INTERVAL '1 hour' WHERE id=$1`,
    [1, legacyOwner, legacyRequest]);
    await pool.ensureSchema(); await pool.ensureSchema();
    assert.equal((await pool.forRequest(legacyRequest))?.taskId, 'job_legacy');
    const legacy = await pool.pinned(1);
    assert.ok(legacy);
    await pool.finish(legacy.lease);
    await pool.ensureSchema();
    assert.equal((await pool.stats()).active_jobs, 0, 'Migration must not reactivate a completed legacy job');

    // Isolated real-PostgreSQL charges, recovery claims, owner fencing, and atomic refunds.
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    await db.query('INSERT INTO users VALUES(1,100000)');
    const journal = new VgenvStore(db);
    await journal.ensureSchema();
    const keys = [randomUUID(), randomUUID(), randomUUID()];
    const owners: string[] = [];
    for (const key of keys) {
      await journal.persist({ key, stage: 'prepared' }, 1, 1);
      owners.push(await journal.start(key, '16:9'));
    }
    await Promise.all(keys.map((key, i) => journal.charge(key, 1, owners[i])));
    await journal.charge(keys[0], 1, owners[0]);
    assert.equal((await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo, 88000);
    await journal.persist({ key: keys[0], stage: 'accepted', id: 'job_resume', poolKeyId: 1 }, 1, 1, owners[0]);
    assert.equal(await journal.claimRecovery(), undefined, 'Live work must not be claimed by recovery');
    await db.query("UPDATE vgenv_video_jobs SET work_until=NOW()-INTERVAL '1 second'");
    const recovered = await Promise.all(keys.map(() => journal.claimRecovery()));
    assert.equal(new Set(recovered.map(r => r.request_key)).size, 3);
    const resumed = recovered.find(r => r.request_key === keys[0]);
    await assert.rejects(journal.persist({ key: keys[0], stage: 'delivering' }, 1, 1, owners[0]), /STATE_CHANGED/);
    await assert.rejects(journal.refund(keys[0], owners[0]), /UNCONFIRMED/);
    await Promise.all([journal.refund(keys[0], resumed.work_owner), journal.refund(keys[0], resumed.work_owner)]);
    assert.equal((await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo, 92000);
    await assert.rejects(journal.persist({ key: keys[0], stage: 'accepted' }, 1, 1), /STATE_CHANGED/);
  } finally {
    await db.end();
    await root.query(`DROP SCHEMA "${schema}" CASCADE`);
    await root.end();
  }
}
async function main() {
  await scenarios(); await admins();
  console.log('Vgenv pool tests: pre-submit rotation, project-specific assets, sticky jobs, ambiguous submits, journal linkage and admin secrecy passed.');
  if (process.argv.includes('--postgres')) {
    await postgres();
    console.log('Vgenv PostgreSQL tests: encryption, deduplication, concurrent leases and permanent submit pinning passed.');
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
