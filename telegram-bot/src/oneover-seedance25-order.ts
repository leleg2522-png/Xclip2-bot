import type { OneOverSeedance25Input, OneOverSeedance25Result } from './oneover-seedance25';
import type { OneOverSeedance25OrderStage } from './oneover-seedance25-orders';

export interface OneOverSeedance25OrderDependencies {
  prepare(): Promise<OneOverSeedance25Input>;
  charge(): Promise<boolean>;
  persistCharged(): Promise<void>;
  persistFinal(stage: Extract<OneOverSeedance25OrderStage, 'delivered' | 'refunded' | 'refund_failed'>): Promise<void>;
  generate(input: OneOverSeedance25Input): Promise<OneOverSeedance25Result>;
  refund(): Promise<void>;
  release(): void;
  finish(url: string): Promise<{ url: string; upscaled: boolean }>;
  deliver(url: string): Promise<boolean>;
  status(stage: 'prepare' | 'submit' | 'poll' | 'finishing' | 'delivery'): void;
}

/** Charge once; refund generation, finishing, and delivery failures in full. */
export async function executeOneOverSeedance25Order(
  deps: OneOverSeedance25OrderDependencies,
): Promise<boolean> {
  if (!await deps.charge()) return false;
  let delivered = false;
  let refunded = false;
  try {
    await deps.persistCharged();
    deps.status('prepare');
    const input = await deps.prepare();
    const result = await deps.generate(input);
    deps.status('finishing');
    const finished = await deps.finish(result.url);
    if (!finished.upscaled || !finished.url) {
      throw new Error('ONEOVER_SEEDANCE25_1080_FINISH_FAILED');
    }
    deps.status('delivery');
    delivered = await deps.deliver(finished.url);
    if (!delivered) throw new Error('ONEOVER_SEEDANCE25_DELIVERY_FAILED');
    return true;
  } finally {
    try {
      if (!delivered) {
        await deps.refund();
        refunded = true;
      }
    } finally {
      try {
        await deps.persistFinal(delivered ? 'delivered' : refunded ? 'refunded' : 'refund_failed');
      } finally {
        deps.release();
      }
    }
  }
}
