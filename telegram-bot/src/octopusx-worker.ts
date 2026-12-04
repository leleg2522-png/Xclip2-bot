import { OctopusxClient, OctopusxError, octopusxPayload } from './octopusx';
import { OctopusxStore, type OctopusxJob } from './octopusx-store';

export class OctopusxWorker {
  private running = false;
  private readonly acks = new Map<string, OctopusxJob>();
  constructor(private readonly deps: {
    store: OctopusxStore;
    baseUrl(): string;
    deliver(job: OctopusxJob, url: string): Promise<boolean>;
    refunded(job: OctopusxJob): Promise<void>;
    settled(job: OctopusxJob, delivered: boolean): void;
    log(id: string, category: string): void;
    client?(key: string): OctopusxClient;
  }) {}
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.deps.store.retireSuccessfulKeys();
      for (const [id, job] of this.acks) {
        try { await this.deps.store.delivered(job); this.acks.delete(id); this.deps.settled(job, true); }
        catch { this.deps.log(id, 'delivery_ack_pending'); }
      }
      if (this.acks.size) return;
      await Promise.all(Array.from({ length: 4 }, async () => {
        const job = await this.deps.store.claim();
        if (job) await this.process(job);
      }));
    } finally { this.running = false; }
  }
  private async fail(job: OctopusxJob, terminal = false) {
    if (await this.deps.store.refund(job, terminal)) await this.deps.refunded(job).catch(() => {});
    this.deps.settled(job, false);
  }
  async process(initial: OctopusxJob) {
    const { store } = this.deps;
    let job = initial, lost = false, sent = false;
    const timer = setInterval(() => { void store.heartbeat(job).catch(() => { lost = true; }); }, 20000);
    const guard = async () => {
      if (lost) throw Error('OCTOPUSX_WORKER_LOST');
      await store.heartbeat(job);
    };
    try {
      if (job.stage === 'delivering') { await this.fail(job); return; }
      if (job.stage === 'submitting') {
        // A crash after paid POST may have lost the ID. Never replay it on this or another key.
        await this.fail(job); return;
      }
      if (job.stage === 'queued') {
        if (!await store.reserve(job)) {
          if (!await store.keys.availableCount(job.attempted_key_hashes)) await this.fail(job, true);
          return;
        }
        job = (await store.get(job.id))!;
      }
      const needsProvider = job.stage === 'preparing' || job.stage === 'polling' || job.stage === 'refunded';
      const key = needsProvider ? await store.credential(job) : '';
      const client = this.deps.client?.(key) ?? new OctopusxClient(key);
      if (job.stage === 'preparing') {
        try { await client.check(); }
        catch (error) {
          if (error instanceof OctopusxError && error.rejectedBeforeAcceptance &&
            ['invalid', 'low_credit', 'cooldown'].includes(error.kind)) {
            await store.rejected(job, error.kind as 'invalid' | 'low_credit' | 'cooldown'); return;
          }
          throw error;
        }
        const input = await store.decodeInput(job);
        const origin = new URL(this.deps.baseUrl());
        if (input.images.length && (origin.protocol !== 'https:' || origin.username || origin.password ||
          ['localhost', '127.0.0.1', '::1'].includes(origin.hostname))) throw Error('OCTOPUSX_PUBLIC_MEDIA_REQUIRED');
        const references = input.images.map((_, i) =>
          `${origin.href.replace(/\/$/, '')}/ref/sd25/${job.reference_token}/${i}.jpg`);
        const payload = octopusxPayload(input, references);
        await guard(); await store.beginSubmit(job);
        job = (await store.get(job.id))!;
        try {
          const id = await client.submit(payload);
          await store.accepted(job, id);
          job = (await store.get(job.id))!;
        } catch (error) {
          if (error instanceof OctopusxError && error.rejectedBeforeAcceptance) {
            if (['invalid', 'low_credit', 'cooldown'].includes(error.kind)) {
              await store.rejected(job, error.kind as 'invalid' | 'low_credit' | 'cooldown'); return;
            }
            await this.fail(job, true); return;
          }
          await this.fail(job); return;
        }
      }
      if (job.stage === 'polling' || (job.stage === 'refunded' && job.provider_id && !job.provider_terminal)) {
        try {
          const progress = await client.progress(job.provider_id!);
          if (progress.status === 'failed') { await this.fail(job, true); return; }
          if (progress.status === 'completed' && progress.url) {
            await store.completed(job, { url: progress.url, tokens: progress.tokens });
            job = (await store.get(job.id))!;
          } else if (!job.refunded_at && Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) {
            await this.fail(job); return;
          } else return;
        } catch (error) {
          // Keep the original key and task on every post-acceptance failure.
          if (error instanceof OctopusxError && ['invalid', 'low_credit'].includes(error.kind)) {
            await store.keys.mark(job.api_key_hash, error.kind as 'invalid' | 'low_credit');
            if (!job.refunded_at) await this.fail(job);
            return;
          }
          if (!job.refunded_at && Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) await this.fail(job);
          return;
        }
      }
      if (job.stage === 'ready' && !job.refunded_at) {
        const result = store.decodeResult(job);
        await guard(); await store.delivering(job);
        sent = await this.deps.deliver(job, result.url);
        if (!sent) { await this.fail(job); return; }
        this.acks.set(job.id, job);
        await store.delivered(job);
        this.acks.delete(job.id);
        this.deps.settled(job, true);
      }
    } catch {
      this.deps.log(job.id, sent ? 'delivery_ack_pending' : 'worker_error');
      if (!sent && !lost) {
        try { await this.fail(job); } catch { this.deps.log(job.id, 'refund_pending'); }
      }
    } finally { clearInterval(timer); await store.defer(job).catch(() => {}); }
  }
}
