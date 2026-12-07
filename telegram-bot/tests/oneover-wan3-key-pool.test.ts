import assert from 'node:assert/strict';
import {
  OneOverWan3KeyPool,
  generateOneOverWan3FromPool,
  oneOverWan3KeyRejection,
  parseOneOverWan3Keys,
} from '../src/oneover-wan3-key-pool';
import { OneOverWan3Error } from '../src/oneover-wan3';

type Row = {
  id: number;
  key_hash: string;
  key_cipher: string;
  enabled: boolean;
  status: string;
  cooldown_until: number | null;
  checked_at: number | null;
  last_used_at: number | null;
};

class MemoryPool {
  rows: Row[] = [];
  private nextId = 1;

  async query(sql: string, params: any[] = []): Promise<any> {
    if (/^CREATE TABLE|^CREATE INDEX/.test(sql.trim())) return { rows: [], rowCount: 0 };
    if (sql.includes('INSERT INTO oneover_wan3_key_pool')) {
      const entries = JSON.parse(params[0]);
      const inserted: Row[] = [];
      for (const entry of entries) {
        if (this.rows.some(row => row.key_hash === entry.hash)) continue;
        const row: Row = {
          id: this.nextId++, key_hash: entry.hash, key_cipher: entry.cipher,
          enabled: true, status: 'available', cooldown_until: null,
          checked_at: null, last_used_at: null,
        };
        this.rows.push(row);
        inserted.push(row);
      }
      return { rows: inserted, rowCount: inserted.length };
    }
    if (sql.includes('SET last_used_at=NOW()')) {
      const excluded = params[0] as string[];
      const available = this.rows.filter(row => row.enabled && !excluded.includes(row.key_hash)
        && (row.status === 'available' || (row.status === 'cooldown'
          && (row.cooldown_until ?? Infinity) <= Date.now())))
        .sort((a, b) => (a.last_used_at ?? 0) - (b.last_used_at ?? 0) || a.id - b.id)[0];
      if (!available) return { rows: [], rowCount: 0 };
      available.last_used_at = Date.now();
      return { rows: [available], rowCount: 1 };
    }
    if (sql.includes('SELECT COUNT(*)::int AS n')) {
      const n = this.rows.filter(row => row.enabled && (row.status === 'available'
        || (row.status === 'cooldown' && (row.cooldown_until ?? Infinity) <= Date.now()))).length;
      return { rows: [{ n }], rowCount: 1 };
    }
    if (sql.includes('SELECT id,enabled,status,checked_at,last_used_at')) {
      return { rows: this.rows.map(({ id, enabled, status, checked_at, last_used_at }) =>
        ({ id, enabled, status, checked_at, last_used_at })), rowCount: this.rows.length };
    }
    if (sql.includes('SELECT id,key_hash,key_cipher')) {
      return { rows: this.rows, rowCount: this.rows.length };
    }
    if (sql.includes('SET status=$2')) {
      const row = this.rows.find(item => item.key_hash === params[0]);
      if (row) {
        row.status = params[1];
        row.checked_at = Date.now();
        row.cooldown_until = params[1] === 'cooldown' ? Date.now() + 120_000 : null;
      }
      return { rows: [], rowCount: row ? 1 : 0 };
    }
    if (sql.includes('SET enabled=$2')) {
      const row = this.rows.find(item => item.id === params[0]);
      if (row) {
        row.enabled = params[1];
        if (params[1]) row.status = 'available';
        row.cooldown_until = null;
      }
      return { rows: row ? [{ id: row.id }] : [], rowCount: row ? 1 : 0 };
    }
    throw Error(`Unexpected SQL in test: ${sql}`);
  }
}

