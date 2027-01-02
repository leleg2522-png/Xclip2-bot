import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { OctopusxCrypto } from './octopusx-crypto';

// Provider API: https://klinggiare.com/docs. Customer copy must never name the provider.
const BASE = 'https://klinggiare.com/api/v1/ext';
const ORDER_TIMEOUT_MS = 3 * 60 * 60 * 1000;
const MAX_ACTIVE_PARALLEL = 10;

export const KLINGGIARE_MODELS = {
  k21: { label: 'Kling 2.1 P2', price: 1_500, detail: '10 detik · tanpa audio' },
  k45: { label: 'Kling 4.5', price: 2_500, detail: '16 detik · 480p' },
  mc: { label: 'Kling Motion Control P6 Slow', price: 1_999, detail: '3–30 detik · 720p' },
} as const;
export type KlinggiareModel = keyof typeof KLINGGIARE_MODELS;
export const KLINGGIARE_MC = { minSeconds: 3, maxSeconds: 30, maxVideoBytes: 20 * 1024 * 1024 };

export type KlinggiareInput = {
  model: KlinggiareModel;
  prompt: string;
  imageFileId: string; // Telegram file id or URL
  videoFileId?: string;
  videoMs?: number;
};

export type KlinggiareOrder = {
  id: string; user_id: number; chat_id: string; model: KlinggiareModel; price: number;
  state: 'queued' | 'submitting' | 'submitted' | 'delivering' | 'done' | 'refunded';
  input: KlinggiareInput; key_id: string | null; body: any; provider_job_id: string | null;
  attempts: number; created_at: Date;
};

export class KlinggiareError extends Error {
  constructor(readonly code: string, readonly status?: number) { super(code); }
}

// Highest provider quote (provider currency) accepted per order, from the public price list.
export function klinggiareCeiling(input: KlinggiareInput): number {
  if (input.model === 'k21') return 250;
  if (input.model === 'k45') return 300;
  const seconds = (input.videoMs ?? 0) / 1000;
  return 300 * (seconds <= 13 ? 1 : seconds <= 25.5 ? 2 : 3);
}

export function klinggiarePayload(input: KlinggiareInput, imageKey: string, videoKey: string | undefined, ratio: string) {
  const prompt = input.prompt.trim();
  if (input.model === 'mc') {
    if (!videoKey) throw new KlinggiareError('KGG_VIDEO_REQUIRED');
    const settings = { model: '2.6', resolution: '720p', durationMs: input.videoMs };
    return {
      quote: { jobType: 'motion_control', motionControl: true, imageCount: 1, motionVideoObjectKey: videoKey, settings },
      batch: {
        jobType: 'motion_control', imageKeys: [imageKey], motionVideoObjectKey: videoKey,
        motionCharacterOrientation: 'FULL', keepOriginalSound: true,
        prompt: prompt || 'Follow the reference motion.', settings,
      },
    };
  }
  // 2.1 is only sold with (free) audio; it is stripped before delivery.
  const settings = input.model === 'k21'
    ? { model: '2.1', durationSeconds: 10, resolution: '720p', aspectRatio: ratio, audio: true }
    : { model: '4.5-preview', durationSeconds: 16, resolution: '480p', aspectRatio: ratio, audio: false };
  return {
    quote: { imageCount: 1, settings },
    batch: { imageKeys: [imageKey], prompt, settings },
  };
}

export function klinggiareRatio(width: number, height: number): string {
  const ratio = width / height;
  return ratio > 1.2 ? '16:9' : ratio < 0.83 ? '9:16' : '1:1';
}

export class KlinggiareClient {
  constructor(private readonly key: string, private readonly fetcher: typeof fetch = fetch) {}

