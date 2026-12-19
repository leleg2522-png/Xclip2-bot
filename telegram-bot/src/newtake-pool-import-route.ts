import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { NewtakeAccountPool, NewtakeDb } from './newtake-account-pool';
import { NewtakeSessionApi, NewtakeSessionError, validateNewtakeInput, type NewtakeSessionSource } from './newtake-session';

function tokensMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readBearerOrHeaderToken(req: Request): string {
  const auth = String(req.get('authorization') || '').trim();
  if (/^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, '').trim();
  return String(req.get('x-import-token') || '').trim();
}

export function registerNewtakePoolImportRoute(
  app: Express,
  pool: NewtakeAccountPool,
  db: NewtakeDb,
  opts?: {
    readToken?: () => string | undefined;
    api?: NewtakeSessionSource;
  },
) {
  const readToken = opts?.readToken ?? (() => process.env.NEWTAKE_IMPORT_TOKEN?.trim());
  const api = opts?.api ?? new NewtakeSessionApi();

  function setCors(res: Response) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Import-Token');
    res.setHeader('Cache-Control', 'no-store');
  }

  function authorize(req: Request, res: Response): boolean {
    const expected = readToken();
    if (!expected) {
      res.status(503).json({ ok: false, error: 'IMPORT_NOT_CONFIGURED' });
      return false;
    }
    const provided = readBearerOrHeaderToken(req);
    if (!tokensMatch(provided, expected)) {
      res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
      return false;
    }
    return true;
  }

  app.options('/api/admin/newtake-pool/import', (_req, res) => {
    setCors(res);
    res.status(204).end();
  });

  app.options('/api/admin/newtake-pool/stats', (_req, res) => {
    setCors(res);
    res.status(204).end();
  });

  app.get('/download/newtake-pool-grabber.zip', (_req, res) => {
    const zipPath = path.resolve(__dirname, '../assets/newtake-pool-grabber.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ ok: false, error: 'FILE_NOT_FOUND' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="newtake-pool-grabber.zip"');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(zipPath).pipe(res);
  });

  app.get('/api/admin/newtake-pool/stats', async (req, res) => {
    setCors(res);
    if (!authorize(req, res)) return;
    try {
      const stats = await pool.stats();
      res.json({ ok: true, stats });
    } catch {
      res.status(500).json({ ok: false, error: 'POOL_STATS_FAILED' });
    }
  });

  app.post('/api/admin/newtake-pool/import', async (req, res) => {
    setCors(res);
    if (!authorize(req, res)) return;

    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';
    const webid = typeof body.webid === 'string' ? body.webid.trim() : '';
    const fpRequestId = typeof body.fpRequestId === 'string' && body.fpRequestId.trim()
      ? body.fpRequestId.trim()
      : undefined;
    const label = typeof body.label === 'string' && body.label.trim()
      ? body.label.trim().slice(0, 64)
      : undefined;

    try {
      validateNewtakeInput({ refreshToken, webid, fpRequestId, label });
    } catch {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    try {
      const session = await api.refresh(refreshToken, webid, fpRequestId);
      const wallet = await api.wallet(session.accessToken, webid);

      const existing = await db.query(
        `SELECT id FROM newtake_account_pool WHERE provider_account_id = $1 LIMIT 1`,
        [wallet.accountId],
      );

      let action: 'added' | 'updated';
      let accountId: number;
      if (existing.rows.length > 0) {
        accountId = Number(existing.rows[0].id);
        await pool.replace(accountId, {
          refreshToken: session.refreshToken,
          webid,
          ...(fpRequestId ? { fpRequestId } : {}),
          ...(label ? { label } : {}),
        });
        action = 'updated';
      } else {
        const added = await pool.addAccounts([{
          refreshToken: session.refreshToken,
          webid,
          ...(fpRequestId ? { fpRequestId } : {}),
          ...(label ? { label } : {}),
        }]);
        if (!added.ids.length) {
          res.status(409).json({ ok: false, error: 'DUPLICATE_ACCOUNT' });
          return;
        }
        accountId = added.ids[0];
        action = 'added';
      }

      const checked = await pool.check(accountId);
      const stats = await pool.stats();
      res.json({
        ok: true,
        action,
        id: accountId,
        providerAccountId: wallet.accountId,
        status: checked.status,
        power: checked.power,
        stats,
      });
    } catch (err: any) {
      if (err instanceof NewtakeSessionError) {
        res.status(422).json({ ok: false, error: err.code });
        return;
      }
      res.status(500).json({ ok: false, error: 'IMPORT_FAILED' });
    }
  });
}
