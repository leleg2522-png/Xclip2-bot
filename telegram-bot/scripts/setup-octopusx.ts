import { Pool } from 'pg';
import { OctopusxStore } from '../src/octopusx-store';
import { OctopusxClient, OctopusxError } from '../src/octopusx';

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
      // Schema only: keys stay in environment, job data is written by the Railway runtime.
      await new OctopusxStore(client as any, undefined).ensureSchema();
      await client.query('COMMIT');
      console.log(JSON.stringify({ target: 'Railway bot database', apiMode: 'key_pool',
        configuredKeys: store.keys.hashes().length, balanceVerified: false,
        credentialStorage: 'environment_only',
        tables: ['octopusx_key_pool', 'octopusx_video_jobs', 'octopusx_video_references'],
        generationSubmitted: false, customerBalancesChanged: false }));
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
    if (process.argv.includes('--verify')) {
      // Read-only provider requests; authentication does not prove wallet funds.
      for (const row of await store.keys.list()) {
        try {
          const entry = await store.keys.entry(Number(row.id));
          await new OctopusxClient(entry.key).check();
          console.log(JSON.stringify({ id: row.id, authentication: 'valid', modelVisible: true, balanceVerified: false }));
        } catch (error) {
          if (error instanceof OctopusxError && ['invalid', 'low_credit', 'cooldown'].includes(error.kind)) {
            const entry = await store.keys.entry(Number(row.id));
            await store.keys.mark(entry.hash, error.kind as 'invalid' | 'low_credit' | 'cooldown');
          }
          console.log(JSON.stringify({ id: row.id, authentication: 'unverified', credentialsWithheld: true }));
        }
      }
    }
  } finally { await db.end(); }
}
main().catch(() => { console.error('OctopusX setup failed; credentials withheld.'); process.exitCode = 1; });
