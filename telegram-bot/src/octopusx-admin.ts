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
  bot.command('cekoctopus', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      await new OctopusxClient(store.credential()).check();
      return ctx.reply('OctopusX API langsung: autentikasi valid dan Seedance 2.5 tersedia.\n' +
        'Key diambil dari OCTOPUSX_API_KEY, tidak disimpan di database. Cek ini tidak membuat video atau membuktikan saldo cukup.');
    } catch { return ctx.reply('API belum dapat diverifikasi. Periksa OCTOPUSX_API_KEY di Railway; kredensial tidak ditampilkan.'); }
  });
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
