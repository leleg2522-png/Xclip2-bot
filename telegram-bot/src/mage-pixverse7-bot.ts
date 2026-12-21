import { randomUUID } from 'node:crypto';
import { MAGE_PIXVERSE7_PRICE, MAGE_PIXVERSE7_RATIOS, type MagePixverse7Ratio } from './mage-pixverse7';

export type MagePixverse7Mode = 'mage_pixverse7_wait_ratio' | 'mage_pixverse7_wait_media';
export type MagePixverse7Draft = { id: string; ratio?: MagePixverse7Ratio; imageFileId?: string; submitting?: boolean };
export type MagePixverse7Job = {
  userId: number; dbUserId: number; chatId: number; statusMsgId: number;
  prompt: string; ratio: MagePixverse7Ratio; imageFileId?: string;
};
const token = (ratio: MagePixverse7Ratio) => `mage_pixverse7_ratio_${ratio.replace(':', '_')}`;
const ratioFor = (data: string) => MAGE_PIXVERSE7_RATIOS.find(ratio => token(ratio) === data);
const ratioKeyboard = () => ({
  reply_markup: { inline_keyboard: [
    ...[MAGE_PIXVERSE7_RATIOS.slice(0, 4), MAGE_PIXVERSE7_RATIOS.slice(4)].map(group =>
      group.map(ratio => ({ text: ratio, callback_data: token(ratio) }))),
    [{ text: '🏠 Menu Utama', callback_data: 'back_main' }],
  ] },
});

export function createMagePixverse7Bot(d: {
  getSession(id: number): { mode: string; dbUserId?: number; magePixverse7Draft?: MagePixverse7Draft };
  setSession(id: number, patch: { mode: MagePixverse7Mode | 'idle'; magePixverse7Draft?: MagePixverse7Draft; generationDraft?: boolean; generationDraftKind?: any }): void;
  available(): boolean | Promise<boolean>;
  cooldownMs(userId: number): number; formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>; inspect(bytes: Buffer): Promise<void>;
  run(job: MagePixverse7Job): Promise<void>; failed(): void;
}) {
  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_mage_pixverse7') {
      if (!await d.available()) {
        d.setSession(userId, { mode: 'idle', magePixverse7Draft: undefined, generationDraft: false, generationDraftKind: undefined });
        return ctx.reply('PixVerse 7 sedang tidak tersedia. Saldo belum dipotong.');
      }
      d.setSession(userId, { mode: 'mage_pixverse7_wait_ratio', magePixverse7Draft: { id: randomUUID() } });
      return ctx.editMessageText(`PixVerse 7 · 60 detik · 480p · Rp${MAGE_PIXVERSE7_PRICE.toLocaleString('id-ID')} per video.\nTeks-ke-video atau gambar awal. Pilih rasio:`, ratioKeyboard());
    }
    const ratio = ratioFor(data), session = d.getSession(userId), draft = session.magePixverse7Draft;
    if (!ratio) return;
    if (session.mode !== 'mage_pixverse7_wait_ratio' || !draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    d.setSession(userId, { mode: 'mage_pixverse7_wait_media', magePixverse7Draft: { ...draft, ratio } });
    return ctx.editMessageText(`PixVerse 7 · ${ratio} · 60 detik · 480p · Rp${MAGE_PIXVERSE7_PRICE.toLocaleString('id-ID')}\n\nKirim prompt, atau gambar JPG/PNG sebagai frame awal lalu prompt.\n/menu untuk batal.`);
  }
  async function message(ctx: any) {
    const userId = ctx.from.id, session = d.getSession(userId), draft = session.magePixverse7Draft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    if (session.mode === 'mage_pixverse7_wait_ratio') return ctx.reply('Pilih rasio melalui tombol di atas.');
    if (session.mode !== 'mage_pixverse7_wait_media') return ctx.reply('Pilih PixVerse 7 dari menu terlebih dahulu.');
    if (draft.submitting) return ctx.reply('Permintaan sedang diproses.');
    const doc = ctx.message.document, photo = ctx.message.photo?.at(-1);
    const image = photo ?? (doc && (['image/jpeg', 'image/png'].includes(doc.mime_type) || /\.(jpe?g|png)$/i.test(doc.file_name ?? '')) ? doc : undefined);
    if (image?.file_id) {
      if (draft.imageFileId) return ctx.reply('Satu gambar awal sudah diterima. Kirim prompt teks untuk melanjutkan.');
      const size = Number(image.file_size ?? 0);
      if (!Number.isFinite(size) || size < 0 || size > 19 * 1024 * 1024) return ctx.reply('Gambar harus JPG/PNG dan maksimal 19 MB.');
      d.setSession(userId, { mode: 'mage_pixverse7_wait_media', magePixverse7Draft: { ...draft, submitting: true } });
      try {
        const bytes = await d.download(image.file_id, 19 * 1024 * 1024);
        if (!bytes.length || bytes.length > 19 * 1024 * 1024) throw Error();
        await d.inspect(bytes);
        const current = d.getSession(userId).magePixverse7Draft;
        if (!current || current.id !== draft.id) return;
        d.setSession(userId, { mode: 'mage_pixverse7_wait_media', magePixverse7Draft: { ...current, imageFileId: image.file_id, submitting: false } });
        return ctx.reply('Gambar awal diterima. Kirim prompt teks untuk membuat video.');
      } catch {
        const current = d.getSession(userId).magePixverse7Draft;
        if (current?.id === draft.id) d.setSession(userId, { mode: 'mage_pixverse7_wait_media', magePixverse7Draft: { ...current, submitting: false } });
        return ctx.reply('Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB.');
      }
    }
    if (typeof ctx.message.text !== 'string' || !ctx.message.text.trim()) return ctx.reply('Kirim prompt teks, atau gambar awal lalu prompt.');
    const prompt = ctx.message.text.trim();
    if (prompt.length > 20_000) return ctx.reply('Prompt terlalu panjang. Maksimal 20.000 karakter.');
    if (!draft.ratio || !session.dbUserId) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    const cooldown = d.cooldownMs(userId);
    if (cooldown > 0) {
      d.setSession(userId, { mode: 'idle', magePixverse7Draft: undefined });
      return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
    }
    d.setSession(userId, { mode: 'idle', magePixverse7Draft: undefined, generationDraft: false, generationDraftKind: undefined });
    const status = await ctx.reply('PixVerse 7 sedang disiapkan · 60 detik · 480p.');
    void d.run({ userId, dbUserId: session.dbUserId, chatId: ctx.chat.id, statusMsgId: status.message_id, prompt, ratio: draft.ratio, imageFileId: draft.imageFileId }).catch(d.failed);
  }
  return { callback, message };
}
