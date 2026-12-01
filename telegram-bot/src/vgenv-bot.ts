import { randomUUID } from 'node:crypto';
import { Markup } from 'telegraf';
import { VGENV_LABEL, VGENV_PRICE, validateVgenv, type VgenvInput, type VgenvRatio } from './vgenv';

export type VgenvMode = 'vgenv_ratio' | 'vgenv_image' | 'vgenv_prompt';
export interface VgenvDraft { id: string; ratio?: VgenvRatio; image?: Buffer; loading?: boolean }
export function createVgenvBot(deps: {
  session(id: number): { mode: string; dbUserId?: number; vgenvDraft?: VgenvDraft };
  set(id: number, patch: any): void;
  available(): boolean | Promise<boolean>;
  download(ctx: any, id: string, ratio: VgenvRatio): Promise<Buffer>;
  run(ctx: any, userId: number, input: VgenvInput, statusId: number): Promise<void>;
  error(error: unknown): void;
}) {
  function active(id: number, token: string) {
    const s = deps.session(id);
    return s.mode.startsWith('vgenv_') && s.vgenvDraft?.id === token ? s.vgenvDraft : undefined;
  }
  async function callback(ctx: any, data: string) {
    const id = ctx.from.id;
    if (data === 'mode_vgenv_h3') {
      if (!await deps.available()) {
        deps.set(id, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
        return ctx.reply('Model belum tersedia. Saldo tidak dipotong.');
      }
      const draft: VgenvDraft = { id: randomUUID() };
      deps.set(id, { mode: 'vgenv_ratio', vgenvDraft: draft });
      return ctx.editMessageText(`${VGENV_LABEL} · 30 detik · 768p\nHarga Rp${VGENV_PRICE.toLocaleString('id-ID')}/video.` +
        '\nFoto awal + prompt, atau prompt saja. Gagal generate/kirim = saldo kembali.\n\nPilih rasio:',
      Markup.inlineKeyboard([
        ...(['9:16', '16:9', '1:1'] as const).map(r => [Markup.button.callback(r, `vgenv_${r.replace(':', '')}:${draft.id}`)]),
        [Markup.button.callback('Batal · Menu Utama', 'back_main')],
      ]));
    }
    const [action, token] = data.split(':'), draft = active(id, token);
    if (!draft) return ctx.reply('Tombol sudah tidak aktif. Gunakan /menu.');
    if (draft.loading) return ctx.reply('Foto masih diperiksa. Tunggu sebentar.');
    const ratio = ({ vgenv_916: '9:16', vgenv_169: '16:9', vgenv_11: '1:1' } as const)[action as 'vgenv_916'];
    if (ratio && deps.session(id).mode === 'vgenv_ratio') {
      deps.set(id, { mode: 'vgenv_image', vgenvDraft: { ...draft, ratio } });
      return ctx.editMessageText('Kirim satu foto awal JPG/PNG/WebP maksimal 10 MB, atau pilih Prompt Saja.\nFoto akan di-crop sesuai rasio pilihan.',
        Markup.inlineKeyboard([
          [Markup.button.callback('Prompt Saja', `vgenv_skip:${draft.id}`)],
          [Markup.button.callback('Batal · Menu Utama', 'back_main')],
        ]));
    }
    if (action === 'vgenv_skip' && deps.session(id).mode === 'vgenv_image') {
      deps.set(id, { mode: 'vgenv_prompt' });
      return ctx.editMessageText('Kirim prompt video 30 detik sebagai teks (maksimal 30.000 karakter). /menu untuk batal.');
    }
    return ctx.reply('Ikuti langkah yang sedang aktif atau gunakan /menu.');
  }
  async function message(ctx: any) {
    const id = ctx.from.id, session = deps.session(id), draft = session.vgenvDraft;
    if (!draft?.ratio || session.mode === 'vgenv_ratio') return ctx.reply('Pilih rasio terlebih dahulu.');
    if (draft.loading) return ctx.reply('Foto masih diperiksa. Tunggu sebentar.');
    if (session.mode === 'vgenv_image') {
      const file = ctx.message.photo?.at(-1) ?? ctx.message.document;
      if (!file || (ctx.message.document && !['image/jpeg', 'image/png', 'image/webp'].includes(file.mime_type))) {
        return ctx.reply('Kirim satu foto awal, atau pilih Prompt Saja pada tombol sebelumnya.');
      }
      if (file.file_size > 10 * 1024 * 1024) return ctx.reply('Foto maksimal 10 MB.');
      deps.set(id, { vgenvDraft: { ...draft, loading: true } });
      let image;
      try { image = await deps.download(ctx, file.file_id, draft.ratio); }
      catch {
        if (active(id, draft.id)) deps.set(id, { vgenvDraft: { ...draft, loading: false } });
        return ctx.reply('Foto tidak bisa dibaca. Gunakan JPG/PNG/WebP maksimal 10 MB.');
      }
      if (!active(id, draft.id)) return;
      deps.set(id, { mode: 'vgenv_prompt', vgenvDraft: { ...draft, loading: false, image } });
      return ctx.reply('Foto diterima. Kirim prompt videonya sebagai teks, maksimal 30.000 karakter. /menu untuk batal.');
    }
    const input: VgenvInput = { ratio: draft.ratio, image: draft.image, prompt: ctx.message.text ?? '' };
    try { validateVgenv(input); }
    catch { return ctx.reply('Kirim prompt teks 1–30.000 karakter. /menu untuk batal.'); }
    if (!session.dbUserId) return ctx.reply('Login dahulu melalui /menu.');
    // Synchronous consumption: duplicate prompts and old buttons cannot create two jobs.
    deps.set(id, { mode: 'idle', vgenvDraft: undefined, generationDraft: false, generationDraftKind: undefined });
    const status = await ctx.reply(`${VGENV_LABEL} · 30 detik · 768p sedang diproses. Harga Rp${VGENV_PRICE.toLocaleString('id-ID')}.`);
    void deps.run(ctx, session.dbUserId, input, status.message_id).catch(deps.error);
  }
  return { callback, message };
}
