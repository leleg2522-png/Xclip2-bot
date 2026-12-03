import { SML_P4, SmlError, smlConfig, type SmlSeedance25 } from './sml-seedance25';
import type { SmlP4Orders } from './sml-p4-orders';
import type { SmlP4Job } from './sml-p4-bot';
import { smlKeyRejection, type SmlKeyPool } from './sml-key-pool';

type Client = Pick<SmlSeedance25, 'check' | 'submit' | 'progress' | 'download'>;
type Dependencies = {
  orders: Pick<SmlP4Orders, 'lock'>;
  client: Client;
  pool?: Pick<SmlKeyPool, 'reserve' | 'mark'>;
  clientForKey?(key: string): Client;
  charge(job: SmlP4Job, price: number, debit: () => Promise<boolean>): Promise<{ ok: boolean; reason?: string }>;
  release(id: number): void;
  downloadImage(id: string): Promise<Buffer>;
  inspectImage(bytes: Buffer): Promise<void>;
  publish(bytes: Buffer, video: boolean): Promise<string>;
  remove(url: string): Promise<void>;
  inspectVideo(bytes: Buffer): Promise<{ width: number; height: number; duration: number }>;
  deliver(job: SmlP4Job, url: string, bytes: Buffer): Promise<boolean>;
  status(job: SmlP4Job, text: string): Promise<void>;
  refunded(chatId: number, price: number): Promise<void>;
  success(job: SmlP4Job): Promise<void>;
  log(code: string): void;
  sleep?(ms: number): Promise<void>;
  now?(): number;
};
export class SmlP4Runner {
  constructor(private readonly d: Dependencies) {}
  async run(job: SmlP4Job) {
    const d = this.d, price = SML_P4.price, hosted: string[] = [];
    let stage = 'validation', charged = false, delivered = false;
    let client = d.client, keyHash: string | undefined;
    let submissionMarked = false;
    const excluded: string[] = [];
    const select = async (): Promise<{ balance: number; cost: number }> => {
      if (!d.pool) return client.check(); // Explicit injected client for isolated tests.
      if (!d.clientForKey) throw Error('SML_POOL_CONFIGURATION_INVALID');
      for (let attempt = 0; attempt < 50; attempt++) {
        const credential = await d.pool.reserve(excluded);
        if (!credential) throw Error('SML_NO_KEYS_AVAILABLE');
        excluded.push(credential.hash);
        keyHash = credential.hash;
        client = d.clientForKey(credential.key);
        try {
          const quote = await client.check();
          await d.pool.mark(keyHash, 'available', quote.balance, quote.cost);
          return quote;
        } catch (error) {
          const status = smlKeyRejection(error);
          if (!status) throw error;
          await d.pool.mark(keyHash, status);
        }
      }
      throw Error('SML_NO_KEYS_AVAILABLE');
    };
    const log = (error: unknown) => {
      const raw = error instanceof Error ? error.message : '';
      const code = /^SML_[A-Z0-9_]{1,80}$/.test(raw) ? raw : 'SML_OPERATION_FAILED';
      try { d.log(JSON.stringify({ stage, charged, delivered, code,
        ...(error instanceof SmlError ? { httpStatus: error.httpStatus } : {}) })); } catch {}
    };
    try {
      smlConfig(job.prompt, job.ratio, []);
      if (job.refs.length > SML_P4.maxImages) throw Error('SML_INPUT_INVALID');
    } catch (error) {
      log(error);
      await d.status(job, `${SML_P4.label}: input tidak valid. Saldo belum dipotong.`).catch(() => {});
      return;
    }
    await d.orders.lock(`${job.chatId}:${job.statusMsgId}`, async order => {
      try {
        stage = 'preflight';
        await select();
        stage = 'charge';
        const charge = await d.charge(job, price, () => order.create({
          user_id: job.dbUserId, chat_id: String(job.chatId), price,
        }));
        if (!charge.ok) {
          await d.status(job, charge.reason === 'busy' ? 'Masih ada proses aktif. Tunggu salah satu selesai.'
            : 'Saldo tidak cukup, order sudah diproses, atau penyimpanan belum siap. Periksa /saldo.');
          return;
        }
        charged = true;
        const images: string[] = [];
        let total = 0;
        for (const ref of [...job.refs].sort((a, b) => a.order - b.order)) {
          stage = 'reference_download';
          const bytes = await d.downloadImage(ref.fileId);
          total += bytes.length;
          if (!bytes.length || bytes.length > SML_P4.maxBytes || total > SML_P4.maxTotalBytes) throw Error('SML_INPUT_TOO_LARGE');
          await d.inspectImage(bytes);
          stage = 'reference_publish';
          const url = await d.publish(bytes, false);
          hosted.push(url); images.push(url);
        }
        const config = smlConfig(job.prompt, job.ratio, images);
        const providerId = await order.accountLock(async () => {
          stage = 'quote';
          let quote: { balance: number; cost: number };
          try { quote = await client.check(); }
          catch (error) {
            const status = smlKeyRejection(error);
            if (!d.pool || !keyHash || !status) throw error;
            await d.pool.mark(keyHash, status);
            // Safe rotation only before a submission marker / paid POST.
            quote = await select();
          }
          stage = 'submit_marker';
          const token = await order.submitting(quote.cost, keyHash);
          submissionMarked = true;
          stage = 'submit';
          const id = await client.submit(config, token); // Exactly one paid POST, credential pinned.
          stage = 'acceptance_save';
          await order.accepted(id);
          return id;
        });
        await d.status(job, `${SML_P4.label} · video sedang dibuat. Hasil dikirim otomatis.`).catch(() => {});
        const now = d.now ?? Date.now, sleep = d.sleep ?? (ms => new Promise(r => setTimeout(r, ms)));
        const deadline = now() + 30 * 60 * 1000;
        let source: string | undefined;
        while (now() < deadline) {
          stage = 'poll';
          try {
            const result = await client.progress(providerId);
            if (result.status === 'completed') { source = result.url; break; }
          } catch (error) {
            if (!(error instanceof SmlError) || !(error.code === 'SML_NETWORK'
              || error.httpStatus === 429 || (error.httpStatus ?? 0) >= 500)) throw error;
          }
          await sleep(30_000);
        }
        if (!source) throw Error('SML_POLL_TIMEOUT');
        stage = 'result_download';
        const bytes = await client.download(source);
        stage = 'result_verify';
        const facts = await d.inspectVideo(bytes);
        if (!Number.isFinite(facts.width) || !Number.isFinite(facts.height)
          || Math.min(facts.width, facts.height) < 720 || !Number.isFinite(facts.duration)
          || facts.duration < 29 || facts.duration > 32) throw Error('SML_OUTPUT_QUALITY_INVALID');
        stage = 'result_publish';
        const output = await d.publish(bytes, true);
        // Retain the result's own-domain fallback link for its normal TTL.
        await order.stage('delivering');
        stage = 'delivery';
        delivered = await d.deliver(job, output, bytes);
        if (!delivered) throw Error('SML_DELIVERY_FAILED');
        stage = 'delivery_save';
        await order.stage('delivered');
        await d.success(job).catch(() => {});
      } catch (error) {
        log(error);
        if (submissionMarked && d.pool && keyHash && error instanceof SmlError && error.httpStatus === 401) {
          // Stop selecting a revoked key for new orders, but never rotate/replay this job.
          await d.pool.mark(keyHash, 'invalid').catch(() => {});
        }
        if (!charged) await d.status(job, `${SML_P4.label} belum tersedia. Saldo belum dipotong. Coba lagi nanti.`).catch(() => {});
        else if (!delivered) await d.status(job, `${SML_P4.label} tidak berhasil dikirim. Pengembalian saldo sedang diproses.`).catch(() => {});
      } finally {
        try {
          if (charged && !delivered) {
            stage = 'refund';
            try {
              const refund = await order.refund();
              if (refund) await d.refunded(Number(refund.chat_id), refund.price).catch(() => {});
            } catch (error) { log(error); throw error; }
          }
        } finally {
          if (charged) d.release(job.dbUserId);
          await Promise.all(hosted.map(url => d.remove(url).catch(() => {})));
        }
      }
    });
  }
}
