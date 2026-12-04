import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';
import { octopusxKeyHash, parseOctopusxKeys } from './octopusx-key-pool';

/** Short-lived transport encryption, never the permanent bot encryption secret.
 * Public/private Railway URLs may differ; their database password is the same.
 * Keep the DB credential unchanged until pending imports have been consumed.
 */
function transport(connectionString: string | undefined) {
  try {
    const url = new URL(connectionString ?? '');
    const password = decodeURIComponent(url.password);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || password.length < 16) throw Error();
    return new OctopusxCrypto(password, 'octopusx-key-import');
  } catch { throw Error('OCTOPUSX_IMPORT_DATABASE_CREDENTIAL_REQUIRED'); }
}
export async function ensureOctopusxImportSchema(db: Pick<Pool, 'query'>) {
  await db.query('ALTER TABLE octopusx_key_pool ADD COLUMN IF NOT EXISTS import_cipher TEXT');
}
export async function stageOctopusxKeys(db: Pool, values: string[], connectionString: string | undefined) {
  const keys = parseOctopusxKeys('', JSON.stringify(values));
  if (!keys.length) throw Error('OCTOPUSX_KEYS_REQUIRED');
  const crypto = transport(connectionString);
  const rows = keys.map(key => ({ hash: octopusxKeyHash(key), cipher: crypto.encrypt(key) }));
  // Parameterized, atomic batch. Never overwrite an existing usable key,
  // its enable/health flags, or any order's original credential.
  const added = (await db.query(`INSERT INTO octopusx_key_pool(key_hash,import_cipher)
    SELECT x.hash,x.cipher FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text)
    ON CONFLICT(key_hash) DO UPDATE SET import_cipher=EXCLUDED.import_cipher
      WHERE octopusx_key_pool.key_cipher IS NULL AND octopusx_key_pool.import_cipher IS NULL
        AND octopusx_key_pool.consumed_at IS NULL
    RETURNING key_hash`, [JSON.stringify(rows)])).rowCount ?? 0;
  return { received: keys.length, staged: added, alreadyStoredOrPending: keys.length - added };
}
export async function consumeOctopusxImports(db: Pool, permanent: OctopusxCrypto,
  connectionString: string | undefined) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const rows = (await client.query(`SELECT key_hash,import_cipher FROM octopusx_key_pool
      WHERE import_cipher IS NOT NULL AND key_cipher IS NULL AND consumed_at IS NULL FOR UPDATE`)).rows;
    if (rows.length) {
      const crypto = transport(connectionString);
      // Validate the whole batch before changing anything. A wrong connection
      // password, altered ciphertext or missing runtime secret leaves it intact.
      const ready = rows.map(row => {
        const key = crypto.decrypt(row.import_cipher);
        if (octopusxKeyHash(key) !== row.key_hash) throw Error('OCTOPUSX_IMPORT_INTEGRITY_FAILED');
        return { hash: row.key_hash, cipher: permanent.encrypt(key) };
      });
      await client.query(`UPDATE octopusx_key_pool p SET key_cipher=x.cipher,import_cipher=NULL
        FROM jsonb_to_recordset($1::jsonb) AS x(hash text,cipher text) WHERE p.key_hash=x.hash`,
      [JSON.stringify(ready)]);
    }
    // A private admin may have imported a staged key in the meantime.
    await client.query(`UPDATE octopusx_key_pool SET import_cipher=NULL
      WHERE import_cipher IS NOT NULL AND (key_cipher IS NOT NULL OR consumed_at IS NOT NULL)`);
    await client.query('COMMIT');
    return rows.length;
  } catch {
    await client.query('ROLLBACK').catch(() => {});
    throw Error('OCTOPUSX_PENDING_IMPORT_FAILED');
  } finally { client.release(); }
}
