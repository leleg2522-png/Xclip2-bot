import type { Telegraf } from 'telegraf';
import { ApiFinderKeyPool, parseApiFinderKeys } from './api-finder-key-pool';

export function registerApiFinderAdmin(
  bot: Telegraf<any>,
  pool: ApiFinderKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.reply('Kelola key API Finder hanya lewat chat pribadi bot. Jangan kirim key di grup.');
    return false;
  }
  const argument = (ctx: any) =>
    ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';

  bot.command('addapifinderkey', async (ctx: any) => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch {
        return ctx.reply('Pesan berisi key belum dapat dihapus, jadi key tidak disimpan. Hapus pesan itu terlebih dahulu.');
      }
    }
    if (!await allowed(ctx)) return;
    if (!raw) {
      return ctx.reply('Format: /addapifinderkey diikuti key dalam pesan yang sama. Bisa beberapa key, satu per baris. ' +
        'Kirim hanya di chat pribadi admin; pesan berisi key akan dihapus.');
    }
    try {
      const keys = parseApiFinderKeys(raw);
      const added = await pool.addKeys(keys);
      return ctx.reply(`${added} key API Finder disimpan terenkripsi; ${keys.length - added} sudah ada. ` +
        'Langsung dipakai untuk order baru tanpa restart. Gunakan /apifinderpool untuk melihat status.');
    } catch {
      return ctx.reply('Key belum tersimpan. Periksa format/database; nilai key tidak ditampilkan.');
    }
  });

  bot.command('apifinderpool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const [stats, rows] = await Promise.all([pool.stats(), pool.list()]);
      const lines = rows.map(row =>
        `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status} · ` +
        `dipakai terakhir ${row.last_used_at ? new Date(row.last_used_at).toISOString() : 'belum pernah'}`,
      );
      return ctx.reply(`Pool API Finder · ${stats.available} siap · ${stats.low_credit} saldo kurang · ${stats.invalid} tidak valid\n\n` +
        (lines.join('\n') || 'Belum ada key.') +
        '\n\nMaksimal 50 key ditampilkan. Saldo model tidak bisa diperiksa tanpa submit.\n' +
        '/addapifinderkey\n/offapifinderkey ID\n/onapifinderkey ID');
    } catch {
      return ctx.reply('Pool API Finder belum dapat dibaca; nilai key tidak ditampilkan.');
    }
  });

  for (const command of ['offapifinderkey', 'onapifinderkey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = argument(ctx);
      if (!/^[1-9]\d*$/.test(raw)) return ctx.reply(`Format: /${command} ID`);
      try {
        const enabled = command === 'onapifinderkey';
        const changed = await pool.setEnabled(Number(raw), enabled);
        return ctx.reply(changed
          ? `Key API Finder ID ${Number(raw)} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan untuk order baru'}. ` +
            'Job yang sudah diterima tetap memakai key awal dan tidak dikirim ulang.'
          : 'ID key tidak ditemukan.');
      } catch {
        return ctx.reply('Status key belum dapat diubah; nilai key tidak ditampilkan.');
      }
    });
  }
}
