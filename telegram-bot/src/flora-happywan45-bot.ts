import { randomUUID } from 'node:crypto';
import {
  FLORA_HAPPYWAN45_MAX_IMAGES,
  FLORA_HAPPYWAN45_MAX_PROMPT_CHARS,
  FLORA_HAPPYWAN45_RATIOS,
  type FloraHappyWan45Ratio,
} from './flora-happywan45';

export type FloraHappyWan45BotMode =
  | 'flora_happywan45_wait_ratio'
  | 'flora_happywan45_wait_prompt';

export type FloraHappyWan45Draft = {
  id: string;
  aspectRatio?: FloraHappyWan45Ratio;
  images?: { fileId: string; messageId: number; size: number }[];
  pendingImages?: { fileId: string; messageId: number }[];
  submitting?: boolean;
};

export type FloraHappyWan45Job = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  aspectRatio: FloraHappyWan45Ratio;
  imageFileIds: string[];
};

const MAX_IMAGE_BYTES = 19 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 100 * 1024 * 1024;
const RATIO_CALLBACKS: Record<string, FloraHappyWan45Ratio> = Object.fromEntries(
  FLORA_HAPPYWAN45_RATIOS.map(ratio => [
    `flora_happywan45_ratio_${ratio.replace(':', '_')}`,
    ratio,
  ]),
) as Record<string, FloraHappyWan45Ratio>;

function ratioKeyboard(selected?: FloraHappyWan45Ratio) {
  const buttons = FLORA_HAPPYWAN45_RATIOS.map(ratio => ({
    text: `${selected === ratio ? '✓ ' : ''}${ratio === 'auto' ? 'Otomatis' : ratio}`,
    callback_data: `flora_happywan45_ratio_${ratio.replace(':', '_')}`,
  }));
  return {
    reply_markup: {
      inline_keyboard: [
        buttons.slice(0, 3),
        buttons.slice(3, 6),
        buttons.slice(6),
        [{ text: '🏠 Menu Utama', callback_data: 'back_main' }],
      ],
    },
  };
}

function validatePrompt(raw: string): string {
  const prompt = raw.replace(/\r\n?/g, '\n').trim();
  if (!prompt) throw Error('Prompt tidak boleh kosong. Kirim deskripsi video.');
  if ([...prompt].length > FLORA_HAPPYWAN45_MAX_PROMPT_CHARS) {
    throw Error(`Prompt terlalu panjang. Maksimal ${FLORA_HAPPYWAN45_MAX_PROMPT_CHARS.toLocaleString('id-ID')} karakter.`);
  }
  return prompt;
}

