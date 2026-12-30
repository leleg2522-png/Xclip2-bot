import { randomUUID } from 'node:crypto';
import { Markup } from 'telegraf';
import { BUDGET_VIDEO_MAX_PROMPT_CHARS, BUDGET_VIDEO_MODELS, isBudgetVideoModel, type BudgetVideoInput, type BudgetVideoModel, type VideoImage, type VideoReference, type VideoRatio } from './budget-video-api';
import { decodeSeedance25Txt, validateSeedance25TxtDocument } from './seedance25-prompt';

export const MAX_TELEGRAM_VIDEO_REFERENCE_BYTES = 20 * 1024 * 1024;
export type BudgetVideoMode = 'budget_video_ratio' | 'budget_video_media' | 'budget_video_image' | 'budget_video_video' | 'budget_video_end' | 'budget_video_prompt';
export interface BudgetVideoDraft {
  id: string; model: BudgetVideoModel; ratio?: VideoRatio; images: VideoImage[]; videos: VideoReference[]; loading?: boolean;
}
export function createBudgetVideoBot(deps: {
  session(id: number): { mode: string; dbUserId?: number; budgetVideo?: BudgetVideoDraft };
  set(id: number, data: any): void;
  download(ctx: any, fileId: string): Promise<VideoImage>;
  downloadVideo(ctx: any, fileId: string, mime: string): Promise<VideoReference>;
  downloadPrompt(ctx: any, fileId: string, maxBytes: number): Promise<Buffer>;
  run(ctx: any, dbUserId: number, input: BudgetVideoInput, statusId: number): Promise<void>;
  error(error: unknown): void;
}) {
  function active(id: number, token: string) {
    const s = deps.session(id);
    return s.mode.startsWith('budget_video_') && s.budgetVideo?.id === token ? s.budgetVideo : undefined;
  }
  const controls = (draft: BudgetVideoDraft, end: boolean, finishImages = false, finishVideos = false) => Markup.inlineKeyboard([
    ...(end ? [[Markup.button.callback('Tanpa Foto Akhir', `bvideo_skip:${draft.id}`)]] : []),
    ...(!end && !finishImages && !draft.images.length && !BUDGET_VIDEO_MODELS[draft.model].imageRequired
      ? [[Markup.button.callback('Prompt Saja', `bvideo_skip:${draft.id}`)]] : []),
    ...(finishImages ? [[Markup.button.callback('Selesai Unggah Foto', `bvideo_images_done:${draft.id}`)]] : []),
    ...(finishVideos ? [[Markup.button.callback('Selesai Unggah Video', `bvideo_videos_done:${draft.id}`)]] : []),
    [Markup.button.callback('Batal · Menu Utama', 'back_main')],
  ]);
  async function callback(ctx: any, data: string) {
    const id = ctx.from.id;
    if (data.startsWith('mode_bvideo_')) {
      const model = data.slice('mode_bvideo_'.length);
      if (!isBudgetVideoModel(model)) return ctx.reply('Model tidak ditemukan. Gunakan /menu.');
      const draft: BudgetVideoDraft = { id: randomUUID(), model, images: [], videos: [] };
      deps.set(id, { mode: 'budget_video_ratio', budgetVideo: draft });
      const c = BUDGET_VIDEO_MODELS[model];
      return ctx.editMessageText(`${c.label} · ${c.duration} detik · ${c.quality}\nHarga Rp${c.price.toLocaleString('id-ID')}/video. Gagal generate atau gagal kirim = saldo kembali.\n\nPilih rasio:`,
        Markup.inlineKeyboard([
          ...(['9:16','16:9','1:1'] as const).map(r => [Markup.button.callback(r, `bvideo_ratio_${r.replace(':','')}:${draft.id}`)]),
          [Markup.button.callback('Batal · Menu Utama', 'back_main')],
        ]));
    }
    const [action, token] = data.split(':');
    const draft = active(id, token);
    if (!draft) return ctx.reply('Tombol ini sudah tidak aktif. Gunakan /menu.');
    if (draft.loading) return ctx.reply('Input masih diperiksa. Tunggu sebentar.');
    if (action.startsWith('bvideo_ratio_') && deps.session(id).mode === 'budget_video_ratio') {
      const ratio = ({ '916':'9:16', '169':'16:9', '11':'1:1' } as const)[action.slice('bvideo_ratio_'.length) as '916'];
      if (!ratio) return;
      if (draft.model === 'muse2') {
        deps.set(id, { mode: 'budget_video_media', budgetVideo: { ...draft, ratio } });
        return ctx.editMessageText('Pilih jenis referensi untuk MUSE 2:',
          Markup.inlineKeyboard([
            [Markup.button.callback('Foto Referensi · maks. 10', `bvideo_media_images:${draft.id}`)],
            [Markup.button.callback('Video Referensi · maks. 5', `bvideo_media_videos:${draft.id}`)],
            [Markup.button.callback('Prompt Saja', `bvideo_media_prompt:${draft.id}`)],
            [Markup.button.callback('Batal · Menu Utama', 'back_main')],
          ]));
      }
      deps.set(id, { mode: 'budget_video_image', budgetVideo: { ...draft, ratio } });
      return ctx.editMessageText(`Kirim foto awal JPG/PNG/WebP, maksimal 10 MB${BUDGET_VIDEO_MODELS[draft.model].maxImages > 1 ? `, maksimal ${BUDGET_VIDEO_MODELS[draft.model].maxImages} foto` : ''}.` +
        (BUDGET_VIDEO_MODELS[draft.model].imageRequired ? '' : '\nAtau pilih Prompt Saja untuk text-to-video.'), controls(draft, false));
    }
    if (action === 'bvideo_media_images' && draft.model === 'muse2' && deps.session(id).mode === 'budget_video_media') {
      deps.set(id, { mode: 'budget_video_image' });
      return ctx.editMessageText('Kirim foto JPG/PNG/WebP, maksimal 10 MB per foto, sampai 10 foto. Pilih Selesai Unggah Foto setelah selesai.',
        controls(draft, false, true));
    }
    if (action === 'bvideo_media_videos' && draft.model === 'muse2' && deps.session(id).mode === 'budget_video_media') {
      deps.set(id, { mode: 'budget_video_video' });
      return ctx.editMessageText('Kirim video MP4/WebM/MOV, maksimal 20 MB per file melalui bot Telegram dan sampai 5 video. Disarankan tiap video minimal 4 detik dan totalnya maksimal 30 detik. Tekan Selesai Unggah Video setelah selesai.',
        controls(draft, false, false, true));
    }
    if (action === 'bvideo_media_prompt' && draft.model === 'muse2' && deps.session(id).mode === 'budget_video_media') {
      deps.set(id, { mode: 'budget_video_prompt' });
      return ctx.editMessageText('Kirim prompt videonya sebagai pesan teks atau file .txt UTF-8 (maksimal 20.000 karakter). /menu untuk batal.');
    }
    if (action === 'bvideo_images_done' && deps.session(id).mode === 'budget_video_image'
      && draft.model === 'muse2' && draft.images.length > 0) {
      deps.set(id, { mode: 'budget_video_prompt' });
      return ctx.reply('Foto referensi selesai. Kirim prompt teks atau file .txt UTF-8 (maksimal 20.000 karakter). /menu untuk batal.');
    }
    if (action === 'bvideo_videos_done' && deps.session(id).mode === 'budget_video_video'
      && draft.model === 'muse2' && draft.videos.length > 0) {
      deps.set(id, { mode: 'budget_video_prompt' });
      return ctx.reply('Video referensi selesai. Kirim prompt teks atau file .txt UTF-8 (maksimal 20.000 karakter). /menu untuk batal.');
    }
    if (action === 'bvideo_skip' && (deps.session(id).mode === 'budget_video_end'
      || (deps.session(id).mode === 'budget_video_image' && !draft.images.length && !BUDGET_VIDEO_MODELS[draft.model].imageRequired))) {
      deps.set(id, { mode: 'budget_video_prompt' });
      return ctx.editMessageText('Kirim prompt teks atau file .txt UTF-8 (maksimal 20.000 karakter). /menu untuk batal.');
    }
    return ctx.reply('Pilihan sudah tidak aktif. Ikuti langkah yang sedang berjalan.');
  }
  async function message(ctx: any) {
    const id = ctx.from.id, session = deps.session(id), draft = session.budgetVideo;
    if (!draft) return ctx.reply('Draft tidak ditemukan. Gunakan /menu.');
    const msg = ctx.message;
    if (draft.loading) return ctx.reply('Input masih diperiksa. Tunggu sebentar.');
    if (session.mode === 'budget_video_video' && draft.model === 'muse2') {
      const candidate = msg.video ?? msg.document;
      const mime = msg.video?.mime_type ?? msg.document?.mime_type;
      if (!candidate || !['video/mp4','video/webm','video/quicktime'].includes(mime ?? '')) {
        return ctx.reply('Kirim video MP4/WebM/MOV, maksimal 20 MB per file melalui bot Telegram.');
      }
      if ((candidate.file_size ?? 0) > MAX_TELEGRAM_VIDEO_REFERENCE_BYTES) return ctx.reply('Ukuran video maksimal 20 MB melalui bot Telegram.');
      if (draft.videos.length >= BUDGET_VIDEO_MODELS.muse2.maxVideos) {
        deps.set(id, { mode: 'budget_video_prompt' });
        return ctx.reply('Batas 5 video referensi tercapai. Kirim prompt teks atau file .txt UTF-8.');
      }
      deps.set(id, { budgetVideo: { ...draft, loading: true } });
      let video: VideoReference;
      try { video = await deps.downloadVideo(ctx, candidate.file_id, mime!); }
      catch {
        if (active(id, draft.id)) deps.set(id, { budgetVideo: { ...draft, loading: false } });
        return ctx.reply('Video tidak bisa dibaca. Gunakan MP4/WebM/MOV maksimal 20 MB.');
      }
      if (!active(id, draft.id)) return;
      const next = { ...draft, loading: false, videos: [...draft.videos, video] };
      const hasMore = next.videos.length < BUDGET_VIDEO_MODELS.muse2.maxVideos;
      deps.set(id, { mode: hasMore ? 'budget_video_video' : 'budget_video_prompt', budgetVideo: next });
      return ctx.reply(hasMore
        ? `Video diterima (${next.videos.length}/5). Kirim video lain atau tekan Selesai Unggah Video.`
        : 'Batas 5 video referensi tercapai. Kirim prompt teks atau file .txt UTF-8.',
      hasMore ? controls(next, false, false, true) : undefined);
    }
    if (session.mode === 'budget_video_image' || session.mode === 'budget_video_end') {
      const file = msg.photo?.at(-1) ?? msg.document;
      if (!file || (msg.document && !['image/jpeg','image/png','image/webp'].includes(msg.document.mime_type))) {
        return ctx.reply('Kirim foto JPG/PNG/WebP, maksimal 10 MB.');
      }
      if (file.file_size > 10 * 1024 * 1024) return ctx.reply('Foto maksimal 10 MB.');
      deps.set(id, { budgetVideo: { ...draft, loading: true } });
      let image: VideoImage;
      try { image = await deps.download(ctx, file.file_id); }
      catch {
        if (active(id, draft.id)) deps.set(id, { budgetVideo: { ...draft, loading: false } });
        return ctx.reply('Foto tidak bisa dibaca. Gunakan JPG/PNG/WebP maksimal 10 MB.');
      }
      if (!active(id, draft.id)) return;
      const next = { ...draft, loading: false, images: [...draft.images, image] };
      const config = BUDGET_VIDEO_MODELS[draft.model];
      const wantEnd = config.endFrame && next.images.length === 1;
      const wantsMoreImages = draft.model === 'muse2' && next.images.length < config.maxImages;
      deps.set(id, { mode: wantEnd || wantsMoreImages ? (wantEnd ? 'budget_video_end' : 'budget_video_image') : 'budget_video_prompt', budgetVideo: next });
      return ctx.reply(wantEnd ? 'Foto awal diterima. Kirim foto akhir opsional, atau pilih Tanpa Foto Akhir.'
        : wantsMoreImages ? `Foto diterima (${next.images.length}/${config.maxImages}). Kirim foto lain atau tekan Selesai Unggah Foto.`
        : 'Foto diterima. Kirim prompt teks atau file .txt UTF-8 (maksimal 20.000 karakter). /menu untuk batal.',
      wantEnd ? controls(next, true) : wantsMoreImages ? controls(next, false, true) : undefined);
    }
    if (session.mode !== 'budget_video_prompt') return ctx.reply('Pilih rasio terlebih dahulu.');
    let prompt: string;
    if (typeof msg.text === 'string') {
      prompt = msg.text.trim();
      if (!prompt || prompt.length > BUDGET_VIDEO_MAX_PROMPT_CHARS) {
        return ctx.reply('Kirim prompt teks 1–20.000 karakter atau file .txt UTF-8.');
      }
    } else if (msg.document) {
      const doc = msg.document;
      try {
        validateSeedance25TxtDocument(doc, BUDGET_VIDEO_MAX_PROMPT_CHARS);
      } catch (error: any) {
        return ctx.reply(error.message);
      }
      deps.set(id, { budgetVideo: { ...draft, loading: true } });
      let buffer: Buffer;
      try {
        buffer = await deps.downloadPrompt(ctx, doc.file_id, BUDGET_VIDEO_MAX_PROMPT_CHARS * 4 + 3);
      } catch {
        if (!active(id, draft.id)) return;
        deps.set(id, { budgetVideo: { ...draft, loading: false } });
        return ctx.reply('File .txt tidak bisa dibaca atau diunduh. Kirim ulang sebagai UTF-8, maksimal 20.000 karakter.');
      }
      if (!active(id, draft.id) || deps.session(id).mode !== 'budget_video_prompt') return;
      try {
        prompt = decodeSeedance25Txt(buffer, BUDGET_VIDEO_MAX_PROMPT_CHARS);
      } catch (error: any) {
        deps.set(id, { budgetVideo: { ...draft, loading: false } });
        return ctx.reply(error.message);
      }
    } else {
      return ctx.reply('Kirim prompt teks atau file .txt UTF-8 berisi 1–20.000 karakter.');
    }
    if (!session.dbUserId || !draft.ratio) return ctx.reply('Akun atau draft belum siap. Gunakan /menu.');
    const input: BudgetVideoInput = { model: draft.model, ratio: draft.ratio, prompt, images: draft.images, videos: draft.videos };
    // Clear synchronously before the first await: duplicate prompts cannot submit twice.
    deps.set(id, { mode: 'idle', budgetVideo: undefined, generationDraft: false, generationDraftKind: undefined });
    const price = BUDGET_VIDEO_MODELS[input.model].price;
    const status = await ctx.reply(`Memproses video. Harga Rp${price.toLocaleString('id-ID')}; hasil akan dikirim otomatis.`);
    void deps.run(ctx, session.dbUserId, input, status.message_id).catch(deps.error);
  }
  return { callback, message };
}

export async function executeBudgetVideoOrder(input: BudgetVideoInput, deps: {
  charge(): Promise<{ ok: true } | { ok: false; reason: 'busy' | 'insufficient' | 'error' }>;
  rejected(reason: 'busy' | 'insufficient' | 'error'): Promise<void>;
  generate(): Promise<string>; deliver(url: string): Promise<boolean>;
  refund(): Promise<void>; refunded(): Promise<void>; failed(error: unknown): Promise<void>;
  release(): void;
}) {
  const charge = await deps.charge();
  if (!charge.ok) { await deps.rejected(charge.reason); return; }
  let delivered = false;
  try {
    delivered = await deps.deliver(await deps.generate());
    if (!delivered) throw Error('VIDEO_DELIVERY_FAILED');
  } catch (error) { await deps.failed(error); }
  finally {
    try {
      if (!delivered) { await deps.refund(); await deps.refunded(); }
    } finally { deps.release(); }
  }
}
