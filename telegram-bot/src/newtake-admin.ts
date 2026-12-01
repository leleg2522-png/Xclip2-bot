import type { Telegraf } from 'telegraf';
import type { NewtakeAccountPool } from './newtake-account-pool';
import { parseNewtakeAccounts } from './newtake-session';

export function registerNewtakeAdmin(
  bot: Telegraf<any>, pool: NewtakeAccountPool, requireAdmin: (ctx: any) => Promise<boolean>,
  readAccounts: () => string | undefined = () => process.env.NEWTAKE_ACCOUNTS_JSON,
) {
  let checking = false;
  const allowed = async (ctx: any) => {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type !== 'private') {
      await ctx.reply('Kelola pool Newtake melalui chat pribadi bot.'); return false;
    }
    return true;
  };
  const help = '\n\n/importnewtakeakun — impor dari Secrets\n/ceknewtakepool — cek semua sesi dan power' +
    '\n/ceknewtakeakun ID\n/nonaktifnewtakeakun ID\n/restorenewtakeakun ID' +
    '\n\nJangan kirim refresh token atau webid lewat Telegram. Simpan pasangan akun di NEWTAKE_ACCOUNTS_JSON melalui Secrets. ' +
    'Status challenge berarti verifikasi perangkat perlu diperbarui; gunakan fpRequestId yang sah dari browser akun sendiri. ' +
    'Flash 30 detik memakai maksimal dua slot per akun; model lama tetap memakai jalur masing-masing.\n/newtakejobs — status job Flash 30 detik.';
  async function pages(ctx: any, text: string) {
    let page = '';
    for (const line of text.split('\n')) {
      if ((page + line).length > 3300) { await ctx.reply(page); page = ''; }
      page += `${line}\n`;
    }
    if (page) await ctx.reply(page);
  }
  bot.command('newtakepool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const stats = await pool.stats(), rows = await pool.list();
      await pages(ctx, `Pool akun Newtake\nTotal: ${stats.total}\nAktif: ${stats.enabled}\nSesi siap: ${stats.ready}` +
        `\nSedang dipakai: ${stats.busy}\nTotal power terpantau akun siap: ${stats.power}` +
        '\n\n' + (rows.length ? rows.map(r =>
          `ID ${r.id}${r.label ? ` (${r.label})` : ''}: ${r.enabled ? r.status : 'disabled'}` +
          ` • ${r.usable_power ?? '?'} power • slot ${r.slots_in_use ?? 0}/2${r.pinned ? ' • submit/job terkunci' : r.busy ? ' • dicadangkan' : ''}`,
        ).join('\n') : 'Pool masih kosong.') + help);
    } catch { await ctx.reply('Pool Newtake belum dapat dibaca. Periksa database dan konfigurasi bot.'); }
  });
  bot.command('importnewtakeakun', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const args = ctx.message.text.replace(/^\/importnewtakeakun(?:@\w+)?/i, '').trim();
    if (args) {
      await ctx.deleteMessage().catch(() => {});
      return ctx.reply('Jangan kirim kredensial lewat Telegram. Perintah ini hanya membaca NEWTAKE_ACCOUNTS_JSON dari Secrets.');
    }
    try {
      const result = await pool.addAccounts(parseNewtakeAccounts(readAccounts()));
      await ctx.reply(`Akun ditambahkan: ${result.added}\nDuplikat dilewati: ${result.duplicate}` +
        '\nKredensial disimpan terenkripsi. Jalankan /ceknewtakepool untuk memperbarui sesi dan membaca power.');
    } catch {
      await ctx.reply('Impor belum berhasil. Periksa NEWTAKE_ACCOUNTS_JSON, SESSION_SECRET, dan database. fpRequestId disimpan bersama akun jika tersedia. Nilai kredensial tidak ditampilkan.');
    }
  });
  bot.command('ceknewtakepool', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    if (checking) return ctx.reply('Pemeriksaan pool masih berjalan.');
    checking = true;
    try {
      await ctx.reply('Memeriksa sesi dan power akun aktif. Tidak ada generate berbayar.');
      const r = await pool.checkAll();
      await ctx.reply(`Pemeriksaan selesai.\nBerhasil: ${r.checked}\nGagal/perlu pemeriksaan: ${r.failed}\nLihat /newtakepool.`);
    } catch { await ctx.reply('Pemeriksaan belum selesai. Coba lagi nanti; tidak ada generate yang dijalankan.'); }
    finally { checking = false; }
  });
  for (const command of ['ceknewtakeakun', 'nonaktifnewtakeakun', 'restorenewtakeakun']) {
    bot.command(command, async (ctx: any) => {
      if (!await allowed(ctx)) return;
      const raw = ctx.message.text.replace(/^\/\w+(?:@\w+)?\s*/, '').trim();
      const id = Number(raw);
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) {
        // Delete accidental credential arguments rather than echoing them.
        if (raw) await ctx.deleteMessage().catch(() => {});
        return ctx.reply(`Format: /${command} ID`);
      }
      try {
        if (command === 'ceknewtakeakun') {
          const r = await pool.check(id);
          return ctx.reply(`Akun ID ${id}: ${r.status}\nPower: ${r.power}`);
        }
        const enabled = command === 'restorenewtakeakun';
        const found = await pool.setEnabled(id, enabled);
        return ctx.reply(found
          ? `Akun ID ${id} ${enabled ? 'diaktifkan. Periksa sesi dengan /ceknewtakeakun ' + id : 'dinonaktifkan. Job yang sudah diterima tetap memakai akun yang sama.'}`
          : 'ID akun tidak ditemukan.');
      } catch {
        return ctx.reply('Akun belum dapat diproses: sedang dipakai, sesi perlu diperbarui, atau layanan tidak tersedia. Lihat /newtakepool.');
      }
    });
  }
}
