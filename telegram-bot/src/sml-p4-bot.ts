import { randomUUID } from 'node:crypto';
import { Markup } from 'telegraf';
import { SML_P4, SML_P4_RATIOS, type SmlRatio } from './sml-seedance25';
import { decodeSeedance25Txt, validateSeedance25Prompt, validateSeedance25TxtDocument } from './seedance25-prompt';

export type SmlP4Mode = 's25p4_ratio' | 's25p4_images' | 's25p4_prompt';
export type SmlP4Image = { fileId: string; size: number; order: number };
export type SmlP4Draft = { id: string; ratio?: SmlRatio; refs: SmlP4Image[]; pending: SmlP4Image[] };
export type SmlP4Job = { userId: number; dbUserId: number; chatId: number; statusMsgId: number;
  ratio: SmlRatio; prompt: string; refs: SmlP4Image[] };
const keyboard = (id: string) => Markup.inlineKeyboard([
  [Markup.button.callback('Selesai upload / Tanpa gambar · Lanjut', `s25p4_done:${id}`)],
  [Markup.button.callback('Batal · Menu Utama', 'back_main')],
]);
export function createSmlP4Bot(d: {
  getSession(id: number): { mode: string; dbUserId?: number; smlP4Draft?: SmlP4Draft };
  setSession(id: number, patch: { mode: SmlP4Mode | 'idle'; smlP4Draft?: SmlP4Draft;
    generationDraft?: boolean; generationDraftKind?: any }): void;
  available(): boolean | Promise<boolean>;
  download(id: string, max: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: SmlP4Job): Promise<void>;
  failed(): void;
}) {
  function active(user: number, id: string, mode: SmlP4Mode) {
    const s = d.getSession(user);
    return s.mode === mode && s.smlP4Draft?.id === id ? s.smlP4Draft : undefined;
  }
  async function callback(ctx: any, data: string) {
    const user = ctx.from.id;
    if (data === 'mode_seedance25_p4') {
      if (!await d.available()) {
        d.setSession(user, { mode: 'idle', smlP4Draft: undefined, generationDraft: false, generationDraftKind: undefined });
        return ctx.reply(`${SML_P4.label} belum tersedia. Saldo belum dipotong.`);
      }
      const draft: SmlP4Draft = { id: randomUUID(), refs: [], pending: [] };
      d.setSession(user, { mode: 's25p4_ratio', smlP4Draft: draft });
      return ctx.editMessageText(`${SML_P4.label} · 30 detik · 720p\nHarga Rp18.000 per video.\n` +
        'Teks ke video atau 1–30 gambar + prompt teks/TXT.\n\nPilih rasio:',
      Markup.inlineKeyboard([
        ...SML_P4_RATIOS.map(r => [Markup.button.callback(r, `s25p4_ratio_${r.replace(':', '')}:${draft.id}`)]),
        [Markup.button.callback('Batal · Menu Utama', 'back_main')],
      ]));
    }
    const [action, id] = data.split(':');
    const draft = d.getSession(user).smlP4Draft;
    if (!draft || draft.id !== id) return ctx.reply('Tombol sudah tidak aktif. Mulai lagi dari /menu.');
    if (action.startsWith('s25p4_ratio_')) {
      const ratio = SML_P4_RATIOS.find(r => r.replace(':', '') === action.slice('s25p4_ratio_'.length));
      if (!ratio || !active(user, id, 's25p4_ratio')) return ctx.reply('Pilihan rasio sudah tidak aktif.');
      d.setSession(user, { mode: 's25p4_images', smlP4Draft: { ...draft, ratio } });
      return ctx.editMessageText(`${SML_P4.label} · 30 detik · 720p · ${ratio}\n\n` +
        'Kirim maksimal 30 gambar JPG/PNG sebagai referensi. Bisa kirim album.\n' +
        'Maksimal 19 MB per gambar dan 100 MB total. Video/audio tidak diterima di paket ini.\n' +
        'Tekan Selesai untuk lanjut, atau Tanpa gambar untuk teks ke video.\n/menu untuk batal.', keyboard(id));
    }
    if (action === 's25p4_done' && active(user, id, 's25p4_images')) {
      if (draft.pending.length) return ctx.reply('Gambar masih diperiksa. Tunggu sebentar.');
      d.setSession(user, { mode: 's25p4_prompt', smlP4Draft: draft });
      return ctx.editMessageText(`${draft.refs.length} gambar diterima.\nKirim prompt teks atau file .txt UTF-8, ` +
        '3–14.000 karakter. Harga Rp18.000 · 30 detik · 720p.');
    }
    return ctx.reply('Pilihan sudah tidak aktif. Ikuti langkah yang sedang berjalan.');
  }
  async function image(ctx: any, file: any, draft: SmlP4Draft) {
    const user = ctx.from.id, id = String(file.file_id ?? '');
    if (!id) return;
    if (draft.refs.some(r => r.fileId === id) || draft.pending.some(r => r.fileId === id)) return;
    if (draft.refs.length + draft.pending.length >= SML_P4.maxImages) return ctx.reply('Maksimal 30 gambar.');
    const size = Number(file.file_size ?? 0);
    if (!Number.isFinite(size) || size < 0 || size > SML_P4.maxBytes) return ctx.reply('Maksimal 19 MB per gambar.');
    const pending = { fileId: id, size, order: Number(ctx.message.message_id) };
    d.setSession(user, { mode: 's25p4_images', smlP4Draft: { ...draft, pending: [...draft.pending, pending] } });
    try {
      const bytes = await d.download(id, SML_P4.maxBytes);
      if (!bytes.length || bytes.length > SML_P4.maxBytes) throw Error();
      await d.inspect(bytes);
      const current = active(user, draft.id, 's25p4_images');
      if (!current) return;
      const used = current.refs.reduce((n, r) => n + r.size, 0)
        + current.pending.filter(r => r.fileId !== id).reduce((n, r) => n + r.size, 0);
      if (used + bytes.length > SML_P4.maxTotalBytes) throw Error();
      const refs = [...current.refs, { ...pending, size: bytes.length }].sort((a, b) => a.order - b.order);
      d.setSession(user, { mode: 's25p4_images', smlP4Draft: {
        ...current, refs, pending: current.pending.filter(r => r.fileId !== id),
      } });
      return ctx.reply(`${refs.length}/30 gambar diterima. Kirim gambar lain atau lanjut ke prompt.`, keyboard(draft.id));
    } catch {
      const current = active(user, draft.id, 's25p4_images');
      if (current) {
        d.setSession(user, { mode: 's25p4_images', smlP4Draft: {
          ...current, pending: current.pending.filter(r => r.fileId !== id),
        } });
        return ctx.reply('Gambar tidak valid atau melebihi batas. Gunakan JPG/PNG maksimal 19 MB; total maksimal 100 MB.');
      }
    }
  }
  async function message(ctx: any) {
    const user = ctx.from.id, state = d.getSession(user), draft = state.smlP4Draft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    if (state.mode === 's25p4_prompt') {
      let text: string;
      try {
        if (typeof ctx.message.text === 'string') text = validateSeedance25Prompt(ctx.message.text, SML_P4.maxPrompt);
        else {
          const doc = ctx.message.document;
          validateSeedance25TxtDocument(doc ?? {}, SML_P4.maxPrompt);
          text = decodeSeedance25Txt(await d.download(doc.file_id, SML_P4.maxPrompt * 4 + 3), SML_P4.maxPrompt);
        }
        if (text.length < 3) throw Error();
      } catch { return ctx.reply('Kirim prompt teks atau TXT UTF-8 berisi 3–14.000 karakter. Isi tidak dipotong.'); }
      const current = active(user, draft.id, 's25p4_prompt');
      if (!current || !state.dbUserId || !current.ratio) return;
      const job: SmlP4Job = { userId: user, dbUserId: state.dbUserId, chatId: ctx.chat.id,
        statusMsgId: 0, ratio: current.ratio, prompt: text, refs: [...current.refs] };
      // Claim synchronously before awaiting a Telegram reply, including duplicate TXT updates.
      d.setSession(user, { mode: 'idle', smlP4Draft: undefined, generationDraft: false, generationDraftKind: undefined });
      const status = await ctx.reply(`${SML_P4.label} · 30 detik · 720p sedang diproses.`);
      job.statusMsgId = status.message_id;
      void d.run(job).catch(d.failed);
      return;
    }
    if (state.mode !== 's25p4_images') return ctx.reply('Pilih rasio dari tombol terlebih dahulu.');
    const photo = ctx.message.photo?.at(-1);
    if (photo) return image(ctx, photo, draft);
    const doc = ctx.message.document;
    if (doc && (['image/jpeg', 'image/png'].includes(doc.mime_type) || /\.(png|jpe?g)$/i.test(doc.file_name ?? ''))) {
      return image(ctx, doc, draft);
    }
    return ctx.reply('Kirim gambar JPG/PNG, atau tekan Tanpa gambar untuk lanjut ke prompt.', keyboard(draft.id));
  }
  return { callback, message };
}
