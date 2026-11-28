import assert from 'node:assert/strict';
import { Pool } from 'pg';
import {
  activateSeedance25P2WeekendPromo,
  seedance25P2WeekendPromoPrice,
  seedance25P2WeekendPromoStatus,
  seedance25P2WeekendPromoText,
  SEEDANCE25_P2_WEEKEND_PROMO,
} from '../src/seedance25-weekend-promo';

async function main() {
  const end = new Date(SEEDANCE25_P2_WEEKEND_PROMO.endsAt);
  assert.equal(SEEDANCE25_P2_WEEKEND_PROMO.minimumTopup, 200000);
  assert.equal(SEEDANCE25_P2_WEEKEND_PROMO.price, 6500);
  assert.equal(end.toISOString(), '2026-11-29T17:00:00.000Z');
  assert.equal(seedance25P2WeekendPromoPrice('seedance25_p2', 8500, { active: true, eligible: true }), 6500);
  assert.equal(seedance25P2WeekendPromoPrice('seedance25_p2', 8500, { active: true, eligible: false }), 8500);
  assert.equal(seedance25P2WeekendPromoPrice('seedance25_p2', 8500, { active: false, eligible: true }), 8500);
  assert.equal(seedance25P2WeekendPromoPrice('picsart_seedance_25', 15000, { active: true, eligible: true }), 15000);
  assert.match(seedance25P2WeekendPromoText({ active: true, eligible: false }), /minimal Rp200\.000/);
  assert.match(seedance25P2WeekendPromoText({ active: true, eligible: true }), /harga promo aktif/);
  assert.equal(seedance25P2WeekendPromoText({ active: false, eligible: false }), '');

  assert.ok(process.env.DATABASE_URL, 'Local DATABASE_URL required for promo SQL tests');
  const db = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(`CREATE TEMP TABLE bot_migrations (
      name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    ) ON COMMIT DROP`);
    await client.query(`CREATE TEMP TABLE topup_orders (
      db_user_id INTEGER, status TEXT, amount BIGINT,
      created_at TIMESTAMPTZ, paid_at TIMESTAMPTZ
    ) ON COMMIT DROP`);
    const adapter = { query: client.query.bind(client) } as Pick<Pool, 'query'>;
    const start = '2026-11-28T10:00:00+07:00';
    const preStart = new Date('2026-11-28T09:59:00+07:00');
    const started = new Date(start);

    assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, 1, preStart), {
      active: false, eligible: false,
    });
    await activateSeedance25P2WeekendPromo(adapter, started);
    const firstActivation = await client.query('SELECT applied_at FROM bot_migrations');
    await activateSeedance25P2WeekendPromo(adapter, new Date('2026-11-28T11:00:00+07:00'));
    assert.deepEqual((await client.query('SELECT applied_at FROM bot_migrations')).rows, firstActivation.rows);
    assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, 1, preStart), {
      active: false, eligible: false,
    });

    const add = async (user: number, amount: number, status = 'PAID',
      created = start, paid: string | null = start) =>
      client.query('INSERT INTO topup_orders VALUES ($1,$2,$3,$4,$5)', [user, status, amount, created, paid]);
    await add(1, 200000, 'PAID', start, '2026-11-28T10:01:00+07:00');
    await add(2, 250000, 'PAID', start, '2026-11-28T10:02:00+07:00');
    await add(3, 100000, 'PAID', start, '2026-11-28T10:03:00+07:00');
    await add(3, 100000, 'PAID', start, '2026-11-28T10:04:00+07:00');
    await add(4, 200000, 'PENDING', start, null);
    await add(5, 200000, 'EXPIRED', start, null);
    await add(6, 200000, 'PAID', '2026-11-28T09:00:00+07:00', '2026-11-28T10:05:00+07:00');
    await add(7, 200000, 'PAID', start, '2026-11-30T00:00:00+07:00');
    await add(8, 200000, 'PAID', start, '2026-11-30T00:00:00+07:00');

    const during = new Date('2026-11-29T23:59:59+07:00');
    assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, 1, during), { active: true, eligible: true });
    assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, 2, during), { active: true, eligible: true });
    for (const id of [3, 4, 5, 6, 7, 8, 99]) {
      assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, id, during), {
        active: true, eligible: false,
      }, `user ${id} should not qualify`);
    }
    assert.deepEqual(await seedance25P2WeekendPromoStatus(adapter, 1, end), {
      active: false, eligible: false,
    });
    let afterEndCalls = 0;
    await activateSeedance25P2WeekendPromo({
      query: async () => { afterEndCalls++; return { rows: [] } as any; },
    }, end);
    assert.equal(afterEndCalls, 0, 'A restart after the weekend cannot re-enable the promo');
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await db.end();
  }

  console.log('Seedance 2.5 P2 weekend promo: threshold, single qualifying payment, charge price and expiry passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
