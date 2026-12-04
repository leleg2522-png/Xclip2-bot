import assert from 'node:assert/strict';
import { registerOctopusxAdmin } from '../src/octopusx-admin';

async function main() {
  const handlers = new Map<string, (ctx: any) => Promise<any>>();
  let admin = true, deletes = 0, writes = 0, failDelete = false, failWrite = false, consumed = false;
  const saved: string[][] = [], messages: string[] = [];
  const key1 = 'test-admin-api-key-first', key2 = 'test-admin-api-key-second';
  const store: any = { keys: {
    addKeys: async (keys: string[]) => {
      writes++;
      assert.ok(deletes > 0, 'Sensitive command must be deleted before persistence');
      if (failWrite) throw Error(key1);
      saved.push(keys);
      return keys.length;
    },
    list: async () => [{ id: 1, enabled: !consumed, status: 'available', active_jobs: 0,
      has_key: !consumed, consumed_at: consumed ? new Date() : null }],
    availableCount: async () => 1, stats: async () => ({ stored: 1 }),
    setEnabled: async () => { writes++; return !consumed; },
  } };
  registerOctopusxAdmin({ command: (name: string, fn: any) => { handlers.set(name, fn); } } as any, store, async () => admin);
  function ctx(text: string, type = 'private') {
    return { chat: { type }, message: { text },
      deleteMessage: async () => { if (failDelete) throw Error('Cannot delete'); deletes++; },
      reply: async (message: string) => { messages.push(message); } };
  }
  const add = handlers.get('addoctopuskey')!;
  await add(ctx(`/addoctopuskey@my_bot ${key1}\n${key2}`));
  assert.deepEqual(saved[0], [key1, key2]);
  assert.match(messages.at(-1)!, /2 key disimpan terenkripsi di database/);
  assert.match(messages.at(-1)!, /tanpa restart/);
  assert.ok(messages.every(message => !message.includes(key1) && !message.includes(key2)));

  const before = writes;
  admin = false;
  await add(ctx(`/addoctopuskey ${key1}`));
  await handlers.get('restoreoctopuskey')!(ctx('/restoreoctopuskey 1'));
  assert.equal(writes, before, 'Non-admins cannot add or enable keys');
  admin = true;
  await add(ctx(`/addoctopuskey ${key1}`, 'group'));
  assert.equal(writes, before, 'Group commands cannot store keys');
  assert.equal(deletes, 3, 'Credentials are deleted even when permission or chat scope rejects');

  failDelete = true;
  await add(ctx(`/addoctopuskey ${key1}`));
  failDelete = false;
  assert.equal(writes, before, 'Deletion failure must prevent persistence');
  await add(ctx('/addoctopuskey bad'));
  assert.equal(writes, before, 'Invalid formats are not persisted');
  failWrite = true;
  await add(ctx(`/addoctopuskey ${key1}`));
  assert.ok(!messages.at(-1)!.includes(key1), 'Database errors cannot echo credentials');
  failWrite = false;

  await add(ctx('/addoctopuskey'));
  assert.match(messages.at(-1)!, /pesan yang sama/);
  await handlers.get('octopuspool')!(ctx('/octopuspool'));
  assert.match(messages.at(-1)!, /database: 1 key tersimpan/);
  assert.doesNotMatch(messages.at(-1)!, /OCTOPUSX_API_KEY|restart Railway/);
  await handlers.get('nonaktifoctopuskey')!(ctx('/nonaktifoctopuskey 1'));
  assert.match(messages.at(-1)!, /dinonaktifkan/);
  consumed = true;
  await handlers.get('octopuspool')!(ctx('/octopuspool'));
  assert.match(messages.at(-1)!, /habis dipakai/);
  assert.doesNotMatch(messages.at(-1)!, /belum diimpor/);
  await handlers.get('restoreoctopuskey')!(ctx('/restoreoctopuskey 1'));
  assert.match(messages.at(-1)!, /tidak bisa diaktifkan lagi/);
  assert.ok(messages.every(message => !message.includes(key1) && !message.includes(key2)));
  console.log('OctopusX bot admin: private/admin-only DB import, deletion before saving, no key disclosure and live activation passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
