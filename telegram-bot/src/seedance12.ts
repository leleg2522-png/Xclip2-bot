export const SEEDANCE12 = {
  label: 'Seedance 2.5 · 12 detik',
  price: 4499,
  duration: 12,
  resolution: '480p',
  maxImages: 10,
  maxImageBytes: 19 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
  ratios: ['16:9', '9:16'],
} as const;
export type Seedance12Image = { buffer: Buffer; name: string; mime: string };
export type Seedance12Input = {
  prompt: string; images: Seedance12Image[]; ratio: typeof SEEDANCE12.ratios[number];
};

export function validateSeedance12(input: Seedance12Input) {
  if (!input.prompt.trim() || input.prompt.length > 20000
    || !SEEDANCE12.ratios.includes(input.ratio)
    || input.images.length < 1 || input.images.length > SEEDANCE12.maxImages
    || input.images.some(i => !i.buffer.length || i.buffer.length > SEEDANCE12.maxImageBytes
      || !['image/jpeg', 'image/png', 'image/webp'].includes(i.mime))
    || input.images.reduce((sum, i) => sum + i.buffer.length, 0) > SEEDANCE12.maxTotalBytes) {
    throw Error('SEEDANCE12_INVALID_INPUT');
  }
}

/** Explicit contract: ordinary Seedance, one 12s generation, no Flash/finishing. */
export function seedance12Request(input: Seedance12Input, userId: number) {
  validateSeedance12(input);
  return {
    userId, prompt: input.prompt.trim(), images: input.images,
    duration: SEEDANCE12.duration, resolution: SEEDANCE12.resolution,
    ratio: input.ratio, generateAudio: true,
  };
}

export function validateSeedance12Output(
  facts: { width: number; height: number; duration: number }, ratio: Seedance12Input['ratio'],
) {
  const aspect = ratio === '16:9' ? 16 / 9 : 9 / 16;
  if (![facts.width, facts.height, facts.duration].every(Number.isFinite)
    || Math.min(facts.width, facts.height) !== 480
    || Math.abs(facts.duration - 12) > 0.4
    || Math.abs(facts.width / facts.height - aspect) > 0.04) {
    throw Error('SEEDANCE12_OUTPUT_MISMATCH');
  }
}

export async function executeSeedance12Order(input: Seedance12Input, deps: {
  charge(): Promise<{ ok: true } | { ok: false; reason: 'busy' | 'insufficient' | 'error' }>;
  rejected(reason: 'busy' | 'insufficient' | 'error'): Promise<void>;
  generate(): Promise<string>;
  verify(url: string): Promise<void>;
  deliver(url: string): Promise<boolean>;
  refund(): Promise<void>; refunded(): Promise<void>;
  failed(): Promise<void>; release(): void;
}) {
  validateSeedance12(input); // No debit or provider call on invalid references.
  const charge = await deps.charge();
  if (!charge.ok) { await deps.rejected(charge.reason); return; }
  let delivered = false;
  try {
    const url = await deps.generate(); // Exactly once; never replay a paid job.
    await deps.verify(url);
    delivered = await deps.deliver(url);
    if (!delivered) throw Error('SEEDANCE12_DELIVERY_FAILED');
  } catch {
    await deps.failed().catch(() => {});
  } finally {
    try {
      if (!delivered) { await deps.refund(); await deps.refunded(); }
    } finally { deps.release(); }
  }
}
