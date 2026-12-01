import { VgenvClient } from './vgenv';
import type { VgenvKeyPool } from './vgenv-key-pool';
import type { VgenvStore } from './vgenv-store';

export interface VgenvRecoveryJob {
  request_key: string; user_id: number; chat_id: string; provider_id: string | null;
  pool_key_id: number | null; stage: string; ratio: string; created_at: Date; work_owner: string;
}

/** Resume only existing paid jobs. This class has no create/upload/quote path. */
export class VgenvRecovery {
  private running = false;
  constructor(private readonly deps: {
    store: VgenvStore; pool: VgenvKeyPool;
    deliver(job: VgenvRecoveryJob, url: string): Promise<boolean>;
    refunded(job: VgenvRecoveryJob): Promise<void>;
    settled(job: VgenvRecoveryJob, delivered: boolean): void;
    error(code: string, key: string): void;
    factory?: (key: string) => VgenvClient;
  }) {}
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await Promise.all(Array.from({ length: 6 }, async () => {
        const job = await this.deps.store.claimRecovery();
        if (job) await this.process(job);
      }));
    } finally { this.running = false; }
  }
  async process(job: VgenvRecoveryJob) {
    const { store, pool } = this.deps;
    const key = job.request_key, owner = job.work_owner;
    let sent = false, lost = false;
    const heartbeat = setInterval(() => {
      void store.touch(key, owner).catch(() => { lost = true; });
    }, 20000);
    const guard = async () => {
      if (lost) throw Error('VGENV_WORKER_LOST');
      await store.touch(key, owner);
    };
    const persist = (stage: string, id?: string) => store.persist(
      { key, stage, id }, job.user_id, Number(job.chat_id), owner);
    const refund = async () => {
      await guard();
      await store.refund(key, owner);
      await this.deps.refunded(job).catch(() => {});
      this.deps.settled(job, false);
    };
    try {
      await guard();
      if (job.stage === 'delivering') {
        // Telegram may have accepted a send before the process died. Never resend it.
        await refund(); return;
      }
      const pinned = await pool.forRequest(key);
      const taskId = job.provider_id ?? pinned?.taskId;
      if (!pinned || !taskId) {
        // Never replay an ambiguous paid submit, even if the response was lost.
        await refund();
        if (pinned && !pinned.submitted) await pool.releaseBeforeRequest(pinned.lease);
        return;
      }
      let url: string;
      try {
        url = await (this.deps.factory?.(pinned.lease.apiKey) ?? new VgenvClient(pinned.lease.apiKey))
          .poll(taskId, undefined, 1);
      } catch (error) {
        if (error instanceof Error && error.message === 'VGENV_GENERATION_FAILED') {
          await pool.finish(pinned.lease);
          await refund();
        } else if (Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) {
          await refund();
        }
        return;
      }
      await guard();
      await persist('succeeded', taskId);
      await pool.finish(pinned.lease);
      await persist('delivering', taskId);
      await guard();
      sent = await this.deps.deliver(job, url);
      if (!sent) { await refund(); return; }
      await persist('delivered', taskId);
      this.deps.settled(job, true);
    } catch {
      // Do not refund/resend an acknowledged send merely because its journal write failed.
      this.deps.error(sent ? 'delivery_ack_pending' : 'recovery_deferred', key);
      if (!sent && !lost && Date.now() - new Date(job.created_at).getTime() > 90 * 60_000) {
        await refund().catch(() => {});
      }
    } finally {
      clearInterval(heartbeat);
      await store.deferRecovery(key, owner).catch(() => {});
    }
  }
}
