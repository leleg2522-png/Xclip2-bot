// Money/restart behaviour against a throwaway schema in the local dev database; the provider is faked.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import { KlinggiareClient, KlinggiareKeyPool, KlinggiareStore, KlinggiareWorker, klinggiareCeiling,
  klinggiareOrderId, klinggiarePayload, klinggiareRatio, stripAudio, type KlinggiareInput } from '../src/klinggiare';

type Mode = { quote?: number; submit?: [number, string] | 'network'; status?: string; deliveryFails?: boolean };

async function main() {
  const connectionString = process.env.DATABASE_URL;
  assert.ok(connectionString, 'DATABASE_URL (local dev) required');
  const schema = `kgg_test_${Date.now()}`;
  const admin = new Pool({ connectionString });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const db = new Pool({ connectionString, options: `-c search_path=${schema}` });
  try {
    await db.query('CREATE TABLE users (id SERIAL PRIMARY KEY, saldo INTEGER NOT NULL)');
    await db.query('INSERT INTO users(saldo) VALUES (100000)');
    const keys = new KlinggiareKeyPool(db, 'unit-test-session-secret-long-enough');
    const store = new KlinggiareStore(db);
    await keys.ensureSchema();
    await store.ensureSchema();
    await assert.rejects(keys.add('not-a-key'), /KGG_KEYS_INVALID/);
    await keys.add('kling_sk_testkey0001');
    const raw = (await db.query('SELECT key_cipher FROM klinggiare_key_pool')).rows[0].key_cipher;
    assert.ok(!raw.includes('testkey0001'), 'key stored encrypted');

    let mode: Mode = {};
    const submits: { key: string; body: any }[] = [];
    const delivered: Buffer[] = [];
    const settled: boolean[] = [];
    const fetcher: typeof fetch = async (url, init) => {
      const path = String(url).replace('https://klinggiare.com/api/v1/ext', '');
      const reply = (body: unknown, status = 200) => Response.json(body, { status });
      if (path === '/uploads') return reply({ objects: [{ objectKey: 'input/u1/x' }] });
      if (path === '/batches/quote') return reply({ totalAmount: mode.quote ?? 250 });
      if (path === '/batches') {
        submits.push({ key: new Headers(init?.headers).get('idempotency-key')!, body: JSON.parse(String(init?.body)) });
        if (mode.submit === 'network') throw new Error('socket closed');
        if (mode.submit) return reply({ error: { code: mode.submit[1] } }, mode.submit[0]);
        return reply({ jobs: [{ id: 501 }] }, 201);
      }
      if (path === '/jobs/501') return reply({ status: mode.status ?? 'success' });
      if (path === '/jobs/501/video-url') return reply({ url: 'https://media.example/x.mp4' });
      throw new Error(`unexpected ${path}`);
    };
    const newWorker = () => new KlinggiareWorker({
      store, keys,
      clientFor: key => new KlinggiareClient(key, fetcher),
      loadImage: async () => ({ bytes: Buffer.from('i'), mime: 'image/jpeg', width: 900, height: 1600 }),
      loadVideo: async () => ({ bytes: Buffer.from('v'), mime: 'video/mp4' }),
      download: async () => Buffer.from('with-audio'),
      mute: async () => Buffer.from('muted'),
      deliver: async (_order, video) => { if (mode.deliveryFails) throw new Error('telegram'); delivered.push(video); },
      refunded: async () => {},
      settled: (_order, ok) => { settled.push(ok); },
    });
    const saldo = async () => (await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo as number;
    const order = async (input: KlinggiareInput, price: number) => {
      const id = klinggiareOrderId();
      assert.equal(await store.create(id, 1, 9, price, input), true);
      return id;
    };
    const k21: KlinggiareInput = { model: 'k21', prompt: 'move', imageFileId: 'f' };

    // Happy path: charged once, delivered muted, never refunded afterwards.
    let worker = newWorker();
    let id = await order(k21, 1500);
    await worker.tick(); await worker.tick();
    assert.equal((await store.get(id))!.state, 'done');
    assert.equal(delivered[0].toString(), 'muted');
    assert.equal(await saldo(), 98500);
    assert.equal(await store.refund(id), false);
    assert.equal(submits[0].key, id);
    assert.deepEqual(submits[0].body.settings, { model: '2.1', durationSeconds: 10, resolution: '720p', aspectRatio: '9:16', audio: true });
    assert.equal(submits[0].body.expectedTotal, 250);

    // 4.5 keeps its audio track.
    mode = { quote: 300 };
    await order({ model: 'k45', prompt: 'move', imageFileId: 'f' }, 3500);
    await worker.tick(); await worker.tick();
    assert.equal(delivered[1].toString(), 'with-audio');
    assert.equal(await saldo(), 95000);

    // Unknown submit outcome: a restarted worker repeats the identical request and key.
    mode = { submit: 'network' };
    id = await order(k21, 1500);
    await worker.tick();
    assert.equal((await store.get(id))!.state, 'submitting');
    mode = {};
    worker = newWorker();
    await worker.tick(); await worker.tick();
    const repeats = submits.filter(s => s.key === id);
    assert.equal(repeats.length, 2);
    assert.deepEqual(repeats[0].body, repeats[1].body);
    assert.equal((await store.get(id))!.state, 'done');
    assert.equal(await saldo(), 93500);

    // Every failure path refunds exactly once.
    for (const failure of [{ quote: 999 }, { submit: [422, 'NO_PRICE_RULE'] }, { submit: [503, 'MAINTENANCE_MODE'] },
      { status: 'failed' }, { deliveryFails: true }] as Mode[]) {
      mode = failure;
      const before = await saldo();
      id = await order(k21, 1500);
      for (let i = 0; i < 4; i++) await worker.tick().catch(() => {});
      assert.equal((await store.get(id))!.state, 'refunded', JSON.stringify(failure));
      assert.equal(await saldo(), before, JSON.stringify(failure));
    }

    // Restart during delivery is unconfirmed, so refund without sending again.
    mode = {};
    id = await order(k21, 1500);
    await store.update(id, { state: 'delivering' });
    const sent = delivered.length, before = await saldo();
    await newWorker().tick();
    assert.equal(await saldo(), before + 1500);
    assert.equal(delivered.length, sent);

    // Provider balance empty: key parked, no second paid attempt, then refund.
    mode = { submit: [422, 'INSUFFICIENT_BALANCE'] };
    const start = await saldo();
    id = await order(k21, 1500);
    await worker.tick(); await worker.tick();
    assert.equal(await keys.availableCount(), 0);
    assert.equal((await store.get(id))!.state, 'refunded');
    assert.equal(await saldo(), start);

    await db.query('UPDATE users SET saldo=100');
    assert.equal(await store.create(klinggiareOrderId(), 1, 9, 1500, k21), false);
    assert.equal(await saldo(), 100);

    assert.equal(klinggiareCeiling({ ...k21, model: 'mc', videoMs: 13_000 }), 300);
    assert.equal(klinggiareCeiling({ ...k21, model: 'mc', videoMs: 30_000 }), 900);
    const mc = klinggiarePayload({ model: 'mc', prompt: '', imageFileId: 'f', videoMs: 20_000 }, 'img', 'vid', '9:16');
    assert.equal(mc.batch.jobType, 'motion_control');
    assert.equal((mc.batch as any).motionVideoObjectKey, 'vid');
    assert.equal((mc.batch.settings as any).audio, undefined);
    assert.equal(klinggiareRatio(1600, 900), '16:9');

    // Real ffmpeg audio removal.
    const dir = mkdtempSync(join(tmpdir(), 'kgg-'));
    try {
      execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=1', '-f', 'lavfi', '-i', 'sine=d=1',
        '-shortest', '-pix_fmt', 'yuv420p', join(dir, 'a.mp4')]);
      writeFileSync(join(dir, 'b.mp4'), await stripAudio(readFileSync(join(dir, 'a.mp4'))));
      const streams = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0',
        join(dir, 'b.mp4')]).toString().trim();
      assert.equal(streams, 'video');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    const source = readFileSync(join(__dirname, '../src/index.ts'), 'utf8');
    assert.match(source, /queueKlinggiare\(chatId, dbUserId, statusMsgId, \{ model: 'k21'/);
    console.log('Kling order queue: charge/refund/restart/idempotency/audio checks passed; no paid calls.');
  } finally {
    await db.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