  private async request(path: string, init: RequestInit = {}): Promise<any> {
    let response: Response;
    try {
      response = await this.fetcher(`${BASE}${path}`, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(120_000),
        headers: { authorization: `Bearer ${this.key}`, ...(init.headers as Record<string, string> | undefined) },
      });
    } catch {
      throw new KlinggiareError('KGG_NETWORK');
    }
    const body: any = await response.json().catch(() => undefined);
    if (!response.ok || body === undefined) {
      const code = String(body?.error?.code ?? '').replace(/[^A-Z0-9_]/g, '').slice(0, 60);
      throw new KlinggiareError(code || `KGG_HTTP_${response.status}`, response.status);
    }
    return body;
  }

  private json(path: string, body: unknown, headers: Record<string, string> = {}) {
    return this.request(path, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
    });
  }

  async upload(bytes: Buffer, mime: string, name: string): Promise<string> {
    const form = new FormData();
    form.append('files', new Blob([new Uint8Array(bytes)], { type: mime }), name);
    const key = (await this.request('/uploads', { method: 'POST', body: form }))?.objects?.[0]?.objectKey;
    if (typeof key !== 'string' || !key) throw new KlinggiareError('KGG_UPLOAD_INVALID');
    return key;
  }

  async quote(body: unknown): Promise<number> {
    const total = (await this.json('/batches/quote', body))?.totalAmount;
    if (!Number.isFinite(total) || total <= 0) throw new KlinggiareError('KGG_QUOTE_INVALID');
    return total;
  }

  // Safe to repeat with the same order id and body: the provider replays the original batch.
  async createBatch(body: unknown, orderId: string): Promise<string> {
    const id = (await this.json('/batches', body, { 'idempotency-key': orderId }))?.jobs?.[0]?.id;
    if (!Number.isSafeInteger(id)) throw new KlinggiareError('KGG_NO_JOB_ID');
    return String(id);
  }

  job(id: string): Promise<{ status?: string }> { return this.request(`/jobs/${id}`); }

  async videoUrl(id: string): Promise<string> {
    const url = (await this.request(`/jobs/${id}/video-url`))?.url;
    if (typeof url !== 'string' || !url.startsWith('https://')) throw new KlinggiareError('KGG_NO_RESULT');
    return url;
  }

  async balance(): Promise<number> { return Number((await this.request('/wallet'))?.balance); }
}

export class KlinggiareKeyPool {
  private readonly crypto: OctopusxCrypto;
  constructor(private readonly db: Pool, secret: string | undefined) {
    this.crypto = new OctopusxCrypto(secret, 'klinggiare');
  }

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS klinggiare_key_pool (
      id BIGSERIAL PRIMARY KEY, key_hash TEXT UNIQUE NOT NULL, key_cipher TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','off','invalid','low_balance')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    this.crypto.fingerprint('configuration-check');
  }

  async add(raw: string): Promise<{ added: number; total: number }> {
    const keys = [...new Set(raw.split(/[\s,]+/).filter(Boolean))];
    if (!keys.length || keys.length > 50 || keys.some(key => !/^kling_sk_[A-Za-z0-9_-]{8,500}$/.test(key))) {
      throw new KlinggiareError('KGG_KEYS_INVALID');
    }
    let added = 0;
    for (const key of keys) {
      added += (await this.db.query(`INSERT INTO klinggiare_key_pool(key_hash,key_cipher) VALUES($1,$2)
        ON CONFLICT(key_hash) DO UPDATE SET status='available'`,
      [this.crypto.fingerprint(key), this.crypto.encrypt(key)])).rowCount ?? 0;
    }
    return { added, total: keys.length };
  }

  private decode(row: any) { return { id: String(row.id), key: this.crypto.decrypt(row.key_cipher) }; }

  async pick() {
    const row = (await this.db.query(
      `SELECT id,key_cipher FROM klinggiare_key_pool WHERE status='available' ORDER BY id LIMIT 1`)).rows[0];
    return row ? this.decode(row) : undefined;
  }

  async get(id: string) {
    const row = (await this.db.query('SELECT id,key_cipher FROM klinggiare_key_pool WHERE id=$1', [id])).rows[0];
    return row ? this.decode(row) : undefined;
  }

  async availableCount(): Promise<number> {
    return (await this.db.query(
      `SELECT COUNT(*)::int AS n FROM klinggiare_key_pool WHERE status='available'`)).rows[0].n;
  }

  async list(): Promise<{ id: string; status: string }[]> {
    return (await this.db.query('SELECT id,status FROM klinggiare_key_pool ORDER BY id LIMIT 50')).rows;
  }

