import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { normalizePicsartToken, type PicsartTokenEntry } from './picsart-token-import';

/** Fingerprints survive provider token rotation, without keeping old plaintext tokens. */
export class PicsartTokenStore {
  constructor(private readonly db: Pool) {}
  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS picsart_token_imports (
      fingerprint TEXT PRIMARY KEY,
      credential_id INTEGER NOT NULL REFERENCES picsart_credentials(id) ON DELETE CASCADE
    )`);
  }
  async add(entry: PicsartTokenEntry): Promise<{ id: number; added: boolean }> {
    const token = normalizePicsartToken(entry.token);
    if (!token) throw Error('PICSART_IMPORT_INVALID_TOKEN');
    const fingerprint = createHash('sha256').update(token).digest('hex');
    const c = await this.db.connect();
    try {
      await c.query('BEGIN');
      // Every import path uses this lock; no SELECT/INSERT race across replicas.
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`picsart-import:${fingerprint}`]);
      let id: number | undefined = (await c.query(
        'SELECT credential_id FROM picsart_token_imports WHERE fingerprint=$1', [fingerprint],
      )).rows[0]?.credential_id;
      if (id !== undefined) { await c.query('COMMIT'); return { id, added: false }; }
      id = (await c.query(
        'SELECT id FROM picsart_credentials WHERE refresh_token=$1 ORDER BY id LIMIT 1', [token],
      )).rows[0]?.id;
      const added = id === undefined;
      if (added) {
        // Do not retry this transaction on connection/COMMIT ambiguity.
        id = (await c.query(`INSERT INTO picsart_credentials(refresh_token,label,status,pool)
          VALUES($1,$2,'available','p100') RETURNING id`, [token, entry.label ?? null])).rows[0].id;
      }
      await c.query('INSERT INTO picsart_token_imports(fingerprint,credential_id) VALUES($1,$2)', [fingerprint, id]);
      await c.query('COMMIT');
      return { id: id!, added };
    } catch {
      await c.query('ROLLBACK').catch(() => {});
      throw Error('PICSART_IMPORT_STORE_UNCONFIRMED');
    } finally { c.release(); }
  }
}
