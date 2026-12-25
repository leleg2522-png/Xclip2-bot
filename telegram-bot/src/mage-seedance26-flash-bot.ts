import { randomUUID } from 'node:crypto';
import {
  MAGE_SEEDANCE26_FLASH_MAX_IMAGES,
  MAGE_SEEDANCE26_FLASH_MAX_PROMPT_CHARS,
  MAGE_SEEDANCE26_FLASH_PRICE,
  MAGE_SEEDANCE26_FLASH_RATIOS,
  type MageSeedance26FlashRatio,
} from './mage-seedance26-flash';

export type MageSeedance26FlashMode = 'mage_s26f_wait_ratio' | 'mage_s26f_wait_input';
export type MageSeedance26FlashDraft = {
  id: string;
  ratio?: MageSeedance26FlashRatio;
  imageFileIds: string[];
  submitting?: boolean;
};
export type MageSeedance26FlashJob = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  ratio?: MageSeedance26FlashRatio;
  imageFileIds: string[];
  product?: 'seedance26_flash' | 'seedance25_p3_i2v';
};

const ratioCallbacks = new Map<string, MageSeedance26FlashRatio | undefined>([
  ['mage_s26f_ratio_default', undefined],
  ...MAGE_SEEDANCE26_FLASH_RATIOS.map(ratio => [`mage_s26f_ratio_${ratio.replace(':', '_')}`, ratio] as const),
]);

function ratioKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Default (16:9)', callback_data: 'mage_s26f_ratio_default' }],
        ...[MAGE_SEEDANCE26_FLASH_RATIOS.slice(0, 2), MAGE_SEEDANCE26_FLASH_RATIOS.slice(2)].map(group =>
          group.map(ratio => ({
            text: ratio,
            callback_data: `mage_s26f_ratio_${ratio.replace(':', '_')}`,
          }))),
        [{ text: '🏠 Menu Utama', callback_data: 'back_main' }],
      ],
    },
  };
}

