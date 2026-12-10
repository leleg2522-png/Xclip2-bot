import { randomUUID } from 'node:crypto';
import { NEWTAKE_MODELS, type NewtakeRatio } from './newtake-video';
import { decodeSeedance25Txt, validateSeedance25TxtDocument } from './seedance25-prompt';

const HAPPYWAN_CONFIG = NEWTAKE_MODELS.happywan;

export type MageHappyWanMode =
  | 'mage_hw45_wait_ratio'
  | 'mage_hw45_wait_image';

export type MageHappyWanDraft = {
  id: string;
  aspectRatio?: NewtakeRatio;
  images?: { fileId: string; messageId: number; size: number }[];
  pendingImages?: { fileId: string; messageId: number }[];
  submitting?: boolean;
};

export type MageHappyWanJob = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  aspectRatio: NewtakeRatio;
  imageFileIds: string[];
};

const MAX_IMAGE_BYTES = HAPPYWAN_CONFIG.maxImageBytes;
const MAX_TOTAL_IMAGE_BYTES = 100 * 1024 * 1024;
const MAX_IMAGES = HAPPYWAN_CONFIG.maxImages;
const MAX_PROMPT_CHARS = HAPPYWAN_CONFIG.maxPrompt;

function validateHappyWanPrompt(raw: string, imageCount: number): string {
  let prompt = raw.replace(/\r\n?/g, '\n').trim();
  if (!prompt) throw Error('Prompt tidak boleh kosong. Kirim deskripsi video atau file .txt UTF-8.');
  if (prompt.length > MAX_PROMPT_CHARS) {
    throw Error(`Prompt terlalu panjang. Maksimal ${MAX_PROMPT_CHARS.toLocaleString('id-ID')} karakter.`);
  }
  if (imageCount > 0) {
    prompt = prompt.replace(
      /(?<![\p{L}\p{N}_])@(?:(?:gambar|image)\s*)?([1-9]\d*)(?![\p{L}\p{N}_])/giu,
      (match, value) => {
        const index = Number(value);
        if (index > imageCount) throw Error(`Referensi gambar ${match} melebihi jumlah gambar yang dikirim (${imageCount}).`);
        return `Image ${index}`;
      },
    );
  }
  return prompt;
}

const RATIO_CALLBACKS: Record<string, NewtakeRatio> = {
  mage_hw45_ratio_9_16: '9:16',
  mage_hw45_ratio_16_9: '16:9',
  mage_hw45_ratio_1_1: '1:1',
  mage_hw45_ratio_4_3: '4:3',
  mage_hw45_ratio_3_4: '3:4',
  mage_hw45_ratio_21_9: '21:9',
};

function ratioKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '📱 9:16 (Vertikal)', callback_data: 'mage_hw45_ratio_9_16' },
          { text: '📺 16:9 (Landscape)', callback_data: 'mage_hw45_ratio_16_9' },
        ],
        [
          { text: '⬜ 1:1', callback_data: 'mage_hw45_ratio_1_1' },
          { text: '🖼️ 4:3', callback_data: 'mage_hw45_ratio_4_3' },
          { text: '🖼️ 3:4', callback_data: 'mage_hw45_ratio_3_4' },
        ],
        [
          { text: '🎬 21:9 (Sinematik)', callback_data: 'mage_hw45_ratio_21_9' },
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

export function createMageHappyWanBot(d: {
  getSession(id: number): {
    mode: string;
    dbUserId?: number;
    mageHappyWanDraft?: MageHappyWanDraft;
  };
  setSession(id: number, patch: {
    mode: MageHappyWanMode | 'idle';
    mageHappyWanDraft?: MageHappyWanDraft;
    generationDraft?: boolean;
    generationDraftKind?: any;
  }): void;
  available(): boolean | Promise<boolean>;
  price(): number;
  cooldownMs(userId: number): number;
  formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: MageHappyWanJob): Promise<void>;
  failed(): void;
}) {
  function active(userId: number, id: string, mode: MageHappyWanMode) {
    const session = d.getSession(userId);
    return session.mode === mode && session.mageHappyWanDraft?.id === id
      ? session.mageHappyWanDraft : undefined;
  }

  function imagesForDraft(draft: MageHappyWanDraft) {
    return [...(draft.images ?? [])].sort((a, b) => a.messageId - b.messageId);
  }

  async function startJob(ctx: any, session: { dbUserId?: number }, draft: MageHappyWanDraft, prompt: string) {
    const userId = ctx.from.id;
    const aspectRatio = draft.aspectRatio;
    if (!aspectRatio || !session.dbUserId) {
      d.setSession(userId, { mode: 'idle', mageHappyWanDraft: undefined });
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldown = d.cooldownMs(userId);
    if (cooldown > 0) {
      d.setSession(userId, { mode: 'idle', mageHappyWanDraft: undefined });
      return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
    }
    const images = imagesForDraft(draft);
    const job: MageHappyWanJob = {
      userId,
      dbUserId: session.dbUserId,
      chatId: ctx.chat.id,
      statusMsgId: 0,
      prompt,
      aspectRatio,
      imageFileIds: images.map(image => image.fileId),
    };
    d.setSession(userId, { mode: 'idle', mageHappyWanDraft: undefined });
    const refLabel = images.length > 0 ? `${images.length} gambar` : 'teks saja';
    const status = await ctx.reply(
        `${HAPPYWAN_CONFIG.label} sedang diproses · ${refLabel} · ${aspectRatio} · 45 detik · 480p asli.`,
    );
    job.statusMsgId = status.message_id;
    void d.run(job).catch(d.failed);
  }

  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_mage_happywan_45s') {
      if (!await d.available()) {
        d.setSession(userId, {
          mode: 'idle',
          mageHappyWanDraft: undefined,
          generationDraft: false,
          generationDraftKind: undefined,
        });
        return ctx.reply(`${HAPPYWAN_CONFIG.label} sedang tidak tersedia. Saldo belum dipotong.`);
      }
      const draft: MageHappyWanDraft = { id: randomUUID() };
      d.setSession(userId, { mode: 'mage_hw45_wait_ratio', mageHappyWanDraft: draft });
      return ctx.editMessageText(
        `🌀 ${HAPPYWAN_CONFIG.label} · 45 detik · 480p asli · audio\n` +
        `Harga Rp${d.price().toLocaleString('id-ID')} per video.\n\n` +
        'Mendukung teks saja atau 1–10 gambar referensi (tag Image 1 / @gambar1), serta prompt teks atau file .txt (maks. 20.000 karakter).\n\n' +
        'Langkah 1: Pilih rasio video:',
        ratioKeyboard(),
      );
    }

    const ratio = RATIO_CALLBACKS[data];
    if (!ratio) return;
    const session = d.getSession(userId);
    const draft = session.mageHappyWanDraft;
    if (session.mode !== 'mage_hw45_wait_ratio' || !draft) {
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    d.setSession(userId, {
      mode: 'mage_hw45_wait_image',
      mageHappyWanDraft: { ...draft, aspectRatio: ratio },
    });
    return ctx.editMessageText(
      `🌀 ${HAPPYWAN_CONFIG.label} · ${ratio} · 45 detik · 480p asli · Rp${d.price().toLocaleString('id-ID')}\n\n` +
      `Opsional: kirim 1–${MAX_IMAGES} gambar JPG/PNG untuk referensi.\n` +
      'Atau langsung kirim prompt teks / file .txt UTF-8 untuk mode teks saja.\n' +
      '/menu untuk batal.',
    );
  }

  async function message(ctx: any) {
    const userId = ctx.from.id;
    const session = d.getSession(userId);
    const draft = session.mageHappyWanDraft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');

    if (session.mode === 'mage_hw45_wait_ratio') {
      return ctx.reply('Pilih rasio video terlebih dahulu melalui tombol di atas, atau /menu untuk batal.');
    }
    if (session.mode !== 'mage_hw45_wait_image') {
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
        return ctx.reply('Ukuran gambar tidak valid. Maksimal 19 MB per gambar.');
      }
      const usedMessageIds = [
        ...images.map(image => image.messageId),
        ...pendingImages.map(image => image.messageId),
      ];
      const messageId = Number(ctx.message.message_id) || Math.max(0, ...usedMessageIds) + 1;
      d.setSession(userId, {
        mode: 'mage_hw45_wait_image',
        mageHappyWanDraft: {
          ...draft,
          pendingImages: [...pendingImages, { fileId: imageFile.file_id, messageId }],
        },
      });

      try {
        const bytes = await d.download(imageFile.file_id, MAX_IMAGE_BYTES);
        if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('MAGE_HW_IMAGE_SIZE');
        await d.inspect(bytes);
        const current = active(userId, draft.id, 'mage_hw45_wait_image');
        if (!current) return;
        const currentImages = imagesForDraft(current);
        const currentPending = current.pendingImages ?? [];
        if (!currentPending.some(image => image.fileId === imageFile.file_id)) return;
        const totalBytes = currentImages.reduce((sum, image) => sum + image.size, 0) + bytes.length;
        if (totalBytes > MAX_TOTAL_IMAGE_BYTES) throw Error('MAGE_HW_TOTAL_IMAGE_SIZE');
        const nextImages = [...currentImages, { fileId: imageFile.file_id, messageId, size: bytes.length }]
          .sort((a, b) => a.messageId - b.messageId);
        d.setSession(userId, {
          mode: 'mage_hw45_wait_image',
          mageHappyWanDraft: {
            ...current,
            images: nextImages,
            pendingImages: currentPending.filter(image => image.fileId !== imageFile.file_id),
          },
        });
        return ctx.reply(
          `✅ ${nextImages.length}/${MAX_IMAGES} gambar diterima. Kirim gambar lain atau kirim prompt teks / file .txt untuk mulai.\n` +
          `${HAPPYWAN_CONFIG.label} · ${current.aspectRatio} · 45 detik · 480p asli · Rp${d.price().toLocaleString('id-ID')}.`,
        );
      } catch (error: any) {
        const current = active(userId, draft.id, 'mage_hw45_wait_image');
        if (current) {
          d.setSession(userId, {
            mode: 'mage_hw45_wait_image',
            mageHappyWanDraft: {
              ...current,
              pendingImages: (current.pendingImages ?? []).filter(image => image.fileId !== imageFile.file_id),
            },
          });
          return ctx.reply(error?.message === 'MAGE_HW_TOTAL_IMAGE_SIZE'
            ? 'Total ukuran semua gambar maksimal 100 MB. Gambar terakhir tidak ditambahkan.'
            : 'Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB per gambar.');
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
        mode: 'mage_hw45_wait_image',
        mageHappyWanDraft: { ...draft, submitting: true },
      });
      let bytes: Buffer;
      try {
        bytes = await d.download(doc.file_id, MAX_PROMPT_CHARS * 4 + 3);
      } catch {
        const current = active(userId, draft.id, 'mage_hw45_wait_image');
        if (current) {
          d.setSession(userId, {
            mode: 'mage_hw45_wait_image',
            mageHappyWanDraft: { ...current, submitting: false },
          });
          return ctx.reply('File .txt tidak bisa dibaca atau terlalu besar. Maksimal 20.000 karakter UTF-8.');
        }
        return;
      }
      const current = active(userId, draft.id, 'mage_hw45_wait_image');
      if (!current) return;
      let prompt: string;
      try {
        prompt = validateHappyWanPrompt(
          decodeSeedance25Txt(bytes, MAX_PROMPT_CHARS),
          imagesForDraft(current).length,
        );
      } catch (error: any) {
        d.setSession(userId, {
          mode: 'mage_hw45_wait_image',
          mageHappyWanDraft: { ...current, submitting: false },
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
      prompt = validateHappyWanPrompt(ctx.message.text, imagesForDraft(draft).length);
    } catch (error: any) {
      return ctx.reply(error.message);
    }
    return startJob(ctx, session, draft, prompt);
  }

  return { callback, message };
}
