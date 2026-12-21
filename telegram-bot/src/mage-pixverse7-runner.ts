import { randomUUID } from 'node:crypto';
import { MageKeyError } from './mage-seedance25';
import { mageP2Diagnostic } from './mage-p2-diagnostic';
import { MageKeyPool } from './mage-key-pool';
import type { MagePixverse7Job } from './mage-pixverse7-bot';
import { MagePixverse7Orders } from './mage-pixverse7-orders';
import { magePixverse7Config, MagePixverse7Client, type MagePixverse7Config } from './mage-pixverse7';

type Client = Pick<MagePixverse7Client, 'fingerprint' | 'check' | 'upload' | 'quotePixverse7' | 'submitPixverse7' | 'progress' | 'download'>;

export class MagePixverse7Runner {
  constructor(private readonly d: {
    orders: MagePixverse7Orders;
    pool: Pick<MageKeyPool, 'reserve' | 'mark'>;
    clientFor(key: string): Client;
    charge(job: MagePixverse7Job, price: number, debit: () => Promise<boolean>): Promise<{ ok: boolean; reason?: string }>;
    release(userId: number): void;
    downloadInput(fileId: string): Promise<Buffer>;
    inspectInput(bytes: Buffer): Promise<'image/jpeg' | 'image/png'>;
    deliver(job: MagePixverse7Job, bytes: Buffer, price: number): Promise<boolean>;
    status(job: MagePixverse7Job, text: string): Promise<void>;
    refunded(chatId: number, price: number): Promise<void>;
    success(job: MagePixverse7Job): Promise<void>;
    log(message: string): void;
    sleep?(ms: number): Promise<void>;
    now?(): number;
  }) {}

  async run(job: MagePixverse7Job, price: number) {
    const d = this.d, trace = randomUUID(), orderId = `${job.chatId}:${job.statusMsgId}`;
    let stage = 'validation', accepted = false, orderCharged = false;
    const logFailure = (error: unknown, charged: boolean, delivered: boolean) => {
      try { d.log(JSON.stringify({ trace, stage, charged, delivered, providerAccepted: accepted, ...mageP2Diagnostic(error) })); } catch {}
    };
    try { magePixverse7Config(job.prompt, job.ratio); }
    catch (error) { logFailure(error, false, false); await d.status(job, 'Permintaan PixVerse 7 tidak valid. Saldo belum dipotong.'); return; }
    try {
      await d.orders.lock(orderId, async order => {
        let charged = false, delivered = false, keyHash: string | undefined;
        const tried: string[] = [];
        const select = async () => {
          stage = 'key_selection';
          for (let i = 0; i < 100; i++) {
            const entry = await d.pool.reserve(tried);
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
          throw Error('MAGE_PIXVERSE7_POOL_ATTEMPT_LIMIT');
        };
        try {
          let selected = await select();
          keyHash = selected.hash;
          stage = 'charging';
          const charge = await d.charge(job, price, async () => {
            try {
              return await order.create({
                user_id: job.dbUserId, chat_id: job.chatId, status_message_id: job.statusMsgId,
                price, key_hash: selected.hash,
              });
            } catch {
              const saved = await d.orders.get(orderId);
              if (!saved || saved.user_id !== job.dbUserId) throw Error('MAGE_PIXVERSE7_ORDER_NOT_CONFIRMED');
              return true;
            }
          });
          if (!charge.ok) {
            await d.status(job, charge.reason === 'busy' ? 'Masih ada proses aktif. Tunggu hingga selesai.' : 'Saldo tidak cukup atau order belum siap. Cek /saldo.');
            return;
          }
          charged = true;
          orderCharged = true;
          let uploadedFirstImage: string | undefined;
          const firstImage = job.imageFileId;
          const imageData: { bytes: Buffer; mime: 'image/jpeg' | 'image/png' } | undefined = firstImage
            ? await (async () => {
              stage = 'reference_download';
              const bytes = await d.downloadInput(firstImage);
              if (!bytes.length || bytes.length > 19 * 1024 * 1024) throw Error('MAGE_IMAGE_SIZE_INVALID');
              stage = 'reference_inspect';
              return { bytes, mime: await d.inspectInput(bytes) };
            })()
            : undefined;
          let providerId: string;
          for (;;) {
            let submitStarted = false;
            try {
              let config: MagePixverse7Config;
              if (imageData) {
                stage = 'reference_upload';
                uploadedFirstImage = await selected.client.upload(imageData.bytes, imageData.mime);
              }
              config = magePixverse7Config(job.prompt, job.ratio, uploadedFirstImage);
              providerId = await order.accountLock(async () => {
                stage = 'quote';
                const quote = await selected.client.quotePixverse7(config);
                submitStarted = true;
                stage = 'submit_marker';
                const token = await order.submitting(quote);
                stage = 'submit';
                const id = await selected.client.submitPixverse7(config, token);
                accepted = true;
                stage = 'acceptance_save';
                await order.accepted(id);
                return id;
              });
              accepted = true;
              break;
            } catch (error) {
              if (submitStarted || !(error instanceof MageKeyError) || !error.safeToRotate || error.kind === 'unavailable') throw error;
              await d.pool.mark(selected.hash, error.kind);
              selected = await select(); keyHash = selected.hash;
              await order.selectKey(keyHash);
              uploadedFirstImage = undefined;
            }
          }
          await d.status(job, 'PixVerse 7 sedang membuat video 60 detik. Hasil 480p dikirim otomatis.');
          const now = d.now ?? Date.now, sleep = d.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
          const deadline = now() + 30 * 60 * 1000;
          let source: string | undefined;
          while (now() < deadline) {
            stage = 'poll';
            const result = await selected.client.progress(providerId);
            if (result.status === 'completed') { source = result.url; break; }
            await sleep(15_000);
          }
          if (!source) throw Error('MAGE_PIXVERSE7_GENERATION_TIMEOUT');
          stage = 'delivery_marker';
          await order.stage('delivering');
          stage = 'download_result';
          const bytes = await selected.client.download(source);
          stage = 'delivery';
          delivered = await d.deliver(job, bytes, price);
          if (!delivered) throw Error('MAGE_PIXVERSE7_DELIVERY_FAILED');
          stage = 'delivery_save';
          await order.stage('delivered');
          await d.success(job).catch(() => {});
        } catch (error) {
          if (keyHash && error instanceof MageKeyError && error.kind !== 'unavailable') await d.pool.mark(keyHash, error.kind).catch(() => {});
          logFailure(error, charged, delivered);
          await d.status(job, charged ? 'PixVerse 7 gagal dikirim. Pengembalian saldo sedang diproses.' : 'PixVerse 7 tidak tersedia. Saldo belum dipotong.').catch(() => {});
        } finally {
          try {
            if (charged && !delivered) {
              stage = 'refund';
              const refunded = await order.refund();
              if (refunded) await d.refunded(Number(refunded.chat_id), refunded.price).catch(() => {});
            }
          } finally { if (charged) d.release(job.dbUserId); }
        }
      });
    } catch (error) {
      logFailure(error, orderCharged, false);
      await d.status(job, orderCharged ? 'PixVerse 7 gagal dikirim. Pengembalian saldo sedang diproses.' : 'PixVerse 7 gagal disiapkan. Saldo belum dipotong.').catch(() => {});
    }
  }
}