export function createMageSeedance26FlashBot(d: {
  getSession(id: number): {
    mode: string;
    dbUserId?: number;
    mageSeedance26FlashDraft?: MageSeedance26FlashDraft;
  };
  setSession(id: number, patch: {
    mode: MageSeedance26FlashMode | 'idle';
    mageSeedance26FlashDraft?: MageSeedance26FlashDraft;
    generationDraft?: boolean;
    generationDraftKind?: any;
  }): void;
  available(): boolean | Promise<boolean>;
  cooldownMs(userId: number): number;
  formatCooldown(ms: number): string;
  download(fileId: string, maxBytes: number): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<void>;
  run(job: MageSeedance26FlashJob): Promise<void>;
  failed(): void;
}) {
  async function callback(ctx: any, data: string) {
    const userId = ctx.from.id;
    if (data === 'mode_mage_seedance26_flash') {
      if (!await d.available()) {
        d.setSession(userId, {
          mode: 'idle',
          mageSeedance26FlashDraft: undefined,
          generationDraft: false,
          generationDraftKind: undefined,
        });
        return ctx.reply('Seedance 2.6 Flash sedang tidak tersedia. Saldo belum dipotong.');
      }
      d.setSession(userId, {
        mode: 'mage_s26f_wait_ratio',
        mageSeedance26FlashDraft: { id: randomUUID(), imageFileIds: [] },
      });
      return ctx.editMessageText(
        `Seedance 2.6 Flash · 30 detik · 720p · Rp${MAGE_SEEDANCE26_FLASH_PRICE.toLocaleString('id-ID')} per video.\n` +
        'Pilih rasio (opsional; default 16:9):',
        ratioKeyboard(),
      );
    }

    const ratio = ratioCallbacks.get(data);
    if (!ratioCallbacks.has(data)) return;
    const session = d.getSession(userId);
    const draft = session.mageSeedance26FlashDraft;
    if (session.mode !== 'mage_s26f_wait_ratio' || !draft) {
      return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    }
    d.setSession(userId, {
      mode: 'mage_s26f_wait_input',
      mageSeedance26FlashDraft: { ...draft, ratio },
    });
    return ctx.editMessageText(
      `Seedance 2.6 Flash · 30 detik · 720p · Rp${MAGE_SEEDANCE26_FLASH_PRICE.toLocaleString('id-ID')}\n\n` +
      'Kirim prompt teks untuk T2V. Untuk I2V, kirim 1–10 gambar JPG/PNG terlebih dahulu, lalu prompt.\n' +
      'Setiap gambar yang diterima bisa diikuti gambar berikutnya; prompt akan mulai proses.\n/menu untuk batal.',
    );
  }

  async function message(ctx: any) {
    const userId = ctx.from.id;
    const session = d.getSession(userId);
    const draft = session.mageSeedance26FlashDraft;
    if (!draft) return ctx.reply('Sesi tidak lengkap. Mulai lagi dari /menu.');
    if (session.mode === 'mage_s26f_wait_ratio') return ctx.reply('Pilih rasio melalui tombol di atas.');
    if (session.mode !== 'mage_s26f_wait_input') {
      return ctx.reply('Pilih Seedance 2.6 Flash dari menu terlebih dahulu.');
    }
    if (draft.submitting) return ctx.reply('Permintaan sedang diproses.');

    const document = ctx.message.document;
    const photo = ctx.message.photo?.at(-1);
    const image = photo ?? (document && (
      ['image/jpeg', 'image/png'].includes(document.mime_type)
      || /\.(jpe?g|png)$/i.test(document.file_name ?? '')
    ) ? document : undefined);

    if (image?.file_id) {
      if (draft.imageFileIds.length >= MAGE_SEEDANCE26_FLASH_MAX_IMAGES) {
        return ctx.reply(`Maksimal ${MAGE_SEEDANCE26_FLASH_MAX_IMAGES} gambar. Kirim prompt untuk mulai.`);
      }
      const size = Number(image.file_size ?? 0);
      if (!Number.isFinite(size) || size < 0 || size > 19 * 1024 * 1024) {
        return ctx.reply('Gambar harus JPG/PNG dan maksimal 19 MB.');
      }
      if (draft.imageFileIds.includes(image.file_id)) return ctx.reply('Gambar ini sudah diterima.');
      d.setSession(userId, {
        mode: 'mage_s26f_wait_input',
        mageSeedance26FlashDraft: { ...draft, submitting: true },
      });
      try {
        const bytes = await d.download(image.file_id, 19 * 1024 * 1024);
        if (!bytes.length || bytes.length > 19 * 1024 * 1024) throw Error();
        await d.inspect(bytes);
        const current = d.getSession(userId).mageSeedance26FlashDraft;
        if (!current || current.id !== draft.id) return;
        const imageFileIds = [...current.imageFileIds, image.file_id];
        d.setSession(userId, {
          mode: 'mage_s26f_wait_input',
          mageSeedance26FlashDraft: { ...current, imageFileIds, submitting: false },
        });
        const remaining = MAGE_SEEDANCE26_FLASH_MAX_IMAGES - imageFileIds.length;
        return ctx.reply(
          `Gambar ${imageFileIds.length}/${MAGE_SEEDANCE26_FLASH_MAX_IMAGES} diterima.` +
          (remaining ? ' Kirim gambar lagi atau prompt untuk mulai.' : ' Kirim prompt untuk mulai.'),
        );
      } catch {
        const current = d.getSession(userId).mageSeedance26FlashDraft;
        if (current?.id === draft.id) {
          d.setSession(userId, {
            mode: 'mage_s26f_wait_input',
            mageSeedance26FlashDraft: { ...current, submitting: false },
          });
        }
        return ctx.reply('Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB.');
      }
    }

    if (typeof ctx.message.text !== 'string' || !ctx.message.text.trim()) {
      return ctx.reply('Kirim prompt teks, atau gambar JPG/PNG terlebih dahulu lalu prompt.');
    }
    const prompt = ctx.message.text.trim();
    if (prompt.length > MAGE_SEEDANCE26_FLASH_MAX_PROMPT_CHARS) {
      return ctx.reply(`Prompt terlalu panjang. Maksimal ${MAGE_SEEDANCE26_FLASH_MAX_PROMPT_CHARS.toLocaleString('id-ID')} karakter.`);
    }
    if (!session.dbUserId) return ctx.reply('Sesi login tidak lengkap. Mulai lagi dari /menu.');
    const cooldown = d.cooldownMs(userId);
    if (cooldown > 0) {
      d.setSession(userId, { mode: 'idle', mageSeedance26FlashDraft: undefined });
      return ctx.reply(`Tunggu ${d.formatCooldown(cooldown)} sebelum membuat video lagi.`);
    }

    d.setSession(userId, {
      mode: 'idle',
      mageSeedance26FlashDraft: undefined,
      generationDraft: false,
      generationDraftKind: undefined,
    });
    const status = await ctx.reply('Seedance 2.6 Flash sedang disiapkan · 30 detik · 720p.');
    void d.run({
      userId,
      dbUserId: session.dbUserId,
      chatId: ctx.chat.id,
      statusMsgId: status.message_id,
      prompt,
      ratio: draft.ratio,
      imageFileIds: [...draft.imageFileIds],
      product: 'seedance26_flash',
    }).catch(d.failed);
  }

  return { callback, message };
}
