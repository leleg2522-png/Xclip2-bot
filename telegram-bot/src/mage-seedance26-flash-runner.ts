import { randomUUID } from 'node:crypto';
import { MageKeyError, MAGE_P2_MAX_GEMS } from './mage-seedance25';
import { mageP2Diagnostic } from './mage-p2-diagnostic';
import type { MageKeyPool } from './mage-key-pool';
import type { MageSeedance26FlashJob } from './mage-seedance26-flash-bot';
import {
  mageSeedance26FlashConfig,
  MageSeedance26FlashClient,
  type MageSeedance26FlashConfig,
} from './mage-seedance26-flash';
import type { MageSeedance26FlashOrders } from './mage-seedance26-flash-orders';

type Client = Pick<MageSeedance26FlashClient,
  'fingerprint' | 'check' | 'upload' | 'quoteSeedance26Flash' | 'submitSeedance26Flash' | 'progress' | 'download'>;

export class MageSeedance26FlashRunner {
  constructor(private readonly d: {
    orders: MageSeedance26FlashOrders;
    pool: Pick<MageKeyPool, 'reserve' | 'mark'> & Partial<Pick<MageKeyPool, 'reserveFlash'>>;
    clientFor(key: string): Client;
    charge(job: MageSeedance26FlashJob, price: number, debit: () => Promise<boolean>): Promise<{ ok: boolean; reason?: string }>;
    release(userId: number): void;
    downloadInput(fileId: string): Promise<Buffer>;
    inspectInput(bytes: Buffer): Promise<'image/jpeg' | 'image/png'>;
    deliver(job: MageSeedance26FlashJob, bytes: Buffer, price: number): Promise<boolean>;
    status(job: MageSeedance26FlashJob, text: string): Promise<void>;
    refunded(job: MageSeedance26FlashJob, chatId: number, price: number): Promise<void>;
    success(job: MageSeedance26FlashJob): Promise<void>;
    log(message: string): void;
    sleep?(ms: number): Promise<void>;
    now?(): number;
  }) {}

