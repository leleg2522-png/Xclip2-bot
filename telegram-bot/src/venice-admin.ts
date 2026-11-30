import type { Telegraf } from 'telegraf';
import type { VeniceKeyPool } from './venice-key-pool';

export function registerVeniceAdmin(bot: Telegraf<any>, pool: VeniceKeyPool, requireAdmin: (ctx: any) => Promise<boolean>) {
  const allowed = async (ctx: any) => {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') {
      await ctx.reply('Kelola key Venice lewat chat pribadi bot.'); return false;
    }
    return true;
  };
  bot.command('addvenicekey', async (ctx: any) => {
    await ctx.deleteMessage().catch(() => {});
    if (!await allowed(ctx)) return;
    const raw = ctx.message.text.replace(/^\/addvenicekey(?:@\w+)?(?:\s+|$)/i, '').trim();
    if (!raw) return ctx.reply('Format: /addvenicekey KEY\nBisa banyak key dipisahkan spasi, koma atau baris baru. Maksimal 100 key.\nPesan key dihapus setelah dibaca; key tidak ditampilkan kembali.');
    try {
      const keys = [...new Set<string>(raw.split(/[\s,]+/).filter(Boolean))];
      const added = await pool.addKeys(keys);
      return ctx.reply(`Key Venice ditambahkan: ${added}\nDuplikat: ${keys.length - added}\nCek /venicepool.`);
    } catch { return ctx.reply('Key belum dapat disimpan. Periksa format atau koneksi database. Nilai key tidak ditampilkan.'); }
  });
  bot.command('venicepool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const stats = await pool.stats(), rows = await pool.list();
      const text = `Pool Venice • WAN 3 Uncensored\nTersedia: ${stats.available}\nJeda sementara: ${stats.cooling}\nNonaktif: ${stats.dead}\n\n` +
        rows.map(row => `ID ${row.id}: ${row.status}` + (row.cooldown_until
          && new Date(row.cooldown_until).getTime() > Date.now()
          ? ` • jeda sampai ${new Date(row.cooldown_until).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB` : '')).join('\n') +
        '\n\n/addvenicekey KEY\n/nonaktifvenicekey ID\n/restorevenicekey ID\n\n401: nonaktif. Saldo/limit: jeda sementara, lalu dicoba lagi. Setelah isi saldo, gunakan restore untuk mencoba langsung. Tidak ada perpindahan key setelah job diterima atau submit tidak pasti.';
      let page = '';
      for (const line of text.split('\n')) {
        if ((page + line).length > 3500) { await ctx.reply(page); page = ''; }
        page += line + '\n';
      }
      if (page) await ctx.reply(page);
    } catch { return ctx.reply('Pool Venice belum dapat dibaca. Coba lagi nanti.'); }
  });
  for (const [name, restore] of [['nonaktifvenicekey', false], ['restorevenicekey', true]] as const) {
    bot.command(name, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = ctx.message.text.replace(/^\/\w+(?:@\w+)?\s*/, '').trim(), id = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) return ctx.reply(`Format: /${name} ID`);
      try {
        const changed = restore ? await pool.restore(id) : await pool.disable(id);
        return ctx.reply(changed ? `Key ID ${id} ${restore ? 'diaktifkan' : 'dinonaktifkan'}.` : 'ID key tidak ditemukan.');
      } catch { return ctx.reply('Status key belum dapat diubah. Coba lagi nanti.'); }
    });
  }
}
