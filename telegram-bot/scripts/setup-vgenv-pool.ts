import { Client } from 'pg';
import { VgenvKeyPool, parseVgenvKeys } from '../src/vgenv-key-pool';
import { VgenvStore } from '../src/vgenv-store';
import { checkVgenvPoolKey } from '../src/vgenv-pooled';

async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Client({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await db.connect();
    const target = await db.query("SELECT to_regclass('public.users') IS NOT NULL AS bot");
    if (!target.rows[0].bot) throw Error('UNEXPECTED_TARGET');
    await db.query('BEGIN');
    await db.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='30s'");
    await db.query('SELECT pg_advisory_xact_lock(807240017)');
    const pool = new VgenvKeyPool(db, process.env.SESSION_SECRET);
    await pool.ensureSchema();
    await new VgenvStore(db).ensureSchema();
    let added = 0;
    if (process.env.VGENV_API_KEY) added += await pool.addKeys([process.env.VGENV_API_KEY]);
    if (process.argv.includes('--import')) added += await pool.addKeys(parseVgenvKeys(process.env.VGENV_API_KEYS_JSON));
    await db.query('COMMIT');
    const checked: Array<{ id: number; status: string }> = [];
    if (process.argv.includes('--verify')) for (const row of await pool.list()) {
      if (!row.enabled || row.busy) continue;
      try { await checkVgenvPoolKey(pool, Number(row.id)); checked.push({ id: Number(row.id), status: 'ready' }); }
      catch { checked.push({ id: Number(row.id), status: 'unavailable_or_insufficient' }); }
    }
    console.log(JSON.stringify({ target: 'Railway bot database', pool: 'Vgenv', added,
      checked, stats: await pool.stats(), generationSubmitted: false, customerBalancesChanged: false }));
  } catch {
    await db.query('ROLLBACK').catch(() => {});
    throw Error('VGENV_POOL_SETUP_FAILED_DETAILS_WITHHELD');
  } finally { await db.end(); }
}
main().catch(() => { console.error('Vgenv pool setup failed; credentials withheld.'); process.exitCode = 1; });
