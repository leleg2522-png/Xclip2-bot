import type { Pool } from 'pg';

export const SEEDANCE25_P2_WEEKEND_PROMO = {
  id: 'seedance25_p2_weekend_2026_11_28',
  minimumTopup: 200000,
  price: 6500,
  endsAt: '2026-11-30T00:00:00+07:00',
} as const;

export type Seedance25P2WeekendPromoStatus = { active: boolean; eligible: boolean };

export async function activateSeedance25P2WeekendPromo(
  db: Pick<Pool, 'query'>,
  now = new Date(),
): Promise<void> {
  if (now.getTime() >= Date.parse(SEEDANCE25_P2_WEEKEND_PROMO.endsAt)) return;
  await db.query(
    `INSERT INTO bot_migrations (name, applied_at)
     VALUES ($1, $2::timestamptz) ON CONFLICT (name) DO NOTHING`,
    [SEEDANCE25_P2_WEEKEND_PROMO.id, now.toISOString()]
  );
}

export async function seedance25P2WeekendPromoStatus(
  db: Pick<Pool, 'query'>,
  dbUserId: number,
  now = new Date(),
): Promise<Seedance25P2WeekendPromoStatus> {
  const nowIso = now.toISOString();
  if (now.getTime() >= Date.parse(SEEDANCE25_P2_WEEKEND_PROMO.endsAt)) {
    return { active: false, eligible: false };
  }

  const result = await db.query(
    `SELECT EXISTS (
       SELECT 1 FROM topup_orders t
       WHERE t.db_user_id = $1 AND t.status = 'PAID' AND t.amount >= $2
         AND t.created_at >= m.applied_at AND t.paid_at >= m.applied_at
         AND t.paid_at <= $3::timestamptz AND t.paid_at < $4::timestamptz
     ) AS eligible
     FROM bot_migrations m
     WHERE m.name = $5 AND m.applied_at <= $3::timestamptz
       AND m.applied_at < $4::timestamptz`,
    [
      dbUserId,
      SEEDANCE25_P2_WEEKEND_PROMO.minimumTopup,
      nowIso,
      SEEDANCE25_P2_WEEKEND_PROMO.endsAt,
      SEEDANCE25_P2_WEEKEND_PROMO.id,
    ]
  );
  return { active: result.rows.length > 0, eligible: result.rows[0]?.eligible === true };
}

export function seedance25P2WeekendPromoPrice(
  model: string,
  normal: number,
  status: Seedance25P2WeekendPromoStatus,
): number {
  return status.active && status.eligible && model === 'seedance25_p2'
    ? SEEDANCE25_P2_WEEKEND_PROMO.price
    : normal;
}

export function seedance25P2WeekendPromoText(status: Seedance25P2WeekendPromoStatus): string {
  if (!status.active) return '';
  return '\n\n*Promo weekend · Seedance 2.5 P2*\n' +
    'Satu transaksi top-up QRIS minimal Rp200.000 yang dibuat dan dibayar selama promo membuka harga *Rp6.500/video*.\n' +
    'Berakhir Senin, 30 November 2026 pukul 00.00 WIB. Top-up lama, akumulasi transaksi, saldo manual, bonus, dan refund tidak termasuk.\n' +
    (status.eligible ? '*Status: harga promo aktif di akun kamu.*' : 'Status: belum memenuhi syarat; harga normal tetap berlaku.');
}
