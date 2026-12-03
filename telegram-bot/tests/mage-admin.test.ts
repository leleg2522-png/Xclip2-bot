import assert from 'node:assert/strict';
import { registerMageAdmin } from '../src/mage-admin';
import { MageKeyError, MageSeedance25, mageP2Config } from '../src/mage-seedance25';

async function main() {
  const handlers = new Map<string, (ctx: any) => Promise<any>>(), messages: string[] = [];
  let admin = true, deleted = 0, writes = 0, failDelete = false, failWrite = false, gems = 5365;
  const key = 'fake-mage-key-first', second = 'fake-mage-key-second', saved: string[][] = [], marks: any[] = [];
  const pool: any = {
    addKeys: async (keys: string[]) => {
      assert.ok(deleted > 0); writes++;
      if (failWrite) throw Error(key);
      saved.push(keys); return keys.length;
    },
    list: async () => [{ id: 1, enabled: true, status: 'available', gems: 5365, active_jobs: 0 }],
    stats: async () => ({ stored: 1 }), availableCount: async () => 1,
    entry: async () => ({ id: 1, key, hash: 'hash' }),
    mark: async (...args: any[]) => { marks.push(args); },
    setEnabled: async () => { writes++; return true; },
  };
  registerMageAdmin({ command: (name: string, fn: any) => handlers.set(name, fn) } as any,
    pool, async () => admin, () => ({ check: async () => gems }));
  const ctx = (text: string, type = 'private') => ({ chat: { type }, message: { text },
    deleteMessage: async () => { if (failDelete) throw Error(); deleted++; },
    reply: async (text: string) => { messages.push(text); } });
  const add = handlers.get('addmagekey')!;
  await add(ctx(`/addmagekey@my_bot ${key}\n${second}`));
  assert.deepEqual(saved[0], [key, second]); assert.match(messages.at(-1)!, /tanpa restart/);
  const prior = writes;
  admin = false; await add(ctx(`/addmagekey ${key}`));
  await handlers.get('restoremagekey')!(ctx('/restoremagekey 1'));
  admin = true; await add(ctx(`/addmagekey ${key}`, 'group'));
  assert.equal(writes, prior); assert.equal(deleted, 3);
  failDelete = true; await add(ctx(`/addmagekey ${key}`)); failDelete = false;
  assert.equal(writes, prior);
  await add(ctx('/addmagekey bad')); assert.equal(writes, prior);
  failWrite = true; await add(ctx(`/addmagekey ${key}`)); failWrite = false;
  await add(ctx('/addmagekey')); assert.match(messages.at(-1)!, /pesan yang sama/);
  await handlers.get('magepool')!(ctx('/magepool'));
  assert.match(messages.at(-1)!, /1 key tersimpan/); assert.match(messages.at(-1)!, /bukan reservasi Gems/);
  await handlers.get('cekmage')!(ctx('/cekmage 1'));
  assert.deepEqual(marks.at(-1), ['hash', 'available', 5365]);
  gems = 100; await handlers.get('cekmage')!(ctx('/cekmage 1'));
  assert.deepEqual(marks.at(-1), ['hash', 'low_credit', 100]);
  await handlers.get('nonaktifmagekey')!(ctx('/nonaktifmagekey 1')); assert.match(messages.at(-1)!, /dinonaktifkan/);
  await handlers.get('restoremagekey')!(ctx('/restoremagekey 1')); assert.match(messages.at(-1)!, /diaktifkan kembali/);
  await handlers.get('cekmage')!(ctx('/cekmage secret-is-not-an-ID'));
  assert.match(messages.at(-1)!, /Format/);
  assert.ok(messages.every(message => !message.includes(key) && !message.includes(second)));

  const body = { error: { code: 'unauthorized' } };
  const rejected = new MageSeedance25('fake-test-only', { request: async () => { throw { response: { status: 401, data: body } }; } } as any);
  await assert.rejects(rejected.check(), (error: any) => error instanceof MageKeyError && error.kind === 'invalid' && error.safeToRotate);
  const config = mageP2Config('Move', '16:9', ['https://cdn3.mage.space/image.png']);
  await assert.rejects(rejected.submit(config, 'one'), (error: any) => error instanceof MageKeyError && !error.safeToRotate);
  await assert.rejects(rejected.progress('d47d4a71-f670-478c-83b9-4e923f53a613'),
    (error: any) => error instanceof MageKeyError && !error.safeToRotate);
  for (const status of [403, 500]) {
    const uncertain = new MageSeedance25('fake-test-only', { request: async () => {
      throw { response: { status, data: { error: { code: 'content_blocked' } } } };
    } } as any);
    await assert.rejects(uncertain.check(), (error: any) => error.kind === 'unavailable' && !error.safeToRotate);
  }
  console.log('Mage admin passed: private/admin gating, delete-before-save, batch import, sanitized errors, Gems checks and no paid/auth-loss rotation.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
