import { randomUUID } from 'node:crypto';
import {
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
  imageFileId?: string;
  imagePending?: boolean;
  submitting?: boolean;
};

export type FloraHappyWan45Job = {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  prompt: string;
  aspectRatio: FloraHappyWan45Ratio;
  imageFileId?: string;
};

const MAX_IMAGE_BYTES = 19 * 1024 * 1024;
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
    const job: FloraHappyWan45Job = {
      userId,
      dbUserId: session.dbUserId,
      chatId: ctx.chat.id,
      statusMsgId: 0,
      prompt,
      aspectRatio: draft.aspectRatio,
      ...(draft.imageFileId ? { imageFileId: draft.imageFileId } : {}),
    };
    d.setSession(userId, { mode: 'idle', floraHappyWan45Draft: undefined });
    const refLabel = draft.imageFileId ? '1 gambar' : 'teks saja';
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
        'Mendukung prompt teks saja atau satu gambar awal. Pilih rasio video:',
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
      'Opsional: kirim satu gambar JPG/PNG untuk mode image-to-video. Setelah itu kirim prompt teks untuk mulai.\n' +
      'Atau langsung kirim prompt untuk mode text-to-video. Maksimal 5.000 karakter.\n/menu untuk batal.',
      ratioKeyboard(ratio),
    );
  }

  async function message(ctx: any) {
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
      if (draft.imagePending) return ctx.reply('Gambar masih diperiksa. Tunggu sebentar.');
      if (draft.imageFileId) return ctx.reply('HappyWAN mendukung satu gambar saja. Kirim prompt teks untuk mulai.');
      const declaredSize = Number(image.file_size ?? 0);
      if (!Number.isFinite(declaredSize) || declaredSize <= 0 || declaredSize > MAX_IMAGE_BYTES) {
        return ctx.reply('Ukuran gambar tidak valid. Maksimal 19 MB.');
      }
      d.setSession(userId, {
        mode: 'flora_happywan45_wait_prompt',
        floraHappyWan45Draft: { ...draft, imagePending: true },
      });
      try {
        const bytes = await d.download(image.file_id, MAX_IMAGE_BYTES);
        if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('IMAGE_SIZE');
        await d.inspect(bytes);
        const current = active(userId, draft.id);
        if (!current?.imagePending) return;
        d.setSession(userId, {
          mode: 'flora_happywan45_wait_prompt',
          floraHappyWan45Draft: { ...current, imageFileId: image.file_id, imagePending: false },
        });
        return ctx.reply('✅ Gambar diterima. Kirim prompt teks untuk membuat video.');
      } catch {
        const current = active(userId, draft.id);
        if (current?.imagePending) {
          d.setSession(userId, {
            mode: 'flora_happywan45_wait_prompt',
            floraHappyWan45Draft: { ...current, imagePending: false },
          });
          return ctx.reply('Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB.');
        }
        return;
      }
    }
    if (draft.imagePending) return ctx.reply('Gambar masih diperiksa. Tunggu sampai gambar diterima.');
    if (typeof ctx.message.text !== 'string') {
      return ctx.reply('Kirim satu gambar opsional, lalu prompt teks. Video dan audio referensi tidak didukung.');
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
