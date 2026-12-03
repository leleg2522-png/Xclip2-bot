import { Pool } from 'pg';
import { MageP2Orders } from '../src/mage-p2-orders';
import { MageKeyPool } from '../src/mage-key-pool';
import { MageSeedance25 } from '../src/mage-seedance25';

async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Pool({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  db.on('error', () => {});
  try {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='30s'");
      await client.query('SELECT pg_advisory_xact_lock(807240019)');
      const target = await client.query("SELECT to_regclass('public.users') IS NOT NULL AS bot");
      if (!target.rows[0].bot) throw Error('UNEXPECTED_TARGET');
      // Never encrypt Railway credentials with Replit's different SESSION_SECRET.
      const pool = new MageKeyPool(client as any, undefined, () => '');
      await new MageP2Orders(client as any).ensureSchema();
      await pool.ensureSchema();
      const stats = await pool.stats();
      await client.query('COMMIT');
      console.log(JSON.stringify({ target: 'Railway bot database', schemaOnly: true,
        credentialStorage: 'encrypted_database', storedKeys: stats.stored,
        tables: ['mage_key_pool', 'mage_p2_orders'], databaseKeyImported: false,
        generationSubmitted: false, customerBalancesChanged: false }));
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
    if (process.argv.includes('--verify') && process.env.MAGE_API_KEY) {
      const gems = await new MageSeedance25(process.env.MAGE_API_KEY).check();
      console.log(JSON.stringify({ bootstrapCandidate: 'valid', gems, databaseKeyImported: false,
        generationSubmitted: false }));
    }
  } finally { await db.end(); }
}
main().catch(() => { console.error('Mage pool setup failed; credentials withheld.'); process.exitCode = 1; });
