import { Markup, type Telegraf } from 'telegraf';
import type { NewtakeMcpOAuth } from './newtake-mcp-oauth';
import type { McpInspection } from './newtake-mcp-client';

export function registerNewtakeMcpAdmin(
  bot: Telegraf<any>, oauth: NewtakeMcpOAuth, requireAdmin: (ctx: any) => Promise<boolean>,
) {
  const checking = new Set<string>();
  async function allowed(ctx: any) {
    if (ctx.chat?.type !== 'private' || !ctx.from?.id) return false;
    return requireAdmin(ctx);
  }
  const footer = '\n\n/newtakemcp — status dan hubungkan akun\n/ceknewtakemcp — periksa tanpa generate' +
    '\n/putusnewtakemcp — putuskan koneksi OAuth lokal\n\nTidak mengubah pool browser, model aktif, atau saldo pelanggan.';
  bot.command('newtakemcp', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const owner = String(ctx.from.id), status = await oauth.store.status(owner);
      const names: Record<string, string> = { connected: 'Terhubung', authorizing: 'Menunggu otorisasi',
        reconnect: 'Perlu login ulang', disconnected: 'Terputus' };
      const link = await oauth.createLink(owner);
      return ctx.reply(`Newtake MCP · pemeriksaan saja\nStatus: ${names[status?.status] ?? 'Belum terhubung'}` +
        (status?.report?.checkedAt ? `\nPemeriksaan terakhir: ${status.report.checkedAt}` +
          `\nDoctor: ${status.report.doctor ? 'berhasil' : 'belum terverifikasi'}` +
          `\nModel teridentifikasi: ${Array.isArray(status.report.models) ? status.report.models.length : 0}` : '') +
        '\n\nGunakan tombol di bawah untuk mengizinkan akses akun melalui Newtake. Tautan berlaku 10 menit; jangan dibagikan.' +
        '\nTautan baru tidak memutus koneksi lama sampai proses login baru dimulai.' + footer, {
        ...Markup.inlineKeyboard([[Markup.button.url('Hubungkan Newtake', link)]]),
        link_preview_options: { is_disabled: true },
      });
    } catch {
      return ctx.reply('Koneksi MCP belum siap. Pastikan SESSION_SECRET, database, dan PUBLIC_BASE_URL HTTPS layanan bot sudah dikonfigurasi.' +
        '\nTidak ada generate atau pemotongan saldo.');
    }
  });
  bot.command('ceknewtakemcp', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    const owner = String(ctx.from.id);
    if (checking.has(owner)) return ctx.reply('Pemeriksaan MCP masih berjalan.');
    checking.add(owner);
    try {
      await ctx.reply('Memeriksa OAuth, kesiapan MCP, dan kontrak model. Tidak ada generate, upload, atau perubahan canvas.');
      const r: McpInspection = await oauth.inspect(owner);
      return ctx.reply(`Pemeriksaan MCP selesai.\nTool doctor: ${r.doctor ? 'berhasil dipanggil' : 'tidak tersedia'}` +
        `\nPencarian model: ${r.modelSearch ? 'berhasil' : 'kontrak perlu diperiksa'}` +
        `\nKontrak model: ${r.modelContract ? 'berhasil dibaca' : 'belum terverifikasi'}` +
        '\n\n' + (r.models.length ? r.models.map(m =>
          `${m.name}\nID: ${m.id}\nParameter referensi: ${m.referenceContract ? 'tercantum pada kontrak' : 'belum terverifikasi'}`).join('\n\n')
          : 'Model Seedance belum dapat diidentifikasi dari respons akun ini.') +
        '\n\nEksekusi video otomatis/foto referensi: belum dibuktikan.' +
        (Object.keys(r.admissionFlags).length ? '\nAdmission dari doctor: ' + JSON.stringify(r.admissionFlags) : '') +
        (r.contractReviewRequired ? '\nSebagian kontrak tool perlu ditinjau sebelum integrasi lebih lanjut.' : '') + footer,
      { link_preview_options: { is_disabled: true } });
    } catch (error) {
      const code = (error as Error).message;
      const message = code === 'MCP_AUTH_REQUIRED' ? 'Akun belum terhubung atau perlu login ulang lewat /newtakemcp.'
        : code === 'MCP_REFRESH_BUSY' ? 'Pembaruan sesi sedang berjalan. Coba pemeriksaan lagi sebentar.'
        : code === 'MCP_PERMISSION_DENIED' ? 'Izin OAuth akun belum mencukupi untuk pemeriksaan. Tidak ada izin tulis yang diminta otomatis.'
        : code === 'MCP_TOOL_CONTRACT_UNSUPPORTED' ? 'Kontrak tool server berbeda dari kontrak pemeriksaan yang didukung. Perlu ditinjau tanpa menjalankan generate.'
        : 'Pemeriksaan belum berhasil. Periksa koneksi atau hubungkan ulang lewat /newtakemcp.';
      return ctx.reply(`${message}\nTidak ada generate berbayar atau pemotongan saldo.`);
    } finally { checking.delete(owner); }
  });
  bot.command('putusnewtakemcp', async (ctx: any) => {
    if (!await allowed(ctx)) return;
    try {
      const status = await oauth.store.status(String(ctx.from.id));
      if (!status || status.status === 'disconnected') return ctx.reply('Belum ada koneksi MCP aktif.');
      return ctx.reply('Putuskan koneksi MCP ini? Token OAuth lokal akan dihapus. Pool browser dan model aktif tetap tidak berubah.',
        Markup.inlineKeyboard([[Markup.button.callback('Putuskan koneksi MCP', `ntmcp_disconnect:${status.attempt}`)]]));
    } catch { return ctx.reply('Status koneksi belum dapat dibaca.'); }
  });
  bot.action(/^ntmcp_disconnect:([a-f0-9-]{36})$/, async (ctx: any) => {
    await ctx.answerCbQuery().catch(() => {});
    if (!await allowed(ctx)) return;
    try {
      const found = await oauth.store.disconnect(String(ctx.from.id), ctx.match[1]);
      return ctx.editMessageText(found ? 'Koneksi MCP lokal diputus. Untuk mencabut izin OAuth di sisi Newtake, gunakan pengaturan akun Newtake.'
        : 'Tombol ini sudah tidak aktif. Gunakan /putusnewtakemcp untuk koneksi saat ini.');
    } catch { return ctx.reply('Koneksi belum dapat diputus. Coba lagi nanti.'); }
  });
}
