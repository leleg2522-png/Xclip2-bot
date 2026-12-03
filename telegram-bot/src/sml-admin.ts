import type { Telegraf } from 'telegraf';
import { SmlKeyPool, parseSmlKeys, smlKeyRejection } from './sml-key-pool';
import { SmlSeedance25 } from './sml-seedance25';

export function registerSmlAdmin(bot: Telegraf<any>, pool: SmlKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
  client = (key: string): Pick<SmlSeedance25, 'check'> => new SmlSeedance25(key)) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.reply('Kelola key hanya lewat chat pribadi bot. Jangan kirim key di grup.');
    return false;
  }
  const argument = (ctx: any) => ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';
  bot.command('addsmlkey', async (ctx: any) => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch { return ctx.reply('Pesan berisi key belum dapat dihapus, jadi key tidak disimpan. Hapus pesan itu terlebih dahulu.'); }
    }
    if (!await allowed(ctx)) return;
    if (!raw) return ctx.reply('Format: /addsmlkey diikuti key dalam pesan yang sama. Bisa beberapa key, satu per baris. ' +
      'Hanya chat pribadi admin. Pesan berisi key akan dihapus.');
    try {
      const keys = parseSmlKeys(raw), added = await pool.addKeys(keys);
      return ctx.reply(`${added} key SML disimpan terenkripsi; ${keys.length - added} sudah ada. ` +
        'Langsung dipakai untuk order baru tanpa restart. /smlpool untuk melihat status.');
    } catch { return ctx.reply('Key belum tersimpan. Periksa format/database; kredensial tidak ditampilkan.'); }
  });
  bot.command('smlpool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await pool.list(), ready = await pool.availableCount();
      return ctx.reply(`Pool SML · ${ready} kandidat siap\n\n` + (rows.map(row =>
        `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status} · ` +
        `saldo terakhir ${row.balance === null ? 'belum dicek' : `Rp${Number(row.balance).toLocaleString('id-ID')}`}`
      ).join('\n') || 'Belum ada key.') + '\n\nMaksimal 50 key ditampilkan. Saldo diperiksa lagi sebelum submit.\n' +
        '/addsmlkey\n/ceksml ID\n/nonaktifsmlkey ID\n/restoresmlkey ID');
    } catch { return ctx.reply('Pool SML belum dapat dibaca.'); }
  });
  bot.command('ceksml', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const id = argument(ctx);
    if (!/^[1-9]\d*$/.test(id)) return ctx.reply('Format: /ceksml ID. Jangan kirim nilai key.');
    let hash: string | undefined;
    try {
      const entry = await pool.entry(Number(id)); hash = entry.hash;
      const quote = await client(entry.key).check();
      await pool.mark(hash, 'available', quote.balance, quote.cost);
      return ctx.reply(`ID ${Number(id)} valid · saldo Rp${quote.balance.toLocaleString('id-ID')} · ` +
        `biaya provider Rp${quote.cost.toLocaleString('id-ID')}. Tidak membuat video. ` +
        'Pemeriksaan tidak mengaktifkan key yang dinonaktifkan.');
    } catch (error) {
      const status = smlKeyRejection(error);
      if (hash && status) await pool.mark(hash, status).catch(() => {});
      return ctx.reply('Key/saldo/akses model belum siap. Nilai key tidak ditampilkan.');
    }
  });
  for (const command of ['nonaktifsmlkey', 'restoresmlkey']) bot.command(command, async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const id = argument(ctx);
    if (!/^[1-9]\d*$/.test(id)) return ctx.reply(`Format: /${command} ID`);
    try {
      const enabled = command === 'restoresmlkey';
      const changed = await pool.setEnabled(Number(id), enabled);
      return ctx.reply(changed ? `ID ${Number(id)} ${enabled ? 'diaktifkan' : 'dinonaktifkan untuk order baru'}. ` +
        'Job diterima tetap memakai key awal dan tidak diulang.' : 'ID tidak ditemukan.');
    } catch { return ctx.reply('Status key belum dapat diubah.'); }
  });
}
