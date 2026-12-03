import { Pool } from 'pg';
import { OctopusxStore } from '../src/octopusx-store';
import { OctopusxClient, OctopusxError } from '../src/octopusx';
import { parseOctopusxKeys } from '../src/octopusx-key-pool';

async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Pool({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  db.on('error', () => {});
  try {
    const store = new OctopusxStore(db, process.env.SESSION_SECRET);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='30s'");
      await client.query('SELECT pg_advisory_xact_lock(807240018)');
      const target = await client.query("SELECT to_regclass('public.users') IS NOT NULL AS bot");
      if (!target.rows[0].bot) throw Error('UNEXPECTED_TARGET');
      // Schema only: never encrypt production keys with Replit's different session secret.
      const schemaStore = new OctopusxStore(client as any, undefined);
      await schemaStore.ensureSchema();
      const stats = await schemaStore.keys.stats();
      await client.query('COMMIT');
      console.log(JSON.stringify({ target: 'Railway bot database', apiMode: 'key_pool',
        storedDatabaseKeys: stats.stored, awaitingImport: stats.awaiting_import, balanceVerified: false,
        credentialStorage: 'encrypted_database', schemaOnly: true,
        tables: ['octopusx_key_pool', 'octopusx_video_jobs', 'octopusx_video_references'],
        generationSubmitted: false, customerBalancesChanged: false }));
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
    if (process.argv.includes('--verify')) {
      // Verify environment bootstrap candidates without writing encrypted keys from this machine.
      const keys = parseOctopusxKeys(process.env.OCTOPUSX_API_KEY, process.env.OCTOPUSX_API_KEYS_JSON);
      for (const [index, key] of keys.entries()) {
        try {
          await new OctopusxClient(key).check();
          console.log(JSON.stringify({ bootstrapCandidate: index + 1, authentication: 'valid',
            modelVisible: true, balanceVerified: false, databaseKeyImported: false }));
        } catch (error) {
          console.log(JSON.stringify({ bootstrapCandidate: index + 1, authentication: 'unverified',
            category: error instanceof OctopusxError ? error.kind : 'unavailable', credentialsWithheld: true }));
        }
      }
    }
  } finally { await db.end(); }
}
main().catch(() => { console.error('OctopusX setup failed; credentials withheld.'); process.exitCode = 1; });
