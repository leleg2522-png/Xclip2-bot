import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { VgenvRecovery, type VgenvRecoveryJob } from '../src/vgenv-recovery';
import { VgenvClient } from '../src/vgenv';

async function main() {
  for (const mode of ['success', 'failed', 'running', 'unauthorized', 'old-running',
    'ambiguous', 'unsubmitted', 'delivery-failed', 'delivery-unknown', 'stale-owner',
    'pin-only', 'write-failed'] as const) {
    const job: VgenvRecoveryJob = {
      request_key: randomUUID(), user_id: 1, chat_id: '2', provider_id: 'job_existing',
      pool_key_id: 1, stage: 'accepted', ratio: '16:9',
      created_at: new Date(Date.now() - (mode === 'old-running' ? 91 : 3) * 60_000),
      work_owner: randomUUID(),
    };
    if (mode === 'delivery-unknown') job.stage = 'delivering';
    if (mode === 'ambiguous' || mode === 'unsubmitted' || mode === 'pin-only') job.provider_id = null;
    let refunds = 0, notifications = 0, delivered = 0, finished = 0, released = 0, deferred = 0, settled = 0;
    const stages: string[] = [], paths: string[] = [], errorCodes: string[] = [];
    const store: any = {
      touch: async () => { if (mode === 'stale-owner') throw Error('VGENV_WORKER_LOST'); },
      persist: async (event: any, _u: number, _c: number, owner: string) => {
        assert.equal(owner, job.work_owner);
        if (mode === 'write-failed' && event.stage === 'delivered') throw Error('DB_UNAVAILABLE');
        stages.push(event.stage);
      },
      refund: async (key: string, owner: string) => {
        assert.equal(key, job.request_key); assert.equal(owner, job.work_owner); refunds++;
      },
      deferRecovery: async () => { deferred++; },
    };
    const pool: any = {
      forRequest: async () => ({
        lease: { id: 1, owner: randomUUID(), apiKey: 'test-recovery-key' },
        taskId: mode === 'ambiguous' || mode === 'unsubmitted' ? null : 'job_existing',
        submitted: mode !== 'unsubmitted',
      }),
      finish: async () => { finished++; },
      releaseBeforeRequest: async () => { released++; },
    };
    const worker = new VgenvRecovery({
      store, pool,
      factory: key => new VgenvClient(key, (async (url, init) => {
        const path = new URL(String(url)).pathname;
        paths.push(path);
        assert.equal(path, '/v3/long-videos/job_existing');
        assert.equal(init?.method, 'GET', 'Recovery must never issue a paid POST');
        const status = mode === 'failed' ? 'failed'
          : ['running', 'old-running'].includes(mode) ? 'running' : 'succeeded';
        return new Response(JSON.stringify(mode === 'unauthorized' ? {} : {
          id: 'job_existing', status, duration: 30, resolution: '768p',
          output: { url: 'https://storage.test/result.mp4' },
        }), { status: mode === 'unauthorized' ? 401 : 200 });
      }) as typeof fetch, async () => {}),
      deliver: async () => { delivered++; return mode !== 'delivery-failed'; },
      refunded: async () => { notifications++; },
      settled: () => { settled++; },
      error: code => { errorCodes.push(code); },
    });
    await worker.process(job);
    const refunded = ['failed', 'old-running', 'ambiguous', 'unsubmitted', 'delivery-failed', 'delivery-unknown'].includes(mode);
    const sends = ['success', 'pin-only', 'delivery-failed', 'write-failed'].includes(mode);
    assert.equal(refunds, refunded ? 1 : 0, mode);
    assert.equal(notifications, refunds, mode);
    assert.equal(delivered, sends ? 1 : 0, mode);
    assert.equal(deferred, 1, mode);
    assert.equal(released, mode === 'unsubmitted' ? 1 : 0, mode);
    assert.equal(finished, ['success', 'pin-only', 'failed', 'delivery-failed', 'write-failed'].includes(mode) ? 1 : 0, mode);
    if (['success', 'pin-only'].includes(mode)) {
      assert.deepEqual(stages, ['succeeded', 'delivering', 'delivered']);
      assert.equal(settled, 1);
    }
    if (mode === 'write-failed') {
      assert.deepEqual(errorCodes, ['delivery_ack_pending']);
      assert.equal(refunds, 0, 'An acknowledged send must not be refunded because its ack write failed');
    }
    if (mode === 'delivery-unknown' || mode === 'stale-owner') assert.equal(paths.length, 0);
  }
  console.log('Vgenv recovery passed: existing-job GET only, no replay, stale-owner fencing, pending jobs, terminal release, refund and delivery safeguards.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
