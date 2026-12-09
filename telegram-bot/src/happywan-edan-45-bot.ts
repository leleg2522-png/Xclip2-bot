import { randomUUID } from 'node:crypto';
import {
  HAPPYWAN_EDAN_45,
  validateHappyWan45Prompt,
  type HappyWan45AspectRatio,
} from './happywan-edan-45';
import { decodeSeedance25Txt, validateSeedance25TxtDocument } from './seedance25-prompt';

export type HappyWan45Mode =
  | 'happywan_45s_wait_ratio'
  | 'happywan_45s_wait_image';

export type HappyWan45Draft = {
  id: string;
  aspectRatio?: HappyWan45AspectRatio;
  images?: { fileId: string; messageId: number; size: number }[];
  pendingImages?: { fileId: string; messageId: number }[];
  submitting?: boolean;
};

export type HappyWan45Job = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  aspectRatio: HappyWan45AspectRatio;
  imageFileIds: string[];
};

const MAX_IMAGE_BYTES = HAPPYWAN_EDAN_45.maxImageBytes;
const MAX_TOTAL_IMAGE_BYTES = HAPPYWAN_EDAN_45.maxTotalBytes;
const MAX_IMAGES = HAPPYWAN_EDAN_45.maxImages;
const MAX_PROMPT_CHARS = HAPPYWAN_EDAN_45.maxPromptChars;

const RATIO_CALLBACKS: Record<string, HappyWan45AspectRatio> = {
  happywan_45s_ratio_9_16: '9:16',
  happywan_45s_ratio_16_9: '16:9',
  happywan_45s_ratio_1_1: '1:1',
  happywan_45s_ratio_4_3: '4:3',
  happywan_45s_ratio_3_4: '3:4',
  happywan_45s_ratio_21_9: '21:9',
};

function ratioKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '📱 9:16 (Vertikal)', callback_data: 'happywan_45s_ratio_9_16' },
          { text: '📺 16:9 (Landscape)', callback_data: 'happywan_45s_ratio_16_9' },
        ],
        [
          { text: '⬜ 1:1', callback_data: 'happywan_45s_ratio_1_1' },
          { text: '🖼️ 4:3', callback_data: 'happywan_45s_ratio_4_3' },
          { text: '🖼️ 3:4', callback_data: 'happywan_45s_ratio_3_4' },
        ],
        [
          { text: '🎬 21:9 (Sinematik)', callback_data: 'happywan_45s_ratio_21_9' },
        ],
        [
          { text: '🏠 Menu Utama', callback_data: 'back_main' },
        ],
      ],
    },
  };
}

function isTxtDocument(doc: any): boolean {
  if (!doc?.file_id) return false;
  const mime = String(doc.mime_type ?? '').toLowerCase();
  const name = String(doc.file_name ?? '').toLowerCase();
  return mime === 'text/plain' || name.endsWith('.txt');
}