  async mark(id: string, status: 'available' | 'off' | 'invalid' | 'low_balance') {
    return !!(await this.db.query('UPDATE klinggiare_key_pool SET status=$2 WHERE id=$1', [id, status])).rowCount;
  }
}

export class KlinggiareStore {
  constructor(private readonly db: Pool) {}

  async ensureSchema() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS klinggiare_orders (
      id UUID PRIMARY KEY, user_id INTEGER NOT NULL, chat_id BIGINT NOT NULL, model TEXT NOT NULL,
      price INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'queued', input JSONB NOT NULL, key_id BIGINT,
      body JSONB, provider_job_id TEXT, attempts INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  }

  private async transaction<T>(work: (query: (sql: string, values: any[]) => Promise<any>) => Promise<T>): Promise<T> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const result = await work((sql, values) => client.query(sql, values));
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  // Debit and order row commit together; false means insufficient balance.
  create(id: string, userId: number, chatId: number, price: number, input: KlinggiareInput): Promise<boolean> {
    return this.transaction(async query => {
      const debit = await query('UPDATE users SET saldo=saldo-$2 WHERE id=$1 AND saldo>=$2 RETURNING id', [userId, price]);
      if (!debit.rowCount) return false;
      await query('INSERT INTO klinggiare_orders(id,user_id,chat_id,model,price,input) VALUES($1,$2,$3,$4,$5,$6)',
        [id, userId, chatId, input.model, price, JSON.stringify(input)]);
      return true;
    });
  }

  // Refunds at most once, and never after a confirmed delivery.
  refund(id: string): Promise<boolean> {
    return this.transaction(async query => {
      const order = (await query(`UPDATE klinggiare_orders SET state='refunded'
        WHERE id=$1 AND state NOT IN ('done','refunded') RETURNING user_id,price`, [id])).rows[0];
      if (!order) return false;
      await query('UPDATE users SET saldo=saldo+$2 WHERE id=$1', [order.user_id, order.price]);
      return true;
    });
  }

  async update(id: string, patch: Partial<Pick<KlinggiareOrder, 'state' | 'key_id' | 'body' | 'provider_job_id' | 'attempts'>>) {
    const entries = Object.entries(patch);
    const sets = entries.map(([column], index) => `${column}=$${index + 2}`).join(',');
    await this.db.query(`UPDATE klinggiare_orders SET ${sets} WHERE id=$1`,
      [id, ...entries.map(([column, value]) => column === 'body' && value ? JSON.stringify(value) : value)]);
  }

  async get(id: string): Promise<KlinggiareOrder | undefined> {
    return (await this.db.query('SELECT * FROM klinggiare_orders WHERE id=$1', [id])).rows[0];
  }

  async pending(): Promise<KlinggiareOrder[]> {
    return (await this.db.query(`SELECT * FROM klinggiare_orders
      WHERE state NOT IN ('done','refunded') ORDER BY created_at LIMIT 100`)).rows;
  }
}

