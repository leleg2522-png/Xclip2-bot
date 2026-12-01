import type { Telegraf } from 'telegraf';
import { VgenvKeyPool, parseVgenvKeys } from './vgenv-key-pool';
import { VgenvClient } from './vgenv';
import { checkVgenvPoolKey } from './vgenv-pooled';

export function registerVgenvAdmin(bot: Telegraf<any>, pool: VgenvKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
  keySource = () => process.env.VGENV_API_KEYS_JSON,
  factory = (key: string) => new VgenvClient(key)) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') {
      await ctx.reply('Kelola pool lewat chat pribadi bot. Jangan kirim key di Telegram.');
      return false;
    }
    return true;
  }
  bot.command('importvgenvkeys', async (ctx: any) => {
    await ctx.deleteMessage().catch(() => {});
    if (!await allowed(ctx)) return;
    if (ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim()) {
      return ctx.reply('Jangan tempel key di Telegram. Simpan array JSON key di Secrets VGENV_API_KEYS_JSON, lalu kirim /importvgenvkeys tanpa key.');
    }
    try {
      const keys = parseVgenvKeys(keySource());
      const added = await pool.addKeys(keys);
      return ctx.reply(`Key ditambahkan: ${added}. Duplikat tidak diaktifkan ulang.\nCek /vgenvpool. Nilai key disimpan terenkripsi dan tidak ditampilkan.`);
    } catch { return ctx.reply('Impor belum berhasil. Periksa Secrets VGENV_API_KEYS_JSON dan koneksi database. Jangan kirim key di chat.'); }
  });
  bot.command('vgenvpool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const stats = await pool.stats(), rows = await pool.list();
      return ctx.reply(`Pool API Vgenv · Xclip\nTotal: ${stats.total} · Aktif: ${stats.enabled} · Siap: ${stats.available} · Job aktif: ${stats.active_jobs ?? 0}\nSatu key mendukung banyak job bersamaan. Batas pengguna tetap 3 generate aktif.\n\n` +
        rows.map(r => `ID ${r.id}: ${r.enabled ? 'aktif' : 'nonaktif'} / ${r.status} / ${r.active_jobs ?? 0} job aktif` +
          (r.credit_micros === null ? '' : ` / CNY ${(Number(r.credit_micros) / 1e6).toFixed(4)}`)).join('\n') +
        '\n\n/importvgenvkeys\n/cekvgenvkey ID\n/nonaktifvgenvkey ID\n/restorevgenvkey ID\n/pulihkanvgenvkey ID\nPemeriksaan tidak membuat video.');
    } catch { return ctx.reply('Pool belum dapat dibaca. Kredensial tidak ditampilkan.'); }
  });
  for (const command of ['cekvgenvkey', 'nonaktifvgenvkey', 'restorevgenvkey', 'pulihkanvgenvkey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim() ?? '';
      const id = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) return ctx.reply(`Format: /${command} ID`);
      try {
        if (command === 'cekvgenvkey') {
          const result = await checkVgenvPoolKey(pool, id, factory);
          return ctx.reply(`Key ID ${id}: mendukung Xclip 30 detik / 768p.\nSaldo CNY ${((result.creditMicros ?? 0) / 1e6).toFixed(4)} · Estimasi CNY ${(result.quoteMicros / 1e6).toFixed(4)}.\nTidak ada generate.`);
        }
        if (command === 'pulihkanvgenvkey') {
          const jobs = await pool.pinnedJobs(id);
          if (!jobs.length) return ctx.reply('Tidak ada job ber-ID yang dapat diperiksa. Submit ambigu tanpa ID tidak dibuka otomatis; periksa jurnal/provider terlebih dahulu.');
          let finished = 0;
          for (const pinned of jobs) {
            try { await factory(pinned.lease.apiKey).poll(pinned.taskId, undefined, 1); }
            catch (error) {
              if (!(error instanceof Error) || error.message !== 'VGENV_GENERATION_FAILED') continue;
            }
            await pool.finish(pinned.lease);
            finished++;
          }
          return ctx.reply(`Key ID ${id}: ${finished} job selesai dilepas; ${jobs.length - finished} job belum terbukti selesai tetap tercatat.\nTidak mengulang generate atau pengiriman pelanggan. Job lain dapat berjalan bersamaan dengan key ini.`);
        }
        const enabled = command === 'restorevgenvkey';
        const changed = await pool.setEnabled(id, enabled);
        return ctx.reply(changed ? `Key ID ${id} ${enabled ? 'diaktifkan' : 'dinonaktifkan'}. Kunci job yang masih aktif tidak dibuka.` : 'ID tidak ditemukan.');
      } catch { return ctx.reply('Operasi belum berhasil: periksa status key, saldo, kemampuan Long Videos atau job aktif. Kredensial tidak ditampilkan.'); }
    });
  }
}
