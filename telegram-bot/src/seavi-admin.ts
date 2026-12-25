import type { Telegraf } from 'telegraf';
import { SeaviClient, SeaviError } from './seavi-client';
import { SeaviKeyPool, parseSeaviKeys } from './seavi-key-pool';

export function registerSeaviAdmin(
  bot: Telegraf<any>,
  pool: SeaviKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
  clientFor = (key: string) => new SeaviClient(key),
) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.reply('Kelola key hanya lewat chat pribadi bot. Jangan kirim key di grup.');
    return false;
  }
  const argument = (ctx: any) =>
    ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';

  bot.command('addseavikey', async (ctx: any) => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch {
        return ctx.reply('Pesan berisi key belum dapat dihapus, jadi key tidak disimpan. Hapus pesan itu terlebih dahulu.');
      }
    }
    if (!await allowed(ctx)) return;
    if (!raw) {
      return ctx.reply('Format: /addseavikey diikuti key dalam pesan yang sama. Bisa beberapa key, satu per baris. ' +
        'Kirim hanya di chat pribadi admin; pesan berisi key akan dihapus.');
    }
    try {
      const keys = parseSeaviKeys(raw);
      const added = await pool.addKeys(keys);
      return ctx.reply(`${added} key disimpan terenkripsi; ${keys.length - added} sudah ada. ` +
        'Key langsung dipakai untuk order baru tanpa restart. Gunakan /seavipool untuk melihat status.');
    } catch {
      return ctx.reply('Key belum tersimpan. Periksa format/database; nilai key tidak ditampilkan.');
    }
  });

  bot.command('seavipool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const [ready, rows] = await Promise.all([pool.availableCount(), pool.list()]);
      const lines = rows.map(row =>
        `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status} · ` +
        `dipakai terakhir ${row.last_used_at ? new Date(row.last_used_at).toISOString() : 'belum pernah'}`,
      );
      return ctx.reply(`Pool key · ${ready} siap\n\n${lines.join('\n') || 'Belum ada key.'}\n\n` +
        'Maksimal 50 key ditampilkan. /addseavikey · /checkseavikey ID · ' +
        '/offseavikey ID · /onseavikey ID');
    } catch {
      return ctx.reply('Pool key belum dapat dibaca; nilai key tidak ditampilkan.');
    }
  });

  bot.command('checkseavikey', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const raw = argument(ctx);
    if (!/^[1-9]\d*$/.test(raw)) return ctx.reply('Format: /checkseavikey ID');
    let hash: string | undefined;
    try {
      const credential = await pool.entry(Number(raw));
      hash = credential.hash;
      const quote = await clientFor(credential.key).checkModel('mc26pro_server25');
      await pool.mark(hash, 'available');
      const cost = quote.tokenCost === undefined ? 'tidak tercantum di respons akun'
        : `${quote.tokenCost} token per video`;
      const balance = quote.balance === undefined ? 'tidak tersedia'
        : `${quote.balance} token`;
      return ctx.reply(`ID ${Number(raw)} valid · saldo akun ${balance} · biaya model ${cost}. ` +
        'Pemeriksaan ini hanya memakai GET; tidak membuat video.');
    } catch (error) {
      if (hash && error instanceof SeaviError && (error.httpStatus === 401 || error.httpStatus === 403)) {
        await pool.mark(hash, 'invalid').catch(() => {});
      }
      return ctx.reply('Key/model belum dapat diverifikasi. Tidak ada video yang dibuat; nilai key tidak ditampilkan.');
    }
  });

  for (const command of ['offseavikey', 'onseavikey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = argument(ctx);
      if (!/^[1-9]\d*$/.test(raw)) return ctx.reply(`Format: /${command} ID`);
      try {
        const enabled = command === 'onseavikey';
        const changed = await pool.setEnabled(Number(raw), enabled);
        return ctx.reply(changed
          ? `Key ID ${Number(raw)} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan untuk order baru'}.`
          : 'ID key tidak ditemukan.');
      } catch {
        return ctx.reply('Status key belum dapat diubah; nilai key tidak ditampilkan.');
      }
    });
  }
}
