import { randomUUID } from 'node:crypto';
import { SEEDANCE25_EDAN_480 } from './seedance25-edan-480';
import { validateSeedance25Prompt } from './seedance25-prompt';

export type Seedance25Edan480Mode =
  | 'seedance25_edan_480_wait_image'
  | 'seedance25_edan_480_wait_prompt';

export type Seedance25Edan480Draft = {
  id: string;
  images?: { fileId: string; messageId: number; size: number }[];
  pendingImages?: { fileId: string; messageId: number }[];
  submitting?: boolean;
  // Kept for drafts created before the multi-image flow was added.
  imageFileId?: string;
  imageSize?: number;
  pending?: boolean;
};

export type Seedance25Edan480Job = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  imageFileIds: string[];
};

const MAX_IMAGE_BYTES = 19 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = SEEDANCE25_EDAN_480.maxTotalBytes;
const MAX_IMAGES = SEEDANCE25_EDAN_480.maxImages;

export function createSeedance25Edan480Bot(d: {
  getSession(id: number): {
    mode: string;
    dbUserId?: number;
    seedance25Edan480Draft?: Seedance25Edan480Draft;
  };
  setSession(id: number, patch: {
    mode: Seedance25Edan480Mode | 'idle';
    seedance25Edan480Draft?: Seedance25Edan480Draft;
    generationDraft?: boolean;
    generationDraftKind?: any;
  }): void;
  available(): boolean | Promise<boolean>;
  price(): number;
  cooldownMs(userId: number): number;
  formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: Seedance25Edan480Job): Promise<void>;
  failed(): void;
}) {
  function active(userId: number, id: string, mode: Seedance25Edan480Mode) {
    const session = d.getSession(userId);
    return session.mode === mode && session.seedance25Edan480Draft?.id === id
      ? session.seedance25Edan480Draft : undefined;
  }

  async function callback(ctx: any, data: string) {
    if (data !== 'mode_seedance25_edan_480') return;
    const userId = ctx.from.id;
    if (!await d.available()) {
      d.setSession(userId, {
        mode: 'idle',
        seedance25Edan480Draft: undefined,
        generationDraft: false,
        generationDraftKind: undefined,
      });
      return ctx.reply('Seedance 2.5 P3 Hemat sedang tidak tersedia. Saldo belum dipotong.');
    }
    const draft = { id: randomUUID() };
    d.setSession(userId, { mode: 'seedance25_edan_480_wait_image', seedance25Edan480Draft: draft });
    return ctx.editMessageText(
      `${SEEDANCE25_EDAN_480.label} · 30 detik · hasil 1080p\nHarga Rp${d.price().toLocaleString('id-ID')} per video.\n\n` +
      `Kirim 1–${MAX_IMAGES} gambar JPG/PNG sekaligus sebagai album. Maksimal 19 MB per gambar, 100 MB total.\n` +
      'Setelah semua gambar diterima, kirim prompt teks. Rasio video 16:9. /menu untuk batal.',
    );
  }

  function imagesForDraft(draft: Seedance25Edan480Draft) {
    if (draft.images) return [...draft.images].sort((a, b) => a.messageId - b.messageId);
    return draft.imageFileId
      ? [{ fileId: draft.imageFileId, messageId: 0, size: draft.imageSize ?? 0 }]
      : [];
  }

  async function message(ctx: any) {
    const userId = ctx.from.id;
    const session = d.getSession(userId);
    const draft = session.seedance25Edan480Draft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');

    if (session.mode === 'seedance25_edan_480_wait_image') {
      const doc = ctx.message.document;
      const photo = ctx.message.photo?.at(-1);
      const file = photo ?? (doc && (
        ['image/jpeg', 'image/png'].includes(doc.mime_type)
        || /\.(jpe?g|png)$/i.test(doc.file_name ?? '')
      ) ? doc : undefined);
      if (file?.file_id) {
        if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');
        const images = imagesForDraft(draft);
        const pendingImages = draft.pendingImages ?? [];
        if (images.some(image => image.fileId === file.file_id)
          || pendingImages.some(image => image.fileId === file.file_id)) {
          return ctx.reply('Gambar ini sudah diterima.');
        }
        if (images.length + pendingImages.length >= MAX_IMAGES) {
          return ctx.reply(`Maksimal ${MAX_IMAGES} gambar. Kirim prompt untuk melanjutkan.`);
        }

        const declaredSize = Number(file.file_size ?? 0);
        if (!Number.isFinite(declaredSize) || declaredSize < 0 || declaredSize > MAX_IMAGE_BYTES) {
          return ctx.reply('Ukuran gambar tidak valid. Maksimal 19 MB per gambar.');
        }
        const usedMessageIds = [
          ...images.map(image => image.messageId),
          ...pendingImages.map(image => image.messageId),
        ];
        const messageId = Number(ctx.message.message_id)
          || Math.max(0, ...usedMessageIds) + 1;
        const pending = [...pendingImages, { fileId: file.file_id, messageId }];
        d.setSession(userId, {
          mode: 'seedance25_edan_480_wait_image',
          seedance25Edan480Draft: { ...draft, pendingImages: pending },
        });

        try {
          const bytes = await d.download(file.file_id, MAX_IMAGE_BYTES);
          if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('EDAN_IMAGE_SIZE');
          await d.inspect(bytes);
          const current = active(userId, draft.id, 'seedance25_edan_480_wait_image');
          if (!current) return;
          const currentImages = imagesForDraft(current);
          const currentPending = current.pendingImages ?? [];
          if (!currentPending.some(image => image.fileId === file.file_id)) return;
          const totalBytes = currentImages.reduce((sum, image) => sum + image.size, 0) + bytes.length;
          if (totalBytes > MAX_TOTAL_IMAGE_BYTES) throw Error('EDAN_TOTAL_IMAGE_SIZE');
          const nextImages = [...currentImages, { fileId: file.file_id, messageId, size: bytes.length }]
            .sort((a, b) => a.messageId - b.messageId);
          d.setSession(userId, {
            mode: 'seedance25_edan_480_wait_image',
            seedance25Edan480Draft: {
              ...current,
              images: nextImages,
              pendingImages: currentPending.filter(image => image.fileId !== file.file_id),
              imageFileId: undefined,
              imageSize: undefined,
            },
          });
          return ctx.reply(
            `✅ ${nextImages.length}/${MAX_IMAGES} gambar diterima. Kirim gambar lain atau kirim prompt untuk mulai.\n` +
            `${SEEDANCE25_EDAN_480.label} · 30 detik · 480p · rasio 16:9 · Rp${d.price().toLocaleString('id-ID')}.`,
          );
        } catch (error: any) {
          const current = active(userId, draft.id, 'seedance25_edan_480_wait_image');
          if (current) {
            d.setSession(userId, {
              mode: 'seedance25_edan_480_wait_image',
              seedance25Edan480Draft: {
                ...current,
                pendingImages: (current.pendingImages ?? []).filter(image => image.fileId !== file.file_id),
              },
            });
            return ctx.reply(error?.message === 'EDAN_TOTAL_IMAGE_SIZE'
              ? 'Total ukuran semua gambar maksimal 100 MB. Gambar terakhir tidak ditambahkan.'
              : 'Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB per gambar.');
          }
        }
        return;
      }

      const images = imagesForDraft(draft);
      if (typeof ctx.message.text !== 'string') {
        return ctx.reply(`Kirim 1–${MAX_IMAGES} gambar JPG/PNG, lalu kirim prompt teks.`);
      }
      if (images.length === 0) return ctx.reply(`Kirim 1–${MAX_IMAGES} gambar dulu.`);
      if (draft.pending || (draft.pendingImages?.length ?? 0) > 0) {
        return ctx.reply('Gambar masih diperiksa. Tunggu sampai semua gambar diterima.');
      }
      if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');

      let prompt: string;
      try {
        prompt = validateSeedance25Prompt(ctx.message.text);
      } catch (error: any) {
        return ctx.reply(error.message);
      }
      if (!session.dbUserId) {
        d.setSession(userId, { mode: 'idle', seedance25Edan480Draft: undefined });
        return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
      }
      const cooldown = d.cooldownMs(userId);
      if (cooldown > 0) {
        d.setSession(userId, { mode: 'idle', seedance25Edan480Draft: undefined });
        return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
      }

      const job: Seedance25Edan480Job = {
        userId,
        dbUserId: session.dbUserId,
        chatId: ctx.chat.id,
        statusMsgId: 0,
        prompt,
        imageFileIds: images.map(image => image.fileId),
      };
      d.setSession(userId, { mode: 'idle', seedance25Edan480Draft: undefined });
      const status = await ctx.reply(
        `${SEEDANCE25_EDAN_480.label} sedang diproses · ${images.length} gambar · 30 detik · hasil 1080p.`,
      );
      job.statusMsgId = status.message_id;
      void d.run(job).catch(d.failed);
      return;
    }

    if (session.mode === 'seedance25_edan_480_wait_prompt') {
      const images = imagesForDraft(draft);
      if (!images.length) return ctx.reply('Kirim gambar JPG/PNG terlebih dahulu.');
      d.setSession(userId, {
        mode: 'seedance25_edan_480_wait_image',
        seedance25Edan480Draft: { ...draft, images },
      });
      return message(ctx);
    }
    return ctx.reply('Pilih varian ini dari menu terlebih dahulu.');
  }

  return { callback, message };
}
