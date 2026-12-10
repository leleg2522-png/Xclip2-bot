import { randomUUID } from 'node:crypto';
import { MageImageApi, mageImageConfig, type MageImageInput } from './mage-image';
import { MageImageOrders } from './mage-image-orders';
import { MageKeyError } from './mage-seedance25';
import type { MageKeyPool } from './mage-key-pool';
import { mageP2Diagnostic } from './mage-p2-diagnostic';

export type MageImageJob = Omit<MageImageInput, 'imageUrls'> & {
  userId: number;
  dbUserId: number;
  chatId: number;
  statusMsgId: number;
  referenceUrls: string[];
};

type Dependencies = {
  orders: MageImageOrders;
  pool: Pick<MageKeyPool, 'reserveImage' | 'mark'>;
  clientFor(key: string): Pick<MageImageApi, 'fingerprint' | 'check' | 'upload' | 'quote' | 'submit' | 'progress' | 'download'>;
  charge(job: MageImageJob, price: number, debit: () => Promise<boolean>): Promise<{ ok: boolean; reason?: string }>;
  release(userId: number): void;
  downloadInput(fileId: string): Promise<Buffer>;
  inspectInput(bytes: Buffer): Promise<'image/jpeg' | 'image/png'>;
  inspectOutput(bytes: Buffer, model: MageImageInput['model'], ratio: MageImageInput['ratio']): Promise<void>;
  deliver(job: MageImageJob, bytes: Buffer): Promise<boolean>;
  status(job: MageImageJob, message: string): Promise<void>;
  refunded(chatId: number, price: number): Promise<void>;
  success(job: MageImageJob): Promise<void>;
  log(message: string): void;
  sleep?(ms: number): Promise<void>;
  now?(): number;
};

export class MageImageRunner {
  constructor(private readonly deps: Dependencies) {}

