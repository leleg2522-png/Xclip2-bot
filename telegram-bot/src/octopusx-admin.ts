import type { Telegraf } from 'telegraf';
import { OctopusxClient } from './octopusx';
import { OctopusxStore } from './octopusx-store';
import { parseOctopusxKeys } from './octopusx-key-pool';

export function registerOctopusxAdmin(bot: Telegraf<any>, store: OctopusxStore,
  requireAdmin: (ctx: any) => Promise<boolean>) {
  async function allowed(ctx: any) {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') { await ctx.reply('Kelola key hanya lewat chat pribadi bot. Jangan kirim key di grup.'); return false; }
    return true;
  }
  bot.command('addoctopuskey', async (ctx: any) => {
    const raw = ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';
    // Delete potential credentials even when the sender/group is not allowed.
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch { return ctx.reply('Pesan belum bisa dihapus, jadi key tidak disimpan. Hapus pesan tersebut dan gunakan chat pribadi bot.'); }
    }
    if (!await allowed(ctx)) return;
    if (!raw) return ctx.reply('Kirim /addoctopuskey diikuti API key dalam pesan yang sama. Untuk beberapa key, satu key per baris.\n' +
      'Pesan berisi key akan dihapus sebelum penyimpanan. Hanya gunakan chat pribadi bot.');
    try {
      const keys = parseOctopusxKeys(raw);
      if (!keys.length) throw Error('OCTOPUSX_KEYS_REQUIRED');
      const added = await store.keys.addKeys(keys);
      return ctx.reply(`${added} key disimpan terenkripsi di database; ${keys.length - added} sudah tersimpan.\n` +
        'Langsung dapat dipakai tanpa restart. Gunakan /octopuspool untuk melihat ID dan status.');
    } catch { return ctx.reply('Key belum berhasil disimpan. Periksa format dan database. Nilai key tidak ditampilkan.'); }
  });
  bot.command('octopuspool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const rows = await store.keys.list(), available = await store.keys.availableCount(), stats = await store.keys.stats();
      return ctx.reply(`Pool OctopusX di database: ${stats.stored} key tersimpan · ${available} belum terpakai\n` +
        'Satu key untuk satu video berhasil. Key yang sedang dipakai tidak dipakai order lain.\n\n' +
        rows.map(row => `ID ${row.id} · ${row.enabled ? 'aktif' : 'nonaktif'} · ${row.consumed_at ? 'habis dipakai' : row.has_key ? row.status : 'belum diimpor'} · ${row.active_jobs} job`).join('\n') +
        '\n\nMenampilkan maksimal 50 key. Tambah lewat /addoctopuskey di chat pribadi; langsung aktif tanpa restart.\n' +
        '/cekoctopus ID\n/nonaktifoctopuskey ID\n/restoreoctopuskey ID');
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
        'Key diambil dari database terenkripsi. Cek ini tidak membuat video, membuktikan saldo cukup, atau mereset status low_credit.');
    } catch { return ctx.reply('API belum dapat diverifikasi. Periksa ID dan key di pool; kredensial tidak ditampilkan.'); }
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
          : 'Key tidak ditemukan atau sudah habis dipakai. Key yang sudah menghasilkan video tidak bisa diaktifkan lagi.');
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