async function main() {
  const first = 'oo_live_pool_test_key_0001';
  const second = 'oo_live_pool_test_key_0002';
  assert.deepEqual(parseOneOverWan3Keys(`${first}\n${second}\n${first}`), [first, second]);
  assert.throws(() => parseOneOverWan3Keys('not-a-key'), /ONEOVER_WAN3_KEYS_INVALID/);
  assert.equal(oneOverWan3KeyRejection(new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_HTTP_401')), 'invalid');
  assert.equal(oneOverWan3KeyRejection(new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_HTTP_403')), 'unavailable');
  assert.equal(oneOverWan3KeyRejection(new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_HTTP_429')), 'cooldown');
  assert.equal(oneOverWan3KeyRejection(new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_AMBIGUOUS')), undefined);
  assert.equal(oneOverWan3KeyRejection(new OneOverWan3Error('ONEOVER_WAN3_POLL_HTTP_401')), undefined);

  const db = new MemoryPool();
  const secret = 'local-oneover-pool-secret';
  const pool = new OneOverWan3KeyPool(db as any, secret);
  await pool.ensureSchema();
  assert.equal(await pool.addKeys([first, second, first]), 2);
  assert.equal(await pool.addKeys([first]), 0);
  await pool.verifyEncryption();
  assert.equal(db.rows.some(row => row.key_cipher.includes(first)), false);
  assert.deepEqual(await pool.list(), [
    { id: 1, enabled: true, status: 'available', checked_at: null, last_used_at: null },
    { id: 2, enabled: true, status: 'available', checked_at: null, last_used_at: null },
  ]);
  const credential = await pool.reserve();
  assert.ok(credential);
  assert.equal(credential.key, first);
  assert.equal(await pool.availableCount(), 2);
  await assert.rejects(new OneOverWan3KeyPool(db as any, 'a-different-secret').verifyEncryption(),
    /ONEOVER_WAN3_KEY_DECRYPT_FAILED/);

  const tried: string[] = [];
  const marks: string[] = [];
  const fakePool = {
    reserve: async (excluded: string[]) => {
      const key = [first, second].find(value => !excluded.includes(value));
      return key ? { id: key === first ? 1 : 2, hash: key, key } : undefined;
    },
    mark: async (hash: string, status: string) => { marks.push(`${hash}:${status}`); },
  };
  const result = await generateOneOverWan3FromPool(
    { prompt: 'test prompt', ratio: '16:9' },
    fakePool as any,
    key => ({
      generate: async () => {
        tried.push(key);
        if (key === first) throw new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_HTTP_401');
        return { url: 'https://cdn.example.test/video.mp4', requestId: 'accepted' };
      },
    }),
  );
  assert.deepEqual(tried, [first, second]);
  assert.deepEqual(marks, [`${first}:invalid`]);
  assert.equal(result.requestId, 'accepted');

  tried.length = 0;
  marks.length = 0;
  await assert.rejects(generateOneOverWan3FromPool(
    { prompt: 'test prompt', ratio: '16:9' },
    fakePool as any,
    key => ({
      generate: async () => {
        tried.push(key);
        throw new OneOverWan3Error('ONEOVER_WAN3_SUBMIT_AMBIGUOUS');
      },
    }),
  ), /ONEOVER_WAN3_SUBMIT_AMBIGUOUS/);
  assert.deepEqual(tried, [first], 'ambiguous submissions must never rotate to another key');
  assert.deepEqual(marks, [], 'ambiguous submits do not poison or release the key');

  tried.length = 0;
  await assert.rejects(generateOneOverWan3FromPool(
    { prompt: 'test prompt', ratio: '16:9' },
    fakePool as any,
    key => ({
      generate: async () => {
        tried.push(key);
        throw new OneOverWan3Error('ONEOVER_WAN3_POLL_HTTP_401');
      },
    }),
  ), /ONEOVER_WAN3_POLL_HTTP_401/);
  assert.deepEqual(tried, [first], 'poll authorization failures never rotate after acceptance');
  assert.deepEqual(marks, [`${first}:invalid`]);
  console.log('OneOver Wan 3.0 DB key pool passed: encrypted storage, duplicate prevention, admin-safe listing, selection and pre-acceptance-only rotation.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