  async run(job: MageImageJob, price: number) {
    const d = this.deps;
    const trace = randomUUID();
    let stage = 'validation', accepted = false;
    const logFailure = (error: unknown, charged: boolean, delivered: boolean) => {
      try {
        d.log(`Mage image failed ${JSON.stringify({
          trace, stage, charged, delivered, providerAccepted: accepted, ...mageP2Diagnostic(error),
        })}`);
      } catch {}
    };
    try {
      if (job.referenceUrls.length > (job.model === 'banana3_8k' ? 14 : 10)) throw Error('MAGE_IMAGE_REFERENCE_COUNT_INVALID');
      mageImageConfig({ model: job.model, prompt: job.prompt, ratio: job.ratio, imageUrls: [] });
      if (price < 1 || !Number.isSafeInteger(price)) throw Error('MAGE_IMAGE_PRICE_INVALID');
    } catch (error) {
      logFailure(error, false, false);
      await d.status(job, 'Permintaan gambar tidak valid. Saldo belum dipotong.');
      return;
    }

    const orderId = `${job.chatId}:${job.statusMsgId}`;
    let orderCharged = false;
    await d.orders.lock(orderId, async order => {
      let charged = false, delivered = false, keyHash: string | undefined;
      const tried: string[] = [];
      const select = async () => {
        stage = 'key_selection';
        for (let attempts = 0; attempts < 100; attempts++) {
          const entry = await d.pool.reserveImage(tried);
          if (!entry) throw Error('MAGE_POOL_EMPTY');
          tried.push(entry.hash);
          const client = d.clientFor(entry.key);
          try {
            stage = 'account_check';
            await client.check();
            return { hash: entry.hash, client };
          } catch (error) {
            if (error instanceof MageKeyError && error.kind !== 'unavailable' && error.safeToRotate) {
              await d.pool.mark(entry.hash, error.kind);
              continue;
            }
            throw error;
          }
        }
        throw Error('MAGE_IMAGE_POOL_ATTEMPT_LIMIT');
      };

      try {
        let selected = await select();
        keyHash = selected.hash;
        stage = 'charging';
        const charge = await d.charge(job, price, async () => {
          try {
            return await order.create({
              user_id: job.dbUserId, chat_id: job.chatId, status_message_id: job.statusMsgId,
              price, model: job.model, key_hash: selected.hash,
            });
          } catch {
            const saved = await d.orders.get(orderId);
            if (!saved || saved.user_id !== job.dbUserId) throw Error('MAGE_IMAGE_ORDER_NOT_CONFIRMED');
            return true;
          }
        });
        if (!charge.ok) {
          await d.status(job, charge.reason === 'busy'
            ? 'Masih ada proses aktif. Tunggu salah satu selesai.'
            : 'Saldo tidak cukup, order sudah diproses, atau penyimpanan belum siap. Periksa /saldo.');
          return;
        }
        charged = true;
        orderCharged = true;
        await d.status(job, job.referenceUrls.length
          ? `Mengunggah ${job.referenceUrls.length} foto acuan ke Mage...`
          : `${job.model === 'banana3_8k' ? 'Nano Banana 3 8K' : 'Seedream 5.5 4K'} sedang disiapkan...`);
        const inputs: { bytes: Buffer; mime: 'image/jpeg' | 'image/png' }[] = [];
        let totalBytes = 0;
        for (const referenceUrl of job.referenceUrls) {
          stage = 'reference_download';
          const bytes = await d.downloadInput(referenceUrl);
          totalBytes += bytes.length;
          if (!bytes.length || bytes.length > 19 * 1024 * 1024 || totalBytes > 100 * 1024 * 1024) {
            throw Error('MAGE_IMAGE_SIZE_INVALID');
          }
          stage = 'reference_inspect';
          inputs.push({ bytes, mime: await d.inspectInput(bytes) });
        }

        let providerId: string;
        for (;;) {
          let submitStarted = false;
          try {
            const uploaded: string[] = [];
            stage = 'reference_upload';
            for (const input of inputs) uploaded.push(await selected.client.upload(input.bytes, input.mime));
            const request = mageImageConfig({
              model: job.model, prompt: job.prompt, ratio: job.ratio, imageUrls: uploaded,
            });
            providerId = await order.accountLock(async () => {
              stage = 'quote';
              const quote = await selected.client.quote(request);
              submitStarted = true;
              stage = 'submit_marker';
              const idempotencyKey = await order.submitting(quote);
              stage = 'submit';
              const id = await selected.client.submit(request, idempotencyKey);
              accepted = true;
              stage = 'acceptance_save';
              await order.accepted(id);
              return id;
            });
            accepted = true;
            break;
          } catch (error) {
            if (submitStarted || !(error instanceof MageKeyError) || !error.safeToRotate) throw error;
            if (error.kind === 'unavailable') throw error;
            await d.pool.mark(selected.hash, error.kind);
            selected = await select();
            keyHash = selected.hash;
            await order.selectKey(keyHash);
          }
        }

        await d.status(job, 'Gambar sedang dibuat di Mage. Hasil resolusi penuh dikirim otomatis.');
        const now = d.now ?? Date.now;
        const sleep = d.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
        const deadline = now() + 20 * 60 * 1000;
        let source: string | undefined;
        while (now() < deadline) {
          stage = 'poll';
          const result = await selected.client.progress(providerId);
          if (result.status === 'failed') throw Error('MAGE_IMAGE_GENERATION_FAILED');
          if (result.status === 'completed') { source = result.url; break; }
          await sleep(10_000);
        }
        if (!source) throw Error('MAGE_IMAGE_GENERATION_TIMEOUT');
        stage = 'delivery_marker';
        await order.stage('delivering');
        stage = 'download_result';
        const bytes = await selected.client.download(source);
        await d.inspectOutput(bytes, job.model, job.ratio);
        stage = 'delivery';
        delivered = await d.deliver(job, bytes);
        if (!delivered) throw Error('MAGE_IMAGE_DELIVERY_FAILED');
        stage = 'delivery_save';
        await order.stage('delivered');
        await d.success(job).catch(() => {});
      } catch (error) {
        if (keyHash && error instanceof MageKeyError && error.kind !== 'unavailable') {
          await d.pool.mark(keyHash, error.kind).catch(() => {});
        }
        logFailure(error, charged, delivered);
        if (!charged) {
          await d.status(job, 'Mage Image tidak memiliki key yang siap dipakai. Saldo belum dipotong. Coba lagi atau hubungi admin.')
            .catch(() => {});
        } else if (!delivered) {
          await d.status(job, 'Gambar tidak berhasil dikirim. Pengembalian saldo sedang diproses.')
            .catch(() => {});
        }
      } finally {
        try {
          if (charged && !delivered) {
            stage = 'refund';
            let refunded;
            try { refunded = await order.refund(); }
            catch (error) { logFailure(error, charged, delivered); throw error; }
            if (refunded) await d.refunded(Number(refunded.chat_id), refunded.price).catch(() => {});
          }
        } finally {
          if (charged) d.release(job.dbUserId);
        }
      }
    }).catch(async error => {
      logFailure(error, orderCharged, false);
      await d.status(job, orderCharged
        ? 'Gambar tidak berhasil dikirim. Pengembalian saldo sedang diproses.'
        : 'Mage Image gagal menyiapkan order. Saldo belum dipotong.')
        .catch(() => {});
    });
  }
}