export function createHappyWan45Bot(d: {
  getSession(id: number): {
    mode: string;
    dbUserId?: number;
    happyWan45Draft?: HappyWan45Draft;
  };
  setSession(id: number, patch: {
    mode: HappyWan45Mode | 'idle';
    happyWan45Draft?: HappyWan45Draft;
    generationDraft?: boolean;
    generationDraftKind?: any;
  }): void;
  available(): boolean | Promise<boolean>;
  price(): number;
  cooldownMs(userId: number): number;
  formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: HappyWan45Job): Promise<void>;
  failed(): void;
}) {
  function active(userId: number, id: string, mode: HappyWan45Mode) {
    const session = d.getSession(userId);
    return session.mode === mode && session.happyWan45Draft?.id === id
      ? session.happyWan45Draft : undefined;
  }

  function imagesForDraft(draft: HappyWan45Draft) {
    return [...(draft.images ?? [])].sort((a, b) => a.messageId - b.messageId);
  }

  async function startJob(ctx: any, session: { dbUserId?: number }, draft: HappyWan45Draft, prompt: string) {
    const userId = ctx.from.id;
    const aspectRatio = draft.aspectRatio;
    if (!aspectRatio || !session.dbUserId) {
      d.setSession(userId, { mode: 'idle', happyWan45Draft: undefined });
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldown = d.cooldownMs(userId);
    if (cooldown > 0) {
      d.setSession(userId, { mode: 'idle', happyWan45Draft: undefined });
      return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
    }
    const images = imagesForDraft(draft);
    const job: HappyWan45Job = {
      userId,
      dbUserId: session.dbUserId,
      chatId: ctx.chat.id,
      statusMsgId: 0,
      prompt,
      aspectRatio,
      imageFileIds: images.map(image => image.fileId),
    };
    d.setSession(userId, { mode: 'idle', happyWan45Draft: undefined });
    const refLabel = images.length > 0 ? `${images.length} gambar` : 'teks saja';
    const status = await ctx.reply(
      `${HAPPYWAN_EDAN_45.label} sedang diproses · ${refLabel} · ${aspectRatio} · 45 detik · 480p asli.`,
    );
    job.statusMsgId = status.message_id;
    void d.run(job).catch(d.failed);
  }

  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_happywan_45s') {
      if (!await d.available()) {
        d.setSession(userId, {
          mode: 'idle',
          happyWan45Draft: undefined,
          generationDraft: false,
          generationDraftKind: undefined,
        });
        return ctx.reply(`${HAPPYWAN_EDAN_45.label} sedang tidak tersedia. Saldo belum dipotong.`);
      }
      const draft: HappyWan45Draft = { id: randomUUID() };
      d.setSession(userId, { mode: 'happywan_45s_wait_ratio', happyWan45Draft: draft });
      return ctx.editMessageText(
        `🌀 ${HAPPYWAN_EDAN_45.label} · 45 detik · 480p asli · audio\n` +
        `Harga Rp${d.price().toLocaleString('id-ID')} per video.\n\n` +
        'Mendukung teks saja atau 1–10 gambar referensi (tag @gambar1, @gambar2, ...), serta prompt teks atau file .txt (maks. 25.000 karakter).\n\n' +
        'Langkah 1: Pilih rasio video:',
        ratioKeyboard(),
      );
    }

    const ratio = RATIO_CALLBACKS[data];
    if (!ratio) return;
    const session = d.getSession(userId);
    const draft = session.happyWan45Draft;
    if (session.mode !== 'happywan_45s_wait_ratio' || !draft) {
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    d.setSession(userId, {
      mode: 'happywan_45s_wait_image',
      happyWan45Draft: { ...draft, aspectRatio: ratio },
    });
    return ctx.editMessageText(
      `🌀 ${HAPPYWAN_EDAN_45.label} · ${ratio} · 45 detik · 480p asli · Rp${d.price().toLocaleString('id-ID')}\n\n` +
      `Opsional: kirim 1–${MAX_IMAGES} gambar JPG/PNG (maks. 10 MB/gambar) untuk referensi (gunakan tag @gambar1, @gambar2, ... di prompt).\n` +
      'Atau langsung kirim prompt teks / file .txt UTF-8 untuk mode teks saja.\n' +
      '/menu untuk batal.',
    );
  }

  async function message(ctx: any) {
    const userId = ctx.from.id;
    const session = d.getSession(userId);
    const draft = session.happyWan45Draft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');

    if (session.mode === 'happywan_45s_wait_ratio') {
      return ctx.reply('Pilih rasio video terlebih dahulu melalui tombol di atas, atau /menu untuk batal.');
    }
    if (session.mode !== 'happywan_45s_wait_image') {
      return ctx.reply('Pilih varian ini dari menu terlebih dahulu.');
    }

    const doc = ctx.message.document;
    const photo = ctx.message.photo?.at(-1);
    const imageFile = photo ?? (doc && (
      ['image/jpeg', 'image/png'].includes(doc.mime_type)
      || /\.(jpe?g|png)$/i.test(doc.file_name ?? '')
    ) ? doc : undefined);

    if (imageFile?.file_id) {
      if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');
      const images = imagesForDraft(draft);
      const pendingImages = draft.pendingImages ?? [];
      if (images.some(image => image.fileId === imageFile.file_id)
        || pendingImages.some(image => image.fileId === imageFile.file_id)) {
        return ctx.reply('Gambar ini sudah diterima.');
      }
      if (images.length + pendingImages.length >= MAX_IMAGES) {
        return ctx.reply(`Maksimal ${MAX_IMAGES} gambar. Kirim prompt teks atau file .txt untuk melanjutkan.`);
      }
      const declaredSize = Number(imageFile.file_size ?? 0);
      if (!Number.isFinite(declaredSize) || declaredSize < 0 || declaredSize > MAX_IMAGE_BYTES) {
        return ctx.reply('Ukuran gambar tidak valid. Maksimal 10 MB per gambar.');
      }
      const usedMessageIds = [
        ...images.map(image => image.messageId),
        ...pendingImages.map(image => image.messageId),
      ];
      const messageId = Number(ctx.message.message_id) || Math.max(0, ...usedMessageIds) + 1;
      d.setSession(userId, {
        mode: 'happywan_45s_wait_image',
        happyWan45Draft: {
          ...draft,
          pendingImages: [...pendingImages, { fileId: imageFile.file_id, messageId }],
        },
      });

      try {
        const bytes = await d.download(imageFile.file_id, MAX_IMAGE_BYTES);
        if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('EDAN_IMAGE_SIZE');
        await d.inspect(bytes);
        const current = active(userId, draft.id, 'happywan_45s_wait_image');
        if (!current) return;
        const currentImages = imagesForDraft(current);
        const currentPending = current.pendingImages ?? [];
        if (!currentPending.some(image => image.fileId === imageFile.file_id)) return;
        const totalBytes = currentImages.reduce((sum, image) => sum + image.size, 0) + bytes.length;
        if (totalBytes > MAX_TOTAL_IMAGE_BYTES) throw Error('EDAN_TOTAL_IMAGE_SIZE');
        const nextImages = [...currentImages, { fileId: imageFile.file_id, messageId, size: bytes.length }]
          .sort((a, b) => a.messageId - b.messageId);
        d.setSession(userId, {
          mode: 'happywan_45s_wait_image',
          happyWan45Draft: {
            ...current,
            images: nextImages,
            pendingImages: currentPending.filter(image => image.fileId !== imageFile.file_id),
          },
        });
        return ctx.reply(
          `✅ ${nextImages.length}/${MAX_IMAGES} gambar diterima. Kirim gambar lain atau kirim prompt teks / file .txt untuk mulai.\n` +
          `${HAPPYWAN_EDAN_45.label} · ${current.aspectRatio} · 45 detik · 480p asli · Rp${d.price().toLocaleString('id-ID')}.`,
        );
      } catch (error: any) {
        const current = active(userId, draft.id, 'happywan_45s_wait_image');
        if (current) {
          d.setSession(userId, {
            mode: 'happywan_45s_wait_image',
            happyWan45Draft: {
              ...current,
              pendingImages: (current.pendingImages ?? []).filter(image => image.fileId !== imageFile.file_id),
            },
          });
          return ctx.reply(error?.message === 'EDAN_TOTAL_IMAGE_SIZE'
            ? 'Total ukuran semua gambar maksimal 100 MB. Gambar terakhir tidak ditambahkan.'
            : 'Gambar tidak valid. Kirim JPG/PNG maksimal 10 MB per gambar.');
        }
      }
      return;
    }

    if (isTxtDocument(doc)) {
      if ((draft.pendingImages?.length ?? 0) > 0) {
        return ctx.reply('Gambar masih diperiksa. Tunggu sampai semua gambar diterima.');
      }
      if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');
      try {
        validateSeedance25TxtDocument(doc, MAX_PROMPT_CHARS);
      } catch (error: any) {
        return ctx.reply(error.message);
      }
      d.setSession(userId, {
        mode: 'happywan_45s_wait_image',
        happyWan45Draft: { ...draft, submitting: true },
      });
      let bytes: Buffer;
      try {
        bytes = await d.download(doc.file_id, MAX_PROMPT_CHARS * 4 + 3);
      } catch {
        const current = active(userId, draft.id, 'happywan_45s_wait_image');
        if (current) {
          d.setSession(userId, {
            mode: 'happywan_45s_wait_image',
            happyWan45Draft: { ...current, submitting: false },
          });
          return ctx.reply('File .txt tidak bisa dibaca atau terlalu besar. Maksimal 25.000 karakter UTF-8.');
        }
        return;
      }
      const current = active(userId, draft.id, 'happywan_45s_wait_image');
      if (!current) return;
      let prompt: string;
      try {
        prompt = validateHappyWan45Prompt(decodeSeedance25Txt(bytes, MAX_PROMPT_CHARS));
      } catch (error: any) {
        d.setSession(userId, {
          mode: 'happywan_45s_wait_image',
          happyWan45Draft: { ...current, submitting: false },
        });
        return ctx.reply(error.message);
      }
      return startJob(ctx, d.getSession(userId), current, prompt);
    }

    if (typeof ctx.message.text !== 'string') {
      return ctx.reply(`Kirim 1–${MAX_IMAGES} gambar JPG/PNG (opsional), lalu kirim prompt teks atau file .txt.`);
    }
    if ((draft.pendingImages?.length ?? 0) > 0) {
      return ctx.reply('Gambar masih diperiksa. Tunggu sampai semua gambar diterima.');
    }
    if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');

    let prompt: string;
    try {
      prompt = validateHappyWan45Prompt(ctx.message.text);
    } catch (error: any) {
      return ctx.reply(error.message);
    }
    return startJob(ctx, session, draft, prompt);
  }

  return { callback, message };
}