  async run(job: MageSeedance26FlashJob, price: number) {
    const d = this.d, trace = randomUUID(), orderId = `${job.chatId}:${job.statusMsgId}`;
    const product = job.product ?? 'seedance26_flash';
    const label = product === 'seedance25_p3_i2v' ? 'Seedance 2.5 P3 I2V' : 'Seedance 2.6 Flash';
    let stage = 'validation', accepted = false, orderCharged = false;
    const logFailure = (error: unknown, charged: boolean, delivered: boolean) => {
      try { d.log(JSON.stringify({ trace, stage, charged, delivered, providerAccepted: accepted, ...mageP2Diagnostic(error) })); }
      catch {}
    };

    try { mageSeedance26FlashConfig(job.prompt, job.ratio); }
    catch (error) {
      logFailure(error, false, false);
      await d.status(job, `Permintaan ${label} tidak valid. Saldo belum dipotong.`);
      return;
    }
    if (product === 'seedance25_p3_i2v'
      && (job.ratio !== '16:9' || job.imageFileIds.length !== 1)) {
      await d.status(job, `${label} memerlukan tepat 1 foto dengan rasio 16:9. Saldo belum dipotong.`);
      return;
    }

    try {
      await d.orders.lock(orderId, async order => {
        let charged = false, delivered = false, keyHash: string | undefined;
        const tried: string[] = [];
        const select = async () => {
          stage = 'key_selection';
          for (let i = 0; i < 100; i++) {
            const entry = d.pool.reserveFlash
              ? await d.pool.reserveFlash(tried)
              : await d.pool.reserve(tried);
            if (!entry) throw Error('MAGE_POOL_EMPTY');
            tried.push(entry.hash);
            const client = d.clientFor(entry.key);
            try {
              stage = 'account_check';
              const gems = await client.check();
              await d.pool.mark(entry.hash, gems >= MAGE_P2_MAX_GEMS ? 'available' : 'low_credit', gems);
              return { hash: entry.hash, client };
            } catch (error) {
              if (error instanceof MageKeyError && error.kind !== 'unavailable' && error.safeToRotate) {
                await d.pool.mark(entry.hash, error.kind);
                continue;
              }
              throw error;
            }
          }
          throw Error('MAGE_SEEDANCE26_FLASH_POOL_ATTEMPT_LIMIT');
        };

        try {
          let selected = await select();
          keyHash = selected.hash;
          stage = 'charging';
          const charge = await d.charge(job, price, async () => {
            try {
              return await order.create({
                user_id: job.dbUserId,
                chat_id: job.chatId,
                status_message_id: job.statusMsgId,
                price,
                key_hash: selected.hash,
                product_code: product,
              });
            } catch {
              const saved = await d.orders.get(orderId);
              if (!saved || saved.user_id !== job.dbUserId) throw Error('MAGE_SEEDANCE26_FLASH_ORDER_NOT_CONFIRMED');
              return true;
            }
          });
          if (!charge.ok) {
            await d.status(job, charge.reason === 'busy'
              ? 'Masih ada proses aktif. Tunggu hingga salah satu selesai.'
              : 'Saldo tidak cukup atau order belum siap. Cek /saldo.');
            return;
          }
          charged = true;
          orderCharged = true;

          const images: { bytes: Buffer; mime: 'image/jpeg' | 'image/png' }[] = [];
          let totalBytes = 0;
          for (const fileId of job.imageFileIds) {
            stage = 'reference_download';
            const bytes = await d.downloadInput(fileId);
            totalBytes += bytes.length;
            if (!bytes.length || bytes.length > 19 * 1024 * 1024 || totalBytes > 100 * 1024 * 1024) {
              throw Error('MAGE_SEEDANCE26_FLASH_IMAGE_SIZE_INVALID');
            }
            stage = 'reference_inspect';
            images.push({ bytes, mime: await d.inspectInput(bytes) });
          }

          let providerId: string;
          for (;;) {
            let submitStarted = false;
            try {
              const uploaded: string[] = [];
              stage = 'reference_upload';
              for (const image of images) uploaded.push(await selected.client.upload(image.bytes, image.mime));
              const config: MageSeedance26FlashConfig = mageSeedance26FlashConfig(job.prompt, job.ratio, uploaded);
              providerId = await order.accountLock(async () => {
                stage = 'quote';
                const quote = await selected.client.quoteSeedance26Flash(config);
                // From this marker onward, never rotate keys or replay a paid submit.
                submitStarted = true;
                stage = 'submit_marker';
                const token = await order.submitting(quote);
                stage = 'submit';
                const id = await selected.client.submitSeedance26Flash(config, token);
                accepted = true;
                stage = 'acceptance_save';
                await order.accepted(id);
                return id;
              });
              accepted = true;
              break;
            } catch (error) {
              if (submitStarted || !(error instanceof MageKeyError)
                || !error.safeToRotate || error.kind === 'unavailable') throw error;
              await d.pool.mark(selected.hash, error.kind);
              selected = await select();
              keyHash = selected.hash;
              await order.selectKey(keyHash);
            }
          }

          await d.status(job, product === 'seedance25_p3_i2v'
            ? `${label} sedang membuat video 30 detik. Hasil 1080p akan dikirim otomatis.`
            : `${label} sedang membuat video 30 detik · 480p.`);
          const now = d.now ?? Date.now;
          const sleep = d.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
          const deadline = now() + 30 * 60 * 1000;
          let source: string | undefined;
          while (now() < deadline) {
            stage = 'poll';
            const result = await selected.client.progress(providerId);
            if (result.status === 'completed') { source = result.url; break; }
            await sleep(15_000);
          }
          if (!source) throw Error('MAGE_SEEDANCE26_FLASH_GENERATION_TIMEOUT');
          stage = 'delivery_marker';
          await order.stage('delivering');
          stage = 'download_result';
          const bytes = await selected.client.download(source);
          stage = 'delivery';
          delivered = await d.deliver(job, bytes, price);
          if (!delivered) throw Error('MAGE_SEEDANCE26_FLASH_DELIVERY_FAILED');
          stage = 'delivery_save';
          await order.stage('delivered');
          await d.success(job).catch(() => {});
        } catch (error) {
          if (keyHash && error instanceof MageKeyError && error.kind !== 'unavailable') {
            await d.pool.mark(keyHash, error.kind).catch(() => {});
          }
          logFailure(error, charged, delivered);
          await d.status(job, charged
            ? `${label} gagal dikirim. Pengembalian saldo sedang diproses.`
            : `${label} belum tersedia. Saldo belum dipotong.`).catch(() => {});
        } finally {
          try {
            if (charged && !delivered) {
              stage = 'refund';
              const refunded = await order.refund();
              if (refunded) await d.refunded(job, Number(refunded.chat_id), refunded.price).catch(() => {});
            }
          } finally {
            if (charged) d.release(job.dbUserId);
          }
        }
      });
    } catch (error) {
      logFailure(error, orderCharged, false);
      await d.status(job, orderCharged
        ? `${label} gagal dikirim. Pengembalian saldo sedang diproses.`
        : `${label} gagal disiapkan. Saldo belum dipotong.`).catch(() => {});
    }
  }
}
