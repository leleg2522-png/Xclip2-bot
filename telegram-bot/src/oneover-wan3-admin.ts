import type { Telegraf } from 'telegraf';
import { OneOverWan3KeyPool, parseOneOverWan3Keys } from './oneover-wan3-key-pool';

export function registerOneOverWan3Admin(
  bot: Telegraf<any>,
  pool: OneOverWan3KeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.reply('Kelola key hanya lewat chat pribadi bot. Jangan kirim key di grup.');
    return false;
  }
  const argument = (ctx: any) => ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';

  bot.command('addoneoverkey', async (ctx: any) => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch { return ctx.reply('Pesan berisi key belum dapat dihapus, jadi key tidak disimpan. Hapus pesan itu terlebih dahulu.'); }
    }
    if (!await allowed(ctx)) return;
    if (!raw) return ctx.reply('Format: /addoneoverkey diikuti API key oo_live_ dalam pesan yang sama. ' +
      'Bisa beberapa key, satu per baris. Gunakan chat pribadi; pesan key akan dihapus sebelum disimpan.');
    try {
      const keys = parseOneOverWan3Keys(raw), added = await pool.addKeys(keys);
      return ctx.reply(`${added} key OneOver disimpan terenkripsi di database; ${keys.length - added} sudah ada. ` +
        'Langsung bisa dipakai tanpa restart. Gunakan /oneoverpool untuk status.');
    } catch {
      return ctx.reply('Key belum tersimpan. Periksa format/database; nilai key tidak ditampilkan.');
    }
  });

  bot.command('oneoverpool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await pool.list(), available = await pool.availableCount();
      return ctx.reply(`Pool OneOver Wan 3.0 · ${available} key siap\n\n` +
        (rows.map(row => `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status}`).join('\n')
          || 'Belum ada key.') +
        '\n\nMaksimal 50 key ditampilkan; nilai key tidak pernah ditampilkan.\n' +
        '/addoneoverkey\n/nonaktifoneoverkey ID\n/restoreoneoverkey ID');
    } catch { return ctx.reply('Pool OneOver belum dapat dibaca; nilai key tidak ditampilkan.'); }
  });

  for (const command of ['nonaktifoneoverkey', 'restoreoneoverkey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const id = argument(ctx);
      if (!/^[1-9]\d*$/.test(id)) return ctx.reply(`Format: /${command} ID`);
      try {
        const enabled = command === 'restoreoneoverkey';
        const changed = await pool.setEnabled(Number(id), enabled);
        return ctx.reply(changed
          ? `Key OneOver ID ${Number(id)} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan'} untuk pemakaian baru.`
          : 'ID key tidak ditemukan.');
      } catch { return ctx.reply('Status key belum dapat diubah; nilai key tidak ditampilkan.'); }
    });
  }
}
