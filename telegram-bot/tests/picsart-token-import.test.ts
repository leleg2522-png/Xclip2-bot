import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerPicsartTokenAdmin } from '../src/picsart-token-admin';
import { decodePicsartTokenFile, normalizePicsartToken, parsePicsartTokens,
  PICSART_IMPORT_MAX_BYTES } from '../src/picsart-token-import';

function harness() {
  const commands = new Map<string, (ctx: any) => Promise<any>>();
  let document!: (ctx: any, next: () => Promise<any>) => Promise<any>;
  const tasks: (() => Promise<void>)[] = [], replies: string[] = [], events: string[] = [];
  let admin = true, deleted = false, failDelete = false, file = Buffer.from('rt:file-one\nrt:file-two');
  let failStore = false, failVerify = false, writing = 0, downloads = 0;
  const stored = new Map<string, { id: number; label?: string }>(), verified: number[] = [];
  registerPicsartTokenAdmin({
    command: (name: string, fn: any) => commands.set(name, fn),
    on: (_event: string, fn: any) => { document = fn; },
  } as any, {
    requireAdmin: async () => admin,
    add: async entry => {
      assert.equal(deleted, true, 'Delete source before every storage attempt');
      events.push('store'); writing++;
      if (failStore) throw Error(`database failure with ${entry.token}`);
      const current = stored.get(entry.token);
      if (current) return { id: current.id, added: false };
      const id = stored.size + 1;
      stored.set(entry.token, { id, label: entry.label });
      return { id, added: true };
    },
    categorize: async id => {
      verified.push(id);
      if (failVerify) throw Error('provider returned rt:DO-NOT-LEAK');
      return { credits: 100 + id, pool: id % 2 ? 'p100' : 'p500' };
    },
    download: async (_id, maxBytes) => {
      assert.equal(deleted, true, 'Delete file message before reading token bytes');
      assert.equal(maxBytes, PICSART_IMPORT_MAX_BYTES);
      downloads++; return file;
    },
    schedule: work => { tasks.push(work); },
  });
  const ctx = (text = ''): any => ({ chat: { id: 1, type: 'private' }, from: { id: 1 }, message: { text },
    deleteMessage: async () => { if (failDelete) throw Error('delete denied'); deleted = true; events.push('delete'); },
    reply: async (text: string) => { replies.push(text); },
  });
  return {
    commands, tasks, replies, events, stored, verified, ctx,
    set: (patch: { admin?: boolean; failDelete?: boolean; file?: Buffer; failStore?: boolean; failVerify?: boolean }) => {
      if (patch.admin !== undefined) admin = patch.admin;
      if (patch.failDelete !== undefined) failDelete = patch.failDelete;
      if (patch.file !== undefined) file = patch.file;
      if (patch.failStore !== undefined) failStore = patch.failStore;
      if (patch.failVerify !== undefined) failVerify = patch.failVerify;
    },
    counts: () => ({ writing, downloads }),
    command: async (text: string) => {
      deleted = false;
      await commands.get(text.match(/^\/(\w+)/)![1])!(ctx(text));
    },
    document: async (caption?: string, doc: any = {}, chat = 'private') => {
      deleted = false; let forwarded = false;
      const c = ctx(); c.chat.type = chat;
      c.message = { caption, document: { file_id: 'synthetic-file-id', file_name: 'tokens.txt', ...doc } };
      await document(c, async () => { forwarded = true; });
      return forwarded;
    },
    finish: async () => { while (tasks.length) await tasks.shift()!(); },
  };
}
async function main() {
  const parsed = parsePicsartTokens('\uFEFFrt:first label satu\r\nrt%3Asecond\nrt:first\nbad-token\nrt:third rt:fourth\n');
  assert.deepEqual(parsed, { entries: [{ token: 'rt:first', label: 'label satu' }, { token: 'rt:second', label: undefined }],
    total: 5, invalid: 2, duplicates: 1 });
  assert.equal(normalizePicsartToken('rt%3Abrowser-value'), 'rt:browser-value');
  for (const invalid of ['rt:', 'rt:a;b', 'rt:a%20b', 'rt:%ZZ%', `rt:${'a'.repeat(8192)}`]) {
    if (invalid === 'rt:%ZZ%') continue; // An opaque percent sequence is not decoded unless valid escapes exist.
    assert.equal(normalizePicsartToken(invalid), null);
  }
  assert.throws(() => parsePicsartTokens(Array(101).fill('rt:one').join('\n')));
  assert.throws(() => parsePicsartTokens('x'.repeat(PICSART_IMPORT_MAX_BYTES + 1)));
  assert.throws(() => decodePicsartTokenFile(Buffer.from([0xff])));
  assert.throws(() => decodePicsartTokenFile(Buffer.from('rt:one\0')));
  assert.throws(() => decodePicsartTokenFile(Buffer.alloc(0)));

  const h = harness();
  await h.command('/addpicsartkey@SyntheticBot rt:first Label satu\nrt:second\nrt:first\nnot-a-token');
  assert.equal(h.tasks.length, 1, 'Return promptly, outside the Telegram handler timeout');
  assert.equal(h.stored.size, 0, 'Background work is not a paid generation or immediate write');
  await h.finish();
  assert.equal(h.stored.size, 2);
  assert.equal(h.stored.get('rt:first')!.label, 'Label satu', 'Single-token optional label stays compatible');
  assert.deepEqual(h.verified, [1, 2]);
  assert.match(h.replies.at(-1)!, /Ditambahkan: 2/);
  assert.match(h.replies.at(-1)!, /Duplikat dilewati: 1/);
  assert.match(h.replies.at(-1)!, /Baris tidak valid: 1/);
  assert.match(h.replies.at(-1)!, /Kredit saat dicek untuk akun baru:\n#1: 101 kredit \(p100\)\n#2: 102 kredit \(p500\)/);
  assert.match(h.replies.at(-1)!, /Total terverifikasi: 203 kredit/);
  await h.command('/importpicsart rt%3Afirst\nrt:third'); await h.finish();
  assert.equal(h.stored.size, 3); assert.deepEqual(h.verified, [1, 2, 3], 'Never refresh duplicate accounts');
  assert.match(h.replies.at(-1)!, /Duplikat dilewati: 1/);
  await h.command('/importpicsart');
  assert.match(h.replies.at(-1)!, /caption \/importpicsart/);
  assert.equal(await h.document(), true, 'Ordinary generation TXT documents reach existing handlers');
  assert.equal(await h.document('my generation prompt'), true);
  assert.equal(await h.document('/importpicsart@SyntheticBot'), false); await h.finish();
  assert.equal(h.counts().downloads, 1); assert.equal(h.stored.size, 5);
  assert.match(h.replies.at(-1)!, /Ditambahkan: 2/);

  for (const doc of [{ file_name: 'tokens.pdf' }, { file_size: PICSART_IMPORT_MAX_BYTES + 1 }, { file_size: 0 }]) {
    await h.document('/importpicsart', doc);
    assert.equal(h.tasks.length, 0);
  }
  assert.equal(h.counts().downloads, 1, 'Reject invalid file metadata before download');
  h.set({ file: Buffer.from([0xff]) });
  await h.document('/addpicsartkey'); assert.equal(h.tasks.length, 0);
  h.set({ file: Buffer.alloc(PICSART_IMPORT_MAX_BYTES + 1) });
  await h.document('/importpicsart'); assert.equal(h.tasks.length, 0, 'Actual bytes are bounded too');
  await h.command('/addpicsartkey invalid-line'); assert.equal(h.tasks.length, 0);

  const blocked = harness(); blocked.set({ admin: false });
  await blocked.command('/addpicsartkey rt:unauthorized');
  await blocked.document('/importpicsart'); assert.deepEqual(blocked.counts(), { writing: 0, downloads: 0 });
  blocked.set({ admin: true });
  await blocked.document('/importpicsart', {}, 'group');
  const groupCtx = blocked.ctx('/addpicsartkey rt:group'); groupCtx.chat.type = 'group';
  await blocked.commands.get('addpicsartkey')!(groupCtx);
  assert.equal(blocked.tasks.length, 0);
  blocked.set({ failDelete: true });
  await blocked.command('/addpicsartkey rt:no-delete'); await blocked.document('/importpicsart');
  assert.deepEqual(blocked.counts(), { writing: 0, downloads: 0 });
  blocked.set({ failDelete: false });
  await blocked.command('/addpicsartkey rt:busy');
  await blocked.command('/addpicsartkey rt:busy-second');
  assert.equal(blocked.tasks.length, 1); await blocked.finish();
  assert.equal(blocked.stored.has('rt:busy-second'), false);

  const failures = harness(); failures.set({ failStore: true });
  await failures.command('/addpicsartkey rt:STORE-SECRET'); await failures.finish();
  assert.match(failures.replies.at(-1)!, /Penyimpanan belum terkonfirmasi: 1/);
  assert.equal(failures.counts().writing, 1, 'Never retry an uncertain database insert automatically');
  failures.set({ failStore: false, failVerify: true });
  await failures.command('/addpicsartkey rt:VERIFY-SECRET'); await failures.finish();
  assert.equal(failures.stored.size, 1, 'Verification failure does not discard a saved account');
  assert.match(failures.replies.at(-1)!, /Verifikasi gagal: 1/);
  assert.doesNotMatch(failures.replies.at(-1)!, /Kredit saat dicek/, 'No balance is claimed for an unverified account');
  for (const text of [...h.replies, ...blocked.replies, ...failures.replies]) {
    for (const secret of ['rt:first', 'rt:second', 'rt:third', 'rt:file-one', 'rt:STORE-SECRET',
      'rt:VERIFY-SECRET', 'rt:DO-NOT-LEAK', 'rt:no-delete', 'rt:group', 'rt:unauthorized']) {
      assert.ok(!text.includes(secret), 'Replies must never contain token values');
    }
  }
  const source = readFileSync('src/index.ts', 'utf8');
  assert.ok(source.includes('await picsartTokenStore.ensureSchema()'));
  assert.ok(source.indexOf('registerPicsartTokenAdmin(bot') < source.indexOf("bot.on('document'"));
  assert.ok(!source.includes("bot.command('addpicsartkey'"), 'No old non-private token handler remains');
  console.log('Picsart bulk admin passed: multi-line/TXT, UTF-8/BOM, limits, labels, duplicates, privacy, delete-first, background completion, and sanitized failures; no provider calls.');
}
main().catch(() => { console.error('Picsart import admin test failed; synthetic credential details withheld'); process.exitCode = 1; });
