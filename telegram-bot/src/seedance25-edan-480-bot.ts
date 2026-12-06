import { randomUUID } from 'node:crypto';
import { SEEDANCE25_EDAN_480 } from './seedance25-edan-480';
import { validateSeedance25Prompt } from './seedance25-prompt';

export type Seedance25Edan480Mode =
  | 'seedance25_edan_480_wait_image'
  | 'seedance25_edan_480_wait_prompt';

export type Seedance25Edan480Draft = {
  id: string;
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
  imageFileId: string;
};

const MAX_IMAGE_BYTES = 19 * 1024 * 1024;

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
      `${SEEDANCE25_EDAN_480.label} · 30 detik · 480p\nHarga Rp${d.price().toLocaleString('id-ID')} per video.\n\n` +
      'Kirim 1 gambar JPG/PNG sebagai acuan. Rasio video 16:9. Maksimal 19 MB.\n' +
      'Setelah gambar diterima, kirim prompt teks. /menu untuk batal.',
    );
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
      if (!file?.file_id) return ctx.reply('Kirim 1 gambar JPG/PNG sebagai acuan.');
      if (draft.pending) return ctx.reply('Gambar masih diperiksa. Tunggu sebentar.');
      if (draft.imageFileId) return ctx.reply('Gambar sudah diterima. Kirim prompt teks.');

      const size = Number(file.file_size ?? 0);
      if (!Number.isFinite(size) || size <= 0 || size > MAX_IMAGE_BYTES) {
        return ctx.reply('Ukuran gambar tidak valid. Maksimal 19 MB.');
      }
      d.setSession(userId, {
        mode: 'seedance25_edan_480_wait_image',
        seedance25Edan480Draft: { ...draft, pending: true },
      });
      try {
        const bytes = await d.download(file.file_id, MAX_IMAGE_BYTES);
        if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw Error('EDAN_IMAGE_SIZE');
        await d.inspect(bytes);
        const current = active(userId, draft.id, 'seedance25_edan_480_wait_image');
        if (!current?.pending) return;
        d.setSession(userId, {
          mode: 'seedance25_edan_480_wait_prompt',
          seedance25Edan480Draft: { id: draft.id, imageFileId: file.file_id, imageSize: bytes.length },
        });
        return ctx.reply(
          `1 gambar diterima. ${SEEDANCE25_EDAN_480.label} · 30 detik · 480p · rasio 16:9 · ` +
          `Rp${d.price().toLocaleString('id-ID')}.\n\nKirim prompt teks (3–20.000 karakter).`,
        );
      } catch {
        const current = active(userId, draft.id, 'seedance25_edan_480_wait_image');
        if (current) {
          d.setSession(userId, {
            mode: 'seedance25_edan_480_wait_image',
            seedance25Edan480Draft: { id: draft.id },
          });
          return ctx.reply('Gambar tidak valid. Kirim JPG/PNG maksimal 19 MB.');
        }
      }
      return;
    }

    if (session.mode !== 'seedance25_edan_480_wait_prompt') {
      return ctx.reply('Pilih varian ini dari menu terlebih dahulu.');
    }
    if (typeof ctx.message.text !== 'string') {
      return ctx.reply('Kirim prompt teks setelah gambar acuan diterima.');
    }
    let prompt: string;
    try {
      prompt = validateSeedance25Prompt(ctx.message.text);
    } catch (error: any) {
      return ctx.reply(error.message);
    }
    if (!draft.imageFileId || !session.dbUserId) {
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
      imageFileId: draft.imageFileId,
    };
    d.setSession(userId, { mode: 'idle', seedance25Edan480Draft: undefined });
    const status = await ctx.reply(`${SEEDANCE25_EDAN_480.label} sedang diproses · 30 detik · 480p.`);
    job.statusMsgId = status.message_id;
    void d.run(job).catch(d.failed);
  }

  return { callback, message };
}
