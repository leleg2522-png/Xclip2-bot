import type { Telegraf } from 'telegraf';
import { decodePicsartTokenFile, parsePicsartTokens, PICSART_IMPORT_MAX_BYTES,
  PICSART_IMPORT_MAX_LINES, type PicsartTokenEntry } from './picsart-token-import';

const COMMAND = /^\/(?:addpicsartkey|importpicsart)(?:@[A-Za-z0-9_]+)?(?:\s|$)/i;
const HELP = 'Tambah akun Picsart, satu token per baris:\n/addpicsartkey TOKEN [label opsional]\n' +
  'Baris berikutnya boleh berisi token lain.\n\nUntuk file: kirim TXT UTF-8 dengan caption /importpicsart.\n' +
  `Maksimal ${PICSART_IMPORT_MAX_LINES} baris dan 256 KB. Khusus admin di chat pribadi.\n` +
  'Token duplikat dilewati. Pesan/file sumber dihapus sebelum impor; token tidak ditampilkan kembali.';

export function registerPicsartTokenAdmin(bot: Telegraf<any>, deps: {
  requireAdmin(ctx: any): Promise<boolean>;
  add(entry: PicsartTokenEntry): Promise<{ id: number; added: boolean }>;
  categorize(id: number): Promise<{ credits: number; pool?: string }>;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  send?(ctx: any, text: string): Promise<any>;
  schedule?(work: () => Promise<void>): void;
}) {
  let busy = false;
  const send = deps.send ?? ((ctx: any, text: string) => ctx.reply(text));
  async function allowed(ctx: any) {
    if (!await deps.requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.deleteMessage().catch(() => {});
    await send(ctx, 'Kelola token Picsart hanya melalui chat pribadi bot. Jangan kirim token di grup.');
    return false;
  }
  async function start(ctx: any, read: () => Promise<string>) {
    if (!await allowed(ctx)) return;
    try { await ctx.deleteMessage(); }
    catch { return send(ctx, 'Impor dibatalkan karena pesan/file token tidak bisa dihapus. Belum ada token yang diproses.'); }
    if (busy) return send(ctx, 'Impor Picsart lain masih diproses. Tunggu ringkasannya, lalu kirim ulang sumber milikmu.');
    busy = true;
    let handedOff = false;
    try {
      const parsed = parsePicsartTokens(await read());
      if (!parsed.total) return await send(ctx, 'File/daftar token kosong. ' + HELP);
      if (!parsed.entries.length) return await send(ctx, `Tidak ada token valid. Baris tidak valid: ${parsed.invalid}. Gunakan token berawalan rt:.`);
      await send(ctx, `Impor Picsart dimulai: ${parsed.total} baris. Pesan/file sumber sudah dihapus.\n` +
        'Tunggu ringkasan. Jika bot restart sebelum selesai, kirim ulang sumber yang sama; token impor yang sama dilewati.');
      const work = async () => {
        let added = 0, duplicate = parsed.duplicates, unconfirmed = 0, verified = 0, verificationFailed = 0;
        const ids: number[] = [];
        const creditBalances: { id: number; credits: number; pool?: string }[] = [];
        try {
          for (const entry of parsed.entries) {
            try {
              const result = await deps.add(entry);
              if (result.added) { added++; ids.push(result.id); } else duplicate++;
            } catch { unconfirmed++; }
          }
          // Refresh only newly inserted accounts, never duplicate/existing pool accounts.
          // Two workers bound upstream load while the Telegram handler returns promptly.
          let next = 0;
          await Promise.all([0, 1].map(async () => {
            while (next < ids.length) {
              const id = ids[next++];
              try {
                const account = await deps.categorize(id);
                verified++;
                if (Number.isFinite(account?.credits) && account.credits >= 0) {
                  creditBalances.push({ id, credits: account.credits, pool: account.pool });
                }
              } catch { verificationFailed++; }
            }
          }));
          const creditSummary = creditBalances.length
            ? `\nKredit saat dicek untuk akun baru:\n${creditBalances
              .sort((a, b) => a.id - b.id)
              .map(account => `#${account.id}: ${account.credits.toLocaleString('id-ID')} kredit` +
                `${account.pool ? ` (${account.pool})` : ''}`)
              .join('\n')}\nTotal terverifikasi: ${creditBalances
                .reduce((total, account) => total + account.credits, 0).toLocaleString('id-ID')} kredit`
            : '';
          await send(ctx, `Impor Picsart selesai.\nDitambahkan: ${added}\nDuplikat dilewati: ${duplicate}\n` +
            `Baris tidak valid: ${parsed.invalid}\nPenyimpanan belum terkonfirmasi: ${unconfirmed}\n` +
            `Verifikasi berhasil: ${verified}\nVerifikasi gagal: ${verificationFailed}\n` +
            `${creditSummary}\n\n` +
            'Verifikasi gagal tidak otomatis menghapus akun. Cek status di /picsartpool.' +
            (unconfirmed ? '\nSebagian penyimpanan belum pasti. Kirim ulang sumber yang sama untuk rekonsiliasi tanpa menggandakan token impor.' : ''));
        } catch {
          await send(ctx, 'Ringkasan impor belum dapat dikirim lengkap. Cek /picsartpool sebelum mengirim ulang sumber yang sama.').catch(() => {});
        } finally { busy = false; }
      };
      // Avoid Telegraf's update timeout for large batches; never repeat the import automatically.
      const schedule = deps.schedule ?? ((run: () => Promise<void>) => { void run().catch(() => {}); });
      schedule(work);
      handedOff = true;
    } catch {
      return await send(ctx, `Impor dibatalkan sebelum penyimpanan. Gunakan TXT UTF-8, maksimal ${PICSART_IMPORT_MAX_LINES} baris/256 KB.\n` +
        'Periksa format, ukuran, atau unduhan file, lalu kirim ulang. Detail token tidak ditampilkan.');
    } finally { if (!handedOff) busy = false; }
  }
  for (const name of ['addpicsartkey', 'importpicsart']) {
    bot.command(name, async (ctx: any) => {
      const text = ctx.message.text as string;
      const raw = text.replace(COMMAND, '').trim();
      if (!raw) { if (await allowed(ctx)) return send(ctx, HELP); return; }
      return start(ctx, async () => raw);
    });
  }
  bot.on('document', async (ctx: any, next: () => Promise<any>) => {
    const caption = ctx.message.caption as string | undefined;
    if (!caption || !COMMAND.test(caption)) return next();
    const doc = ctx.message.document;
    return start(ctx, async () => {
      if (caption.replace(COMMAND, '').trim() || !/\.txt$/i.test(doc.file_name ?? '')
        || (doc.file_size !== undefined && (!Number.isSafeInteger(doc.file_size)
          || doc.file_size <= 0 || doc.file_size > PICSART_IMPORT_MAX_BYTES))) throw Error('PICSART_IMPORT_FILE_INVALID');
      return decodePicsartTokenFile(await deps.download(doc.file_id, PICSART_IMPORT_MAX_BYTES));
    });
  });
}
