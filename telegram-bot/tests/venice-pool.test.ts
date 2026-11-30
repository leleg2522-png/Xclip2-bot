import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VeniceWan3 } from '../src/venice-wan3';
import { VeniceKeyPool, type VenicePoolKey } from '../src/venice-key-pool';
import { PooledVeniceWan3 } from '../src/venice-pooled-wan3';
import { registerVeniceAdmin } from '../src/venice-admin';
import type { VeniceJob } from '../src/venice-seedance25';

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const model = 'wan-3-0-image-to-video';
const input = { imageUrl: 'https://our.test/frame.png', prompt: 'A tropical garden', ratio: '9:16' as const };
const bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(24)]);

async function rotation() {
  for (const mode of [
    'ok', 'quote401', 'quote402', 'quote403', 'quote429',
    'submit401', 'submit402', 'submit403', 'submit429',
    'ambiguous', 'missingid', 'malformed', 'submit500', 'unknown402', 'id402',
    'poll401', 'poll429', 'mismatch', 'persistfail', 'saveacceptedfail', 'all_empty',
  ]) {
    const submissions: number[] = [], polls: number[] = [], saved: VeniceJob[] = [];
    const disabled: number[] = [], limited: Array<[number, number]> = [], picks: number[] = [];
    const now = 1_000_000;
    const pool = {
      next: async (skip: number[]): Promise<VenicePoolKey | null> => {
        const id = [1, 2].find(id => !skip.includes(id));
        if (!id || mode === 'all_empty') return null;
        picks.push(id);
        return { id, apiKey: `fake-SECRET-${id}` };
      },
      disable: async (id: number) => { disabled.push(id); return true; },
      coolDown: async (id: number, until: number) => { limited.push([id, until]); },
    };
    const client = new PooledVeniceWan3(pool, key => new VeniceWan3(key, async (url, init) => {
      const id = Number(key.at(-1)), target = String(url);
      if (target.endsWith('/models?type=video')) {
        if (id === 1 && /^quote\d+$/.test(mode)) {
          return json({ error: 'SECRET' }, Number(mode.slice(5)));
        }
        return json({ data: [{ id: model, model_spec: { uncensored: true } }] });
      }
      if (target.endsWith('/quote')) return json({ quote: id === 1 ? 1.95 : 1.96 });
      if (target.endsWith('/queue')) {
        submissions.push(id);
        assert.equal(saved.at(-1)?.keyId, id);
        assert.equal(saved.at(-1)?.stage, 'submitting');
        if (id === 1) {
          if (mode === 'ambiguous') throw Error('SECRET');
          if (mode === 'malformed') return new Response('not json SECRET');
          if (mode === 'missingid') return json({ model });
          if (mode === 'submit500') return json({ code: 'INSUFFICIENT_BALANCE' }, 500);
          if (mode === 'unknown402') return json({ error: 'Unknown SECRET' }, 402);
          if (mode === 'id402') return json({ code: 'INSUFFICIENT_BALANCE', data: { queue_id: 'possibly-accepted' } }, 402);
          if (/^submit\d+$/.test(mode)) {
            const status = Number(mode.slice(6));
            const code = status === 401 ? 'AUTHENTICATION_FAILED'
              : status === 402 ? 'INSUFFICIENT_BALANCE'
                : status === 403 ? 'PRO_ONLY_MODEL' : 'RATE_LIMIT_EXCEEDED';
            return json({ code }, status);
          }
        }
        return json({ model: mode === 'mismatch' ? 'wrong' : model, queue_id: `job-${id}` });
      }
      polls.push(id);
      assert.equal(JSON.parse(String(init?.body)).queue_id, `job-${id}`);
      if (mode === 'poll401') return json({ code: 'AUTHENTICATION_FAILED' }, 401);
      if (mode === 'poll429' && polls.length === 1) return json({ error: 'Rate limit exceeded' }, 429);
      return new Response(bytes, { headers: { 'Content-Type': 'video/mp4' } });
    }, async () => {}, 3), () => now);
    const run = async () => {
      const quote = await client.quote(input);
      assert.ok([1.95, 1.96].includes(quote));
      await client.generate(input, quote, async job => {
        if (mode === 'persistfail' || (mode === 'saveacceptedfail' && job.queueId)) throw Error('STORE_FAILED');
        saved.push({ ...job });
      });
    };
    const success = ['ok', 'poll429'].includes(mode) || /^quote\d+$|^submit(?:401|402|403|429)$/.test(mode);
    if (success) await run(); else await assert.rejects(run);
    if (/^submit(?:401|402|403|429)$/.test(mode)) {
      assert.deepEqual(submissions, [1, 2]);
      assert.deepEqual(polls, [2]);
      assert.equal(saved.at(-1)?.keyId, 2);
      assert.equal(saved.at(-1)?.quoteUsd, 1.96);
    } else if (/^quote\d+$/.test(mode)) {
      assert.deepEqual(submissions, [2]);
    } else {
      assert.ok(submissions.length <= 1, `${mode} must never resubmit`);
      assert.ok(picks.length <= 1, `${mode} must never switch keys`);
    }
    if (['quote401', 'submit401', 'poll401'].includes(mode)) assert.deepEqual(disabled, [1]);
    else assert.deepEqual(disabled, []);
    if (['quote402', 'submit402'].includes(mode)) assert.deepEqual(limited, [[1, now + 600_000]]);
    if (['quote403', 'submit403', 'quote429', 'submit429'].includes(mode)) assert.deepEqual(limited, [[1, now + 60_000]]);
  }
}