export function createFloraHappyWan45Bot(d: {
  getSession(id: number): {
    mode: string;
    dbUserId?: number;
    floraHappyWan45Draft?: FloraHappyWan45Draft;
  };
  setSession(id: number, patch: {
    mode: FloraHappyWan45BotMode | 'idle';
    floraHappyWan45Draft?: FloraHappyWan45Draft;
    generationDraft?: boolean;
    generationDraftKind?: any;
  }): void;
  available(): boolean | Promise<boolean>;
  price(): number;
  cooldownMs(userId: number): number;
  formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: FloraHappyWan45Job): Promise<void>;
  failed(): void;
}) {
  function active(userId: number, id: string) {
    const session = d.getSession(userId);
    return session.mode === 'flora_happywan45_wait_prompt' && session.floraHappyWan45Draft?.id === id
      ? session.floraHappyWan45Draft : undefined;
  }

  function imagesForDraft(draft: FloraHappyWan45Draft) {
    return [...(draft.images ?? [])].sort((a, b) => a.messageId - b.messageId);
  }

  async function startJob(ctx: any, session: { dbUserId?: number }, draft: FloraHappyWan45Draft, prompt: string) {
    const userId = ctx.from.id;
    if (!draft.aspectRatio || !session.dbUserId) {
      d.setSession(userId, { mode: 'idle', floraHappyWan45Draft: undefined });
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldown = d.cooldownMs(userId);
    if (cooldown > 0) {
      d.setSession(userId, { mode: 'idle', floraHappyWan45Draft: undefined });
      return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
    }
    const images = imagesForDraft(draft);
    const job: FloraHappyWan45Job = {
      userId,
      dbUserId: session.dbUserId,
      chatId: ctx.chat.id,
      statusMsgId: 0,
      prompt,
      aspectRatio: draft.aspectRatio,
      imageFileIds: images.map(image => image.fileId),
    };
    d.setSession(userId, { mode: 'idle', floraHappyWan45Draft: undefined });
    const refLabel = images.length > 0 ? `${images.length} gambar` : 'teks saja';
    const status = await ctx.reply(
        `HappyWAN sedang diproses · ${refLabel} · 45 detik · 480p · audio · ${formatRatio(draft.aspectRatio)}.`,
    );
    job.statusMsgId = status.message_id;
    void d.run(job).catch(d.failed);
  }

  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_flora_happywan45') {
      if (!await d.available()) {
        d.setSession(userId, {
          mode: 'idle',
          floraHappyWan45Draft: undefined,
          generationDraft: false,
          generationDraftKind: undefined,
        });
        return ctx.reply('HappyWAN sedang tidak tersedia. Saldo belum dipotong.');
      }
      const draft: FloraHappyWan45Draft = { id: randomUUID() };
      d.setSession(userId, { mode: 'flora_happywan45_wait_ratio', floraHappyWan45Draft: draft });
      return ctx.editMessageText(
        `🌀 HappyWAN · 45 detik · 480p · audio · Rp${d.price().toLocaleString('id-ID')} per video.\n\n` +
        `Mendukung prompt teks saja atau hingga ${FLORA_HAPPYWAN45_MAX_IMAGES} gambar awal. Pilih rasio video:`,
        ratioKeyboard(),
      );
    }

    const ratio = RATIO_CALLBACKS[data];
    if (!ratio) return;
    const session = d.getSession(userId);
    const draft = session.floraHappyWan45Draft;
    if (session.mode !== 'flora_happywan45_wait_ratio' || !draft) {
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    d.setSession(userId, {
      mode: 'flora_happywan45_wait_prompt',
      floraHappyWan45Draft: { ...draft, aspectRatio: ratio },
    });
    return ctx.editMessageText(
      `🌀 HappyWAN · 45 detik · 480p · audio · ${formatRatio(ratio)} · Rp${d.price().toLocaleString('id-ID')}\n\n` +
      `Opsional: kirim 1–${FLORA_HAPPYWAN45_MAX_IMAGES} gambar JPG/PNG. Setelah semua gambar diterima, kirim prompt teks untuk mulai.\n` +
      'Atau langsung kirim prompt untuk mode text-to-video. Maksimal 5.000 karakter.\n/menu untuk batal.',
      ratioKeyboard(ratio),
    );
  }

  const messageQueues = new Map<number, Promise<unknown>>();

  async function message(ctx: any) {
    const userId = ctx.from.id;
    const previous = messageQueues.get(userId) ?? Promise.resolve();
    const queued = previous.catch(() => {}).then(() => handleMessage(ctx));
    messageQueues.set(userId, queued);
    try {
      return await queued;
    } finally {
      if (messageQueues.get(userId) === queued) messageQueues.delete(userId);
    }
  }

  async function handleMessage(ctx: any) {
    const userId = ctx.from.id;
    const session = d.getSession(userId);
    const draft = session.floraHappyWan45Draft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    if (session.mode !== 'flora_happywan45_wait_prompt') {
      return ctx.reply('Pilih rasio video terlebih dahulu, atau /menu untuk batal.');
    }
    if (draft.submitting) return ctx.reply('Permintaan sudah mulai diproses.');

    const doc = ctx.message.document;
    const photo = ctx.message.photo?.at(-1);
    const image = photo ?? (doc && (
      ['image/jpeg', 'image/png'].includes(String(doc.mime_type ?? '').toLowerCase())
      || /\.(jpe?g|png)$/i.test(doc.file_name ?? '')
    ) ? doc : undefined);
    if (image?.file_id) {
      const images = imagesForDraft(draft);
      const pendingImages = draft.pendingImages ?? [];
      if (images.some(item => item.fileId === image.file_id)
        || pendingImages.some(item => item.fileId === image.file_id)) {
        return ctx.reply('Gambar ini sudah diterima.');
      }
      if (images.length + pendingImages.length >= FLORA_HAPPYWAN45_MAX_IMAGES) {
        return ctx.reply(`Maksimal ${FLORA_HAPPYWAN45_MAX_IMAGES} gambar. Kirim prompt teks untuk melanjutkan.`);
      }
      const declaredSize = Number(image.file_size ?? 0);
      if (!Number.isFinite(declaredSize) || declaredSize < 0 || declaredSize > MAX_IMAGE_BYTES) {
        return ctx.reply('Ukuran gambar tidak valid. Maksimal 19 MB.');
      }
      const usedMessageIds = [
        ...images.map(item => item.messageId),
        ...pendingImages.map(item => item.messageId),
      ];
      const messageId = Number(ctx.message.message_id) || Math.max(0, ...usedMessageIds) + 1;
      d.setSession(userId, {
        mode: 'flora_happywan45_wait_prompt',
        floraHappyWan45Draft: {
          ...draft,
          pendingImages: [...pendingImages, { fileId: image.file_id, messageId }],
        },
      });
      try {
        const bytes = await d.download(image.file_id, MAX_IMAGE_BYTES);
        if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('IMAGE_SIZE');
        await d.inspect(bytes);
        const current = active(userId, draft.id);
        if (!current) return;
        const currentImages = imagesForDraft(current);
        const currentPending = current.pendingImages ?? [];
        if (!currentPending.some(item => item.fileId === image.file_id)) return;
        const totalBytes = currentImages.reduce((sum, item) => sum + item.size, 0) + bytes.length;
        if (totalBytes > MAX_TOTAL_IMAGE_BYTES) throw Error('IMAGE_TOTAL_SIZE');
        const nextImages = [...currentImages, {
          fileId: image.file_id,
          messageId,
          size: bytes.length,
        }].sort((a, b) => a.messageId - b.messageId);
        d.setSession(userId, {
          mode: 'flora_happywan45_wait_prompt',
          floraHappyWan45Draft: {
            ...current,
            images: nextImages,
            pendingImages: currentPending.filter(item => item.fileId !== image.file_id),
          },
        });
        return ctx.reply(
          `✅ ${nextImages.length}/${FLORA_HAPPYWAN45_MAX_IMAGES} gambar diterima. ` +
          'Kirim gambar lain atau prompt teks untuk mulai.',
        );
      } catch (error: any) {
        const current = active(userId, draft.id);
        if (current) {
          d.setSession(userId, {
            mode: 'flora_happywan45_wait_prompt',
            floraHappyWan45Draft: {
              ...current,
              pendingImages: (current.pendingImages ?? []).filter(item => item.fileId !== image.file_id),
            },
          });
          return ctx.reply(error?.message === 'IMAGE_TOTAL_SIZE'
            ? 'Total ukuran semua gambar maksimal 100 MB. Gambar terakhir tidak ditambahkan.'
            : 'Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB per gambar.');
        }
        return;
      }
    }
    if ((draft.pendingImages?.length ?? 0) > 0) {
      return ctx.reply('Gambar masih diperiksa. Tunggu sampai semua gambar diterima.');
    }
    if (typeof ctx.message.text !== 'string') {
      return ctx.reply(
        `Kirim 1–${FLORA_HAPPYWAN45_MAX_IMAGES} gambar JPG/PNG (opsional), lalu prompt teks. ` +
        'Video dan audio referensi tidak didukung.',
      );
    }

    let prompt: string;
    try {
      prompt = validatePrompt(ctx.message.text);
    } catch (error: any) {
      return ctx.reply(error.message);
    }
    const current = active(userId, draft.id);
    if (!current || current.submitting) return;
    d.setSession(userId, {
      mode: 'flora_happywan45_wait_prompt',
      floraHappyWan45Draft: { ...current, submitting: true },
    });
    return startJob(ctx, session, current, prompt);
  }

  return { callback, message };
}

function formatRatio(ratio: FloraHappyWan45Ratio): string {
  return ratio === 'auto' ? 'otomatis' : ratio;
}
