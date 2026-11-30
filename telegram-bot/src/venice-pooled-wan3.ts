import { VeniceWan3, type VeniceWan3Input } from './venice-wan3';
import { VeniceHttpError, type VeniceJob } from './venice-seedance25';
import type { VeniceKeySource, VenicePoolKey } from './venice-key-pool';

/** One instance per order. Accepted jobs keep the original key, even if disabled. */
export class PooledVeniceWan3 {
  private selected?: { key: VenicePoolKey; client: Pick<VeniceWan3, 'quote' | 'generate'>; quote: number };
  private readonly skipped = new Set<number>();
  constructor(
    private readonly pool: VeniceKeySource,
    private readonly factory = (key: string): Pick<VeniceWan3, 'quote' | 'generate'> => new VeniceWan3(key),
    private readonly now = Date.now,
  ) {}
  get keyId() { return this.selected?.key.id; }
  private async rejectKey(key: VenicePoolKey, error: VeniceHttpError) {
    if (error.httpStatus === 401) await this.pool.disable(key.id);
    else {
      // A depleted balance/limit is not an invalid credential. Recheck later;
      // the admin can restore immediately after funding or changing limits.
      const pause = error.httpStatus === 402 ? 10 * 60_000 : 60_000;
      await this.pool.coolDown(key.id, Math.max(this.now() + pause, error.retryAt ?? 0));
    }
  }
  async quote(input: VeniceWan3Input): Promise<number> {
    this.selected = undefined;
    while (this.skipped.size < 10) {
      const key = await this.pool.next([...this.skipped]);
      if (!key || this.skipped.has(key.id)) break;
      this.skipped.add(key.id);
      const client = this.factory(key.apiKey);
      try {
        const quote = await client.quote(input);
        this.selected = { key, client, quote };
        return quote;
      } catch (error) {
        if (!(error instanceof VeniceHttpError) || !error.canRotate
          || !['MODELS', 'QUOTE'].includes(error.phase)) throw error;
        await this.rejectKey(key, error);
      }
    }
    throw Error('VENICE_POOL_EXHAUSTED');
  }
  async generate(input: VeniceWan3Input, quoteUsd: number, persist: (job: VeniceJob) => Promise<void>) {
    if (!this.selected || this.selected.quote !== quoteUsd) throw Error('VENICE_POOL_NOT_PREPARED');
    for (;;) {
      const selected = this.selected;
      let accepted = false;
      try {
        return await selected.client.generate(input, selected.quote, async job => {
          if (job.queueId) accepted = true;
          await persist({ ...job, keyId: selected.key.id });
        });
      } catch (error) {
        if (error instanceof VeniceHttpError && accepted && error.httpStatus === 401) {
          await this.pool.disable(selected.key.id);
        }
        // Neither text matching nor a timeout authorizes another paid request.
        if (accepted || !(error instanceof VeniceHttpError) || error.phase !== 'SUBMIT' || !error.canRotate) throw error;
        await this.rejectKey(selected.key, error);
        await this.quote(input);
        await persist({
          model: 'wan-3-0-image-to-video', stage: 'prepared',
          quoteUsd: this.selected!.quote, keyId: this.selected!.key.id,
        });
      }
    }
  }
}
