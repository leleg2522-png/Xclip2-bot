import { Client } from 'pg';
import { VgenvStore } from '../src/vgenv-store';
async function main() {
  if (!process.argv.includes('--apply') || !process.env.RAILWAY_DATABASE_URL) throw Error('EXPLICIT_TARGET_REQUIRED');
  const db = new Client({ connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  try {
    await db.connect();
    const target = await db.query("SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='users'");
    if (target.rowCount !== 1) throw Error('UNEXPECTED_TARGET');
    await new VgenvStore(db).ensureSchema();
    console.log('Railway bot video journal is ready. No account balances changed and no generation requested.');
  } finally { await db.end(); }
}
main().catch(() => { console.error('Video journal setup failed; credentials withheld.'); process.exitCode = 1; });