export async function stripAudio(video: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'mute-'));
  try {
    await writeFile(join(dir, 'in.mp4'), video);
    await promisify(execFile)('ffmpeg', ['-v', 'error', '-i', join(dir, 'in.mp4'), '-map', '0:v:0',
      '-c:v', 'copy', '-an', '-movflags', '+faststart', join(dir, 'out.mp4')], { timeout: 120_000 });
    return await readFile(join(dir, 'out.mp4'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export type KlinggiareWorkerDeps = {
  store: KlinggiareStore;
  keys: KlinggiareKeyPool;
  clientFor?: (key: string) => KlinggiareClient;
  loadImage(fileId: string): Promise<{ bytes: Buffer; mime: string; width: number; height: number }>;
  loadVideo(fileId: string): Promise<{ bytes: Buffer; mime: string }>;
  download(url: string): Promise<Buffer>;
  mute?: (video: Buffer) => Promise<Buffer>;
  deliver(order: KlinggiareOrder, video: Buffer): Promise<void>;
  refunded(order: KlinggiareOrder): Promise<void>;
  settled(order: KlinggiareOrder, delivered: boolean): void;
};

export class KlinggiareWorker {
  private readonly busy = new Set<string>();
  constructor(private readonly deps: KlinggiareWorkerDeps) {}

  private client(key: string) { return this.deps.clientFor?.(key) ?? new KlinggiareClient(key); }

  async tick(): Promise<void> {
    const work: Promise<void>[] = [];
    for (const order of await this.deps.store.pending()) {
      if (this.busy.size >= MAX_ACTIVE_PARALLEL) break;
      if (this.busy.has(order.id)) continue;
      this.busy.add(order.id);
      work.push(this.step(order.id)
        .catch(error => console.error(`[kgg] order=${order.id} ${error instanceof KlinggiareError ? error.code : 'STEP_FAILED'}`))
        .finally(() => this.busy.delete(order.id)));
    }
    await Promise.all(work);
  }

  private async refund(order: KlinggiareOrder, reason: string) {
    if (!await this.deps.store.refund(order.id)) return;
    console.error(`[kgg] order=${order.id} refunded code=${reason}`);
    this.deps.settled(order, false);
    await this.deps.refunded(order).catch(() => {});
  }

  private async step(id: string): Promise<void> {
    // Re-read after claiming: a previous tick may have finished this order.
    const order = await this.deps.store.get(id);
    if (!order || order.state === 'done' || order.state === 'refunded') return;
    // A delivery interrupted by a restart cannot be confirmed.
    if (order.state === 'delivering') return this.refund(order, 'DELIVERY_UNCONFIRMED');
    if (Date.now() - new Date(order.created_at).getTime() > ORDER_TIMEOUT_MS) return this.refund(order, 'TIMEOUT');
    if (order.state === 'queued') return this.prepare(order);
    const credential = order.key_id ? await this.deps.keys.get(order.key_id) : undefined;
    if (!credential) return this.refund(order, 'KEY_MISSING');
    if (order.state === 'submitting') return this.submit(order, this.client(credential.key), credential.id);
    return this.poll(order, this.client(credential.key));
  }

  private async prepare(order: KlinggiareOrder) {
    const credential = await this.deps.keys.pick();
    if (!credential) return this.refund(order, 'NO_KEY');
    const client = this.client(credential.key);
    let body: any;
    try {
      const image = await this.deps.loadImage(order.input.imageFileId);
      const imageKey = await client.upload(image.bytes, image.mime, `image.${image.mime === 'image/png' ? 'png' : 'jpg'}`);
      let videoKey: string | undefined;
      if (order.model === 'mc') {
        const video = await this.deps.loadVideo(order.input.videoFileId!);
        videoKey = await client.upload(video.bytes, video.mime, `motion.${video.mime === 'video/quicktime' ? 'mov' : video.mime === 'video/webm' ? 'webm' : 'mp4'}`);
      }
      const payload = klinggiarePayload(order.input, imageKey, videoKey, klinggiareRatio(image.width, image.height));
      const total = await client.quote(payload.quote); // free, moves no money
      if (total > klinggiareCeiling(order.input)) throw new KlinggiareError('KGG_QUOTE_TOO_HIGH');
      body = { ...payload.batch, expectedTotal: total };
    } catch (error) {
      if (error instanceof KlinggiareError && error.status === 401) {
        await this.deps.keys.mark(credential.id, 'invalid');
        return; // next tick tries another key
      }
      const attempts = order.attempts + 1;
      if (attempts >= 3) return this.refund(order, error instanceof KlinggiareError ? error.code : 'PREPARE_FAILED');
      await this.deps.store.update(order.id, { attempts });
      throw error;
    }
    // Persist the exact request before the paid call so a restart repeats it, not a new one.
    await this.deps.store.update(order.id, { state: 'submitting', key_id: credential.id, body });
    return this.submit({ ...order, body }, client, credential.id);
  }

  private async submit(order: KlinggiareOrder, client: KlinggiareClient, keyId: string) {
    let jobId: string;
    try {
      jobId = await client.createBatch(order.body, order.id);
    } catch (error) {
      if (!(error instanceof KlinggiareError)) throw error;
      if (error.code === 'INSUFFICIENT_BALANCE') {
        // Nothing was created. Uploads belong to the account, so prepare again with another key.
        await this.deps.keys.mark(keyId, 'low_balance');
        return this.deps.store.update(order.id, { state: 'queued', key_id: null, body: null });
      }
      const rejected = error.code === 'MAINTENANCE_MODE'
        || (!!error.status && error.status >= 400 && error.status < 500 && error.status !== 409 && error.status !== 429);
      if (error.status === 401) await this.deps.keys.mark(keyId, 'invalid');
      if (rejected) return this.refund(order, error.code);
      throw error; // unknown outcome: repeat later with the same idempotency key
    }
    await this.deps.store.update(order.id, { state: 'submitted', provider_job_id: jobId });
  }

  private async poll(order: KlinggiareOrder, client: KlinggiareClient) {
    const { status } = await client.job(order.provider_job_id!);
    if (status === 'failed' || status === 'canceled') return this.refund(order, `JOB_${status.toUpperCase()}`);
    if (status !== 'success') return;
    let video = await this.deps.download(await client.videoUrl(order.provider_job_id!));
    if (order.model === 'k21') video = await (this.deps.mute ?? stripAudio)(video);
    await this.deps.store.update(order.id, { state: 'delivering' });
    try {
      await this.deps.deliver(order, video);
    } catch {
      return this.refund(order, 'DELIVERY_FAILED');
    }
    await this.deps.store.update(order.id, { state: 'done' });
    this.deps.settled(order, true);
  }
}

export function klinggiareOrderId() { return randomUUID(); }

export function registerKlinggiareAdmin(
  bot: { command(name: string, handler: (ctx: any) => any): unknown },
  pool: KlinggiareKeyPool,
  requireAdmin: (ctx: any) => Promise<boolean>,
) {
  const argument = (ctx: any): string =>
    ctx.message?.text?.replace(/^\/\w+(?:@\w+)?(?:\s+|$)/, '').trim() ?? '';
  const allowed = async (ctx: any) => {
    if (!await requireAdmin(ctx)) return false;
    if (ctx.chat?.type === 'private') return true;
    await ctx.reply('Kelola key hanya lewat chat pribadi bot.');
    return false;
  };

  bot.command('addgiarekey', async ctx => {
    const raw = argument(ctx);
    if (raw) {
      try { await ctx.deleteMessage(); }
      catch { return ctx.reply('Pesan berisi key tidak dapat dihapus, jadi key tidak disimpan.'); }
    }
    if (!await allowed(ctx)) return;
    if (!raw) return ctx.reply('Format: /addgiarekey kling_sk_... (bisa beberapa, satu per baris).');
    try {
      const { added, total } = await pool.add(raw);
      return ctx.reply(`${added} dari ${total} key disimpan terenkripsi dan aktif. Cek: /giarepool`);
    } catch {
      return ctx.reply('Key belum tersimpan. Periksa formatnya; nilai key tidak ditampilkan.');
    }
  });

  bot.command('giarepool', async ctx => {
    if (!await allowed(ctx)) return;
    const lines = await Promise.all((await pool.list()).map(async row => {
      const credential = await pool.get(row.id).catch(() => undefined);
      const balance = credential
        ? await new KlinggiareClient(credential.key).balance().then(String).catch(() => 'gagal dicek')
        : 'tidak terbaca';
      return `ID ${row.id} · ${row.status} · saldo ${balance}`;
    }));
    return ctx.reply(`${lines.join('\n') || 'Belum ada key.'}\n\n/addgiarekey · /offgiarekey ID · /ongiarekey ID`);
  });

  for (const command of ['offgiarekey', 'ongiarekey']) {
    bot.command(command, async ctx => {
      if (!await allowed(ctx)) return;
      const id = argument(ctx);
      if (!/^[1-9]\d{0,9}$/.test(id)) return ctx.reply(`Format: /${command} ID`);
      const changed = await pool.mark(id, command === 'ongiarekey' ? 'available' : 'off');
      return ctx.reply(changed ? 'Status key diubah.' : 'ID key tidak ditemukan.');
    });
  }
}
