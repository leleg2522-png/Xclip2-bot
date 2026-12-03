import type { Telegraf } from 'telegraf';
import { OctopusxClient } from './octopusx';
import { OctopusxStore } from './octopusx-store';

export function registerOctopusxAdmin(bot: Telegraf<any>, store: OctopusxStore,
  requireAdmin: (ctx: any) => Promise<boolean>) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') { await ctx.reply('Gunakan chat pribadi bot. Jangan kirim key di Telegram.'); return false; }
    return true;
  }
  bot.command('octopuspool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      await store.keys.sync();
      const rows = await store.keys.list(), available = await store.keys.availableCount();
      return ctx.reply(`Pool OctopusX: ${rows.length} key · ${available} siap\n\n` +
        rows.map(row => `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.status} · ${row.active_jobs} job`).join('\n') +
        '\n\nTambah key di OCTOPUSX_API_KEY, satu key per baris, lalu restart Railway. Tidak perlu secret enkripsi baru.\n' +
        '/cekoctopus ID\n/nonaktifoctopuskey ID\n/restoreoctopuskey ID\nJangan kirim key di Telegram.');
    } catch { return ctx.reply('Pool belum dapat dibaca. Periksa konfigurasi key dan database; key tidak ditampilkan.'); }
  });
  bot.command('cekoctopus', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const raw = ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim();
      if (raw && !/^[1-9]\d*$/.test(raw)) return ctx.reply('Format: /cekoctopus ID. Jangan kirim key.');
      const id = raw ? Number(raw) : Number((await store.keys.list())[0]?.id);
      const entry = await store.keys.entry(id);
      await new OctopusxClient(entry.key).check();
      return ctx.reply(`Key ID ${id}: autentikasi valid dan Seedance 2.5 tersedia.\n` +
        'Key tetap di Secrets. Cek ini tidak membuat video, membuktikan saldo cukup, atau mereset status low_credit.');
    } catch { return ctx.reply('API belum dapat diverifikasi. Periksa OCTOPUSX_API_KEY di Railway; kredensial tidak ditampilkan.'); }
  });
  for (const command of ['nonaktifoctopuskey', 'restoreoctopuskey']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = ctx.message?.text?.replace(/^\/\w+(?:@\w+)?\s*/, '').trim() ?? '';
      if (!/^[1-9]\d*$/.test(raw)) return ctx.reply(`Format: /${command} ID`);
      try {
        const enabled = command === 'restoreoctopuskey';
        const changed = await store.keys.setEnabled(Number(raw), enabled);
        return ctx.reply(changed ? `Key ID ${Number(raw)} ${enabled ? 'diaktifkan kembali' : 'dinonaktifkan untuk order baru'}. Job diterima tidak pernah disubmit ulang.`
          : 'ID key tidak ditemukan dalam konfigurasi aktif.');
      } catch { return ctx.reply('Status key belum dapat diubah; key tidak ditampilkan.'); }
    });
  }
  bot.command('octopusjobs', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await store.recent();
      return ctx.reply('Job Seedance reguler terbaru:\n\n' + (rows.map(row =>
        `${row.id}\n${row.stage} · refund ${row.refunded ? 'ya' : 'tidak'} · terkirim ${row.delivered ? 'ya' : 'tidak'}`
      ).join('\n\n') || 'Belum ada job.') +
        '\n\nSubmit ambigu tidak diulang otomatis. Periksa provider sebelum mengambil tindakan manual.');
    } catch { return ctx.reply('Daftar job belum dapat dibaca.'); }
  });
}
