import type { Telegraf } from 'telegraf';
import { OctopusxKeyPool, parseOctopusxKeys } from './octopusx-key-pool';
import { OctopusxClient } from './octopusx';
import { OctopusxStore } from './octopusx-store';

export function registerOctopusxAdmin(bot: Telegraf<any>, pool: OctopusxKeyPool, store: OctopusxStore,
  requireAdmin: (ctx: any) => Promise<boolean>) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') { await ctx.reply('Kelola pool lewat chat pribadi bot. Jangan kirim key di Telegram.'); return false; }
    return true;
  }
  bot.command('importoctopuskeys', async (ctx: any) => {
    await ctx.deleteMessage().catch(() => {});
    if (!await allowed(ctx)) return;
    if (ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim()) {
      return ctx.reply('Jangan tempel key di Telegram. Simpan di Secrets OCTOPUSX_API_KEY atau array JSON OCTOPUSX_API_KEYS_JSON, lalu /importoctopuskeys tanpa key.');
    }
    try {
      const keys = [
        ...(process.env.OCTOPUSX_API_KEY ? [process.env.OCTOPUSX_API_KEY] : []),
        ...(process.env.OCTOPUSX_API_KEYS_JSON ? parseOctopusxKeys(process.env.OCTOPUSX_API_KEYS_JSON) : []),
      ];
      const added = await pool.addKeys(keys);
      return ctx.reply(`${added} key baru ditambahkan terenkripsi. Duplikat tidak diaktifkan ulang.\n/octopuspool untuk status.`);
    } catch { return ctx.reply('Impor belum berhasil. Periksa Secrets dan database; kredensial tidak ditampilkan.'); }
  });
  bot.command('octopuspool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const stats = await pool.stats(), rows = await pool.list();
      return ctx.reply(`Pool OctopusX · Seedance 2.5\nTotal ${stats.total} · Aktif ${stats.enabled} · Siap ${stats.available}\n` +
        'Satu job aktif per key untuk mencegah perebutan kuota.\n\n' +
        (rows.map(row => `ID ${row.id}: ${row.enabled ? 'aktif' : 'nonaktif'} / ${row.status} / ${row.active_jobs} job`).join('\n') || 'Belum ada key.') +
        '\n\n/importoctopuskeys\n/cekoctopuskey ID\n/nonaktifoctopuskey ID\n/restoreoctopuskey ID\n/octopusjobs\nCek key tidak membuat video atau membuktikan saldo cukup.');
    } catch { return ctx.reply('Pool belum dapat dibaca. Kredensial tidak ditampilkan.'); }
  });
  for (const command of ['cekoctopuskey', 'nonaktifoctopuskey', 'restoreoctopuskey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim() ?? '', id = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) return ctx.reply(`Format: /${command} ID`);
      try {
        if (command === 'cekoctopuskey') {
          await new OctopusxClient(await pool.credential(id)).check();
          return ctx.reply(`Key ID ${id}: autentikasi valid dan Seedance 2.5 terlihat. Saldo tidak tersedia dari endpoint ini; status low_credit tidak direset. Tidak ada generate.`);
        }
        const enabled = command === 'restoreoctopuskey';
        const changed = await pool.setEnabled(id, enabled);
        return ctx.reply(changed ? `Key ID ${id} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan'}. Job diterima/submit ambigu tetap tercatat; tidak dikirim ulang.`
          : 'ID tidak ditemukan.');
      } catch { return ctx.reply('Operasi belum berhasil. Periksa ID, akses key dan enkripsi; kredensial tidak ditampilkan.'); }
    });
  }
  bot.command('octopusjobs', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await store.recent();
      return ctx.reply('Job Seedance reguler terbaru:\n\n' + (rows.map(row =>
        `${row.id}\n${row.stage} · key ${row.key_id ?? '-'} · refund ${row.refunded ? 'ya' : 'tidak'} · terkirim ${row.delivered ? 'ya' : 'tidak'}`
      ).join('\n\n') || 'Belum ada job.') +
        '\n\nSubmit ambigu tidak diulang otomatis. Periksa provider sebelum mengambil tindakan manual.');
    } catch { return ctx.reply('Daftar job belum dapat dibaca.'); }
  });
}
