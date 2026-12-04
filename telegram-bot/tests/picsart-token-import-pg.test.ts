import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client, Pool } from 'pg';
import { PicsartTokenStore } from '../src/picsart-token-store';

async function main() {
  if (!process.env.DATABASE_URL) throw Error('DEVELOPMENT_DATABASE_REQUIRED');
  const url = new URL(process.env.DATABASE_URL);
  const schema = `picsart_import_test_${randomUUID().replaceAll('-', '')}`;
  const ssl = ['localhost', '127.0.0.1', '::1'].includes(url.hostname) ? undefined : { rejectUnauthorized: false };
  const control = new Client({ connectionString: url.href, ssl, connectionTimeoutMillis: 10000 });
  await control.connect();
  await control.query(`CREATE SCHEMA "${schema}"`);
  const db = new Pool({ connectionString: url.href, ssl, options: `-c search_path=${schema}`, max: 10 });
  try {
    await db.query(`CREATE TABLE picsart_credentials (
      id SERIAL PRIMARY KEY, refresh_token TEXT NOT NULL, access_token TEXT,
      label TEXT, status TEXT NOT NULL DEFAULT 'available', pool TEXT
    )`);
    const a = new PicsartTokenStore(db), b = new PicsartTokenStore(db);
    await a.ensureSchema(); await b.ensureSchema();
    const token = 'rt:synthetic-concurrent-token';
    const imported = await Promise.all(Array.from({ length: 10 }, (_, i) =>
      (i % 2 ? a : b).add({ token: i % 2 ? encodeURIComponent(token) : token, label: 'Original label' })));
    assert.equal(imported.filter(row => row.added).length, 1);
    assert.equal(new Set(imported.map(row => row.id)).size, 1);
    const id = imported[0].id;
    assert.equal((await db.query('SELECT COUNT(*)::int n FROM picsart_credentials')).rows[0].n, 1);
    await db.query("UPDATE picsart_credentials SET refresh_token='rt:synthetic-rotated',access_token='synthetic-access',pool='p500',status='dead' WHERE id=$1", [id]);
    assert.deepEqual(await b.add({ token, label: 'Do not overwrite' }), { id, added: false });
    const original = (await db.query('SELECT refresh_token,access_token,label,pool,status FROM picsart_credentials WHERE id=$1', [id])).rows[0];
    assert.deepEqual(original, { refresh_token: 'rt:synthetic-rotated', access_token: 'synthetic-access',
      label: 'Original label', pool: 'p500', status: 'dead' });
    const existing = (await db.query("INSERT INTO picsart_credentials(refresh_token,label,status,pool) VALUES('rt:synthetic-legacy','Legacy','available',NULL) RETURNING id")).rows[0].id;
    assert.deepEqual(await a.add({ token: 'rt:synthetic-legacy', label: 'Ignore replacement' }), { id: existing, added: false });
    assert.equal((await db.query('SELECT pool FROM picsart_credentials WHERE id=$1', [existing])).rows[0].pool, null);
    const fresh = await a.add({ token: 'rt:synthetic-new' });
    assert.equal((await db.query('SELECT pool FROM picsart_credentials WHERE id=$1', [fresh.id])).rows[0].pool, 'p100');
    const hashes = (await db.query('SELECT fingerprint FROM picsart_token_imports')).rows;
    assert.ok(hashes.every(row => /^[a-f0-9]{64}$/.test(row.fingerprint)), 'Ledger stores only SHA-256 fingerprints, never old token plaintext');
    const count = (await db.query('SELECT COUNT(*)::int n FROM picsart_credentials')).rows[0].n;
    const failing = new PicsartTokenStore({
      connect: async () => {
        const c = await db.connect();
        return {
          query: async (sql: string, params?: any[]) => {
            if (sql.startsWith('INSERT INTO picsart_token_imports')) throw Error('synthetic fingerprint failure');
            return c.query(sql, params);
          },
          release: () => c.release(),
        };
      },
    } as any);
    await assert.rejects(() => failing.add({ token: 'rt:synthetic-rollback' }), /PICSART_IMPORT_STORE_UNCONFIRMED/);
    assert.equal((await db.query('SELECT COUNT(*)::int n FROM picsart_credentials')).rows[0].n, count);
    await assert.rejects(() => a.add({ token: 'invalid' }), /PICSART_IMPORT_INVALID_TOKEN/);
    await db.query('DELETE FROM picsart_credentials WHERE id=$1', [fresh.id]);
    const readded = await a.add({ token: 'rt:synthetic-new' });
    assert.equal(readded.added, true, 'Explicit deletion does not leave a permanently blocked fingerprint');
    console.log('Picsart import PostgreSQL passed: concurrent dedup, encoded tokens, rotation replay, legacy preservation, conservative pool, transaction rollback, and no plaintext fingerprint history.');
  } finally {
    await db.end();
    await control.query(`DROP SCHEMA "${schema}" CASCADE`);
    await control.end();
  }
}
main().catch(() => { console.error('Picsart import PostgreSQL test failed; synthetic credential details withheld'); process.exitCode = 1; });
