import { randomUUID } from 'node:crypto';
import { VgenvClient, vgenvBody, type VgenvInput, type VgenvPersist } from './vgenv';
import type { VgenvKeyPool, VgenvKeySource, VgenvKeyState } from './vgenv-key-pool';

export function vgenvKeyFailure(error: unknown): VgenvKeyState | null {
  const message = error instanceof Error ? error.message : '';
  if (/^VGENV_HTTP_401(?:_|$)/.test(message)) return 'invalid';
  if (message === 'VGENV_INSUFFICIENT_CREDITS' || /^VGENV_HTTP_402(?:_|$)/.test(message)) return 'low_credit';
  if (/^VGENV_HTTP_(403|429)(?:_|$)/.test(message)) return 'cooldown';
  if (['VGENV_LONG_VIDEO_UNAVAILABLE', 'VGENV_RATIO_UNAVAILABLE'].includes(message)) return 'unavailable';
  return null;
}
export class PooledVgenvClient {
  constructor(private readonly pool: VgenvKeySource,
    private readonly factory = (key: string) => new VgenvClient(key)) {}
  async generate(input: VgenvInput, persist: VgenvPersist, progress?: (n: number) => void, key = randomUUID()) {
    const skipped: number[] = [];
    for (;;) {
      const lease = await this.pool.acquire(skipped);
      if (!lease) throw Error('VGENV_POOL_EXHAUSTED_OR_BUSY');
      const client = this.factory(lease.apiKey);
      let paidBoundary = false, accepted = false, terminal = false;
      try {
        const url = await client.generate(input, async event => {
          if (event.stage === 'submitting') {
            await this.pool.mark(lease, 'available', client.availableCreditMicros);
            await persist({ ...event, poolKeyId: lease.id });
            await this.pool.beginSubmit(lease, key);
            // After returning from this callback the very next step is the paid POST.
            paidBoundary = true;
            return;
          }
          if (event.stage === 'accepted' && event.id) {
            accepted = true;
            await this.pool.pin(lease, event.id);
          }
          if (event.stage === 'succeeded') terminal = true;
          await persist({ ...event, poolKeyId: lease.id });
        }, progress, key);
        await this.pool.finish(lease);
        return url;
      } catch (error) {
        const state = vgenvKeyFailure(error);
        if (state) await this.pool.mark(lease, state, client.availableCreditMicros);
        if (terminal || (error instanceof Error && error.message === 'VGENV_GENERATION_FAILED')) {
          await this.pool.finish(lease);
          throw error;
        }
        if (!paidBoundary) {
          await this.pool.releaseBeforeRequest(lease);
          if (state) { skipped.push(lease.id); continue; }
        } else if (!accepted && error instanceof Error && /^VGENV_HTTP_(400|401|402|403|404|422|429)(?:_|$)/.test(error.message)) {
          // Explicit rejection: free the key, but do not send a second paid POST for this order.
          await this.pool.releaseBeforeRequest(lease);
        }
        // Accepted jobs, submit timeouts, malformed responses and 5xx stay pinned.
        throw error;
      }
    }
  }
}

/** Only capabilities, a quote and credits; never uploads or creates a video. */
export async function checkVgenvPoolKey(pool: VgenvKeyPool, id: number,
  factory = (key: string) => new VgenvClient(key)) {
  const lease = await pool.acquireForCheck(id);
  if (!lease) throw Error('VGENV_KEY_MISSING_OR_BUSY');
  const client = factory(lease.apiKey);
  try {
    await client.capabilities(false);
    const quote = await client.quote(vgenvBody({ prompt: 'Read-only availability check.', ratio: '16:9' }));
    await pool.mark(lease, 'available', client.availableCreditMicros);
    return { id, status: 'available', creditMicros: client.availableCreditMicros,
      quoteMicros: quote.max_amount_micros, currency: quote.currency };
  } catch (error) {
    await pool.mark(lease, vgenvKeyFailure(error) ?? 'cooldown', client.availableCreditMicros);
    throw error;
  } finally { await pool.releaseBeforeRequest(lease); }
}
