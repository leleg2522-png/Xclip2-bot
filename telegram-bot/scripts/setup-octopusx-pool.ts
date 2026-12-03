import { Pool } from 'pg';
import { OctopusxKeyPool, parseOctopusxKeys } from '../src/octopusx-key-pool';
import { OctopusxStore } from '../src/octopusx-store';
import { OctopusxClient } from '../src/octopusx';

async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Pool({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  db.on('error', () => {});
  const secret = process.env.OCTOPUSX_POOL_SECRET;
  const pool = new OctopusxKeyPool(db, secret);
  try {
    pool.crypto.fingerprint('configuration-check');
    const target = await db.query("SELECT to_regclass('public.users') IS NOT NULL AS bot");
    if (!target.rows[0].bot) throw Error('UNEXPECTED_TARGET');
    // One dedicated connection keeps schema/import atomic and never touches customer balances.
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='30s'");
      await client.query('SELECT pg_advisory_xact_lock(807240018)');
      const setupPool = new OctopusxKeyPool(client as any, secret);
      await new OctopusxStore(setupPool).ensureSchema();
      const keys = [
        ...(process.env.OCTOPUSX_API_KEY ? [process.env.OCTOPUSX_API_KEY] : []),
        ...(process.env.OCTOPUSX_API_KEYS_JSON ? parseOctopusxKeys(process.env.OCTOPUSX_API_KEYS_JSON) : []),
      ];
      const added = keys.length ? await setupPool.addKeys(keys) : 0;
      await setupPool.verifyEncryption();
      await client.query('COMMIT');
      console.log(JSON.stringify({ target: 'Railway bot database', added, stats: await pool.stats(),
        encryptionSecret: 'OCTOPUSX_POOL_SECRET',
        generationSubmitted: false, customerBalancesChanged: false }));
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
    if (process.argv.includes('--verify')) {
      for (const row of await pool.list()) {
        try {
          await new OctopusxClient(await pool.credential(Number(row.id))).check();
          console.log(JSON.stringify({ id: row.id, authentication: 'valid', modelVisible: true, balanceVerified: false }));
        } catch { console.log(JSON.stringify({ id: row.id, authentication: 'unverified', credentialsWithheld: true })); }
      }
    }
  } finally { await db.end(); }
}
main().catch(() => { console.error('OctopusX pool setup failed; credentials withheld.'); process.exitCode = 1; });
