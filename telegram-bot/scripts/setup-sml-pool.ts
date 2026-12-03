import { Pool } from 'pg';
import { OctopusxCrypto } from '../src/octopusx-crypto';
import { octopusxKeyHash } from '../src/octopusx-key-pool';
import { SmlKeyPool } from '../src/sml-key-pool';
import { SmlSeedance25 } from '../src/sml-seedance25';

async function main() {
  if (!process.argv.includes('--apply') || !process.argv.includes('--import-key')
    || !process.env.RAILWAY_DATABASE_URL || !process.env.SML_API_KEY || !process.env.RAILWAY_BOT_SESSION_SECRET) {
    throw Error('EXPLICIT_IMPORT_TARGET_AND_SECRETS_REQUIRED');
  }
  const url = new URL(process.env.RAILWAY_DATABASE_URL);
  if (['helium', 'localhost', '127.0.0.1'].includes(url.hostname)) throw Error('EXTERNAL_TARGET_REQUIRED');
  const db = new Pool({
    host: url.hostname, port: Number(url.port || 5432), user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password), database: decodeURIComponent(url.pathname.slice(1)),
    ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000,
    options: '-c statement_timeout=30000 -c lock_timeout=10000',
  });
  db.on('error', () => {});
  try {
    const c = await db.connect();
    try {
      // Read-only verification first. The existing Mage pool proves this secret
      // matches the Railway runtime, not Replit's different SESSION_SECRET.
      await c.query('BEGIN READ ONLY');
      const target = (await c.query(`SELECT to_regclass('public.users') IS NOT NULL AS bot,
        to_regclass('public.mage_key_pool') IS NOT NULL AS pool,
        (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls`)).rows[0];
      if (!target.bot || !target.pool || !target.tls) throw Error('UNEXPECTED_TARGET');
      const sample = (await c.query('SELECT key_cipher FROM public.mage_key_pool LIMIT 1')).rows[0];
      if (!sample) throw Error('RUNTIME_SECRET_CANNOT_BE_VERIFIED');
      new OctopusxCrypto(process.env.RAILWAY_BOT_SESSION_SECRET, 'mage').decrypt(sample.key_cipher);
      await c.query('COMMIT');
      const key = process.env.SML_API_KEY.trim();
      const quote = await new SmlSeedance25(key).check(); // No paid render, no raw response logging.
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock(807240020)');
      const pool = new SmlKeyPool(c as unknown as Pool, process.env.RAILWAY_BOT_SESSION_SECRET);
      await pool.ensureSchema();
      await pool.verifyEncryption();
      const inserted = await pool.addKeys([key]);
      const hash = octopusxKeyHash(key);
      const saved = await pool.credential(hash);
      if (saved.key !== key) throw Error('IMPORT_VERIFICATION_FAILED');
      await pool.mark(hash, 'available', quote.balance, quote.cost);
      const ready = await pool.availableCount();
      await c.query('COMMIT');
      console.log(JSON.stringify({ target: 'Railway bot database', encrypted: true,
        runtimeSecretVerified: true, inserted, keyId: saved.id, readyKeys: ready,
        providerBalance: quote.balance, providerPrice: quote.cost,
        generationSubmitted: false, customerBalancesChanged: false, railwayRestarted: false }));
    } catch (error) { await c.query('ROLLBACK').catch(() => {}); throw error; }
    finally { c.release(); }
  } finally { await db.end(); }
}
main().catch(() => { console.error('SML pool import failed; credentials and connection details withheld.'); process.exitCode = 1; });
