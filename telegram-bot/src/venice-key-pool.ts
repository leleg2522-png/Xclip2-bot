type Queryable = { query(sql: string, params?: any[]): Promise<{ rows: any[]; rowCount: number | null }> };
export interface VenicePoolKey { id: number; apiKey: string }
export interface VeniceKeySource {
  next(skipIds: number[]): Promise<VenicePoolKey | null>;
  disable(id: number): Promise<boolean>;
  coolDown(id: number, until: number): Promise<void>;
}

/** Reusable credentials, selected atomically across replicas; never expose keys in lists. */
export class VeniceKeyPool implements VeniceKeySource {
  constructor(private readonly db: Queryable) {}
  private async query(sql: string, params?: any[]) {
    try { return await this.db.query(sql, params); }
    catch { throw Error('VENICE_POOL_DATABASE_FAILED'); }
  }
  async ensureSchema() {
    await this.query(`CREATE TABLE IF NOT EXISTS venice_key_pool (
      id SERIAL PRIMARY KEY, api_key TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','dead')),
      last_used_at TIMESTAMPTZ, cooldown_until TIMESTAMPTZ, dead_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }
  async addKeys(keys: string[]) {
    const clean = [...new Set(keys.map(key => key.trim()))];
    if (!clean.length || clean.length > 100
      || clean.some(key => key.length < 8 || key.length > 2048 || /[\s"'`<>\\]/.test(key))) {
      throw Error('VENICE_POOL_INVALID_KEY_FORMAT');
    }
    const result = await this.query(`INSERT INTO venice_key_pool(api_key)
      SELECT unnest($1::text[]) ON CONFLICT(api_key) DO NOTHING RETURNING id`, [clean]);
    return result.rowCount ?? 0;
  }
  async next(skipIds: number[] = []): Promise<VenicePoolKey | null> {
    const result = await this.query(`UPDATE venice_key_pool SET last_used_at=clock_timestamp()
      WHERE id=(SELECT id FROM venice_key_pool WHERE status='available'
        AND (cooldown_until IS NULL OR cooldown_until<=NOW()) AND NOT(id=ANY($1::int[]))
        ORDER BY last_used_at ASC NULLS FIRST,id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id,api_key`, [skipIds]);
    return this.key(result.rows[0]);
  }
  async get(id: number): Promise<VenicePoolKey | null> {
    this.validateId(id);
    // Disabled keys remain retrievable for polling their existing jobs.
    const result = await this.query('SELECT id,api_key FROM venice_key_pool WHERE id=$1', [id]);
    return this.key(result.rows[0]);
  }
  private key(row: any): VenicePoolKey | null {
    return row ? { id: Number(row.id), apiKey: row.api_key } : null;
  }
  private validateId(id: number) {
    if (!Number.isSafeInteger(id) || id < 1) throw Error('VENICE_POOL_INVALID_ID');
  }
  async disable(id: number) {
    this.validateId(id);
    const result = await this.query(`UPDATE venice_key_pool SET status='dead',dead_at=NOW()
      WHERE id=$1 RETURNING id`, [id]);
    return !!result.rowCount;
  }
  async restore(id: number) {
    this.validateId(id);
    const result = await this.query(`UPDATE venice_key_pool SET status='available',dead_at=NULL,cooldown_until=NULL
      WHERE id=$1 RETURNING id`, [id]);
    return !!result.rowCount;
  }
  async coolDown(id: number, until: number) {
    this.validateId(id);
    if (!Number.isFinite(until) || !Number.isFinite(new Date(until).getTime())) throw Error('VENICE_POOL_INVALID_COOLDOWN');
    await this.query(`UPDATE venice_key_pool SET cooldown_until=GREATEST(cooldown_until,$2::timestamptz)
      WHERE id=$1`, [id, new Date(until).toISOString()]);
  }
  async stats(): Promise<{ available: number; cooling: number; dead: number }> {
    const result = await this.query(`SELECT
      COUNT(*) FILTER(WHERE status='available' AND (cooldown_until IS NULL OR cooldown_until<=NOW()))::int AS available,
      COUNT(*) FILTER(WHERE status='available' AND cooldown_until>NOW())::int AS cooling,
      COUNT(*) FILTER(WHERE status='dead')::int AS dead FROM venice_key_pool`);
    return result.rows[0];
  }
  async list(): Promise<Array<{ id: number; status: string; cooldown_until: string | null }>> {
    const result = await this.query(`SELECT id,status,cooldown_until FROM venice_key_pool ORDER BY id LIMIT 100`);
    return result.rows;
  }
}
