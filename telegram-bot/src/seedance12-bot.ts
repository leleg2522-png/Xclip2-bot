import { randomUUID } from 'node:crypto';
import { Markup } from 'telegraf';
import { SEEDANCE12, type Seedance12Input, type Seedance12Image } from './seedance12';

export type Seedance12Mode = 's12_ratio' | 's12_images' | 's12_prompt';
export type Seedance12Draft = {
  id: string; files: string[]; bytes: number; rejected?: boolean;
  ratio?: Seedance12Input['ratio'];
};
export function createSeedance12Bot(deps: {
  session(id: number): { mode: string; dbUserId?: number; seedance12Draft?: Seedance12Draft };
  set(id: number, patch: any): void;
  download(fileId: string): Promise<Seedance12Image>;
  run(ctx: any, userId: number, input: Seedance12Input, statusId: number): Promise<void>;
  error(): void;
}) {
  const price = `Rp${SEEDANCE12.price.toLocaleString('id-ID')}`;
  const cancel = [Markup.button.callback('Batal · Menu Utama', 'back_main')];
  const keyboard = (id: string) => Markup.inlineKeyboard([
    [Markup.button.callback('Selesai · Tulis Prompt', `s12_done:${id}`)], cancel,
  ]);
  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_seedance12') {
      const id = randomUUID();
      deps.set(userId, { mode: 's12_ratio', seedance12Draft: { id, files: [], bytes: 0 } });
      return ctx.editMessageText(
        `${SEEDANCE12.label} · 480p\nHarga ${price}/video. Maksimal 10 gambar.\n` +
        'Hasil asli 480p, tanpa upscale. Gagal generate/kirim = saldo kembali.\n\nPilih rasio:',
        Markup.inlineKeyboard([
          ...SEEDANCE12.ratios.map(r => [Markup.button.callback(r, `s12_ratio_${r.replace(':', '')}:${id}`)]),
          cancel,
        ]),
      );
    }
    const [action, token] = data.split(':');
    const session = deps.session(userId), draft = session.seedance12Draft;
    if (!draft || draft.id !== token || !session.mode.startsWith('s12_')) {
      return ctx.reply('Tombol sudah tidak aktif. Gunakan /menu.');
    }
    if (session.mode === 's12_ratio' && action.startsWith('s12_ratio_')) {
      const ratio = ({ '169': '16:9', '916': '9:16' } as const)[action.slice(10) as '169'];
      if (!ratio) return ctx.reply('Pilih rasio dari tombol yang tersedia.');
      deps.set(userId, { mode: 's12_images', seedance12Draft: { ...draft, ratio } });
      return ctx.editMessageText('Kirim 1–10 gambar JPG/PNG/WebP, satu per satu atau album.\n' +
        'Maksimal 19MB per gambar dan 100MB total. Semua gambar dipakai sebagai referensi.\n' +
        'Setelah lengkap, tekan Selesai untuk menulis prompt.', keyboard(draft.id));
    }
    if (action !== 's12_done' || session.mode !== 's12_images') {
      return ctx.reply('Tombol sudah tidak aktif. Ikuti langkah yang sedang berjalan.');
    }
    if (!draft.files.length) return ctx.reply('Kirim minimal satu gambar sebelum lanjut.');
    if (draft.rejected) return ctx.reply('Ada gambar yang melewati batas. Mulai ulang dari /menu agar tidak ada referensi terlewat.');
    deps.set(userId, { mode: 's12_prompt' });
    return ctx.editMessageText(`${draft.files.length} gambar diterima · ${draft.ratio} · 12 detik · 480p.\n` +
      `Kirim prompt 1–20.000 karakter. Mengirim prompt memulai proses seharga ${price}.\n/menu untuk batal.`,
      Markup.inlineKeyboard([cancel]));
  }
  async function message(ctx: any) {
    const userId = ctx.from.id, session = deps.session(userId), draft = session.seedance12Draft;
    if (!draft) return ctx.reply('Draft sudah berakhir. Gunakan /menu.');
    if (session.mode === 's12_images') {
      const photo = ctx.message.photo?.at(-1), document = ctx.message.document;
      const file = photo ?? (document && ['image/jpeg', 'image/png', 'image/webp'].includes(document.mime_type) ? document : undefined);
      if (!file) return ctx.reply('Kirim gambar JPG/PNG/WebP, lalu tekan Selesai.', keyboard(draft.id));
      if (draft.files.includes(file.file_id)) return;
      const bytes = Number(file.file_size ?? 0);
      if (draft.files.length >= SEEDANCE12.maxImages || bytes > SEEDANCE12.maxImageBytes
        || draft.bytes + bytes > SEEDANCE12.maxTotalBytes) {
        deps.set(userId, { seedance12Draft: { ...draft, rejected: true } });
        return ctx.reply('Batas 10 gambar, 19MB per gambar, atau 100MB total terlewati. Mulai ulang dari /menu; saldo belum dipotong.');
      }
      const next = { ...draft, files: [...draft.files, file.file_id], bytes: draft.bytes + bytes };
      deps.set(userId, { seedance12Draft: next }); // Reserve before await: retain all album images.
      return ctx.reply(`${next.files.length}/10 gambar diterima.`, keyboard(draft.id));
    }
    if (session.mode !== 's12_prompt') return ctx.reply('Pilih rasio terlebih dahulu.');
    const prompt = ctx.message.text?.trim();
    if (!prompt || prompt.length > 20000) return ctx.reply('Kirim prompt teks 1–20.000 karakter.');
    if (!session.dbUserId || !draft.ratio) return ctx.reply('Akun atau draft belum siap. Gunakan /menu.');
    deps.set(userId, { mode: 'idle', seedance12Draft: undefined, generationDraft: false, generationDraftKind: undefined });
    const status = await ctx.reply(`${SEEDANCE12.label}: memeriksa ${draft.files.length} gambar...`);
    try {
      const images: Seedance12Image[] = [];
      for (const file of draft.files) images.push(await deps.download(file));
      await deps.run(ctx, session.dbUserId, { prompt, images, ratio: draft.ratio }, status.message_id);
    } catch {
      deps.error();
      await ctx.telegram.editMessageText(ctx.chat.id, status.message_id, undefined,
        'Proses tidak berhasil. Jika saldo sempat dipotong, pengembalian ditangani otomatis. /menu untuk kembali.').catch(() => {});
    }
  }
  return { callback, message };
}
