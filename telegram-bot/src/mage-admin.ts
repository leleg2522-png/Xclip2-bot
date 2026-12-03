import type { Telegraf } from 'telegraf';
import { MageKeyPool, parseMageKeys } from './mage-key-pool';
import { MageKeyError, MageSeedance25, MAGE_P2_MAX_GEMS } from './mage-seedance25';

export function registerMageAdmin(bot: Telegraf<any>, pool: MageKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
  client = (key: string): Pick<MageSeedance25, 'check'> => new MageSeedance25(key)) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') {
      await ctx.reply('Kelola key hanya lewat chat pribadi bot. Jangan kirim key di grup.');
      return false;
    }
    return true;
  }
  const argument = (ctx: any) => ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';
  bot.command('addmagekey', async (ctx: any) => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch { return ctx.reply('Pesan belum bisa dihapus, jadi key tidak disimpan. Hapus pesan itu dan gunakan chat pribadi bot.'); }
    }
    if (!await allowed(ctx)) return;
    if (!raw) return ctx.reply('Kirim /addmagekey diikuti API key dalam pesan yang sama. Bisa beberapa key, satu per baris.\n' +
      'Pesan berisi key dihapus sebelum disimpan. Hanya gunakan chat pribadi bot.');
    try {
      const keys = parseMageKeys(raw);
      const added = await pool.addKeys(keys);
      return ctx.reply(`${added} key Mage disimpan terenkripsi di database; ${keys.length - added} sudah tersimpan.\n` +
        'Langsung bisa dipakai tanpa restart. Gunakan /magepool untuk melihat ID dan status.');
    } catch { return ctx.reply('Key belum berhasil disimpan. Periksa format dan database. Nilai key tidak ditampilkan.'); }
  });
  bot.command('magepool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await pool.list(), stats = await pool.stats(), ready = await pool.availableCount();
      return ctx.reply(`Pool Mage di database: ${stats.stored} key tersimpan · ${ready} kandidat siap\n\n` +
        (rows.map(row => `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status} · ` +
          `Gems terakhir ${row.gems === null ? 'belum dicek' : Number(row.gems).toLocaleString('id-ID')} · ${row.active_jobs} job`).join('\n') || 'Belum ada key.') +
        '\n\nStatus/saldo diperiksa lagi sebelum submit; angka terakhir bukan reservasi Gems. Maksimal 50 key ditampilkan.\n' +
        '/addmagekey\n/cekmage ID\n/nonaktifmagekey ID\n/restoremagekey ID');
    } catch { return ctx.reply('Pool Mage belum dapat dibaca; key tidak ditampilkan.'); }
  });
  bot.command('cekmage', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const raw = argument(ctx);
    if (!/^[1-9]\d*$/.test(raw)) return ctx.reply('Format: /cekmage ID. Jangan kirim nilai key.');
    let hash: string | undefined;
    try {
      const entry = await pool.entry(Number(raw)); hash = entry.hash;
      const gems = await client(entry.key).check();
      const status = gems >= MAGE_P2_MAX_GEMS ? 'available' : 'low_credit';
      await pool.mark(entry.hash, status, gems);
      return ctx.reply(`Key ID ${Number(raw)}: autentikasi valid · saldo ${gems.toLocaleString('id-ID')} Gems · ${status}.\n` +
        'Tidak membuat video. Status ini tidak mengaktifkan key yang dinonaktifkan; akses generate dan quote diperiksa lagi sebelum submit.');
    } catch (error) {
      if (hash && error instanceof MageKeyError && error.kind !== 'unavailable') {
        await pool.mark(hash, error.kind).catch(() => {});
      }
      return ctx.reply('API belum dapat diverifikasi. Periksa ID dan akses akun; kredensial tidak ditampilkan.');
    }
  });
  for (const command of ['nonaktifmagekey', 'restoremagekey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = argument(ctx);
      if (!/^[1-9]\d*$/.test(raw)) return ctx.reply(`Format: /${command} ID`);
      try {
        const enabled = command === 'restoremagekey', changed = await pool.setEnabled(Number(raw), enabled);
        return ctx.reply(changed
          ? `Key ID ${Number(raw)} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan untuk order baru'}. Job yang sudah diterima tetap memakai key aslinya dan tidak disubmit ulang.`
          : 'ID key tidak ditemukan.');
      } catch { return ctx.reply('Status key belum dapat diubah; key tidak ditampilkan.'); }
    });
  }
}
