import assert from 'node:assert/strict';
import { registerOneOverWan3Admin } from '../src/oneover-wan3-admin';

async function main() {
  const handlers = new Map<string, (ctx: any) => Promise<unknown>>();
  const bot = { command: (name: string, handler: (ctx: any) => Promise<unknown>) => handlers.set(name, handler) };
  const added: string[][] = [], enabled: [number, boolean][] = [];
  const pool = {
    addKeys: async (keys: string[]) => { added.push(keys); return keys.length; },
    list: async () => [{ id: 4, enabled: true, status: 'available' }],
    availableCount: async () => 1,
    setEnabled: async (id: number, value: boolean) => { enabled.push([id, value]); return true; },
  };
  registerOneOverWan3Admin(bot as any, pool as any, async () => true);
  const replies: string[] = [];
  let deleted = 0;
  const ctx = (text: string, chatType = 'private', canDelete = true) => ({
    chat: { type: chatType },
    message: { text },
    deleteMessage: async () => { if (!canDelete) throw Error('cannot delete'); deleted++; },
    reply: async (value: string) => { replies.push(value); },
  });

  await handlers.get('addoneoverkey')!(ctx('/addoneoverkey oo_live_sensitive_test_key'));
  assert.equal(deleted, 1, 'the key message is deleted before persistence');
  assert.deepEqual(added, [['oo_live_sensitive_test_key']]);
  assert.doesNotMatch(replies.at(-1)!, /oo_live_sensitive_test_key/);

  const beforeFailedDelete = added.length;
  await handlers.get('addoneoverkey')!(ctx('/addoneoverkey oo_live_sensitive_test_key', 'private', false));
  assert.equal(added.length, beforeFailedDelete, 'keys are not stored when the message cannot be deleted');

  await handlers.get('oneoverpool')!(ctx('/oneoverpool'));
  assert.match(replies.at(-1)!, /ID 4/);
  assert.doesNotMatch(replies.at(-1)!, /key_cipher|key_hash|oo_live_/);

  await handlers.get('nonaktifoneoverkey')!(ctx('/nonaktifoneoverkey 4'));
  await handlers.get('restoreoneoverkey')!(ctx('/restoreoneoverkey 4'));
  assert.deepEqual(enabled, [[4, false], [4, true]]);

  const beforeGroup = added.length;
  await handlers.get('addoneoverkey')!(ctx('/addoneoverkey oo_live_sensitive_test_key', 'group'));
  assert.equal(added.length, beforeGroup);
  assert.match(replies.at(-1)!, /chat pribadi/);
  console.log('OneOver Wan 3.0 admin tests passed: private commands, delete-before-store, safe status display and enable controls.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
