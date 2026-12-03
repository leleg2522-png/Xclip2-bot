import type { MageSeedance25 } from './mage-seedance25';
import { mageP2Config, mageP2Prompt, validateMageP2References } from './mage-seedance25';
import type { P2Job } from './seedance25-edan-bot';
import type { MageP2Orders } from './mage-p2-orders';

type Dependencies = {
  orders: MageP2Orders;
  client: Pick<MageSeedance25, 'fingerprint' | 'upload' | 'quote' | 'submit' | 'progress'>;
  charge(job: P2Job, price: number, debit: () => Promise<boolean>): Promise<{ ok: boolean; reason?: string }>;
  release(userId: number): void;
  download(fileId: string): Promise<Buffer>;
  inspect(bytes: Buffer): Promise<'image/jpeg' | 'image/png'>;
  finish(job: P2Job, url: string): Promise<{ url: string; upscaled: boolean }>;
  deliver(job: P2Job, url: string): Promise<boolean>;
  status(job: P2Job, message: string): Promise<void>;
  refunded(chatId: number, price: number): Promise<void>;
  success(job: P2Job): Promise<void>;
  log(code: string): void;
  sleep?(ms: number): Promise<void>;
  now?(): number;
};

export class MageP2Runner {
  constructor(private readonly deps: Dependencies) {}
  async run(job: P2Job, price: number) {
    const d = this.deps;
    // Includes server-side validation, not just the Telegram wizard checks.
    try {
      validateMageP2References(job.refs);
      mageP2Prompt(job.prompt, job.refs.length);
      if (!['16:9', '9:16'].includes(job.ratio)) throw Error();
    } catch {
      await d.status(job, 'P2 memerlukan 1–10 gambar JPG/PNG dan prompt teks/TXT yang valid. Saldo belum dipotong.');
      return;
    }
    const id = `${job.chatId}:${job.statusMsgId}`;
    await d.orders.lock(id, async order => {
      let charged = false, delivered = false;
      try {
        const keyHash = d.client.fingerprint();
        const charge = await d.charge(job, price, () => order.create({
          user_id: job.dbUserId, chat_id: String(job.chatId), status_message_id: job.statusMsgId,
          price, key_hash: keyHash,
        }));
        if (!charge.ok) {
          await d.status(job, charge.reason === 'busy'
            ? 'Masih ada proses aktif. Tunggu salah satu selesai.'
            : 'Saldo tidak cukup, order sudah diproses, atau penyimpanan belum siap. Periksa /saldo.');
          return;
        }
        charged = true;
        await d.status(job, 'Seedance 2.5 P2: mengunggah gambar referensi...');
        const images: string[] = [];
        let total = 0;
        for (const ref of [...job.refs].sort((a, b) => a.order - b.order)) {
          const bytes = await d.download(ref.fileId);
          total += bytes.length;
          if (!bytes.length || bytes.length > 19 * 1024 * 1024 || total > 100 * 1024 * 1024) throw Error('MAGE_IMAGE_SIZE_INVALID');
          images.push(await d.client.upload(bytes, await d.inspect(bytes)));
        }
        const config = mageP2Config(job.prompt, job.ratio, images);
        const providerId = await order.accountLock(async () => {
          const quote = await d.client.quote(config);
          const token = await order.submitting(quote);
          const accepted = await d.client.submit(config, token);
          await order.accepted(accepted);
          return accepted;
        });
        await d.status(job, 'Seedance 2.5 P2 sedang membuat video. Hasil dikirim setelah proses 1080p selesai.');
        const now = d.now ?? Date.now, sleep = d.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
        const deadline = now() + 20 * 60 * 1000;
        let source: string | undefined;
        while (now() < deadline) {
          const result = await d.client.progress(providerId);
          if (result.status === 'failed') throw Error('MAGE_GENERATION_FAILED');
          if (result.status === 'completed') { source = result.url; break; }
          await sleep(15000);
        }
        if (!source) throw Error('MAGE_GENERATION_TIMEOUT');
        await order.stage('finishing');
        const finalVideo = await d.finish(job, source);
        if (!finalVideo.upscaled || !finalVideo.url) throw Error('MAGE_1080_FINISH_FAILED');
        await order.stage('delivering');
        delivered = await d.deliver(job, finalVideo.url);
        if (!delivered) throw Error('MAGE_DELIVERY_FAILED');
        // No second send or refund if Telegram acknowledged delivery but the
        // subsequent DB acknowledgement failed. Recovery refunds uncertainty.
        await order.stage('delivered');
        await d.success(job).catch(() => {});
      } catch {
        d.log('P2 generation/finishing/delivery failed; upstream details withheld');
        if (charged && !delivered) await d.status(job, 'Seedance 2.5 P2 tidak berhasil dikirim. Pengembalian saldo sedang diproses.').catch(() => {});
      } finally {
        try {
          if (charged && !delivered) {
            const refunded = await order.refund();
            if (refunded) await d.refunded(Number(refunded.chat_id), refunded.price).catch(() => {});
          }
        } finally { if (charged) d.release(job.dbUserId); }
      }
    });
  }
}
