import { Pool } from 'pg';
import { OctopusxStore } from '../src/octopusx-store';
import { OctopusxClient } from '../src/octopusx';

async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Pool({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  db.on('error', () => {});
  try {
    const store = new OctopusxStore(db, process.env.SESSION_SECRET);
    // Read-only API verification, not a paid generation.
    if (process.argv.includes('--verify')) await new OctopusxClient(store.credential()).check();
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
      console.log(JSON.stringify({ target: 'Railway bot database', apiMode: 'direct',
        authentication: process.argv.includes('--verify') ? 'valid' : 'not_checked',
        modelVisible: process.argv.includes('--verify'), balanceVerified: false,
        credentialStorage: 'environment_only', tables: ['octopusx_video_jobs', 'octopusx_video_references'],
        generationSubmitted: false, customerBalancesChanged: false }));
    } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
  } finally { await db.end(); }
}
main().catch(() => { console.error('OctopusX setup failed; credentials withheld.'); process.exitCode = 1; });
