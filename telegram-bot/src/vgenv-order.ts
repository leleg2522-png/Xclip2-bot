export async function executeVgenvOrder(deps: {
  charge(): Promise<{ ok: true } | { ok: false; reason: 'busy' | 'insufficient' | 'error' }>;
  rejected(reason: 'busy' | 'insufficient' | 'error'): Promise<void>;
  generate(): Promise<string>;
  deliver(url: string): Promise<boolean>;
  refund(): Promise<void>;
  refunded(): Promise<void>;
  failed(error: unknown): Promise<void>;
  release(): void;
}) {
  const charge = await deps.charge();
  if (!charge.ok) { await deps.rejected(charge.reason); return; }
  let delivered = false;
  try {
    delivered = await deps.deliver(await deps.generate());
    if (!delivered) throw Error('VGENV_DELIVERY_FAILED');
  } catch (error) { await deps.failed(error); }
  finally {
    try {
      if (!delivered) { await deps.refund(); await deps.refunded(); }
    } finally { deps.release(); }
  }
}
