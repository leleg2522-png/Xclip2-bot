import assert from 'node:assert/strict';
import { randomUUID, createCipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { MageKeyPool } from '../src/mage-key-pool';
import { MageP2Orders } from '../src/mage-p2-orders';
import { MageP2Runner } from '../src/mage-p2-runner';
import { MageKeyError } from '../src/mage-seedance25';
import { OctopusxCrypto } from '../src/octopusx-crypto';
import { octopusxKeyHash } from '../src/octopusx-key-pool';
import { registerMageAdmin } from '../src/mage-admin';
import type { P2Job } from '../src/seedance25-edan-bot';

async function main() {
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL === process.env.RAILWAY_DATABASE_URL) throw Error('DEV_DATABASE_REQUIRED');
  const schema = 'mage_pool_test_' + randomUUID().replace(/-/g, '');
  const control = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = new Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}`, max: 10 });
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    await db.query('CREATE TABLE users(id INTEGER PRIMARY KEY,saldo INTEGER NOT NULL)');
    const secret = 'fixture-existing-bot-secret-at-least-32-chars';
    const first = 'fake-mage-key-first', second = 'fake-mage-key-second';
    const keys = new MageKeyPool(db, secret, () => '');
    const orders = new MageP2Orders(db);
    await orders.ensureSchema(); await keys.ensureSchema(); await keys.verifyEncryption();
    assert.equal(await keys.availableCount(), 0, 'Empty pool allows startup and later bot import');
    const handlers = new Map<string, (ctx: any) => Promise<any>>();
    let removed = 0;
    const responses: string[] = [];
    registerMageAdmin({ command: (name: string, fn: any) => handlers.set(name, fn) } as any,
      keys, async () => true, () => ({ check: async () => 5365 }));
    const add = async (raw: string) => handlers.get('addmagekey')!({
      chat: { type: 'private' }, message: { text: `/addmagekey ${raw}` },
      deleteMessage: async () => { removed++; }, reply: async (value: string) => { responses.push(value); },
    });
    await add(first + '\n' + second);
    assert.equal(removed, 1); assert.equal(await keys.availableCount(), 2);
    assert.ok(responses.every(value => !value.includes(first) && !value.includes(second)));
    const rows = (await db.query('SELECT * FROM mage_key_pool ORDER BY id')).rows;
    assert.ok(rows[0].key_cipher.startsWith('v1.'));
    assert.ok(!rows[0].key_cipher.includes(first));
    assert.equal((await keys.entry(1)).key, first);
    await assert.rejects(new MageKeyPool(db, 'wrong-secret-at-least-32-characters', () => '').verifyEncryption());
    await assert.rejects(Promise.resolve().then(() => new OctopusxCrypto(secret).decrypt(rows[0].key_cipher)),
      'Provider namespaces must not decrypt each other');
    // Legacy OctopusX derivation/AAD remains byte-for-byte compatible.
    const iv = randomBytes(12), legacy = createCipheriv('aes-256-gcm',
      Buffer.from(hkdfSync('sha256', secret, 'octopusx-pool', 'credentials-v1', 32)), iv);
    legacy.setAAD(Buffer.from('octopusx-v1'));
    const cipher = Buffer.concat([legacy.update(first, 'utf8'), legacy.final()]);
    const legacyValue = ['v1', iv.toString('base64url'), cipher.toString('base64url'), legacy.getAuthTag().toString('base64url')].join('.');
    assert.equal(new OctopusxCrypto(secret).decrypt(legacyValue), first);
    await keys.mark(octopusxKeyHash(first), 'low_credit', 100);
    await keys.setEnabled(1, false);
    assert.equal(await keys.addKeys([first]), 0);
    assert.equal((await keys.list())[0].enabled, false); assert.equal((await keys.list())[0].status, 'low_credit');
    assert.equal((await keys.credential(octopusxKeyHash(first))).key, first, 'Disabling retains original credential');
    const dbOnly = new MageKeyPool(db, secret, () => { throw Error('Environment must not be read at runtime'); });
    await dbOnly.verifyEncryption(); assert.equal(await dbOnly.availableCount(), 1);

    let behavior = 'success', submits = 0, delivered = 0, refunded = 0, released = 0, charged = 0;
    const submitted: string[] = [], polled: string[] = [], submittedConfigs: any[] = [];
    const reset = async () => {
      await db.query('TRUNCATE mage_key_pool,mage_p2_orders,users RESTART IDENTITY CASCADE');
      await db.query('INSERT INTO users VALUES(1,100000)');
      await keys.addKeys([first, second]);
      submits = delivered = refunded = released = charged = 0; behavior = 'success';
      submitted.length = polled.length = submittedConfigs.length = 0;
    };
    const factory = (key: string) => ({
      fingerprint: () => octopusxKeyHash(key),
      check: async () => {
        if (behavior === 'invalid-first' && key === first || behavior === 'all-invalid') throw new MageKeyError('invalid', true);
        if (behavior === 'check-unknown') throw new MageKeyError('unavailable');
        if (behavior === 'flash-low-credit' && key === first) return 2000;
        return behavior === 'low-first' && key === first ? 100 : 10000;
      },
      upload: async () => {
        if (behavior === 'upload-auth' && key === first) throw new MageKeyError('invalid', true);
        return 'https://cdn3.mage.space/image.png';
      },
      quote: async () => {
        if (behavior === 'quote-first' && key === first) throw new MageKeyError('low_credit', true);
        if (behavior === 'flash-low-credit' && key === first) return 1575;
        return 4635;
      },
      submit: async (config: any) => {
        submits++; submitted.push(key);
        submittedConfigs.push(config);
        if (behavior === 'submit-unknown') throw new MageKeyError('unavailable');
        // Even an incorrectly classified paid rejection must not rotate after the marker.
        if (behavior === 'submit-auth') throw new MageKeyError('invalid', true);
        return randomUUID();
      },
      progress: async () => {
        polled.push(key);
        if (behavior === 'poll-auth') throw new MageKeyError('invalid');
        if (behavior === 'disable-accepted') await keys.setEnabled(1, false);
        return { status: 'completed' as const, url: 'https://cdn3.mage.space/result.mp4' };
      },
    });
    const runner = new MageP2Runner({
      orders, pool: dbOnly, client: factory('unused-no-environment-fallback'), clientFor: factory,
      charge: async (_job, _price, debit) => { charged++; return { ok: await debit() }; },
      release: () => { released++; }, download: async id => Buffer.from(id), inspect: async () => 'image/png',
      finish: async () => ({ url: 'https://bot.example/final.mp4', upscaled: true }),
      deliver: async () => { delivered++; return true; }, status: async () => {}, refunded: async () => { refunded++; },
      success: async () => {}, log: () => {},
    });
    const job: P2Job = { chatId: 42, statusMsgId: 99, dbUserId: 1, userId: 10, ratio: '16:9',
      prompt: 'Animate @1', refs: [{ kind: 'image', fileId: 'one', size: 3, order: 1 }] };
    const saldo = async () => Number((await db.query('SELECT saldo FROM users WHERE id=1')).rows[0].saldo);
    const state = async () => (await db.query('SELECT * FROM mage_p2_orders')).rows[0];
    for (const mode of ['success', 'low-first', 'invalid-first', 'quote-first', 'upload-auth']) {
      await reset(); behavior = mode;
      await runner.run(job, 20000);
      assert.equal(await saldo(), 80000, mode); assert.equal(submits, 1); assert.equal(delivered, 1);
      assert.equal(charged, 1); assert.equal(released, 1); assert.equal(refunded, 0);
      const expected = mode === 'success' ? first : second;
      assert.deepEqual(submitted, [expected]); assert.deepEqual(polled, [expected]);
      assert.equal((await state()).key_hash, octopusxKeyHash(expected));
    }
    await reset();
    await keys.setEnabled(2, false);
    await keys.mark(octopusxKeyHash(first), 'low_credit', 2000);
    behavior = 'flash-low-credit';
    await runner.run({ ...job, product: 'flash', duration: 15 }, 5000);
    assert.equal(await saldo(), 95000);
    assert.deepEqual(submitted, [first], 'Flash P2 can use a low-credit key that still covers its quote');
    assert.equal(submittedConfigs[0].model_id, 'seedance-2.5-flash');
    assert.equal(submittedConfigs[0].duration, '15');
    assert.equal((await state()).quote_gems, 1575);
    assert.equal((await keys.list())[0].status, 'low_credit', 'Flash use does not relabel a standard-P2 low-credit key');
    for (const mode of ['submit-unknown', 'submit-auth', 'poll-auth']) {
      await reset(); behavior = mode;
      await runner.run(job, 20000);
      assert.equal(await saldo(), 100000); assert.equal(submits, 1);
      assert.deepEqual(submitted, [first]); assert.equal(refunded, 1); assert.equal(delivered, 0);
      await orders.recover(async () => { refunded++; });
      assert.equal(refunded, 1); assert.equal(submits, 1);
    }
    for (const mode of ['all-invalid', 'check-unknown']) {
      await reset(); behavior = mode;
      await runner.run(job, 20000);
      assert.equal(await saldo(), 100000); assert.equal(charged, 0); assert.equal(submits, 0);
    }
    await reset(); behavior = 'disable-accepted';
    await runner.run(job, 20000);
    assert.equal(await saldo(), 80000); assert.equal(delivered, 1); assert.equal(submits, 1);
    assert.deepEqual(polled, [first]); assert.equal((await keys.list())[0].enabled, false);
    assert.equal((await keys.credential(octopusxKeyHash(first))).key, first);
    await orders.lock('marker-test', async session => {
      await session.create({ user_id: 1, chat_id: '42', status_message_id: 100, price: 20000, key_hash: octopusxKeyHash(first) });
      await session.submitting(4635);
      await assert.rejects(session.selectKey(octopusxKeyHash(second)));
      await session.refund();
    });
    console.log('Mage DB pool passed: bot import without environment/restart, encrypted credentials, compatible crypto, pre-submit rotation, pinned accepted keys and single debit/refund.');
  } finally {
    await db.end(); await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await control.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