async function storage() {
  const queries: Array<{ sql: string; params?: any[] }> = [];
  const pool = new VeniceKeyPool({
    query: async (sql, params) => {
      queries.push({ sql, params });
      return { rows: sql.includes('RETURNING id,api_key') ? [{ id: 3, api_key: 'fake-SECRET' }] : [], rowCount: 1 };
    },
  });
  await pool.ensureSchema();
  assert.equal(await pool.addKeys(['fake-SECRET', ' fake-SECRET ']), 1);
  assert.deepEqual(queries.at(-1)?.params, [['fake-SECRET']]);
  assert.equal((await pool.next([1]))?.id, 3);
  const selection = queries.at(-1)!;
  assert.match(selection.sql, /FOR UPDATE SKIP LOCKED/);
  assert.match(selection.sql, /cooldown_until<=NOW\(\)/);
  assert.deepEqual(selection.params, [[1]]);
  await pool.coolDown(3, 2_000_000);
  assert.match(queries.at(-1)!.sql, /GREATEST/);
  await pool.disable(3); await pool.restore(3);
  assert.match(queries.at(-1)!.sql, /cooldown_until=NULL/);
  await pool.get(3);
  assert.doesNotMatch(queries.at(-1)!.sql, /status=/);
  await pool.list();
  assert.doesNotMatch(queries.at(-1)!.sql, /api_key/);
  await assert.rejects(() => pool.addKeys(['bad key']), /INVALID_KEY/);
  await assert.rejects(() => pool.addKeys(Array.from({ length: 101 }, (_, i) => `fake-key-${i}`)), /INVALID_KEY/);
  await assert.rejects(() => pool.disable(0), /INVALID_ID/);
  const broken = new VeniceKeyPool({ query: async () => { throw Error('SECRET credential in database error'); } });
  await assert.rejects(() => broken.next(), error => String(error) === 'Error: VENICE_POOL_DATABASE_FAILED');
}

async function admin() {
  const handlers = new Map<string, (ctx: any) => Promise<any>>();
  const calls: string[] = [], replies: string[] = [];
  let admin = true, deleted = 0;
  const fakePool: any = {
    addKeys: async (keys: string[]) => { assert.deepEqual(keys, ['fake-SECRET-1', 'fake-SECRET-2']); calls.push('add'); return 2; },
    stats: async () => ({ available: 2, cooling: 1, dead: 1 }),
    list: async () => [{ id: 1, status: 'available', cooldown_until: null }],
    disable: async (id: number) => { assert.equal(id, 1); calls.push('disable'); return true; },
    restore: async (id: number) => { assert.equal(id, 1); calls.push('restore'); return true; },
  };
  registerVeniceAdmin({ command: (name: string, handler: any) => handlers.set(name, handler) } as any, fakePool, async () => admin);
  const ctx: any = {
    chat: { type: 'private' }, message: { text: '/addvenicekey@ourbot fake-SECRET-1,\nfake-SECRET-2' },
    deleteMessage: async () => { deleted++; }, reply: async (text: string) => { replies.push(text); },
  };
  await handlers.get('addvenicekey')!(ctx);
  await handlers.get('venicepool')!(ctx);
  ctx.message.text = '/nonaktifvenicekey 1'; await handlers.get('nonaktifvenicekey')!(ctx);
  ctx.message.text = '/restorevenicekey 1'; await handlers.get('restorevenicekey')!(ctx);
  assert.deepEqual(calls, ['add', 'disable', 'restore']);
  assert.doesNotMatch(replies.join('\n'), /fake-SECRET/);
  assert.equal(deleted, 1);
  fakePool.list = async () => Array.from({ length: 100 }, (_, i) => ({
    id: i + 1, status: 'available', cooldown_until: new Date(Date.now() + 600_000).toISOString(),
  }));
  replies.length = 0;
  await handlers.get('venicepool')!(ctx);
  assert.ok(replies.length > 1);
  assert.ok(replies.every(reply => reply.length < 4096));
  assert.match(replies.join('\n'), /ID 100: available/);
  for (const type of ['unauthorized', 'group']) {
    admin = type !== 'unauthorized'; ctx.chat.type = type === 'group' ? 'group' : 'private';
    await handlers.get('addvenicekey')!(ctx);
    await handlers.get('nonaktifvenicekey')!(ctx);
  }
  assert.deepEqual(calls, ['add', 'disable', 'restore']);
  const source = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.match(source, /registerVeniceAdmin\(bot, veniceKeyPool, requireAdmin\)/);
  assert.match(source, /await veniceKeyPool\.ensureSchema\(\)/);
  assert.match(source, /await veniceKeyPool\.addKeys\(\[process\.env\.VENICE_API_KEY\]\)/);
  assert.match(source, /job\.keyId \?\? client\.keyId/);
}

(async () => {
  await rotation(); await storage(); await admin();
  console.log('PASS Venice pool: atomic rotation, cooldown/restore, private admin, durable key IDs, no replay after acceptance/ambiguity and full error redaction.');
})().catch(error => { console.error(error); process.exitCode = 1; });
