import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { PICSART_I2V_MODELS, picsartI2vAccountPolicy } from '../src/picsart';

const source = fs.readFileSync(path.resolve(__dirname, '../src/picsart.ts'), 'utf8');
const from = source.indexOf('async function runWithAccount<T>(');
const to = source.indexOf('// Admin: register', from);
assert.ok(from >= 0 && to > from);
const compiled = ts.transpileModule(source.slice(from, to), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

async function main() {
  for (const model of Object.keys(PICSART_I2V_MODELS) as Array<keyof typeof PICSART_I2V_MODELS>) {
    const policy = picsartI2vAccountPolicy(model);
    assert.deepEqual(policy, { pool: null });
  }
  for (const model of ['kling_v4', 'kling_v4_t2v'] as const) {
    for (const duration of [5, 10, 15, 20, 25, 30] as const) {
      const policy = picsartI2vAccountPolicy(model, duration);
      assert.equal(policy.pool, null);
    }
  }

  // Historical pool tags never exclude affordable leftovers.
  for (const requestedPool of [null, 'p500', 'p100']) {
      for (const exhausted of [false, true]) {
        let acquired = 0;
        let submitted = 0;
        const ctx = vm.createContext({
          MAX_ACCOUNT_ATTEMPTS: 3,
          q: async () => ({ rows: [{ n: 3 }] }),
          getCredits: async () => ({ credits: 130 }),
          acquireAccount: async (_user: number, pool: unknown, _exclude: number[], strict: boolean) => {
            acquired++;
            assert.equal(pool, null);
            assert.equal(strict, false);
            return exhausted ? null : 7;
          },
          console: { error() {} },
        });
        vm.runInContext(compiled, ctx);
        const run = () => ctx.runWithAccount(1, requestedPool, async () => { submitted++; return 'ok'; });
        if (exhausted) await assert.rejects(run());
        else assert.equal(await run(), 'ok');
        assert.equal(acquired, 1);
        assert.equal(submitted, exhausted ? 0 : 1);
      }
  }
  async function route(balances: Array<number | undefined>, seedance25 = false) {
    const reads: number[] = [], used: number[] = [], writes: string[] = [];
    const ctx = vm.createContext({
      MAX_ACCOUNT_ATTEMPTS: 10, ERR_INSUFFICIENT_CREDITS: 'PICSART_INSUFFICIENT_CREDITS',
      q: async (sql: string) => {
        if (!sql.includes('COUNT(*)')) writes.push(sql);
        return { rows: [{ n: balances.length }] };
      },
      getCredits: async (id: number) => { reads.push(id); return { credits: balances[id - 1] }; },
      acquireAccount: async (_user: number, pool: unknown, tried: number[], strict: boolean) => {
        assert.equal(pool, null); assert.equal(strict, false);
        return balances.map((_, i) => i + 1).find(id => !tried.includes(id)) ?? null;
      },
      isPicsartSubmitTokenRejection: () => false,
      isCreditError: () => false, notifyOwner: () => assert.fail('Reserved accounts must not be quarantined'),
      console: { error() {} },
    });
    vm.runInContext(compiled, ctx);
    let error: unknown;
    try { await ctx.runWithAccount(1, 'p500', async (id: number) => { used.push(id); return 'ok'; }, { seedance25 }); }
    catch (e) { error = e; }
    return { reads, used, writes, error };
  }
  const skipFull = await route([500, 499]);
  assert.deepEqual(skipFull.reads, [1, 2]);
  assert.deepEqual(skipFull.used, [2], 'A sticky full account is skipped before uploads or paid submit');
  assert.deepEqual(skipFull.writes, [], 'Full accounts stay alive for Seedance 2.5');
  const allFull = await route([500, 500]);
  assert.deepEqual(allFull.used, []);
  assert.ok(allFull.error);
  const seedanceFull = await route([500], true);
  assert.deepEqual(seedanceFull.used, [1]);
  assert.deepEqual(seedanceFull.reads, [], 'Seedance uses its existing model-specific credit preflight');
  for (const leftover of [50, 100, 130, 250, 370, 499, 499.5]) {
    assert.deepEqual((await route([leftover])).used, [1], `Leftover ${leftover} is not a full 500-credit balance`);
  }
  for (const unknown of [undefined, NaN, Infinity, -1]) {
    const result = await route([unknown]);
    assert.deepEqual(result.used, [], 'An unverified balance cannot bypass the reservation');
    assert.ok(result.error);
  }
  // No cached pool label: the same account becomes usable as soon as its balance changes.
  assert.deepEqual((await route([500])).used, []);
  assert.deepEqual((await route([350])).used, [1]);
  assert.deepEqual((await route([500])).used, []);
  assert.equal(source.match(/seedance25: true/g)?.length, 3, 'Only regular 2.5, Flash, and the standard-2.5 Genjutsu route are exempt');
  // Neither the legacy Seedance path nor Kling 4 keeps a special restriction.
  const legacySeedance = source.slice(source.indexOf('export async function generateSeedance('), source.indexOf('type PicsartI2vModelConfig'));
  assert.doesNotMatch(legacySeedance, /preservePool|strictPool: true/);
  assert.match(source, /picsartI2vAccountPolicy\(input\.model, input\.duration\)/);
  assert.doesNotMatch(source, /preservePool/);
  console.log('Picsart live-balance reservation passed: exactly 500 is Seedance-2.5-only, leftovers cross all pool tags, sticky/failover checks and fail-closed unknown balances; no paid calls.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
