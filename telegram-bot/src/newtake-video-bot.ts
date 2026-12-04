import { randomUUID } from 'node:crypto';
import { Markup } from 'telegraf';
import { newtakeModel, validateNewtakeVideo, type NewtakeModel, type NewtakeImage, type NewtakeRatio, type NewtakeVideoInput } from './newtake-video';
import { decodeSeedance25Txt, validateSeedance25Prompt, validateSeedance25TxtDocument } from './seedance25-prompt';
export type NewtakeVideoMode = 'ntvideo_ratio' | 'ntvideo_images' | 'ntvideo_prompt';
export interface NewtakeVideoDraft {
  id: string; model?: NewtakeModel; ratio?: NewtakeRatio;
  images: { fileId: string; image?: NewtakeImage }[];
}
export function createNewtakeVideoBot(deps: {
  session(id: number): { mode: string; dbUserId?: number; newtakeDraft?: NewtakeVideoDraft };
  set(id: number, patch: any): void; available(model?: NewtakeModel): boolean | Promise<boolean>;
  config?(model?: NewtakeModel): { label: string; price: number; audio: boolean; maxPrompt: number };
  download(fileId: string): Promise<NewtakeImage>;
  downloadPrompt?(fileId: string, maxBytes: number): Promise<Buffer>;
  run(ctx: any, userId: number, key: string, input: NewtakeVideoInput): Promise<void>;
  error(): void;
}) {
  const configFor = deps.config ?? newtakeModel;
  function active(user: number, token: string) {
    const s = deps.session(user);
    return s.mode.startsWith('ntvideo_') && s.newtakeDraft?.id === token ? s.newtakeDraft : undefined;
  }
  async function callback(ctx: any, data: string) {
    const user = ctx.from.id;
    if (data === 'mode_ntvideo' || data === 'mode_ntvideo_magi' || data === 'mode_ntvideo_standard') {
      const model: NewtakeModel = data === 'mode_ntvideo_standard' ? 'standard'
        : data === 'mode_ntvideo_magi' ? 'magi' : 'flash';
      if (!await deps.available(model)) {
        deps.set(user, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
        return ctx.reply('Model belum siap menerima pesanan. Saldo tidak dipotong.');
      }
      const draft: NewtakeVideoDraft = { id: randomUUID(), model, images: [] };
      const config = configFor(draft.model);
      deps.set(user, { mode: 'ntvideo_ratio', newtakeDraft: draft });
      return ctx.editMessageText(`${config.label} · ${newtakeModel(model).duration} detik · hasil 480p${config.audio ? ' · audio' : ''}\nHarga Rp${config.price.toLocaleString('id-ID')}/video.` +
        `\nPrompt${model === 'standard' ? ' teks atau file .txt UTF-8' : ''} saja atau maksimal 10 foto referensi terpisah. Gagal generate/kirim = saldo kembali.\n\nPilih rasio:`,
      Markup.inlineKeyboard([
        ...(['9:16', '16:9', '1:1'] as const).map(r => [Markup.button.callback(r, `ntvideo_${r.replace(':', '')}:${draft.id}`)]),
        [Markup.button.callback('Batal · Menu Utama', 'back_main')],
      ]));
    }
    const [action, token] = data.split(':'), draft = active(user, token);
    if (!draft) return ctx.reply('Tombol sudah tidak aktif. Gunakan /menu.');
    const ratio = ({ ntvideo_916: '9:16', ntvideo_169: '16:9', ntvideo_11: '1:1' } as const)[action as 'ntvideo_916'];
    if (ratio && deps.session(user).mode === 'ntvideo_ratio') {
      deps.set(user, { mode: 'ntvideo_images', newtakeDraft: { ...draft, ratio } });
      return ctx.editMessageText('Kirim maksimal 10 foto JPG/PNG/WebP, masing-masing maksimal 10 MB. Album diperbolehkan.\n' +
        'Urutan Foto 1, Foto 2, dan seterusnya mengikuti urutan penerimaan. Sebutkan peran tiap foto dalam prompt.\n' +
        'Setelah semua foto diterima, pilih Lanjut ke Prompt. Tanpa foto = teks ke video.',
      Markup.inlineKeyboard([
        [Markup.button.callback('Lanjut ke Prompt', `ntvideo_done:${draft.id}`)],
        [Markup.button.callback('Batal · Menu Utama', 'back_main')],
      ]));
    }
    if (action === 'ntvideo_done' && deps.session(user).mode === 'ntvideo_images') {
      if (draft.images.some(i => !i.image)) return ctx.reply('Foto masih diperiksa. Tunggu semuanya selesai.');
      deps.set(user, { mode: 'ntvideo_prompt' });
      return ctx.editMessageText(`${draft.images.length} foto referensi siap.\nKirim prompt teks${draft.model === 'standard' ? ' atau file .txt UTF-8' : ''} untuk video ${newtakeModel(draft.model).duration} detik. Maksimal ${configFor(draft.model).maxPrompt.toLocaleString('id-ID')} karakter. /menu untuk batal.`);
    }
    return ctx.reply('Ikuti langkah yang aktif atau gunakan /menu.');
  }
  async function message(ctx: any) {
    const user = ctx.from.id, session = deps.session(user), draft = session.newtakeDraft;
    if (!draft?.ratio) return ctx.reply('Pilih rasio dahulu.');
    if (session.mode === 'ntvideo_images') {
      const file = ctx.message.photo?.at(-1) ?? ctx.message.document;
      if (!file || (ctx.message.document && !['image/jpeg', 'image/png', 'image/webp'].includes(file.mime_type))) {
        return ctx.reply('Kirim foto atau pilih Lanjut ke Prompt pada tombol sebelumnya.');
      }
      if (draft.images.some(i => i.fileId === file.file_id)) return;
      if (draft.images.length >= 10) return ctx.reply('Maksimal 10 foto. Pilih Lanjut ke Prompt.');
      if (file.file_size > 10 * 1024 * 1024) return ctx.reply('Foto maksimal 10 MB.');
      // Reserve synchronously so concurrent Telegram album messages cannot exceed ten or overwrite each other.
      const entry = { fileId: file.file_id };
      deps.set(user, { newtakeDraft: { ...draft, images: [...draft.images, entry] } });
      try {
        const image = await deps.download(file.file_id), latest = active(user, draft.id);
        if (!latest || deps.session(user).mode !== 'ntvideo_images') return;
        const position = latest.images.findIndex(i => i.fileId === file.file_id);
        deps.set(user, { newtakeDraft: { ...latest,
          images: latest.images.map(i => i.fileId === file.file_id ? { ...i, image } : i) } });
        return ctx.reply(`Foto ${position + 1} diterima. Setelah semua foto siap, pilih Lanjut ke Prompt.`);
      } catch {
        const latest = active(user, draft.id);
        if (!latest) return;
        deps.set(user, { newtakeDraft: { ...latest, images: latest.images.filter(i => i.fileId !== file.file_id) } });
        return ctx.reply('Foto tidak dapat dibaca. Kirim ulang sebagai JPG/PNG/WebP maksimal 10 MB.');
      }
    }
    if (session.mode !== 'ntvideo_prompt') return ctx.reply('Ikuti langkah pada tombol sebelumnya.');
    let prompt = ctx.message.text ?? '';
    if (draft.model === 'standard') {
      const max = configFor(draft.model).maxPrompt;
      try {
        if (typeof ctx.message.text === 'string') prompt = validateSeedance25Prompt(ctx.message.text, max);
        else {
          const file = ctx.message.document;
          validateSeedance25TxtDocument(file ?? {}, max);
          if (!deps.downloadPrompt) throw Error('PROMPT_DOWNLOAD_UNAVAILABLE');
          prompt = decodeSeedance25Txt(await deps.downloadPrompt(file.file_id, max * 4 + 3), max);
        }
      } catch {
        if (!active(user, draft.id) || deps.session(user).mode !== 'ntvideo_prompt') return;
        return ctx.reply(`Kirim prompt teks atau file .txt UTF-8 berisi 1–${max.toLocaleString('id-ID')} karakter. ` +
          'File kosong, encoding tidak valid, atau isi terlalu panjang ditolak; isi tidak dipotong. /menu untuk batal.');
      }
      // A TXT download can finish after cancellation or after another prompt claimed the draft.
      if (!active(user, draft.id) || deps.session(user).mode !== 'ntvideo_prompt') return;
    }
    const input: NewtakeVideoInput = { model: draft.model, prompt, ratio: draft.ratio,
      images: draft.images.map(i => i.image!) };
    try { validateNewtakeVideo(input); }
    catch { return ctx.reply(`Kirim prompt teks 1–${configFor(draft.model).maxPrompt.toLocaleString('id-ID')} karakter. /menu untuk batal.`); }
    if (!session.dbUserId) return ctx.reply('Login dahulu melalui /menu.');
    deps.set(user, { mode: 'idle', newtakeDraft: undefined, generationDraft: false, generationDraftKind: undefined });
    try { await deps.run(ctx, session.dbUserId, draft.id, input); } catch { deps.error(); }
  }
  return { callback, message };
}
