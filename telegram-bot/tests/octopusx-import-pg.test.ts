import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { OctopusxCrypto } from '../src/octopusx-crypto';
import { OctopusxKeyPool, octopusxKeyHash } from '../src/octopusx-key-pool';
import { ensureOctopusxImportSchema, stageOctopusxKeys, consumeOctopusxImports } from '../src/octopusx-key-import';

async function main() {
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL === process.env.RAILWAY_DATABASE_URL) throw Error('DEV_DATABASE_REQUIRED');
  const schema = 'octopusx_import_test_' + randomUUID().replace(/-/g, '');
  const control = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = new Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}` });
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    const permanent = new OctopusxCrypto('synthetic-railway-session-secret-existing');
    const local = new OctopusxCrypto('different-synthetic-replit-session-secret');
    const store = new OctopusxKeyPool(db, permanent, () => []);
    await store.ensureSchema(); await ensureOctopusxImportSchema(db);
    const publicUrl = 'postgresql://user:synthetic-database-password-32-chars@public.example:5432/railway';
    const privateUrl = 'postgresql://user:synthetic-database-password-32-chars@private.example:5433/railway';
    const keys = Array.from({ length: 18 }, (_, i) => `synthetic-octopusx-key-${i}-long-enough`);
    assert.deepEqual(await stageOctopusxKeys(db, keys, publicUrl), { received: 18, staged: 18, alreadyStoredOrPending: 0 });
    assert.equal(await store.availableCount(), 0, 'Pending transport ciphertext is not usable for generation');
    const before = (await db.query('SELECT * FROM octopusx_key_pool ORDER BY id')).rows;
    assert.equal(before.length, 18);
    assert.ok(before.every(row => row.key_cipher === null && row.import_cipher.startsWith('v1.')));
    for (const row of before) {
      assert.ok(keys.every(key => !row.import_cipher.includes(key)));
      assert.throws(() => local.decrypt(row.import_cipher));
      assert.throws(() => permanent.decrypt(row.import_cipher));
    }
    await assert.rejects(consumeOctopusxImports(db, permanent, 'postgresql://u:incorrect-database-password@public.example/db'));
    assert.equal((await store.stats()).stored, 0, 'Wrong credential rolls back without losing pending keys');
    await assert.rejects(consumeOctopusxImports(db, new OctopusxCrypto(undefined), privateUrl));
    assert.equal((await store.stats()).stored, 0);
    await db.query("UPDATE octopusx_key_pool SET enabled=FALSE,status='low_credit' WHERE id=1");
    assert.equal(await consumeOctopusxImports(db, permanent, privateUrl), 18, 'Same database password works across public/private hostnames');
    assert.equal((await store.stats()).stored, 18);
    assert.equal(await store.availableCount(), 17);
    await store.verifyEncryption();
    assert.equal((await db.query('SELECT COUNT(*)::int n FROM octopusx_key_pool WHERE import_cipher IS NOT NULL')).rows[0].n, 0);
    assert.equal(await store.credential(octopusxKeyHash(keys[0])), keys[0], 'Disabled original credential remains recoverable');
    const after = (await db.query('SELECT key_cipher FROM octopusx_key_pool ORDER BY id')).rows.map(row => row.key_cipher);
    assert.deepEqual(await stageOctopusxKeys(db, [...keys, keys[0]], publicUrl), { received: 18, staged: 0, alreadyStoredOrPending: 18 });
    assert.equal(await consumeOctopusxImports(db, permanent, privateUrl), 0);
    assert.deepEqual((await db.query('SELECT key_cipher FROM octopusx_key_pool ORDER BY id')).rows.map(row => row.key_cipher), after);
    console.log('OctopusX encrypted import passed: 18 unique DB keys, no plaintext, different session secrets, atomic rewrap, password failure rollback, health preservation and idempotent replay.');
  } finally { await db.end(); await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await control.end(); }
}
main().catch(() => { console.error('OctopusX import test failed; credentials withheld'); process.exitCode = 1; });
