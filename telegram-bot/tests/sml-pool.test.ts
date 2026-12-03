import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSmlKeys, smlKeyRejection } from '../src/sml-key-pool';
import { SmlError } from '../src/sml-seedance25';
import { SmlP4Runner } from '../src/sml-p4-runner';
import { registerSmlAdmin } from '../src/sml-admin';

async function rotation(mode: 'normal' | 'quote_rejection' | 'ambiguous' | 'post_auth' | 'disabled' | 'depleted') {
  const calls: string[] = [], marks: string[] = [], selected: string[] = [];
  let checksB = 0, pinned: string | undefined, released = 0, refunds = 0, wallet = 50000;
  const clients = (key: string): any => ({
    check: async () => {
      calls.push(`check:${key}`);
      if (key === 'key-A') throw new SmlError('SML_API_REJECTED', 401);
      if (key === 'key-B') {
        checksB++;
        if (mode === 'depleted' || mode === 'quote_rejection' && checksB === 2) throw new SmlError('SML_INSUFFICIENT_BALANCE');
      }
      return { balance: 20000, cost: 10000 };
    },
    submit: async (_: any, token: string) => {
      assert.equal(token, 'saved-token'); assert.equal(pinned, key);
      calls.push(`submit:${key}`);
      if (mode === 'ambiguous') throw new SmlError('SML_SUBMIT_UNCERTAIN');
      return 'job-single';
    },
    progress: async () => {
      calls.push(`poll:${key}`);
      if (mode === 'post_auth') throw new SmlError('SML_API_REJECTED', 401);
      // Selecting a different key here would be wrong even when disabled by admin.
      if (mode === 'disabled') selected.push('disable-after-acceptance');
      return { status: 'completed', url: 'https://cdn.example/video.mp4' };
    },
    download: async () => Buffer.from('video'),
  });
  const order: any = {
    create: async () => { wallet -= 18000; return true; },
    accountLock: async (run: any) => run(),
    submitting: async (_: number, hash: string) => { pinned = hash; return 'saved-token'; },
    accepted: async () => {}, stage: async () => {},
    refund: async () => { refunds++; wallet += 18000; return { chat_id: '5', price: 18000 }; },
  };
  const runner = new SmlP4Runner({
    orders: { lock: async (_: string, run: any) => run(order) } as any,
    client: clients('NEVER_USE_ENV'),
    pool: {
      reserve: async (excluded: string[] = []) => {
        const hash = ['key-A', 'key-B', ...(mode === 'depleted' ? [] : ['key-C'])].find(x => !excluded.includes(x));
        if (hash) selected.push(hash);
        return hash ? { id: 1, hash, key: hash } : undefined;
      },
      mark: async (hash: string, status: string) => { marks.push(`${hash}:${status}`); },
    } as any,
    clientForKey: clients,
    charge: async (_, price, debit) => { assert.equal(price, 18000); return { ok: await debit() }; },
    release: () => { released++; },
    downloadImage: async () => Buffer.from('image'), inspectImage: async () => {},
    publish: async () => 'https://own.example/video.mp4', remove: async () => {},
    inspectVideo: async () => ({ width: 1280, height: 720, duration: 30.08 }),
    deliver: async () => true, status: async () => {}, refunded: async () => {}, success: async () => {},
    log: text => { assert.ok(!text.includes('key-')); },
  });
  await runner.run({ userId: 5, dbUserId: 1, chatId: 5, statusMsgId: 6, ratio: '16:9', prompt: 'A calm scene', refs: [] });
  assert.ok(!calls.some(x => x.includes('NEVER_USE_ENV')));
  assert.ok(marks.includes('key-A:invalid'));
  const submits = calls.filter(x => x.startsWith('submit:'));
  if (mode === 'depleted') {
    assert.equal(wallet, 50000); assert.equal(submits.length, 0); assert.equal(released, 0);
  } else {
    assert.equal(submits.length, 1, 'Never repeat a paid POST after key rotation');
    assert.equal(submits[0], mode === 'quote_rejection' ? 'submit:key-C' : 'submit:key-B');
    assert.equal(released, 1);
    if (mode === 'ambiguous' || mode === 'post_auth') {
      assert.equal(wallet, 50000); assert.equal(refunds, 1);
      assert.ok(!selected.includes('key-C'), 'No failover after marker/acceptance');
    } else {
      assert.equal(wallet, 32000); assert.equal(refunds, 0);
      assert.ok(calls.includes(mode === 'quote_rejection' ? 'poll:key-C' : 'poll:key-B'));
    }
  }
}
async function admin() {
  const commands = new Map<string, (ctx: any) => Promise<any>>();
  let authorized = true, writes = 0, deleted = false;
  const replies: string[] = [];
  registerSmlAdmin({ command: (name: string, run: any) => commands.set(name, run) } as any,
    { addKeys: async () => { assert.equal(deleted, true); writes++; return 1; } } as any,
    async () => authorized);
  const ctx: any = { chat: { type: 'private' }, message: { text: '/addsmlkey key-TEST-SECRET' },
    deleteMessage: async () => { deleted = true; },
    reply: async (text: string) => { replies.push(text); } };
  await commands.get('addsmlkey')!(ctx); assert.equal(writes, 1);
  ctx.chat.type = 'group'; await commands.get('addsmlkey')!(ctx); assert.equal(writes, 1);
  ctx.chat.type = 'private'; authorized = false; await commands.get('addsmlkey')!(ctx); assert.equal(writes, 1);
  authorized = true; ctx.deleteMessage = async () => { throw Error(); };
  await commands.get('addsmlkey')!(ctx); assert.equal(writes, 1);
  assert.ok(replies.every(text => !text.includes('key-TEST-SECRET')));
  for (const name of ['smlpool', 'ceksml', 'nonaktifsmlkey', 'restoresmlkey']) assert.ok(commands.has(name));
}
async function main() {
  assert.deepEqual(parseSmlKeys('test-key-one\ntest-key-two\ntest-key-one'), ['test-key-one', 'test-key-two']);
  assert.throws(() => parseSmlKeys('bad key with space'), /SML_KEYS_INVALID/);
  assert.equal(smlKeyRejection(new SmlError('SML_SUBMIT_UNCERTAIN')), undefined);
  assert.equal(smlKeyRejection(new SmlError('SML_API_REJECTED', 403)), 'unavailable');
  for (const mode of ['normal', 'quote_rejection', 'ambiguous', 'post_auth', 'disabled', 'depleted'] as const) await rotation(mode);
  await admin();
  const source = readFileSync('src/index.ts', 'utf8');
  assert.ok(source.includes('pool: smlKeyPool'));
  assert.ok(source.includes('await smlKeyPool.verifyEncryption()'));
  assert.ok(!source.includes('new SmlSeedance25(process.env.SML_API_KEY)'));
  console.log('SML encrypted-pool routing, pre-submit rotation, pinned jobs, admin privacy and no-replay tests passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
