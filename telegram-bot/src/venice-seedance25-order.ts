import {
  VeniceSeedance25, VENICE_SEEDANCE25_PRICE, type VeniceJob, type VeniceSeedanceInput,
} from './venice-seedance25';

export interface VeniceOrderDependencies {
  client: Pick<VeniceSeedance25, 'quote' | 'generate'>;
  persist(job: VeniceJob): Promise<void>;
  charge(amount: number): Promise<boolean>;
  refund(amount: number): Promise<void>;
  release(): void;
  publish(bytes: Buffer): Promise<string>;
  finish(url: string): Promise<{ url: string; upscaled: boolean }>;
  deliver(url: string): Promise<boolean>;
  status(stage: string): void;
}

/** One generation only. Full refund on generation, finishing or delivery failure. */
export async function executeVeniceSeedance25(input: VeniceSeedanceInput, deps: VeniceOrderDependencies) {
  deps.status('quote');
  const quoteUsd = await deps.client.quote(input);
  await deps.persist({
    model: input.images.length + input.videos.length ? 'seedance-2-5-reference-to-video-basic'
      : 'seedance-2-5-text-to-video-basic',
    stage: 'prepared', quoteUsd,
  });
  if (!await deps.charge(VENICE_SEEDANCE25_PRICE)) return false;
  let delivered = false;
  try {
    const bytes = await deps.client.generate(input, quoteUsd, deps.persist, deps.status);
    deps.status('finishing');
    const result = await deps.finish(await deps.publish(bytes));
    if (!result.upscaled || !result.url) throw Error('VENICE_1080_FINISH_FAILED');
    deps.status('delivery');
    delivered = await deps.deliver(result.url);
    if (!delivered) throw Error('VENICE_DELIVERY_FAILED');
    return true;
  } finally {
    try { if (!delivered) await deps.refund(VENICE_SEEDANCE25_PRICE); }
    finally { deps.release(); }
  }
}
