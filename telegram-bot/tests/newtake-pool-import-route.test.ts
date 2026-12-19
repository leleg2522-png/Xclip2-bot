import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { registerNewtakePoolImportRoute } from '../src/newtake-pool-import-route';
import type { NewtakeSessionSource } from '../src/newtake-session';

async function main() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  const stored = new Map<number, { providerId: string; power: number; status: string }>();
  let nextId = 60;
  let token: string | undefined = 'import-secret-test-token';

  const mockDb = {
    async query(sql: string, params: any[] = []) {
      if (sql.includes('provider_account_id = $1')) {
        for (const [id, row] of stored.entries()) {
          if (row.providerId === params[0]) return { rows: [{ id }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const mockPool: any = {
    async addAccounts(inputs: any[]) {
      const id = nextId++;
      stored.set(id, { providerId: 'acc-new-001', power: 100, status: 'unverified' });
      return { added: inputs.length, duplicate: 0, ids: [id] };
    },
    async replace(id: number) {
      const row = stored.get(id);
      if (row) row.status = 'unverified';
    },
    async check(id: number) {
      const row = stored.get(id)!;
      row.status = 'ready';
      return { id, status: row.status, power: row.power };
    },
    async stats() {
      return { total: stored.size, enabled: stored.size, ready: stored.size, busy: 0, power: stored.size * 100 };
    },
  };

  const mockApi: NewtakeSessionSource = {
    async refresh(refreshToken) {
      return {
        accessToken: 'mock-access-token-123456',
        refreshToken,
        accessExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        refreshExpiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      };
    },
    async wallet() {
      return { accountId: 'acc-new-001', power: 100 };
    },
  };

  registerNewtakePoolImportRoute(app, mockPool, mockDb, {
    readToken: () => token,
    api: mockApi,
  });

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Unauthorized without token
    const rUnauth = await fetch(`${base}/api/admin/newtake-pool/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: '1234567890abcdef' }),
    });
    assert.equal(rUnauth.status, 401);

    // 2. Invalid input returns 400
    const rBad = await fetch(`${base}/api/admin/newtake-pool/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ refreshToken: 'short' }),
    });
    assert.equal(rBad.status, 400);

    // 3. Valid new account adds + checks + returns ready
    const rAdd = await fetch(`${base}/api/admin/newtake-pool/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ refreshToken: 'abcdef1234567890abcdef1234567890', webid: 'webid-12345', fpRequestId: 'fp-123456789' }),
    });
    assert.equal(rAdd.status, 200);
    const jAdd = await rAdd.json() as any;
    assert.equal(jAdd.ok, true);
    assert.equal(jAdd.action, 'added');
    assert.equal(jAdd.id, 60);
    assert.equal(jAdd.power, 100);
    assert.equal(jAdd.status, 'ready');

    // 4. Re-importing same providerAccountId updates existing row instead of duplicating
    const rUpd = await fetch(`${base}/api/admin/newtake-pool/import`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ refreshToken: 'abcdef1234567890abcdef1234567890', webid: 'webid-12345' }),
    });
    assert.equal(rUpd.status, 200);
    const jUpd = await rUpd.json() as any;
    assert.equal(jUpd.action, 'updated');
    assert.equal(jUpd.id, 60);

    // 5. Stats endpoint works with auth
    const rStats = await fetch(`${base}/api/admin/newtake-pool/stats`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(rStats.status, 200);
    const jStats = await rStats.json() as any;
    assert.equal(jStats.stats.ready, 1);

    // 6. Unconfigured token returns 503
    token = undefined;
    const rUnconf = await fetch(`${base}/api/admin/newtake-pool/stats`, {
      headers: { authorization: 'Bearer anything' },
    });
    assert.equal(rUnconf.status, 503);

    console.log('Newtake pool import route: auth, validation, add, update, stats, and unconfigured fail-closed passed.');
  } finally {
    server.close();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
