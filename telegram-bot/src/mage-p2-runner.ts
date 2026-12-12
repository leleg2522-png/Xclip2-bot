import type { MageSeedance25 } from './mage-seedance25';
import {
  MageKeyError, MAGE_P2_MAX_GEMS, mageP2Config, mageP2FlashConfig, mageP2Prompt,
  validateMageP2References,
} from './mage-seedance25';
import type { MageKeyPool } from './mage-key-pool';
import type { P2Job } from './seedance25-edan-bot';
import type { MageP2Orders } from './mage-p2-orders';
import { mageP2Diagnostic } from './mage-p2-diagnostic';
import { randomUUID } from 'node:crypto';

type Dependencies = {
  orders: MageP2Orders;
  client: Pick<MageSeedance25, 'fingerprint' | 'upload' | 'quote' | 'submit' | 'progress'>;
  pool?: Pick<MageKeyPool, 'reserve' | 'mark'> & Partial<Pick<MageKeyPool, 'reserveFlash'>>;
  clientFor?(key: string): Pick<MageSeedance25, 'check' | 'fingerprint' | 'upload' | 'quote' | 'submit' | 'progress'>;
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
    const product = job.product ?? 'standard';
    const duration = job.duration ?? 30;
    const label = product === 'flash' ? 'Seedance 2.5 Flash P2' : 'Seedance 2.5 P2';
    const minGems = product === 'flash' ? (duration === 15 ? 1575 : 3150) : MAGE_P2_MAX_GEMS;
    const trace = randomUUID();
    let stage = 'validation', accepted = false;
    const logFailure = (error: unknown, charged: boolean, delivered: boolean) => {
      // Observability must never interrupt delivery, wallet refund or release.
      try { d.log(`P2 failed ${JSON.stringify({ trace, stage, charged, delivered, providerAccepted: accepted, ...mageP2Diagnostic(error) })}`); }
      catch {}
    };
    // Includes server-side validation, not just the Telegram wizard checks.
    try {
      validateMageP2References(job.refs);
      mageP2Prompt(job.prompt, job.refs.length);
      if (!['16:9', '9:16'].includes(job.ratio)) throw Error();
    } catch (error) {
      logFailure(error, false, false);
      await d.status(job, 'P2 memerlukan 1–10 gambar JPG/PNG dan prompt teks/TXT yang valid. Saldo belum dipotong.');
      return;
    }
    const id = `${job.chatId}:${job.statusMsgId}`;
    await d.orders.lock(id, async order => {
      let charged = false, delivered = false;
      let keyHash: string | undefined;
      const tried: string[] = [];
      const select = async () => {
        stage = 'key_selection';
        if (!d.pool) return { hash: d.client.fingerprint(), client: d.client };
        while (tried.length < 100) {
          const entry = product === 'flash' && d.pool.reserveFlash
            ? await d.pool.reserveFlash(tried)
            : await d.pool.reserve(tried);
          if (!entry) throw Error('MAGE_POOL_EMPTY');
          tried.push(entry.hash);
          if (!d.clientFor) throw Error('MAGE_POOL_FACTORY_REQUIRED');
          const client = d.clientFor(entry.key);
          try {
            stage = 'account_check';
            const gems = await client.check();
            if (gems < minGems) { await d.pool.mark(entry.hash, 'low_credit', gems); continue; }
            await d.pool.mark(entry.hash, gems >= MAGE_P2_MAX_GEMS ? 'available' : 'low_credit', gems);
            return { hash: entry.hash, client };
          } catch (error) {
            if (error instanceof MageKeyError && error.kind !== 'unavailable' && error.safeToRotate) {
              await d.pool.mark(entry.hash, error.kind); continue;
            }
            throw error;
          }
        }
        throw Error('MAGE_POOL_ATTEMPT_LIMIT');
      };
      try {
        let selected = await select();
        keyHash = selected.hash;
        let client = selected.client;
        stage = 'charging';
        const charge = await d.charge(job, price, () => order.create({
          user_id: job.dbUserId, chat_id: String(job.chatId), status_message_id: job.statusMsgId,
          price, key_hash: selected.hash,
        }));
        if (!charge.ok) {
          await d.status(job, charge.reason === 'busy'
            ? 'Masih ada proses aktif. Tunggu salah satu selesai.'
            : 'Saldo tidak cukup, order sudah diproses, atau penyimpanan belum siap. Periksa /saldo.');
          return;
        }
        charged = true;
        await d.status(job, `${label}: mengunggah gambar referensi...`);
        const inputs: { bytes: Buffer; mime: 'image/jpeg' | 'image/png' }[] = [];
        let total = 0;
        for (const ref of [...job.refs].sort((a, b) => a.order - b.order)) {
          stage = 'reference_download';
          const bytes = await d.download(ref.fileId);
          total += bytes.length;
          if (!bytes.length || bytes.length > 19 * 1024 * 1024 || total > 100 * 1024 * 1024) throw Error('MAGE_IMAGE_SIZE_INVALID');
          stage = 'reference_inspect';
          inputs.push({ bytes, mime: await d.inspect(bytes) });
        }
        let providerId: string;
        for (;;) {
          let submitStarted = false;
          try {
            const images: string[] = [];
            stage = 'reference_upload';
            for (const input of inputs) images.push(await client.upload(input.bytes, input.mime));
            const config = product === 'flash'
              ? mageP2FlashConfig(job.prompt, job.ratio, images, duration as 15 | 30)
              : mageP2Config(job.prompt, job.ratio, images);
            providerId = await order.accountLock(async () => {
              stage = 'quote';
              const quote = await client.quote(config);
              // From this marker onward, no key rotation or paid replay.
              submitStarted = true;
              stage = 'submit_marker';
              const token = await order.submitting(quote);
              stage = 'submit';
              const taskId = await client.submit(config, token);
              accepted = true;
              stage = 'acceptance_save';
              await order.accepted(taskId);
              return taskId;
            });
            accepted = true;
            break;
          } catch (error) {
            if (!d.pool || submitStarted || !(error instanceof MageKeyError) || !error.safeToRotate) throw error;
            if (error.kind === 'unavailable') throw error;
            await d.pool.mark(selected.hash, error.kind);
            selected = await select(); keyHash = selected.hash; client = selected.client;
            await order.selectKey(keyHash);
          }
        }
        await d.status(job, `${label} sedang membuat video ${duration} detik. Hasil dikirim setelah siap 1080p.`);
        const now = d.now ?? Date.now, sleep = d.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
        const deadline = now() + 20 * 60 * 1000;
        let source: string | undefined;
        while (now() < deadline) {
          stage = 'poll';
          const result = await client.progress(providerId);
          if (result.status === 'failed') throw Error('MAGE_GENERATION_FAILED');
          if (result.status === 'completed') { source = result.url; break; }
          await sleep(15000);
        }
        if (!source) throw Error('MAGE_GENERATION_TIMEOUT');
        stage = 'finishing_marker';
        await order.stage('finishing');
        stage = 'finishing';
        const finalVideo = await d.finish(job, source);
        if (!finalVideo.upscaled || !finalVideo.url) throw Error('MAGE_1080_FINISH_FAILED');
        stage = 'delivery_marker';
        await order.stage('delivering');
        stage = 'delivery';
        delivered = await d.deliver(job, finalVideo.url);
        if (!delivered) throw Error('MAGE_DELIVERY_FAILED');
        // No second send or refund if Telegram acknowledged delivery but the
        // subsequent DB acknowledgement failed. Recovery refunds uncertainty.
        stage = 'delivery_save';
        await order.stage('delivered');
        await d.success(job).catch(() => {});
      } catch (error) {
        if (d.pool && keyHash && error instanceof MageKeyError && error.kind !== 'unavailable') {
          await d.pool.mark(keyHash, error.kind).catch(() => {});
        }
        logFailure(error, charged, delivered);
        if (!charged) await d.status(job, `${label} belum memiliki key yang siap dipakai. Saldo belum dipotong. Coba lagi nanti atau hubungi admin.`).catch(() => {});
        if (charged && !delivered) await d.status(job, `${label} tidak berhasil dikirim. Pengembalian saldo sedang diproses.`).catch(() => {});
      } finally {
        try {
          if (charged && !delivered) {
            stage = 'refund';
            let refunded;
            try { refunded = await order.refund(); }
            catch (error) { logFailure(error, charged, delivered); throw error; }
            if (refunded) await d.refunded(Number(refunded.chat_id), refunded.price).catch(() => {});
          }
        } finally { if (charged) d.release(job.dbUserId); }
      }
    });
  }
}
