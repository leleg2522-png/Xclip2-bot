import { Client } from 'pg';
import { NewtakeAccountPool } from '../src/newtake-account-pool';
import { parseNewtakeAccounts } from '../src/newtake-session';

async function main() {
  if (!process.argv.includes('--apply')) throw Error('Explicit --apply is required');
  if (!process.env.RAILWAY_DATABASE_URL) throw Error('Railway bot database is not configured');
  const client = new Client({
    connectionString: process.env.RAILWAY_DATABASE_URL,
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    const expected = await client.query(`SELECT table_name FROM information_schema.tables
      WHERE table_schema='public' AND table_name='users'`);
    if (expected.rows.length !== 1) throw Error('Unexpected database target');
    const pool = new NewtakeAccountPool(client, process.env.SESSION_SECRET);
    await pool.ensureSchema();
    let imported: { added: number; duplicate: number; ids: number[] } | undefined;
    if (process.argv.includes('--import')) {
      const inputs = parseNewtakeAccounts(process.env.NEWTAKE_ACCOUNTS_JSON);
      const replaceAt = process.argv.indexOf('--replace-id');
      if (replaceAt >= 0) {
        if (inputs.length !== 1) throw Error('Replacement requires exactly one configured account');
        const id = Number(process.argv[replaceAt + 1]);
        await pool.replace(id, inputs[0]);
        imported = { added: 0, duplicate: 0, ids: [id] };
      } else imported = await pool.addAccounts(inputs);
    }
    const checked = process.argv.includes('--verify') ? await pool.checkAll() : undefined;
    console.log(JSON.stringify({
      target: 'Railway bot database', pool: 'Newtake',
      added: imported?.added ?? 0, duplicate: imported?.duplicate ?? 0,
      checked, stats: await pool.stats(),
    }));
  } finally { await client.end(); }
}
main().catch(() => {
  console.error('Newtake pool setup failed. Check database, SESSION_SECRET and configured account JSON; credentials withheld.');
  process.exitCode = 1;
});
