import type { NewtakeAccountPool } from './newtake-account-pool';
import { NewtakeVideoApi, newtakeResultUrl } from './newtake-video-api';
import { NewtakeVideoStore, type NewtakeVideoJob } from './newtake-video-store';
export interface NewtakeWorkerDeps {
  store: NewtakeVideoStore; accounts: NewtakeAccountPool; api: NewtakeVideoApi;
  deliver(job: NewtakeVideoJob, url: string): Promise<boolean>;
  refunded(job: NewtakeVideoJob): Promise<void>;
  settled(job: NewtakeVideoJob, delivered: boolean): void;
  log(key: string, kind: string): void;
}
/** Every invocation is restartable. Paid submits and ambiguous Telegram sends are never replayed. */
export class NewtakeVideoWorker {
  private running = false;
  private readonly deliveryAcks = new Map<string, NewtakeVideoJob>();
  constructor(private readonly deps: NewtakeWorkerDeps) {}
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      for (const [id, job] of this.deliveryAcks) {
        try {
          await this.deps.store.delivered(job);
          this.deliveryAcks.delete(id);
          this.deps.settled(job, true);
        } catch { this.deps.log(id, 'delivery_ack_pending'); }
      }
      // Retry only the DB acknowledgment, never Telegram, and never refund a known successful send.
      if (this.deliveryAcks.size) return;
      await Promise.all(Array.from({ length: 4 }, async () => {
        const job = await this.deps.store.claim();
        if (job) await this.process(job);
      }));
    } finally { this.running = false; }
  }
  private async fail(job: NewtakeVideoJob, terminal = false) {
    const { store } = this.deps;
    // A slot with an uncertain/active paid submit remains pinned until actual terminal proof.
    await store.releaseSlot(job, terminal);
    const refunded = await store.refund(job);
    if (refunded) await this.deps.refunded(job).catch(() => {});
    this.deps.settled(job, false);
  }
  async process(initial: NewtakeVideoJob) {
    const { store, accounts, api } = this.deps;
    let job = initial, lost = false, sent = false;
    const timer = setInterval(() => { void store.heartbeat(job).catch(() => { lost = true; }); }, 20000);
    const guard = async () => {
      if (lost) throw Error('NEWTAKE_WORKER_LOST');
      await store.heartbeat(job);
    };
    try {
      if (job.stage === 'delivering') {
        // Crash or timeout after a Telegram send: never automatically send a duplicate.
        await this.fail(job); return;
      }
      if (job.stage === 'queued') {
        const accountId = await store.reserve(job);
        if (!accountId) {
          if (Date.now() - new Date(job.created_at).getTime() > 20 * 60_000) await this.fail(job);
          else await accounts.checkAll();
          return;
        }
        job = (await store.get(job.id))!;
      }
      if (job.stage === 'preparing') {
        const auth = await accounts.credentialsForSlot(job.id);
        const proposal = await api.prepare(auth, store.decodeInput(job), job.id);
        const quote = await api.quote(auth, proposal);
        // Refresh wallet after uploads; use only this slot's original account.
        const fresh = await accounts.credentialsForSlot(job.id);
        await guard();
        await store.beginSubmit(job, fresh.power, quote);
        job = (await store.get(job.id))!;
        try {
          const response = await api.submit(fresh, proposal);
          await store.submitResponse(job, response);
          job = (await store.get(job.id))!;
        } catch {
          // A timeout or failed persistence is ambiguous, not permission for another POST.
          await this.fail(job); return;
        }
      }
      if (job.stage === 'submitting' || (job.stage === 'refunded' && !job.provider_id && job.submit_response_cipher)) {
        if (!job.submit_response_cipher) { await this.fail(job); return; }
        const response = JSON.parse(store.crypto.decrypt(job.submit_response_cipher));
        let parsed: any;
        try { parsed = JSON.parse(response.raw); } catch { await this.fail(job); return; }
        if (response.http === 200 && parsed.code === 0 && typeof parsed.data?.taskId === 'string' && parsed.data.taskId) {
          await store.accepted(job, parsed.data.taskId);
          job = (await store.get(job.id))!;
        } else {
          const explicit = response.http >= 200 && response.http < 300
            && typeof parsed.code === 'number' && parsed.code !== 0 && !parsed.data?.taskId;
          await this.fail(job, explicit); return;
        }
      }
      if (job.stage === 'polling' || (job.stage === 'refunded' && job.provider_id && !job.provider_terminal)) {
        try {
          const auth = await accounts.credentialsForSlot(job.id);
          const progress = await api.progress(auth, job.provider_id!);
          if (progress.status === 2 && progress.taskResult) {
            await store.completed(job, progress.taskResult);
            job = (await store.get(job.id))!;
          } else if (progress.status === 3) { await this.fail(job, true); return; }
          else {
            if (!job.refunded_at && Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) await this.fail(job);
            return;
          }
        } catch {
          // Transient polls survive restart; an unavailable result eventually receives a full refund.
          if (!job.refunded_at && Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) await this.fail(job);
          return;
        }
      }
      if (job.stage === 'ready' && !job.refunded_at) {
        const url = newtakeResultUrl(store.decodeResult(job));
        await guard(); await store.delivering(job);
        sent = await this.deps.deliver(job, url);
        if (!sent) { await this.fail(job); return; }
        // Once Telegram acknowledged delivery, never refund or resend merely because an ack write fails.
        this.deliveryAcks.set(job.id, job);
        await store.delivered(job);
        this.deliveryAcks.delete(job.id);
        this.deps.settled(job, true);
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'NEWTAKE_ACCOUNT_MISSING_OR_BUSY') return;
      if (job.stage === 'preparing' && !job.submit_started_at && error instanceof Error
        && ['NEWTAKE_LOW_POWER', 'NEWTAKE_SESSION_EXPIRED', 'NEWTAKE_AUTH_CHALLENGE',
          'NEWTAKE_DEVICE_VERIFICATION_REQUIRED', 'NEWTAKE_ACCOUNT_DISABLED'].includes(error.message)) {
        try { await store.requeueBeforeSubmit(job); } catch { this.deps.log(job.id, 'pre_submit_recovery_pending'); }
        return;
      }
      this.deps.log(job.id, sent ? 'delivery_ack_pending' : 'worker_error');
      if (!sent && !lost) {
        try { await this.fail(job); } catch { this.deps.log(job.id, 'refund_pending'); }
      }
    } finally {
      clearInterval(timer);
      await store.defer(job).catch(() => {});
    }
  }
}
