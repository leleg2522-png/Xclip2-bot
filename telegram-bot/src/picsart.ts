import { seedanceAudioContent, validateSeedanceAudioBuffers, type SeedanceAudioBuffer } from './seedance-reference-audio';
import { generateGenjutsuWithSeedance25, type GenjutsuProviderInput } from './picsart-genjutsu';
import { prepareGenjutsuVideo } from './genjutsu-video';
// ─────────────────────────────────────────────────────────────────────────────
// Picsart AI Playground backend client
//
// Reverse-engineered + live-verified internal API used by picsart.com/ai-playground.
// Auth flow (verified):
//   POST https://api.picsart.com/oauth2/refresh
//     body: {"refresh_token":"rt:..."}   header: x-app-authorization: Bearer <static app token>
//   -> { response: { access_token, expires_in:1799, ... } }
//   -> a NEW rotated refresh token is returned via Set-Cookie `REFRESH_TOKEN=rt:...`
//      (the body's refresh_token field is empty). The old rt is still reusable, but we
//      ALWAYS advance to the rotated one to mirror the browser and avoid reuse-detection.
//   Normal API calls use: authorization: Bearer <access_token>
//
// Kling Motion Control generation:
//   1. upload image + video  -> POST https://upload.picsart.com/v2/files (file, type=editing-temp)
//   2. submit                -> POST /workflows/kling-motion-control/submit
//   3. poll                  -> GET  /workflows/kling-motion-control/{id}/result  (ACCEPTED -> COMPLETED)
//   4. download result.url
// ─────────────────────────────────────────────────────────────────────────────

import axios, { type AxiosResponse } from 'axios';
import {
  createPicsartConnection,
  isPermanentPicsartCredentialRejection,
  isPicsartCloudflareChallenge,
} from './picsart-connection';
import { buildKling4Params, KLING4_MAX_REFERENCE_IMAGES, type Kling4Duration } from './picsart-kling4';
import { kling4DurationsForModel, kling4DefaultDuration } from './picsart-kling4';
export { kling4DurationsForModel, kling4DefaultDuration } from './picsart-kling4';
import { validateKling4ReferenceVideo } from './kling4-reference-video';
import { buildKling4RegularParams } from './picsart-kling4-regular';
import { buildKling4OmniParams } from './picsart-kling4-omni';
import {
  buildKling45ModelV1OptionsRequest, buildKling45ModelV1SubmitRequest, buildKling45Params,
  type Kling45Params,
} from './picsart-kling45';
import {
  buildPixverseV7FusionRequest,
  executePixverseV7Fusion,
  PIXVERSE_V7_FUSION,
} from './picsart-v7-fusion';
import { HAR_MODELS, buildHarModelParams, harWorkflow, harResultUrl, type HarModelKey, type HarAspectRatio } from './picsart-har-models';
import FormData from 'form-data';
import { HttpsProxyAgent } from 'https-proxy-agent';
import sharp from 'sharp';
import type { Pool, QueryResult, QueryResultRow } from 'pg';

const API_BASE = 'https://api.picsart.com';
const UPLOAD_BASE = 'https://upload.picsart.com';

// Static, PUBLIC app-level JWT (iat 2023, no exp, empty scope) — identical for every user,
// only used on /oauth2/refresh. Not a user secret. Override via env if it ever rotates.
const X_APP_AUTHORIZATION = process.env.PICSART_APP_AUTH || "Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6Ijk3MjFiZTM2LWIyNzAtNDlkNS05NzU2LTlkNTk3Yzg2YjA1MSJ9.eyJzdWIiOiJhdXRoLXNlcnZpY2Utd2ViIiwiYXVkIjoiYXV0aC1zZXJ2aWNlLXdlYiIsIm5iZiI6MTY4NzQyOTgyOCwic2NvcGUiOltdLCJpYXQiOjE2ODc0NDA2MjgsImlzcyI6Imh0dHBzOi8vcGEtYXV0aG9yaXphdGlvbi1zZXJ2ZXIuc3RhZ2UucGljc2FydC50b29scy9hcGkvb2F1dGgyIiwianRpIjoiYjRkYzU1MzAtYzEzOC00MzBmLWFiNjUtYTMyNDZlYmMwNWU3In0.UpUJB5QBuQKekvSWcBiA_lH0YdB6wKGXu2VscIK3hNYfzCDvvu-jKF7hnVgbX-REE1fAO3CY68eKBthJU1cC48UqLmQHQk8imPIUdPfARRXnH_6y2Qc7FgP3-Go2hLPwTxPXcTX0_AvAt6nviLPnvbfhKrqB6bCp6W4nmVWakrE-PLCJtZ-KuCa5-b6MIsRz_tqNeDXP-TLZhjjdfjIk0hrqr86WIQOH2MsrwLibSpJyKBhNDh314T7fsV4pHx3uQj_NhchsDBATf6vF0x74VjHO1Y6r5XSi6zgBEm-zfdqPOVitC-J-nnQNlOwAEmgFL_Ho49mkgWKjFKmXvm4bFw";
// A stable browser-style device id. Any value of this shape works; override via env.
const DEVICE_ID = process.env.PICSART_DEVICE_ID || "a.c.mq6gtspz.7f0f162c-5ab2-48f8-aecc-870332b3bb65";
const USER_AGENT = process.env.PICSART_UA ||
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36';

// Picsart transport selection:
// - If PICSART_RELAY_URL is set and PICSART_PROXY_MODE is unset -> defaults to 'relay-auto' (Relay -> direct fallback).
// - Set PICSART_PROXY_MODE=relay for strict relay-only mode (no direct Railway egress).
// - Otherwise defaults to 'direct' Railway egress (or 'auto'/'isp' to re-enable Decodo).
// Accepted/ambiguous paid jobs are never replayed.
const PICSART_PROXY_MODE = (
  process.env.PICSART_PROXY_MODE ?? (process.env.PICSART_RELAY_URL?.trim() ? 'relay-auto' : 'direct')
).trim().toLowerCase();
const PICSART_RELAY_URLS = (process.env.PICSART_RELAY_URL ?? '')
  .split(/[\s,]+/)
  .map(u => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const PICSART_RELAY_SECRET = process.env.PICSART_RELAY_SECRET?.trim() ?? '';
if (!['auto', 'direct', 'isp', 'relay', 'relay-auto'].includes(PICSART_PROXY_MODE)) {
  throw new Error('PICSART_PROXY_MODE_INVALID: gunakan direct, relay, relay-auto, auto, atau isp');
}

let decodoAgents: HttpsProxyAgent<string>[] = [];
let usesRotatingGateway = false;

if (PICSART_PROXY_MODE === 'direct') {
  console.log('[picsart:proxy] Direct Railway egress active (mode=direct); Decodo proxy disabled');
} else if (PICSART_PROXY_MODE === 'relay' || PICSART_PROXY_MODE === 'relay-auto') {
  if (!PICSART_RELAY_URLS.length || !PICSART_RELAY_SECRET) {
    throw new Error(
      'PICSART_RELAY_CONFIG_MISSING: PICSART_RELAY_URL dan PICSART_RELAY_SECRET wajib diisi untuk mode relay/relay-auto'
    );
  }
  const relayHosts = PICSART_RELAY_URLS.map(raw => {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error('PICSART_RELAY_URL_INVALID: gunakan URL https:// yang valid');
    }
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
      throw new Error('PICSART_RELAY_URL_INVALID: PICSART_RELAY_URL wajib https://');
    }
    return parsed.host;
  });
  console.log(
    `[picsart:proxy] Relay active (mode=${PICSART_PROXY_MODE}); relays=${relayHosts.length} (${relayHosts.join(', ')}); ` +
    (PICSART_PROXY_MODE === 'relay-auto' ? 'direct fallback enabled' : 'direct egress disabled')
  );
} else {
  const DECODO_PROXY_USERNAME = process.env.DECODO_PROXY_USERNAME?.trim();
  const DECODO_PROXY_PASSWORD = process.env.DECODO_PROXY_PASSWORD?.trim();
  if (!DECODO_PROXY_USERNAME || !DECODO_PROXY_PASSWORD) {
    throw new Error(
      'DECODO_PROXY_CONFIG_MISSING: DECODO_PROXY_USERNAME dan DECODO_PROXY_PASSWORD wajib diisi untuk mode auto/isp'
    );
  }

  const createDecodoProxyAgent = (port: string): HttpsProxyAgent<string> => new HttpsProxyAgent(
    `http://${encodeURIComponent(DECODO_PROXY_USERNAME)}:` +
    `${encodeURIComponent(DECODO_PROXY_PASSWORD)}@` +
    `${process.env.DECODO_PROXY_HOST || 'isp.decodo.com'}:${port}`
  );

  // Static ISP ports address the purchased pool. Port 10000 is an opt-in rotating
  // gateway and must be the only ISP endpoint because its egress may change per connection.
  const decodoPrimaryPort = process.env.DECODO_PROXY_PORT || '10003';
  const defaultDecodoPorts = decodoPrimaryPort === '10000'
    ? '10000'
    : [decodoPrimaryPort, ...Array.from({ length: 10 }, (_, i) => String(10001 + i))]
      .filter((port, index, all) => all.indexOf(port) === index).slice(0, 10).join(',');
  const decodoPorts = [...new Set((process.env.DECODO_PROXY_PORTS ?? defaultDecodoPorts)
    .split(/[\s,]+/).filter(Boolean))];
  if (!decodoPorts.length || decodoPorts.length > 10
    || (decodoPorts.includes('10000') && decodoPorts.length !== 1)
    || decodoPorts.some(port => !/^\d+$/.test(port)
      || (port !== '10000' && (Number(port) < 10001 || Number(port) > 63000)))) {
    throw new Error('DECODO_PROXY_PORTS_INVALID: port rotasi 10000 harus dipakai sendiri; port statis 10001–63000');
  }
  const DECODO_ROTATING_COUNTRIES = ['hk', 'sg', 'de'] as const;
  usesRotatingGateway = decodoPorts.includes('10000');
  const decodoBaseUsername = DECODO_PROXY_USERNAME.replace(/^user-/i, '').replace(/-country-[a-z]{2}$/i, '');
  decodoAgents = usesRotatingGateway
    ? DECODO_ROTATING_COUNTRIES.map(country => {
      const username = `user-${decodoBaseUsername}-country-${country}`;
      return new HttpsProxyAgent(
        `http://${encodeURIComponent(username)}:${encodeURIComponent(DECODO_PROXY_PASSWORD)}@` +
        `${process.env.DECODO_PROXY_HOST || 'isp.decodo.com'}:10000`
      );
    })
    : decodoPorts.map(port => createDecodoProxyAgent(port));
  const decodoPrimaryAgent = decodoAgents[0];
  // Datacenter proxy credentials may remain in Railway, but this client never reads or uses them.
  if (decodoPrimaryAgent) {
    console.log(
      `[picsart:proxy] Decodo ISP active host=${decodoPrimaryAgent.proxy.hostname} ` +
      `port=${decodoPrimaryAgent.proxy.port}; routes=${decodoAgents.length}; ` +
      (usesRotatingGateway ? 'country rotation=HK->SG->DE; ' : '') +
      `mode=${PICSART_PROXY_MODE}; ` +
      (PICSART_PROXY_MODE === 'auto' ? 'direct fallback enabled' : 'direct egress disabled')
    );
  } else {
    throw new Error('DECODO_PROXY_CONFIG_MISSING: no ISP proxy endpoints configured');
  }
  if (PICSART_PROXY_MODE === 'auto') {
    console.log('[picsart:proxy] DATACENTER backup disabled; order=ISP country routes->DIRECT');
  }
}

const http = createPicsartConnection({
  mode: PICSART_PROXY_MODE as 'auto' | 'isp' | 'direct' | 'relay' | 'relay-auto',
  agent: decodoAgents[0],
  agents: decodoAgents,
  ispAgentCount: decodoAgents.length,
  relayUrls: PICSART_RELAY_URLS,
  relaySecret: PICSART_RELAY_SECRET,
  rotatingIspGateway: usesRotatingGateway,
  rotateIspRequests: usesRotatingGateway,
});

// Picsart returns any 2xx (e.g. 200 OK or 201 Created) on success.
const ok2xx = (s: number) => s >= 200 && s < 300;

function isTransientPicsartNetworkError(error: unknown): boolean {
  const e = error as any;
  const msg = String(e?.message ?? error ?? '');
  return msg.includes('PICSART_REFRESH_CLOUDFLARE_CHALLENGE')
    || e?.code === 'ECONNABORTED'
    || e?.code === 'ECONNRESET'
    || e?.code === 'ETIMEDOUT'
    || /socket hang up|before secure TLS connection|network socket disconnected|EPIPE|timeout/i.test(msg);
}

// Poll diagnostics: melacak status HTTP terakhir selama polling supaya
// PICSART_TIMEOUT membawa konteks (bukan cuma "timeout" tanpa penjelasan).
// Juga fail-fast kalau polling terus-menerus kena 401/403 (akun/token mati),
// kecuali halaman challenge Cloudflare yang bukan bukti token akun invalid.
class PollDiag {
  private lastStatus?: number;
  private lastBody?: string;
  private authFails = 0;
  private polls = 0;
  private readonly start = Date.now();

  /** Catat hasil satu poll; return true kalau respons 2xx (boleh diproses). */
  note(r: Pick<AxiosResponse, 'status' | 'data' | 'headers'>): boolean {
    this.polls++;
    this.lastStatus = r.status;
    if (isPicsartCloudflareChallenge(r)) {
      this.lastBody = 'Cloudflare challenge page';
      return false;
    }
    try {
      this.lastBody = JSON.stringify(r.data ?? '').slice(0, 200);
    } catch {
      this.lastBody = String(r.data).slice(0, 200);
    }
    if (r.status === 401 || r.status === 403) {
      this.authFails++;
      if (this.authFails >= 3) {
        throw new Error(
          `PICSART_AUTH_DEAD: poll kena ${r.status} ${this.authFails}x beruntun setelah ${this.elapsed()} — access token/akun Picsart kemungkinan mati`
        );
      }
    } else {
      this.authFails = 0;
    }
    return ok2xx(r.status);
  }

  private elapsed(): string {
    const s = Math.round((Date.now() - this.start) / 1000);
    return `${Math.floor(s / 60)}m${s % 60}s`;
  }

  /** Buat error PICSART_TIMEOUT yang membawa konteks poll terakhir. */
  timeoutError(): Error {
    return new Error(
      `PICSART_TIMEOUT (setelah ${this.elapsed()}, ${this.polls} polls, respons terakhir: ${this.lastStatus ?? 'tidak ada'} ${this.lastBody ?? ''})`
    );
  }
}

// Kling model_name mapping. v26 (kling-v2-6, mode pro) live-verified via HAR Jul 2026.
export const KLING_MODELS = {
  v26: { modelName: 'kling-v2-6', modelLabel: 'kling-motion-control' },
} as const;
export type KlingModelKey = keyof typeof KLING_MODELS;

let db: Pool;
let notifyOwner: (msg: string) => void = () => {};

// Transient Postgres connection drops (managed DBs recycle idle sockets, and a
// generation's poll loop hits the DB every 5s for up to ~15 min). These are NOT
// query/logic errors — retrying the exact same statement is safe because every
// query in this file is idempotent (SELECT / token UPDATE / ON CONFLICT upsert /
// DELETE-by-id). We deliberately DO NOT touch account-deletion logic here: a
// dropped connection must never look like a credit/auth failure.
const TRANSIENT_DB_ERR =
  /Connection terminated|stream has been aborted|connection is closed|ECONNRESET|ETIMEDOUT|EPIPE|terminating connection|server closed the connection|Client has encountered a connection error/i;

// Drop-in replacement for `db.query` with retry on transient connection loss.
// Typed as QueryResult so every call site keeps the same `.rows` typing it had
// with the raw `db.query`.
// How many times a transient connection drop is retried before giving up. A
// generation runs 5–8 min, so spending ~15s riding out a network blip (e.g. an
// upstream fiber/provider hiccup causing connect ETIMEDOUT) is far better UX
// than failing the whole generation. This does NOT ride out multi-minute
// outages — nothing reasonably can — but it survives the common seconds-long
// blips. It never risks accounts: a transient error is retried, never treated
// as a credit/auth failure.
const DB_MAX_RETRIES = 8;
async function q<R extends QueryResultRow = any>(text: string, params?: any[]): Promise<QueryResult<R>> {
  let lastErr: any;
  for (let attempt = 0; attempt < DB_MAX_RETRIES; attempt++) {
    try {
      return params === undefined ? await db.query<R>(text) : await db.query<R>(text, params);
    } catch (e: any) {
      lastErr = e;
      if (!TRANSIENT_DB_ERR.test(String(e?.message ?? ''))) throw e; // real error → surface immediately
      if (attempt === DB_MAX_RETRIES - 1) break; // last attempt failed → don't sleep, just throw
      const backoff = Math.min(500 * (attempt + 1), 3000); // 0.5s → 1s → … capped at 3s
      console.warn(`[picsart] DB connection blip (attempt ${attempt + 1}/${DB_MAX_RETRIES}), retry in ${backoff}ms: ${e?.message ?? e}`);
      await new Promise((r) => setTimeout(r, backoff));
    }
  }
  throw lastErr;
}

// Absolute safety ceiling on failover attempts, so a logic error can never spin
// forever. The real bound is the pool size (see runWithAccount): failover keeps
// moving to the next available account until every account has been tried.
const MAX_ACCOUNT_ATTEMPTS = 50;

export function initPicsart(pool: Pool, notify?: (msg: string) => void) {
  db = pool;
  if (notify) notifyOwner = notify;
}

export async function ensurePicsartSchema(): Promise<void> {
  await q(`
    CREATE TABLE IF NOT EXISTS picsart_credentials (
      id SERIAL PRIMARY KEY,
      refresh_token TEXT NOT NULL,
      access_token TEXT,
      access_expires_at TIMESTAMPTZ,
      status TEXT NOT NULL DEFAULT 'available',
      label TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      dead_at TIMESTAMPTZ
    )
  `);
  // Pool tag by seller/tier. Set only for NEW accounts at add-time from the
  // account's tierCredits ('p500' when tier is 500, else 'p100'). Existing
  // accounts stay NULL = uncategorized, and NULL is treated as a WILDCARD
  // usable by any pool request so nothing that already works breaks.
  await q(`ALTER TABLE picsart_credentials ADD COLUMN IF NOT EXISTS pool TEXT`);
  await q(`ALTER TABLE picsart_credentials ADD COLUMN IF NOT EXISTS tier_credits INTEGER`);

  // Sticky mapping: each user gets ONE dedicated account PER pool key so
  // concurrent users never share an account, and a user pinned to a p100
  // account for Runway can still get a separate account for another pool.
  await q(`
    CREATE TABLE IF NOT EXISTS picsart_user_accounts (
      user_id BIGINT,
      credential_id INTEGER NOT NULL REFERENCES picsart_credentials(id) ON DELETE CASCADE,
      assigned_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  // Migrate the sticky table to a composite (user_id, pool) key. Idempotent:
  // DROP ... IF EXISTS clears whatever pkey exists (single- or multi-column),
  // then we re-add the composite. Existing rows default to the 'any' pool key,
  // which is exactly the key used by pool-agnostic models (e.g. Kling).
  await q(`ALTER TABLE picsart_user_accounts ADD COLUMN IF NOT EXISTS pool TEXT NOT NULL DEFAULT 'any'`);
  // Migrate the PK to composite (user_id, pool) ONCE. The guard checks the live
  // primary-key columns and only performs the heavyweight DROP/ADD DDL when the
  // PK isn't already (user_id, pool). This avoids taking an exclusive table lock
  // and rebuilding the unique index on every process start, and avoids two
  // instances racing the DROP/ADD during concurrent boots.
  await q(`
    DO $$
    DECLARE cols text;
    BEGIN
      SELECT string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum))
        INTO cols
        FROM pg_index i
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
       WHERE i.indrelid = 'picsart_user_accounts'::regclass AND i.indisprimary;
      IF cols IS DISTINCT FROM 'user_id,pool' THEN
        ALTER TABLE picsart_user_accounts DROP CONSTRAINT IF EXISTS picsart_user_accounts_pkey;
        ALTER TABLE picsart_user_accounts ADD PRIMARY KEY (user_id, pool);
      END IF;
    END $$;
  `);
}

function commonHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    accept: '*/*',
    deviceid: DEVICE_ID,
    platform: 'website',
    'x-touchpoint': 'com.picsart.ai-playground',
    origin: 'https://picsart.com',
    referer: 'https://picsart.com/',
    'user-agent': USER_AGENT,
    ...extra,
  };
}

interface CredRow {
  id: number;
  refresh_token: string;
  access_token: string | null;
  access_expires_at: string | null;
  status: string;
  label: string | null;
}

async function loadCredential(credId: number): Promise<CredRow | null> {
  const r = await q(
    `SELECT id, refresh_token, access_token, access_expires_at, status, label
       FROM picsart_credentials WHERE id = $1`,
    [credId]
  );
  return r.rows[0] ?? null;
}

// Which pool of accounts a model draws from. `null` = any pool (no restriction).
//  • 'p500'  → premium accounts (tierCredits === 500)
//  • 'p100'  → low-tier accounts (tierCredits !== 500)
// Uncategorized accounts (pool IS NULL, i.e. all pre-existing accounts) are a
// WILDCARD: they match every pool request, so routing never starves them.
export type PicsartPool = 'p500' | 'p100';
// All Picsart models may use either credit tier, including Motion Control.
export const KLING_MOTION_CONTROL_POOL: PicsartPool | null = null;

// Pick the account for a user (sticky 1-user-1-account, now PER pool key).
//  • If the user already has an assignment for this pool to an available,
//    pool-matching account → reuse it.
//  • Otherwise assign the available pool-matching account with the FEWEST users.
//  • `exclude` lets the failover loop skip accounts that just failed.
//  • `strictPool` excludes legacy accounts without a pool label.
// Returns the credential id, or null when no usable account exists.
async function acquireAccount(
  userId: number,
  poolFilter: PicsartPool | null = null,
  exclude: number[] = [],
  strictPool = false,
  assignUser = true
): Promise<number | null> {
  const stickyKey = poolFilter ?? 'any';
  // Wildcard (pool IS NULL = legacy accounts) match every pool request so that
  // Seedance (p500) can still run even when no explicitly-tagged p500 account
  // exists yet. The pre-submit credit check in generateSeedance will skip any
  // wildcard account that doesn't have enough credits, so low-credit legacy
  // accounts are filtered at runtime, not at selection time.
  const existing = await q(
    `SELECT a.credential_id AS id
       FROM picsart_user_accounts a
       JOIN picsart_credentials c ON c.id = a.credential_id
      WHERE a.user_id = $1 AND a.pool = $2 AND c.status = 'available'
        AND NOT (a.credential_id = ANY($3::int[]))
        AND ($4::text IS NULL OR c.pool = $4 OR ($5::boolean AND c.pool IS NULL))`,
    [userId, stickyKey, exclude, poolFilter, !strictPool]
  );
  if (existing.rows[0]) return existing.rows[0].id as number;

  const pick = await q(
    `SELECT c.id
       FROM picsart_credentials c
       LEFT JOIN picsart_user_accounts a ON a.credential_id = c.id
      WHERE c.status = 'available' AND NOT (c.id = ANY($1::int[]))
        AND ($2::text IS NULL OR c.pool = $2 OR ($3::boolean AND c.pool IS NULL))
      GROUP BY c.id
      ORDER BY COUNT(a.user_id) ASC, c.updated_at ASC
      LIMIT 1`,
    [exclude, poolFilter, !strictPool]
  );
  const credId = pick.rows[0]?.id as number | undefined;
  if (credId == null) return null;

  if (assignUser) {
    await q(
      `INSERT INTO picsart_user_accounts (user_id, pool, credential_id, assigned_at)
         VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, pool)
         DO UPDATE SET credential_id = EXCLUDED.credential_id, assigned_at = NOW()`,
      [userId, stickyKey, credId]
    );
  }
  return credId;
}

// Account is out of credits — discard it entirely (per owner's request: a
// credit-exhausted account is thrown away, not kept around). The ON DELETE
// CASCADE on picsart_user_accounts unpins any users, so they get reassigned to
// another account on their next request.
async function discardAccount(credId: number): Promise<void> {
  const cred = await loadCredential(credId);
  await q(`DELETE FROM picsart_credentials WHERE id = $1`, [credId]);
  const who = cred?.label ? `"${cred.label}" (#${credId})` : `#${credId}`;
  notifyOwner(
    `🗑️ Akun Picsart ${who} kehabisan kredit dan sudah dibuang dari pool.\n` +
    `Tambahkan akun baru bila perlu:\n/addpicsartkey rt:...`
  );
}

function isCreditError(msg: string): boolean {
  return /\b402\b|insufficient|not[_\s-]?enough|credit|quota|payment|balance|limit.?exceeded/i.test(msg);
}

// Minimum credits below which an account is truly considered exhausted and can
// be discarded. Above this level the account still has value for cheaper models
// so we skip it for the current (expensive) request without deleting it.
const MIN_USABLE_CREDITS = 25;

// Called when a submit returns a credit error. Checks how many credits actually
// remain on the account and decides whether to discard it (truly empty) or just
// skip it for this attempt so it can still serve cheaper models later.
async function handleCreditError(credId: number): Promise<'discard' | 'skip'> {
  try {
    const { credits } = await getCredits(credId);
    if (credits <= MIN_USABLE_CREDITS) {
      await discardAccount(credId);
      return 'discard';
    }
    // Account still has usable credits — just not enough for THIS model.
    // Leave it alive; it will serve cheaper models or other users.
    console.log(`[picsart] Credit error on #${credId} but still has ${credits} credits — skipping without discard`);
    return 'skip';
  } catch {
    // Cannot verify credits (network error, transient auth issue, etc.) —
    // skip for this attempt rather than discarding. We never throw away an
    // account unless we have confirmed evidence it is truly empty.
    console.log(`[picsart] Could not verify credits on #${credId} after credit error — skipping without discard`);
    return 'skip';
  }
}

// Only an explicit pre-acceptance auth rejection may rotate accounts here.
// Never match a wrapped post-submit/poll error, timeout, or ambiguous response.
export function isPicsartSubmitTokenRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /^PICSART_(?:SUBMIT|SEEDANCE25_FLASH_OPTIONS)_FAILED(?: status|:)?\s+401(?:\s*:|\s|$)/.test(message);
}

// Run a generation for `userId` on its assigned account. If that account is
// dead (token rejected) or out of credits, transparently move the user to
// another available account and retry — so a single exhausted account never
// fails the user while others still have credits.
async function runWithAccount<T>(
  userId: number,
  poolFilter: PicsartPool | null,
  fn: (credId: number) => Promise<T>,
  options: { assignAccount?: boolean; seedance25?: boolean } = {},
): Promise<T> {
  // Pool tags describe credit-at-add, NOT the current balance. Depleted p500
  // accounts stay usable by other models; only an actual balance of 500 is
  // reserved for Seedance 2.5. Recheck before any uploads/paid submit, including
  // sticky selections and every pre-submit failover.
  poolFilter = null;
  const tried: number[] = [];
  let lastErr: unknown = null;
  // Try every account in the pool before giving up (acquireAccount returns null
  // once all available accounts are excluded). MAX_ACCOUNT_ATTEMPTS is only a
  // hard safety ceiling against an unexpected infinite loop.
  const poolCount = await q(`SELECT COUNT(*)::int AS n FROM picsart_credentials`);
  const ceiling = Math.min(MAX_ACCOUNT_ATTEMPTS, Math.max(1, poolCount.rows[0]?.n ?? 1));
  for (let attempt = 0; attempt < ceiling; attempt++) {
    const credId = await acquireAccount(userId, poolFilter, tried, false, options.assignAccount !== false);
    if (credId == null) break;
    tried.push(credId);
    try {
      if (!options.seedance25) {
        const { credits } = await getCredits(credId);
        if (typeof credits !== 'number' || !Number.isFinite(credits) || credits < 0) {
          throw new Error('PICSART_CREDIT_BALANCE_UNVERIFIED');
        }
        if (credits === 500) continue;
      }
      return await fn(credId);
    } catch (e: any) {
      lastErr = e;
      const msg = String(e?.message ?? '');
      console.error(
        `[picsart:account] user=${userId} pool=${poolFilter ?? 'any'} ` +
        `cred=${credId} attempt=${attempt + 1}/${ceiling} failed: ${msg || e?.name || 'unknown error'}`
      );
      if (msg.startsWith('PICSART_SEEDANCE25_POST_SUBMIT_FAILED')
        || msg.startsWith('PICSART_SEEDANCE25_FLASH_POST_SUBMIT_FAILED')) throw e;
      if (isPicsartSubmitTokenRejection(e)) {
        // HTTP 401 rejected the submit: no accepted job is being replayed.
        // Quarantine this credential so subsequent users do not hit it again.
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat submit (401). ` +
          'Sudah ditandai dead; bot mencoba akun lain. Tidak ada job diterima pada submit ini.'
        );
        continue;
      }
      if (msg.includes('PICSART_REFRESH_DEAD')) {
        // Account already marked 'dead' inside doRefresh — move to next account.
        continue;
      }
      if (msg.includes('PICSART_AUTH_DEAD')) {
        // Polling kena 401/403 beruntun: access token akun ini ditolak API.
        // Tandai dead lalu failover ke akun lain (paritas dengan REFRESH_DEAD),
        // supaya satu akun mati tidak langsung menggagalkan user.
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} DITOLAK saat polling (${msg.slice(0, 150)}). ` +
          `Sudah ditandai dead; user dialihkan ke akun lain.\nTambahkan token baru bila perlu:\n/addpicsartkey rt:...`
        );
        continue;
      }
      if (msg === ERR_INSUFFICIENT_CREDITS || msg.includes(ERR_INSUFFICIENT_CREDITS)) {
        // Pre-submit credit check failed — account alive but not enough credits
        // for this model. Skip to the next account, never discard.
        continue;
      }
      if (msg.includes('PICSART_SUBMIT_FAILED') && isCreditError(msg)) {
        // Submit returned a credit error. Verify actual remaining credits before
        // deciding whether to discard — don't throw away a partially-used account.
        await handleCreditError(credId);
        continue;
      }
      // Any other error (bad input, timeout, transient network) is not an
      // account problem — surface it instead of burning through the pool.
      throw e;
    }
  }
  throw lastErr ?? new Error('PICSART_NO_CREDENTIAL');
}

// Admin: register a refresh token (rt:...) as a NEW account in the pool.
// Unlike before, this does NOT replace existing accounts — all stay active so
// the bot can spread users across them. Returns the new credential id, or null
// when the token is malformed.
export async function addRefreshToken(rt: string, label?: string): Promise<number | null> {
  let token = rt.trim();
  // Cookie values copied from the browser are URL-encoded, so the leading
  // colon arrives as `rt%3A...`. Decode so `rt:` validation passes.
  if (/%[0-9a-f]{2}/i.test(token)) {
    try { token = decodeURIComponent(token); } catch { /* keep raw */ }
  }
  if (!token.startsWith('rt:')) return null;
  // NOTE: this INSERT is the one non-idempotent write in this file (no unique
  // guard on refresh_token). It deliberately bypasses the q() retry wrapper: if
  // a connection drops *after* the row commits but *before* we get the result,
  // an automatic retry would create a DUPLICATE account row. This is an
  // admin-only command, so on a rare transient failure the owner simply re-runs
  // /addpicsartkey rather than risking a silent duplicate.
  // Provisional pool 'p100' (the conservative low tier). categorizeAccount()
  // upgrades it to 'p500' right after when the account's tier is 500. Seeding a
  // concrete pool here (instead of NULL) means a NEW account whose categorization
  // fails stays scoped to p100 rather than becoming an all-pools wildcard — the
  // wildcard exception is reserved for pre-existing legacy accounts only.
  const r = await db.query(
    `INSERT INTO picsart_credentials (refresh_token, label, status, pool) VALUES ($1, $2, 'available', 'p100') RETURNING id`,
    [token, label ?? null]
  );
  return r.rows[0].id as number;
}

export async function getStatus(): Promise<{
  counts: Record<string, number>;
  pools: Record<string, number>;
  available: number;
  totalUsers: number;
}> {
  const r = await q(`SELECT status, COUNT(*)::int AS cnt FROM picsart_credentials GROUP BY status`);
  const counts: Record<string, number> = {};
  for (const row of r.rows) counts[row.status] = row.cnt;
  const u = await q(`SELECT COUNT(*)::int AS cnt FROM picsart_user_accounts`);
  // Pool breakdown of the available accounts (NULL = uncategorized/wildcard).
  const p = await q(
    `SELECT COALESCE(pool, 'uncategorized') AS pool, COUNT(*)::int AS cnt
       FROM picsart_credentials WHERE status = 'available' GROUP BY COALESCE(pool, 'uncategorized')`
  );
  const pools: Record<string, number> = {};
  for (const row of p.rows) pools[row.pool] = row.cnt;
  return { counts, pools, available: counts['available'] ?? 0, totalUsers: u.rows[0]?.cnt ?? 0 };
}

// Admin: full view of the account pool, with how many users are pinned to each.
export async function getPool(): Promise<Array<{
  id: number;
  label: string | null;
  status: string;
  pool: string | null;
  tierCredits: number | null;
  users: number;
  accessValidUntil: string | null;
  createdAt: string;
}>> {
  const r = await q(
    `SELECT c.id, c.label, c.status, c.pool, c.tier_credits, c.access_expires_at, c.created_at,
            COUNT(a.user_id)::int AS users
       FROM picsart_credentials c
       LEFT JOIN picsart_user_accounts a ON a.credential_id = c.id
      GROUP BY c.id
      ORDER BY c.id ASC`
  );
  return r.rows.map((row) => ({
    id: row.id,
    label: row.label,
    status: row.status,
    pool: row.pool,
    tierCredits: row.tier_credits,
    users: row.users,
    accessValidUntil: row.access_expires_at,
    createdAt: row.created_at,
  }));
}

function extractRotatedRefreshToken(setCookie: unknown): string | null {
  if (!Array.isArray(setCookie)) return null;
  for (const c of setCookie) {
    if (typeof c !== 'string') continue;
    const m = c.match(/^REFRESH_TOKEN=([^;]+)/i);
    if (m) {
      const val = decodeURIComponent(m[1]);
      if (val.startsWith('rt:')) return val;
    }
  }
  return null;
}

// One in-flight refresh promise PER account, so concurrent calls on the same
// account dedupe but different accounts refresh independently.
const refreshInFlight = new Map<number, Promise<string>>();

async function doRefresh(credId: number, force = false): Promise<string> {
  const cred = await loadCredential(credId);
  if (!cred) throw new Error('PICSART_NO_CREDENTIAL');

  // Re-use cached access token while it has >2 min of life left.
  // `force` (used by the keepalive) skips the cache to actually roll the
  // refresh-token's 30-day window forward.
  if (!force && cred.access_token && cred.access_expires_at) {
    const msLeft = new Date(cred.access_expires_at).getTime() - Date.now();
    if (msLeft > 120_000) return cred.access_token;
  }

  const resp = await http.post(
    `${API_BASE}/oauth2/refresh`,
    { refresh_token: cred.refresh_token },
    {
      headers: commonHeaders({ 'content-type': 'application/json', 'x-app-authorization': X_APP_AUTHORIZATION }),
      validateStatus: () => true,
    }
  );

  const access = resp.data?.response?.access_token;
  if (!ok2xx(resp.status) || !access) {
    if (isPicsartCloudflareChallenge(resp)) {
      console.warn(`[picsart] Refresh blocked by Cloudflare for #${cred.id}; credential remains available`);
      throw new Error(`PICSART_REFRESH_CLOUDFLARE_CHALLENGE status ${resp.status}`);
    }
    const detail = `status ${resp.status}: ${JSON.stringify(resp.data).slice(0, 200)}`;
    if (isPermanentPicsartCredentialRejection(resp)) {
      await q(
        `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
        [cred.id]
      );
      const who = cred.label ? `"${cred.label}" (#${cred.id})` : `#${cred.id}`;
      notifyOwner(
        `⚠️ Akun Picsart ${who} DITOLAK (${detail}). Tambahkan token baru:\n/addpicsartkey rt:...`
      );
      throw new Error(`PICSART_REFRESH_DEAD ${detail}`);
    }
    throw new Error(`PICSART_REFRESH_FAILED ${detail}`);
  }

  const expiresIn = resp.data?.response?.expires_in ?? 1799;
  const accessExpiresAt = new Date(Date.now() + expiresIn * 1000);
  const rotated = extractRotatedRefreshToken(resp.headers?.['set-cookie']);

  await q(
    `UPDATE picsart_credentials
        SET access_token = $1, access_expires_at = $2,
            refresh_token = COALESCE($3, refresh_token), updated_at = NOW()
      WHERE id = $4`,
    [access, accessExpiresAt, rotated, cred.id]
  );

  return access;
}

export async function getAccessToken(credId: number): Promise<string> {
  const existing = refreshInFlight.get(credId);
  if (existing) return existing;
  const p = doRefresh(credId, false).finally(() => { refreshInFlight.delete(credId); });
  refreshInFlight.set(credId, p);
  return p;
}

// Keepalive: periodically force a refresh on EVERY available account so each
// refresh-token's ~30-day window keeps rolling forward even when nobody
// generates. Credit-exhausted accounts are discarded on use, so there is
// nothing to self-heal here.
export function startPicsartKeepalive(intervalMs = 3 * 24 * 60 * 60 * 1000): NodeJS.Timeout {
  const tick = async () => {
    let rows: Array<{ id: number; status: string }> = [];
    try {
      const r = await q(
        `SELECT id, status FROM picsart_credentials WHERE status = 'available'`
      );
      rows = r.rows;
    } catch (e: any) {
      console.warn('[picsart] keepalive query failed:', e?.message ?? e);
      return;
    }
    for (const row of rows) {
      try {
        const inflight = refreshInFlight.get(row.id);
        if (inflight) {
          await inflight;
        } else {
          const p = doRefresh(row.id, true).finally(() => { refreshInFlight.delete(row.id); });
          refreshInFlight.set(row.id, p);
          await p;
        }
        console.log(`[picsart] keepalive refresh ok for #${row.id}`);
      } catch (e: any) {
        // PICSART_REFRESH_DEAD (owner already notified) — just skip this account.
        console.warn(`[picsart] keepalive skip #${row.id}:`, e?.message ?? e);
      }
    }
  };
  const timer = setInterval(tick, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

export async function getCredits(
  credId: number
): Promise<{ credits: number; tierCredits?: number; renewDate?: string }> {
  const access = await getAccessToken(credId);
  const r = await http.get(`${API_BASE}/guard/credits`, {
    headers: commonHeaders({ authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  if (!ok2xx(r.status)) throw new Error(`PICSART_CREDITS_FAILED status ${r.status}`);
  return {
    credits: r.data?.response?.credits ?? r.data?.credits,
    tierCredits: r.data?.response?.tierCredits,
    renewDate: r.data?.response?.renewDate,
  };
}

// Credit threshold that separates the two pools. The two sellers deliver very
// different amounts (~500 vs 5-100), so anything at/above this cutoff is the
// premium 500 pool and anything below is the low 5-100 pool. An account that
// arrives with only ~50 credits therefore lands in p100 as expected.
export const POOL_500_MIN_CREDITS = 200;

// Derive a pool tag from the account's CURRENT credit balance at add-time:
// credits >= POOL_500_MIN_CREDITS → 'p500', else → 'p100'. This is captured
// ONCE when the account is added and does not move afterward as credits deplete.
export function poolFromCredits(credits: number | undefined | null): PicsartPool {
  return (credits ?? 0) >= POOL_500_MIN_CREDITS ? 'p500' : 'p100';
}

// Admin add-time: fetch credits, derive the pool from the credit balance AT ADD,
// persist the pool tag (and tier for reference). Returns what was captured so
// the add command can report it. Called only for NEW accounts.
export async function categorizeAccount(
  credId: number
): Promise<{ credits: number; tierCredits?: number; pool: PicsartPool; renewDate?: string }> {
  const c = await getCredits(credId);
  const pool = poolFromCredits(c.credits);
  await q(
    `UPDATE picsart_credentials SET pool = $1, tier_credits = $2, updated_at = NOW() WHERE id = $3`,
    [pool, c.tierCredits ?? null, credId]
  );
  return { credits: c.credits, tierCredits: c.tierCredits, pool, renewDate: c.renewDate };
}

export async function uploadFile(
  credId: number,
  buf: Buffer,
  filename: string,
  contentType: string,
  options?: { gateway?: boolean },
): Promise<string> {
  const access = await getAccessToken(credId);
  for (let attempt = 1; attempt <= 2; attempt++) {
    // FormData streams cannot be safely reused after a failed request, so build
    // a fresh body for the one allowed pre-submit retry.
    const fd = new FormData();
    fd.append('file', buf, { filename, contentType });
    fd.append('type', 'editing-temp');
    try {
      const r = await http.post(`${UPLOAD_BASE}/v2/files`, fd, {
        headers: commonHeaders({
          ...fd.getHeaders(),
          authorization: `Bearer ${access}`,
          ...(options?.gateway
            ? {
                'x-app-authorization': X_APP_AUTHORIZATION,
                'x-sub-package-id': 'subscription_pro_monthly',
              }
            : {}),
        }),
        // Motion-control driver videos can take longer than the client's
        // 120-second default on slower network paths.
        timeout: 300_000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        validateStatus: () => true,
      });
      const url = r.data?.response?.url;
      if (!ok2xx(r.status) || !url) {
        throw new Error(`PICSART_UPLOAD_FAILED ${filename} status ${r.status}: ${JSON.stringify(r.data).slice(0, 200)}`);
      }
      return url;
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      const transient = e?.code === 'ECONNABORTED'
        || /status 407\b/.test(msg)
        || /ETIMEDOUT|ECONNRESET|EPIPE|socket hang up|timeout/i.test(msg);
      if (attempt < 2 && transient) {
        console.log(
          `[picsart:upload] ${filename} upload attempt failed; ` +
          `retrying once through the same configured connection: ${msg}`
        );
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        continue;
      }
      if (msg.includes('PICSART_UPLOAD_FAILED')) throw e;
      throw new Error(`PICSART_UPLOAD_FAILED ${filename}: ${msg}`);
    }
  }
  throw new Error(`PICSART_UPLOAD_FAILED ${filename}: retry exhausted`);
}

export async function submitKlingMotionControl(credId: number, input: {
  prompt: string;
  imageUrl: string;
  videoUrl: string;
  model: KlingModelKey;
  outputName?: string;
}): Promise<string> {
  const access = await getAccessToken(credId);
  const { modelName, modelLabel } = KLING_MODELS[input.model];
  const params = {
    prompt: input.prompt ?? '',
    image_url: input.imageUrl,
    video_url: input.videoUrl,
    character_orientation: 'video',
    mode: 'pro',
    keep_original_sound: 'yes',
    model_name: modelName,
    options: {
      drive: {
        name: input.outputName || 'animation.mp4',
        attributes: {
          model: modelLabel,
          aiSDKPayload: JSON.stringify({
            prompt: input.prompt ?? '',
            resolution: '1080p',
            renderingSpeed: 'pro',
            characterOrientation: 'video',
            keepOriginalSound: 'yes',
            imageUrls: [input.imageUrl],
            videoUrl: input.videoUrl,
          }),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
  const r = await http.post(`${API_BASE}/workflows/kling-motion-control/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function pollKlingResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number }
): Promise<{ url: string; duration?: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 240; // ~20 min at 5s
  const intervalMs = opts?.intervalMs ?? 5000;
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    let r;
    try {
      const access = await getAccessToken(credId);
      r = await http.get(`${API_BASE}/workflows/kling-motion-control/${id}/result`, {
        headers: commonHeaders({ authorization: `Bearer ${access}` }),
        validateStatus: () => true,
      });
    } catch (error) {
      if (!isTransientPicsartNetworkError(error)) throw error;
      console.log(
        `[picsart:poll] Kling Motion Control transient network error; ` +
        `continuing poll ${i + 1}/${maxAttempts}: ${String((error as any)?.message ?? error)}`
      );
      continue;
    }
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = resp?.result?.url;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, duration: resp.result?.duration, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

// High-level orchestrator: upload media -> submit -> poll -> return result URL.
// `userId` selects the user's dedicated account (with automatic failover to
// another account if this one is dead or out of credits).
export async function generateKlingMotionControl(input: {
  userId: number;
  imageBuffer: Buffer;
  imageName: string;
  imageMime: string;
  videoBuffer: Buffer;
  videoName: string;
  videoMime: string;
  prompt: string;
  model: KlingModelKey;
  pool?: PicsartPool | null;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
}): Promise<{ url: string; credits?: number; duration?: string; usedModel: KlingModelKey }> {
  return runWithAccount(input.userId, KLING_MOTION_CONTROL_POOL, async (credId) => {
    input.onStatus?.('upload');
    const imageUrl = await uploadFile(credId, input.imageBuffer, input.imageName, input.imageMime);
    const videoUrl = await uploadFile(credId, input.videoBuffer, input.videoName, input.videoMime);
    input.onStatus?.('submit');

    const id = await submitKlingMotionControl(credId, {
      prompt: input.prompt, imageUrl, videoUrl, model: input.model, outputName: input.videoName,
    });

    input.onStatus?.('poll');
    const res = await pollKlingResult(credId, id);
    return { ...res, usedModel: input.model };
  });
}

// ─── Generic workflow poll (result at response.result.url) ───────────────────
// Dipakai Runway Gen-4.5, yang mengembalikan
// {response:{status, result:{url}, usage:{credits}}}.

async function pollWorkflowUrl(
  credId: number,
  resultPath: (id: string) => string,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 180; // ~15 min at 5s
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}${resultPath(id)}`, {
      headers: commonHeaders({ authorization: `Bearer ${access}` }),
      validateStatus: () => true,
    });
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = resp?.result?.url;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

// ─── Runway Gen-4.5 (image-to-video) ──────────────────────────────────────────
// POST /workflows/runway-gen4-5-image-to-video/submit
//   {params:{promptText, promptImage:[{uri,position:"first"}], ratio:"720:1280", duration}}
// ratio dalam format piksel: 9:16→"720:1280", 16:9→"1280:720", 1:1→"960:960".
// Result: GET /workflows/runway-gen4-5-image-to-video/{id}/result → response.result.url

export async function submitRunway(credId: number, input: {
  prompt: string;
  imageUrl: string;
  duration: number;
  ratio: string; // format piksel, mis. "720:1280"
}): Promise<string> {
  const access = await getAccessToken(credId);
  const params = {
    promptText: input.prompt ?? '',
    promptImage: [{ uri: input.imageUrl, position: 'first' }],
    ratio: input.ratio,
    duration: input.duration,
  };
  const r = await http.post(`${API_BASE}/workflows/runway-gen4-5-image-to-video/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function generateRunway(input: {
  userId: number;
  prompt: string;
  imageBuffer: Buffer;
  imageName?: string;
  imageMime?: string;
  duration: number;
  ratio: string;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  // Runway: pool 5-100.
  return runWithAccount(input.userId, 'p100', async (credId) => {
    input.onStatus?.('upload');
    const imageUrl = await uploadFile(
      credId,
      input.imageBuffer,
      input.imageName || 'reference.jpg',
      input.imageMime || 'image/jpeg'
    );
    input.onStatus?.('submit');
    const id = await submitRunway(credId, {
      prompt: input.prompt,
      imageUrl,
      duration: input.duration,
      ratio: input.ratio,
    });
    input.onStatus?.('poll');
    return pollWorkflowUrl(credId, (jid) => `/workflows/runway-gen4-5-image-to-video/${jid}/result`, id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}


// ─── Sora 2 (OpenAI video: text-to-video or image-to-video) ───────────────────
// POST /workflows/openai/v1/videos/submit          -> {response:{id}}
// poll GET /workflows/openai/v1/videos/{id}/result -> COMPLETED, result.videoUrl
export const SORA_MODEL = 'sora-2';

export async function submitSora(credId: number, input: {
  prompt: string;
  imageUrl?: string;
  seconds: number;
  size: string;
}): Promise<string> {
  const access = await getAccessToken(credId);
  const params: Record<string, unknown> = {
    model: SORA_MODEL,
    prompt: input.prompt ?? '',
    seconds: input.seconds,
    size: input.size,
  };
  if (input.imageUrl) {
    params.input_reference_url = input.imageUrl;
    params.adjust_input_image_ratio = true;
  }
  const r = await http.post(`${API_BASE}/workflows/openai/v1/videos/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function pollSoraResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 180; // ~15 min at 5s
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/workflows/openai/v1/videos/${id}/result`, {
      headers: commonHeaders({ authorization: `Bearer ${access}` }),
      validateStatus: () => true,
    });
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = resp?.result?.videoUrl;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

// High-level orchestrator: optional image upload -> submit -> poll -> result URL.
export async function generateSora(input: {
  userId: number;
  prompt: string;
  imageBuffer?: Buffer;
  imageName?: string;
  imageMime?: string;
  seconds: number;
  size: string;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  // Sora: pool 5-100.
  return runWithAccount(input.userId, 'p100', async (credId) => {
    let imageUrl: string | undefined;
    if (input.imageBuffer) {
      input.onStatus?.('upload');
      imageUrl = await uploadFile(
        credId,
        input.imageBuffer,
        input.imageName || 'reference.jpg',
        input.imageMime || 'image/jpeg'
      );
    }
    input.onStatus?.('submit');
    const id = await submitSora(credId, {
      prompt: input.prompt,
      imageUrl,
      seconds: input.seconds,
      size: input.size,
    });
    input.onStatus?.('poll');
    return pollSoraResult(credId, id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

// ─── Gemini Omni (legacy) ──────────────────────────────────────────────────────
export const GEMINI_OMNI_MODEL = 'gemini-omni-flash-preview';

export async function submitGeminiOmni(credId: number, input: {
  prompt: string;
  imageUrl?: string;
  imageMime?: string;
  videoUrl?: string;
  durationSeconds: number;
  aspectRatio: string;
}): Promise<string> {
  const access = await getAccessToken(credId);
  const params: Record<string, unknown> = {
    prompt: input.prompt ?? '',
    model: GEMINI_OMNI_MODEL,
    aspectRatio: input.aspectRatio,
    durationSeconds: input.durationSeconds,
  };
  if (input.imageUrl) params.image = { url: input.imageUrl, mimeType: input.imageMime || 'image/jpeg' };
  if (input.videoUrl) params.video = { url: input.videoUrl };
  const r = await http.post(`${API_BASE}/workflows/gemini-omni/video/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function pollGeminiOmniResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 180; // ~15 min at 5s
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/workflows/gemini-omni/video/${id}/result`, {
      headers: commonHeaders({ authorization: `Bearer ${access}` }),
      validateStatus: () => true,
    });
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = Array.isArray(resp?.result) ? resp.result[0]?.url : resp?.result?.url;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

// High-level orchestrator: optional image upload -> submit -> poll -> result URL.
export async function generateGeminiOmni(input: {
  userId: number;
  prompt: string;
  imageBuffer?: Buffer;
  imageName?: string;
  imageMime?: string;
  videoBuffer?: Buffer;
  videoName?: string;
  videoMime?: string;
  durationSeconds: number;
  aspectRatio: string;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  // Gemini Omni: pool 5-100.
  return runWithAccount(input.userId, 'p100', async (credId) => {
    let imageUrl: string | undefined;
    let imageMime: string | undefined;
    if (input.imageBuffer) {
      input.onStatus?.('upload');
      imageUrl = await uploadFile(
        credId,
        input.imageBuffer,
        input.imageName || 'reference.jpg',
        input.imageMime || 'image/jpeg'
      );
      imageMime = input.imageMime || 'image/jpeg';
    }
    let videoUrl: string | undefined;
    if (input.videoBuffer) {
      input.onStatus?.('upload');
      videoUrl = await uploadFile(
        credId,
        input.videoBuffer,
        input.videoName || 'reference.mp4',
        input.videoMime || 'video/mp4'
      );
    }
    input.onStatus?.('submit');
    const id = await submitGeminiOmni(credId, {
      prompt: input.prompt,
      imageUrl,
      imageMime,
      videoUrl,
      durationSeconds: input.durationSeconds,
      aspectRatio: input.aspectRatio,
    });
    input.onStatus?.('poll');
    return pollGeminiOmniResult(credId, id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

// ─── Gemini Omni 1.2 (Picsart gateway) ─────────────────────────────────────────
export const GEMINI_OMNI_12_MODEL = 'gemini-omni-1.1-flash-preview';
export const GEMINI_OMNI_12_MAX_IMAGES = 5;
export const GEMINI_OMNI_12_DURATION_SECONDS = 10;
export const GEMINI_OMNI_12_RESOLUTION = '360p';
export type GeminiOmni12AspectRatio = '9:16' | '16:9';
export type PicsartExportResolution = '1080p' | '4K';

export function buildGeminiOmni12Params(input: {
  prompt: string;
  imageReferences?: Array<{ url: string; mimeType: string }>;
  videoReference?: { url: string; mimeType: string };
  aspectRatio: GeminiOmni12AspectRatio;
}) {
  const referenceImages = (input.imageReferences ?? []).slice(0, GEMINI_OMNI_12_MAX_IMAGES);
  const params: Record<string, unknown> = {
    prompt: input.prompt,
    model: GEMINI_OMNI_12_MODEL,
    aspectRatio: input.aspectRatio,
    durationSeconds: GEMINI_OMNI_12_DURATION_SECONDS,
    resolution: GEMINI_OMNI_12_RESOLUTION,
  };
  if (referenceImages.length > 0) params.referenceImages = referenceImages;
  if (input.videoReference) params.referenceVideos = [input.videoReference];
  return params;
}

export async function submitGeminiOmni12(credId: number, input: {
  prompt: string;
  imageReferences?: Array<{ url: string; mimeType: string }>;
  videoReference?: { url: string; mimeType: string };
  aspectRatio: GeminiOmni12AspectRatio;
}): Promise<string> {
  const access = await getAccessToken(credId);
  const params = buildGeminiOmni12Params(input);
  const r = await http.post(`${API_BASE}/gw-v2/workflows/gemini-omni/video/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function pollGeminiOmni12Result(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 180;
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/gw-v2/workflows/gemini-omni/video/${id}/result`, {
      headers: commonHeaders({ authorization: `Bearer ${access}` }),
      validateStatus: () => true,
    });
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = Array.isArray(resp?.result) ? resp.result[0]?.url : resp?.result?.url;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

export async function generateGeminiOmni12(input: {
  userId: number;
  prompt: string;
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  videoBuffer?: Buffer;
  videoName?: string;
  videoMime?: string;
  aspectRatio: GeminiOmni12AspectRatio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p500', async (credId) => {
    const imageReferences: Array<{ url: string; mimeType: string }> = [];
    const images = (input.images ?? []).slice(0, GEMINI_OMNI_12_MAX_IMAGES);
    if (images.length > 0 || input.videoBuffer) input.onStatus?.('upload');
    for (const [index, image] of images.entries()) {
      const mimeType = image.mime || 'image/jpeg';
      const url = await uploadFile(credId, image.buffer, image.name || `reference-${index + 1}.jpg`, mimeType);
      imageReferences.push({ url, mimeType });
    }
    let videoReference: { url: string; mimeType: string } | undefined;
    if (input.videoBuffer) {
      const mimeType = input.videoMime || 'video/mp4';
      const url = await uploadFile(credId, input.videoBuffer, input.videoName || 'reference.mp4', mimeType);
      videoReference = { url, mimeType };
    }
    input.onStatus?.('submit');
    const id = await submitGeminiOmni12(credId, {
      prompt: input.prompt,
      imageReferences,
      videoReference,
      aspectRatio: input.aspectRatio,
    });
    input.onStatus?.('poll');
    return pollGeminiOmni12Result(credId, id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

// ─── Veo 3.1 Lite (Picsart gateway, native 720p delivery) ───────────────────
export const VEO_31_LITE_MODEL = 'veo-3.1-lite-generate-preview';
export const VEO_31_LITE_DURATION_SECONDS = 8;
export const VEO_31_LITE_RESOLUTION = '720p';
export type Veo31LiteAspectRatio = '9:16' | '16:9';

export function buildVeo31LiteParams(input: {
  prompt: string;
  imageReference?: { url: string; mimeType: string };
  aspectRatio: Veo31LiteAspectRatio;
}) {
  const params: Record<string, unknown> = {
    model: VEO_31_LITE_MODEL,
    prompt: input.prompt,
    count: 1,
    parameters: {
      resolution: VEO_31_LITE_RESOLUTION,
      aspectRatio: input.aspectRatio,
      durationSeconds: VEO_31_LITE_DURATION_SECONDS,
    },
  };
  if (input.imageReference) params.image = input.imageReference;
  return params;
}

async function submitVeo31Lite(credId: number, input: {
  prompt: string;
  imageReference?: { url: string; mimeType: string };
  aspectRatio: Veo31LiteAspectRatio;
}): Promise<string> {
  const access = await getAccessToken(credId);
  const params = buildVeo31LiteParams(input);
  const r = await http.post(`${API_BASE}/gw-v2/workflows/veo-t2v/submit`, { params }, {
    headers: commonHeaders({ 'content-type': 'application/json', authorization: `Bearer ${access}` }),
    validateStatus: () => true,
  });
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_VEO31_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

async function pollVeo31LiteResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 180;
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/gw-v2/workflows/veo-t2v/${id}/result`, {
      headers: commonHeaders({ authorization: `Bearer ${access}` }),
      validateStatus: () => true,
    });
    if (!diag.note(r)) continue;
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const result = Array.isArray(resp?.result) ? resp.result[0] : resp?.result;
      const url = result?.url;
      if (!url) throw new Error('PICSART_VEO31_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_VEO31_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

export async function generateVeo31Lite4K(input: {
  userId: number;
  prompt: string;
  image?: { buffer: Buffer; name?: string; mime?: string };
  aspectRatio: Veo31LiteAspectRatio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p500', async (credId) => {
    let imageReference: { url: string; mimeType: string } | undefined;
    if (input.image) {
      input.onStatus?.('upload');
      const mimeType = input.image.mime || 'image/jpeg';
      const url = await uploadFile(credId, input.image.buffer, input.image.name || 'reference.jpg', mimeType);
      imageReference = { url, mimeType };
    }
    input.onStatus?.('submit');
    const id = await submitVeo31Lite(credId, {
      prompt: input.prompt,
      imageReference,
      aspectRatio: input.aspectRatio,
    });
    input.onStatus?.('poll');
    return pollVeo31LiteResult(credId, id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

// ─── MiniMax H3 Max (Picsart gateway) ────────────────────────────────────────
export const MINIMAX_H3_MODEL = 'minimax-h3-max';
export const MINIMAX_H3_REFERENCE_MODEL = 'minimax-h3-max-r2v';
export const MINIMAX_H3_DURATION_SECONDS = 15;
export const MINIMAX_H3_NATIVE_RESOLUTION = '768p';
export type MinimaxH3AspectRatio = '9:16' | '16:9';
export type MinimaxH3OutputResolution = '1K';

export function buildMinimaxH3Params(input: {
  prompt: string;
  startFrameUrl: string;
  endFrameUrl?: string;
  aspectRatio: MinimaxH3AspectRatio;
  outputName?: string;
}): Record<string, unknown> {
  const sdkPayload: Record<string, unknown> = {
    prompt: input.prompt,
    resolution: MINIMAX_H3_NATIVE_RESOLUTION,
    duration: MINIMAX_H3_DURATION_SECONDS,
    aspectRatio: input.aspectRatio,
    promptExpansionMode: 'balanced',
    seed: -1,
    enableSafetyChecker: true,
    startFrame: input.startFrameUrl,
    outputMegapixels: 1.048576,
  };
  if (input.endFrameUrl) sdkPayload.endFrame = input.endFrameUrl;

  return {
    prompt: input.prompt,
    prompt_expansion_mode: 'balanced',
    duration: MINIMAX_H3_DURATION_SECONDS,
    resolution: MINIMAX_H3_NATIVE_RESOLUTION,
    image_url: input.startFrameUrl,
    ...(input.endFrameUrl ? { end_image_url: input.endFrameUrl } : {}),
    enable_safety_checker: true,
    options: {
      drive: {
        name: input.outputName ?? `minimax-h3-max-ai-playground-${Date.now()}.mp4`,
        attributes: {
          model: MINIMAX_H3_MODEL,
          aiSDKPayload: JSON.stringify(sdkPayload),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
}

async function submitMinimaxH3(
  credId: number,
  input: {
    prompt: string;
    startFrameUrl: string;
    endFrameUrl?: string;
    aspectRatio: MinimaxH3AspectRatio;
  }
): Promise<string> {
  const access = await getAccessToken(credId);
  const r = await http.post(
    `${API_BASE}/gw-v2/workflows/minimax/h3-max/image-to-video/submit`,
    { params: buildMinimaxH3Params(input) },
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    }
  );
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_MINIMAX_H3_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

async function pollMinimaxH3Result(
  credId: number,
  id: string,
  opts?: { intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < 240; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(
      `${API_BASE}/gw-v2/workflows/minimax/h3-max/image-to-video/${id}/result`,
      {
        headers: commonHeaders({
          authorization: `Bearer ${access}`,
          'x-app-authorization': X_APP_AUTHORIZATION,
          'x-sub-package-id': 'subscription_pro_monthly',
        }),
        validateStatus: () => true,
      }
    );
    if (!diag.note(r)) continue;
    const response = r.data?.response ?? r.data;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'COMPLETED' || status === 'SUCCESS') {
      const url = extractPicsartVideoUrl(response);
      if (!url) throw new Error(`PICSART_MINIMAX_H3_NO_RESULT_URL: ${JSON.stringify(response).slice(0, 250)}`);
      return { url, credits: response?.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_MINIMAX_H3_FAILED: ${JSON.stringify(response).slice(0, 250)}`);
    }
  }
  throw diag.timeoutError();
}

export async function generateMinimaxH3(input: {
  userId: number;
  prompt: string;
  startFrame: { buffer: Buffer; name?: string; mime?: string };
  endFrame?: { buffer: Buffer; name?: string; mime?: string };
  aspectRatio: MinimaxH3AspectRatio;
  outputResolution: MinimaxH3OutputResolution;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p500', async (credId) => {
    input.onStatus?.('upload');
    const startFrameUrl = await uploadFile(
      credId,
      input.startFrame.buffer,
      input.startFrame.name || 'minimax-start-frame.jpg',
      input.startFrame.mime || 'image/jpeg'
    );
    const endFrameUrl = input.endFrame
      ? await uploadFile(
          credId,
          input.endFrame.buffer,
          input.endFrame.name || 'minimax-end-frame.jpg',
          input.endFrame.mime || 'image/jpeg'
        )
      : undefined;

    input.onStatus?.('submit');
    const id = await submitMinimaxH3(credId, {
      prompt: input.prompt,
      startFrameUrl,
      endFrameUrl,
      aspectRatio: input.aspectRatio,
    });
    input.onStatus?.('poll');
    try {
      return await pollMinimaxH3Result(credId, id, {
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
    } catch (e: any) {
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling MiniMax H3. ` +
          'Job tidak diulang agar tidak membuat generate ganda.'
        );
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`);
      }
      throw e;
    }
  });
}

export function buildMinimaxH3ReferenceParams(input: {
  prompt: string;
  imageUrl: string;
  videoUrl: string;
  aspectRatio: MinimaxH3AspectRatio;
  outputName?: string;
}): Record<string, unknown> {
  const sdkPayload = {
    prompt: input.prompt,
    resolution: MINIMAX_H3_NATIVE_RESOLUTION,
    duration: MINIMAX_H3_DURATION_SECONDS,
    aspectRatio: input.aspectRatio,
    promptExpansionMode: 'balanced',
    seed: -1,
    enableSafetyChecker: true,
    imageUrls: [input.imageUrl],
    videoUrls: [input.videoUrl],
  };
  return {
    prompt: input.prompt,
    prompt_expansion_mode: 'balanced',
    duration: MINIMAX_H3_DURATION_SECONDS,
    resolution: MINIMAX_H3_NATIVE_RESOLUTION,
    aspect_ratio: input.aspectRatio,
    reference_image_urls: [input.imageUrl],
    reference_video_urls: [input.videoUrl],
    enable_safety_checker: true,
    options: {
      drive: {
        name: input.outputName ?? `minimax-h3-reference-ai-playground-${Date.now()}.mp4`,
        attributes: {
          model: MINIMAX_H3_REFERENCE_MODEL,
          aiSDKPayload: JSON.stringify(sdkPayload),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
}

async function submitMinimaxH3Reference(
  credId: number,
  input: {
    prompt: string;
    imageUrl: string;
    videoUrl: string;
    aspectRatio: MinimaxH3AspectRatio;
  }
): Promise<string> {
  const access = await getAccessToken(credId);
  const r = await http.post(
    `${API_BASE}/gw-v2/workflows/minimax/h3-max/reference-to-video/submit`,
    { params: buildMinimaxH3ReferenceParams(input) },
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    }
  );
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_MINIMAX_H3_REFERENCE_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

async function pollMinimaxH3ReferenceResult(
  credId: number,
  id: string,
  opts?: { intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < 240; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(
      `${API_BASE}/gw-v2/workflows/minimax/h3-max/reference-to-video/${id}/result`,
      {
        headers: commonHeaders({
          authorization: `Bearer ${access}`,
          'x-app-authorization': X_APP_AUTHORIZATION,
          'x-sub-package-id': 'subscription_pro_monthly',
        }),
        validateStatus: () => true,
      }
    );
    if (!diag.note(r)) continue;
    const response = r.data?.response ?? r.data;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'COMPLETED' || status === 'SUCCESS') {
      const url = extractPicsartVideoUrl(response);
      if (!url) throw new Error(`PICSART_MINIMAX_H3_REFERENCE_NO_RESULT_URL: ${JSON.stringify(response).slice(0, 250)}`);
      return { url, credits: response?.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_MINIMAX_H3_REFERENCE_FAILED: ${JSON.stringify(response).slice(0, 250)}`);
    }
  }
  throw diag.timeoutError();
}

export async function generateMinimaxH3ReferenceToVideo(input: {
  userId: number;
  prompt: string;
  referenceImage: { buffer: Buffer; name?: string; mime?: string };
  referenceVideo: { buffer: Buffer; name?: string; mime?: string };
  aspectRatio: MinimaxH3AspectRatio;
  outputResolution: MinimaxH3OutputResolution;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p500', async (credId) => {
    input.onStatus?.('upload');
    const [imageUrl, videoUrl] = await Promise.all([
      uploadFile(
        credId,
        input.referenceImage.buffer,
        input.referenceImage.name || 'minimax-reference.jpg',
        input.referenceImage.mime || 'image/jpeg'
      ),
      uploadFile(
        credId,
        input.referenceVideo.buffer,
        input.referenceVideo.name || 'minimax-reference.mp4',
        input.referenceVideo.mime || 'video/mp4'
      ),
    ]);

    input.onStatus?.('submit');
    const id = await submitMinimaxH3Reference(credId, {
      prompt: input.prompt,
      imageUrl,
      videoUrl,
      aspectRatio: input.aspectRatio,
    });
    input.onStatus?.('poll');
    try {
      return await pollMinimaxH3ReferenceResult(credId, id, {
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
    } catch (e: any) {
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling MiniMax H3 reference video. ` +
          'Job tidak diulang agar tidak membuat generate ganda.'
        );
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`);
      }
      throw e;
    }
  });
}


// ─── Seedance 2.5 (ByteDance video: text + reference media) ───────────────────
// POST /gw-v2/workflows/seedance/submit          -> {response:{id}}
// poll GET /gw-v2/workflows/seedance/{id}/result -> COMPLETED, result.video_url
// params: {model:"seedance_2_5", content:[{type:"image_url",image_url:{url},role:"reference_image"}..., {type:"text",text}],
//          ratio:"9:16"|"16:9"|..., duration:15|30, resolution:"480p"|"720p", generate_audio, output_format:"mp4"}
export const SEEDANCE_MODEL = 'seedance_2_5';
export const SEEDANCE_MAX_REF_IMAGES = 30;
export const SEEDANCE_MAX_REF_VIDEOS = 10;
export const SEEDANCE_MAX_REF_AUDIOS = 10;
export const SEEDANCE25_FLASH_MODEL = 'seedance-2.5-flash';
export const SEEDANCE25_FLASH_DURATION_SECONDS = 15;
export const SEEDANCE25_FLASH_RESOLUTION = '480p';
export const SEEDANCE25_FLASH_RATIO = '16:9';
export const SEEDANCE25_FLASH_MAX_IMAGES = 10;
export const SEEDANCE25_FLASH_MAX_VIDEOS = 5;
export const SEEDANCE25_FLASH_MAX_AUDIOS = 5;
export const SEEDANCE25_FLASH_MAX_MEDIA_BYTES = 19 * 1024 * 1024;
export const SEEDANCE25_FLASH_MAX_TOTAL_BYTES = 100 * 1024 * 1024;
export const SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS = 15;
export type SeedanceResolution = '480p' | '720p';
export type SeedanceAspectRatio = '9:16' | '16:9';
// HAR options endpoint reports 120 credits for 480p/30s/audio and 210 credits
// for 720p/30s/audio. Keep a small buffer before accepting a paid order.
export const SEEDANCE_MIN_CREDITS: Record<SeedanceResolution, Record<number, number>> = {
  '480p': { 12: 58, 15: 70, 30: 130 },
  '720p': { 15: 115, 30: 220 },
};
// Sentinel error thrown when a pre-submit credit check shows insufficient credits.
// runWithAccount catches this and skips to the next account WITHOUT discarding.
export const ERR_INSUFFICIENT_CREDITS = 'PICSART_INSUFFICIENT_CREDITS';

export async function submitSeedance(credId: number, input: {
  prompt: string;
  imageUrls: string[];
  videoUrl?: string;
  videoUrls?: string[];
  audioUrls?: string[];
  duration: number; // 4–30 for reference generation; -1 for edit
  ratio: SeedanceAspectRatio | 'adaptive';
  taskType?: 'reference' | 'edit';
  resolution?: SeedanceResolution; // default "480p"
  generateAudio?: boolean;
  outputName?: string;
}): Promise<string> {
  if (input.taskType === 'edit'
    && (input.duration !== -1 || input.ratio !== 'adaptive'
      || input.imageUrls.length < 1 || input.imageUrls.length > 10
      || (input.videoUrls?.length ?? (input.videoUrl ? 1 : 0)) !== 1
      || (input.audioUrls?.length ?? 0) !== 0 || input.generateAudio !== false)) {
    throw Error('GENJUTSU_INVALID_EDIT_PARAMETERS');
  }
  const access = await getAccessToken(credId);
  const resolution = input.resolution || '480p';
  const generateAudio = input.generateAudio ?? true;
  const videoUrls = input.videoUrls ?? (input.videoUrl ? [input.videoUrl] : []);
  const audioUrls = input.audioUrls ?? [];
  if (input.imageUrls.length > SEEDANCE_MAX_REF_IMAGES || videoUrls.length > SEEDANCE_MAX_REF_VIDEOS
    || audioUrls.length > SEEDANCE_MAX_REF_AUDIOS) throw Error('SEEDANCE25_INVALID_REFERENCES');
  const content: Array<Record<string, unknown>> = [
    ...videoUrls.map(url => ({
      type: 'video_url',
      video_url: { url },
      role: 'reference_video',
    })),
    ...audioUrls.map(url => ({
      type: 'audio_url',
      audio_url: { url },
      role: 'reference_audio',
    })),
    ...input.imageUrls.map((url) => ({
      type: 'image_url',
      image_url: { url },
      role: 'reference_image',
    })),
    { type: 'text', text: input.prompt ?? '' },
  ];
  const params = {
    model: SEEDANCE_MODEL,
    content,
    ratio: input.ratio,
    duration: input.duration,
    resolution,
    generate_audio: generateAudio,
    ...(videoUrls.length || audioUrls.length || input.imageUrls.length
      ? { omni_reference_task_type: input.taskType ?? 'reference' } : {}),
    output_format: 'mp4',
    options: {
      drive: {
        name: input.outputName || 'seedance.mp4',
        attributes: {
          model: 'seedance-2.5',
          aiSDKPayload: JSON.stringify({
            // The full prompt belongs in content[].text only. Drive attributes
            // have a separate 20k storage limit, checked AFTER paid generation.
            aspectRatio: input.ratio,
            resolution,
            duration: input.duration,
            generateAudio,
            returnLastFrame: false,
            outputFormat: 'mp4',
            imageUrls: input.imageUrls,
            ...(videoUrls.length ? { videoUrls } : {}),
            ...(audioUrls.length ? { audioUrls } : {}),
          }),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
  if (JSON.stringify(params.options.drive.attributes).length > 20000) {
    throw new Error('PICSART_SEEDANCE25_METADATA_TOO_LARGE: reference metadata exceeds Drive storage limit');
  }
  const r = await http.post(`${API_BASE}/gw-v2/workflows/seedance/submit`, { params }, {
    headers: commonHeaders({
      'content-type': 'application/json',
      authorization: `Bearer ${access}`,
      'x-app-authorization': X_APP_AUTHORIZATION,
      'x-sub-package-id': 'subscription_pro_monthly',
    }),
    validateStatus: () => true,
  }).catch(() => {
    // A lost submit response is not evidence that the provider did no work.
    throw new Error('PICSART_SEEDANCE25_POST_SUBMIT_FAILED ambiguous transport failure');
  });
  const id = r.data?.response?.id;
  // A gateway failure or successful response without a usable job ID may
  // still have consumed credits. Never let account failover replay it.
  if (r.status >= 500 || (ok2xx(r.status) && (typeof id !== 'string' || !id.trim()))) {
    throw new Error(`PICSART_SEEDANCE25_POST_SUBMIT_FAILED ambiguous response status ${r.status}`);
  }
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function pollSeedanceResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 300; // ~25 min at 5s (seedance can run long)
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/gw-v2/workflows/seedance/${id}/result`, {
      headers: commonHeaders({
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    });
    const ok = diag.note(r);
    // 4xx dengan body error (misal 422 policy violation) — fail-fast, jangan tunggu timeout.
    if (!ok) {
      const topStatus = String((r.data as any)?.status ?? '').toLowerCase();
      const reason    = String((r.data as any)?.reason ?? '');
      const msg       = String((r.data as any)?.message ?? '');
      if (r.status >= 400 && (topStatus === 'error' || reason || msg)) {
        throw new Error(`PICSART_GEN_FAILED: ${r.status} ${reason || topStatus} — ${msg}`.slice(0, 300));
      }
      continue;
    }
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = resp?.result?.video_url;
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

// High-level orchestrator: multi-reference generation, not video editing/extension.
export async function generateSeedance(input: {
  userId: number;
  prompt: string;
  images: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  video?: { buffer: Buffer; name?: string; mime?: string };
  videos?: Array<{ buffer: Buffer; name?: string; mime?: string; duration: number }>;
  audios?: Array<{ buffer: Buffer; name?: string; mime?: string; duration: number }>;
  duration: number; // 12 | 15 | 30
  ratio: SeedanceAspectRatio;
  resolution?: SeedanceResolution; // default "480p"
  generateAudio?: boolean;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  const videos = input.videos ?? (input.video ? [{ ...input.video, duration: 30 }] : []);
  const audios = input.audios ?? [];
  if (input.images.length > SEEDANCE_MAX_REF_IMAGES || videos.length > SEEDANCE_MAX_REF_VIDEOS
    || audios.length > SEEDANCE_MAX_REF_AUDIOS) throw Error('SEEDANCE25_INVALID_REFERENCES');
  for (const items of [videos, audios]) {
    if (items.some(item => !Number.isFinite(item.duration) || item.duration <= 0)
      || items.reduce((sum, item) => sum + item.duration, 0) > 30) throw Error('SEEDANCE25_INVALID_REFERENCE_DURATION');
  }
  // Seedance 2.5 can use full 500-credit accounts and affordable leftovers.
  return runWithAccount(input.userId, null, async (credId) => {
    // Pre-submit credit check: verify the account has enough credits BEFORE
    // uploading images or submitting. This is more reliable than parsing the
    // error message from a failed submit (which may vary by Picsart version).
    const resolution = input.resolution ?? '480p';
    const creditThresholds = SEEDANCE_MIN_CREDITS[resolution];
    const baseRequired = creditThresholds[input.duration] ?? creditThresholds[30];
    // Input video seconds are billed in addition to output seconds. Scale the
    // conservative preflight budget; authoritative insufficient-credit errors
    // still skip the account before acceptance.
    const inputSeconds = videos.reduce((sum, video) => sum + video.duration, 0);
    const minRequired = baseRequired + Math.ceil(creditThresholds[30] * inputSeconds / 30);
    try {
      const { credits } = await getCredits(credId);
      if (credits < minRequired) {
        console.log(`[picsart] Seedance pre-check: account #${credId} has ${credits} credits, need ${minRequired} — skipping`);
        throw new Error(ERR_INSUFFICIENT_CREDITS);
      }
      console.log(`[picsart] Seedance pre-check: account #${credId} has ${credits} credits ✓`);
    } catch (e: any) {
      // Re-throw the sentinel as-is; for any other check error (network, auth),
      // also skip so we don't burn upload time on a potentially dead account.
      if (e.message === ERR_INSUFFICIENT_CREDITS) throw e;
      console.warn(`[picsart] Seedance pre-check failed for #${credId}: ${e.message} — skipping`);
      throw new Error(ERR_INSUFFICIENT_CREDITS);
    }

    const videoUrls: string[] = [];
    for (const video of videos) {
      input.onStatus?.('upload');
      videoUrls.push(await uploadFile(
        credId,
        video.buffer,
        video.name || 'reference.mp4',
        video.mime || 'video/mp4',
        { gateway: true },
      ));
    }
    const audioUrls: string[] = [];
    for (const audio of audios) {
      input.onStatus?.('upload');
      audioUrls.push(await uploadFile(credId, audio.buffer, audio.name || 'reference.mp3',
        audio.mime || 'audio/mpeg', { gateway: true }));
    }
    const imgs = input.images || [];
    const imageUrls: string[] = [];
    for (const img of imgs) {
      input.onStatus?.('upload');
      const url = await uploadFile(
        credId,
        img.buffer,
        img.name || 'reference.jpg',
        img.mime || 'image/jpeg',
        { gateway: true },
      );
      imageUrls.push(url);
    }
    input.onStatus?.('submit');
    const id = await submitSeedance(credId, {
      prompt: input.prompt,
      imageUrls,
      videoUrls,
      audioUrls,
      duration: input.duration,
      ratio: input.ratio,
      resolution: input.resolution,
      generateAudio: input.generateAudio,
    });
    input.onStatus?.('poll');
    try {
      return await pollSeedanceResult(credId, id, {
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
    } catch (e: any) {
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling Seedance 2.5 (${id}). ` +
          'Job tidak diulang agar tidak membuat generate ganda.'
        );
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`);
      }
      throw new Error(`PICSART_SEEDANCE25_POST_SUBMIT_FAILED job=${id}: ${e?.message ?? e}`);
    }
  }, { seedance25: true });
}

export async function generateSeedance25Genjutsu(input: GenjutsuProviderInput): Promise<{ url: string; credits?: number }> {
  return generateGenjutsuWithSeedance25(input, {
    model: SEEDANCE_MODEL,
    prepareVideo: prepareGenjutsuVideo,
    account: (userId, work, assign) => runWithAccount(userId, null, work, { assignAccount: assign, seedance25: true }),
    upload: (id, data, name, mime) => uploadFile(id, data, name, mime, { gateway: true }),
    credits: getCredits,
    quote: async (id, params) => {
      const response = await http.post(`${API_BASE}/gw-v2/workflows/seedance/options`, { params }, {
        headers: commonHeaders({
          'content-type': 'application/json',
          authorization: `Bearer ${await getAccessToken(id)}`,
          'x-app-authorization': X_APP_AUTHORIZATION,
          'x-sub-package-id': 'subscription_pro_monthly',
        }), validateStatus: () => true,
      });
      if (response.status === 401) throw Error('PICSART_SUBMIT_FAILED status 401: edit options rejected account token');
      const quote = response.data?.response;
      if (!ok2xx(response.status) || typeof quote?.credits !== 'number' || quote.chargeCredits === true) {
        throw Error('GENJUTSU_INVALID_CREDIT_QUOTE');
      }
      return quote.credits;
    },
    submit: submitSeedance,
    poll: (id, taskId, onTick) => pollSeedanceResult(id, taskId, { onTick }),
  });
}

// ─── Seedance 2.5 Flash (model-v1 Playground gateway) ──────────────────────────
//
// This is separate from the legacy Seedance 2.5 workflow above. The original
// Flash T2V request was live-verified at 5s/480p/no audio; the API docs allow
// 30s, which is the output duration configured for this bot flow.
export async function pollSeedance25FlashResult(
  credId: number,
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 300;
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(
      `${API_BASE}/gw-v2/workflows/v1/models/${encodeURIComponent(id)}/result`,
      { headers: commonHeaders({
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }), validateStatus: () => true }
    );
    if (!diag.note(r)) {
      const topStatus = String((r.data as any)?.status ?? '').toLowerCase();
      const reason = String((r.data as any)?.reason ?? '');
      if (r.status >= 400 && (topStatus === 'error' || reason)) {
        throw new Error(`PICSART_GEN_FAILED: ${r.status} ${reason || topStatus}`.slice(0, 220));
      }
      continue;
    }
    const response = (r.data as any)?.response;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const result = response?.result;
      const url = result?.url ?? result?.video_url ?? result?.items?.[0]?.url;
      if (typeof url !== 'string' || !url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: response?.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      const reason = String(response?.error?.reason ?? response?.reason ?? status);
      throw new Error(`PICSART_GEN_FAILED: ${reason}`.slice(0, 220));
    }
  }
  throw diag.timeoutError();
}

export type Seedance25FlashTaskType = 'auto' | 'reference' | 'edit';
export type Seedance25FlashAspectRatio = '16:9' | '9:16';
export type Seedance25FlashInput = {
  userId: number;
  prompt: string;
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  videos?: Array<{ buffer: Buffer; name?: string; mime?: string; duration: number }>;
  audios?: Array<{ buffer: Buffer; name?: string; mime?: string; duration: number }>;
  taskType?: Seedance25FlashTaskType;
  aspectRatio?: Seedance25FlashAspectRatio;
  generateAudio?: boolean;
  quoteOnly?: boolean;
  persistAccount?: boolean;
  maxProviderCredits?: number;
  onStatus?: (stage: 'upload' | 'quote' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
  onSubmitted?: (submission: { credentialId: number; taskId: string }) => void | Promise<void>;
};
export type Seedance25FlashQuote = {
  quoteOnly: true;
  taskType: Seedance25FlashTaskType;
  duration: number;
  aspectRatio: string;
  credits: number;
  availableCredits: number;
  hasEnoughProviderCredits: boolean;
  price?: number;
  unit?: string;
  usageAmount?: number;
};
export function generateSeedance25Flash(
  input: Seedance25FlashInput & { quoteOnly: true },
): Promise<Seedance25FlashQuote>;
export function generateSeedance25Flash(
  input: Seedance25FlashInput & { quoteOnly?: false },
): Promise<{ url: string; credits?: number }>;
export async function generateSeedance25Flash(
  input: Seedance25FlashInput,
): Promise<{ url: string; credits?: number } | Seedance25FlashQuote> {
  const prompt = input.prompt.trim();
  if (!prompt || prompt.length > 20_000) throw new Error('SEEDANCE25_FLASH_INVALID_PROMPT');
  const requestedAspectRatio = input.aspectRatio ?? SEEDANCE25_FLASH_RATIO;
  if (!['16:9', '9:16'].includes(requestedAspectRatio)) {
    throw new Error('SEEDANCE25_FLASH_INVALID_ASPECT_RATIO');
  }
  const images = input.images ?? [];
  const videos = input.videos ?? [];
  const audios = input.audios ?? [];
  // Picsart docs: explicit subtask hints validate constraints at submit rather
  // than letting auto infer an incompatible task after the job is accepted.
  // https://picsart.com/api-platform/models/seedance-2.5-flash
  const taskType = input.taskType ?? (images.length > 0 && videos.length > 0
    ? 'edit' : images.length + videos.length + audios.length > 0 ? 'reference' : 'auto');
  if (!['auto', 'reference', 'edit'].includes(taskType)) {
    throw new Error('SEEDANCE25_FLASH_INVALID_PARAMETER_TASK_TYPE');
  }
  if (input.maxProviderCredits !== undefined
    && (!Number.isFinite(input.maxProviderCredits) || input.maxProviderCredits <= 0)) {
    throw new Error('SEEDANCE25_FLASH_INVALID_APPROVED_CREDIT_LIMIT');
  }
  if (taskType === 'edit' && !videos.some(video => Number.isFinite(video.duration)
    && video.duration >= 4 && video.duration <= SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS)) {
    throw new Error('SEEDANCE25_FLASH_EDIT_REQUIRES_VIDEO');
  }
  if (images.length > SEEDANCE25_FLASH_MAX_IMAGES
    || videos.length > SEEDANCE25_FLASH_MAX_VIDEOS
    || audios.length > SEEDANCE25_FLASH_MAX_AUDIOS) {
    throw new Error('SEEDANCE25_FLASH_TOO_MANY_REFERENCES');
  }
  const media = [...images, ...videos, ...audios];
  const totalBytes = media.reduce((total, item) => total + item.buffer.length, 0);
  if (media.some(item => !item.buffer.length || item.buffer.length > SEEDANCE25_FLASH_MAX_MEDIA_BYTES)
    || totalBytes > SEEDANCE25_FLASH_MAX_TOTAL_BYTES) {
    throw new Error('SEEDANCE25_FLASH_MEDIA_SIZE_LIMIT');
  }
  const totalVideoSeconds = videos.reduce((total, item) => total + item.duration, 0);
  const totalAudioSeconds = audios.reduce((total, item) => total + item.duration, 0);
  if (videos.some(item => !Number.isFinite(item.duration) || item.duration <= 0)
    || audios.some(item => !Number.isFinite(item.duration) || item.duration <= 0)
    || totalVideoSeconds > SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS
    || totalAudioSeconds > SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS) {
    throw new Error('SEEDANCE25_FLASH_REFERENCE_DURATION_LIMIT');
  }
  return runWithAccount(input.userId, null, async credId => {
    const { credits: accountCredits } = await getCredits(credId);
    const access = await getAccessToken(credId);
    const imageUrls: string[] = [];
    const videoUrls: string[] = [];
    const audioUrls: string[] = [];
    for (const [index, image] of images.entries()) {
      input.onStatus?.('upload');
      imageUrls.push(await uploadFile(
        credId,
        image.buffer,
        image.name || `reference-image-${index + 1}.jpg`,
        image.mime || 'image/jpeg',
        { gateway: true },
      ));
    }
    for (const [index, video] of videos.entries()) {
      input.onStatus?.('upload');
      videoUrls.push(await uploadFile(
        credId,
        video.buffer,
        video.name || `reference-video-${index + 1}.mp4`,
        video.mime || 'video/mp4',
        { gateway: true },
      ));
    }
    for (const [index, audio] of audios.entries()) {
      input.onStatus?.('upload');
      audioUrls.push(await uploadFile(
        credId,
        audio.buffer,
        audio.name || `reference-audio-${index + 1}.mp3`,
        audio.mime || 'audio/mpeg',
        { gateway: true },
      ));
    }
    const aspectRatio = taskType === 'edit' ? 'adaptive' : requestedAspectRatio;
    const duration = taskType === 'edit' ? -1 : SEEDANCE25_FLASH_DURATION_SECONDS;
    const generateAudio = input.generateAudio ?? true;
    const params = {
      prompt,
      resolution: SEEDANCE25_FLASH_RESOLUTION,
      duration,
      aspectRatio,
      generateAudio,
      omniReferenceTaskType: taskType,
      returnLastFrame: false,
      outputFormat: 'mp4',
      ...(imageUrls.length ? { imageUrls } : {}),
      ...(videoUrls.length ? { videoUrls } : {}),
      ...(audioUrls.length ? { audioUrls } : {}),
    };
    const headers = commonHeaders({
      'content-type': 'application/json',
      authorization: `Bearer ${access}`,
      'x-app-authorization': X_APP_AUTHORIZATION,
      'x-sub-package-id': 'subscription_pro_monthly',
    });

    input.onStatus?.('quote');
    const quoteResponse = await http.post(
      `${API_BASE}/gw-v2/workflows/v1/models/options`,
      { params: { model: SEEDANCE25_FLASH_MODEL, params } },
      { headers, validateStatus: () => true }
    );
    const quote = quoteResponse.data?.response;
    if (!ok2xx(quoteResponse.status) || typeof quote?.credits !== 'number'
      || !Number.isFinite(quote.credits) || quote.chargeCredits !== false) {
      if (quoteResponse.status === 401) {
        throw new Error(`PICSART_SEEDANCE25_FLASH_OPTIONS_FAILED status 401`);
      }
      const reason = String(quoteResponse.data?.reason ?? quoteResponse.data?.status ?? 'quote rejected');
      throw new Error(`PICSART_SEEDANCE25_FLASH_OPTIONS_FAILED status ${quoteResponse.status}: ${reason}`.slice(0, 220));
    }
    const hasEnoughProviderCredits = Number.isFinite(accountCredits) && accountCredits >= quote.credits;
    if (input.maxProviderCredits !== undefined && quote.credits > input.maxProviderCredits) {
      throw new Error('PICSART_SEEDANCE25_FLASH_QUOTE_EXCEEDS_APPROVAL');
    }
    if (input.quoteOnly) {
      return {
        quoteOnly: true,
        taskType,
        duration,
        aspectRatio,
        credits: quote.credits,
        availableCredits: accountCredits,
        hasEnoughProviderCredits,
        price: quote.price,
        unit: quote.unit,
        usageAmount: quote.usageAmount,
      };
    }
    if (!hasEnoughProviderCredits) {
      throw new Error(ERR_INSUFFICIENT_CREDITS);
    }

    const aiSDKPayload = JSON.stringify({
      aspectRatio,
      resolution: SEEDANCE25_FLASH_RESOLUTION,
      duration,
      generateAudio,
      omniReferenceTaskType: taskType,
      returnLastFrame: false,
      outputFormat: 'mp4',
      imageUrls,
      ...(videoUrls.length ? { videoUrls } : {}),
      ...(audioUrls.length ? { audioUrls } : {}),
    });
    const submitBody = {
      params: {
        model: SEEDANCE25_FLASH_MODEL,
        params,
        options: {
          inputs_transformation: { downscale_oversized_images: true },
          drive: {
            name: 'seedance-2-5-flash-ai-playground.mp4',
            attributes: {
              model: SEEDANCE25_FLASH_MODEL,
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
              aiSDKPayload,
            },
            folder: { path: 'AI Playground' },
          },
        },
      },
    };
    input.onStatus?.('submit');
    const submitted = await http.post(
      `${API_BASE}/gw-v2/workflows/v1/models/submit`,
      submitBody,
      { headers, validateStatus: () => true }
    );
    const id = submitted.data?.response?.id;
    if (submitted.status >= 500 || (ok2xx(submitted.status) && (typeof id !== 'string' || !id.trim()))) {
      throw new Error(`PICSART_SEEDANCE25_FLASH_POST_SUBMIT_FAILED ambiguous response status ${submitted.status}`);
    }
    if (!ok2xx(submitted.status) || !id) {
      if (submitted.status === 401) throw new Error('PICSART_SUBMIT_FAILED status 401: gateway rejected account token');
      const reason = String(submitted.data?.reason ?? submitted.data?.status ?? 'submit rejected');
      throw new Error(`PICSART_SUBMIT_FAILED status ${submitted.status}: ${reason}`.slice(0, 220));
    }

    try {
      await input.onSubmitted?.({ credentialId: credId, taskId: id });
    } catch (error: any) {
      const detail = String(error?.message ?? 'state persistence failed')
        .replace(/rt:[^\s]+/g, 'rt:[redacted]')
        .slice(0, 120);
      console.error(`[picsart:seedance25-flash] submission state save failed: ${detail}`);
    }
    input.onStatus?.('poll');
    try {
      return await pollSeedance25FlashResult(credId, id, {
        onTick: elapsedMs => input.onPoll?.(Math.round(elapsedMs / 1000)),
      });
    } catch (error: any) {
      if (isPicsartPostSubmitAuthFailure(error)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling Seedance 2.5 Flash. ` +
          'Job tidak diulang agar tidak membuat generate ganda.'
        );
        throw new Error('PICSART_POST_SUBMIT_AUTH_LOST');
      }
      const detail = String(error?.message ?? 'poll failed').slice(0, 160);
      throw new Error(`PICSART_SEEDANCE25_FLASH_POST_SUBMIT_FAILED ${detail}`);
    }
  }, { assignAccount: input.persistAccount ?? !input.quoteOnly, seedance25: true });
}

// ─── Picsart Image-to-Video models captured from the AI Playground HAR ───────
//
// These are intentionally kept separate from the older Seedance 2.5 helper
// above. The current bot UI exposes the exact I2V variants observed in the
// captured browser traffic, and every variant has a different payload shape.
export type PicsartI2vModelKey =
  | 'ltx_pro'
  | 'ltx_fast'
  | 'creatify_boreal'
  | 'seedance_2_mini'
  | 'seedance_2_fast'
  | 'seedance_2'
  | 'grok_imagine'
  | 'kling_v3_turbo'
  | 'kling_v26_pro'
  | 'kling_v21_pro'
  | 'kling_v3'
  | 'kling_v4'
  | 'kling_v4_t2v'
  | 'kling_v4_omni'
  | 'kling_v4_regular'
  | 'kling_v4_frames'
  | 'kling_v45_i2v'
  | 'kling_v45_t2v'
  | 'kling_omni'
  | 'wan_v2'
  | 'wan_v3'
  | 'happywan'
  | 'pixverse_v6'
  | 'pixverse_v7_fusion';

export type WanV3AspectRatio = '9:16' | '16:9';
export const HAPPYWAN_ASPECT_RATIOS = ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;
export type HappyWanAspectRatio = typeof HAPPYWAN_ASPECT_RATIOS[number];
export const PICSART_I2V_MAX_IMAGES = 5;
export const PIXVERSE_V7_FUSION_MAX_IMAGES = PIXVERSE_V7_FUSION.maxImages;
export const HAPPYWAN_DURATION_SECONDS = 25;
export const HAPPYWAN_RESOLUTION = '480P';
export const HAPPYWAN_MAX_PROMPT_CHARS = 20_000;
export const HAPPYWAN_MAX_IMAGES = 10;

// Seedance 2 Mini Video Edit is intentionally separate from the existing
// Seedance 2 image-to-video models. Its native job accepts a reference video
// and uses a different Drive payload, then goes through the same verified
// 1080p export workflow as the other low-resolution Picsart generators.
export const SEEDANCE_2_MINI_EDIT_MODEL = 'seedance_2_0_mini';
export const SEEDANCE_2_MINI_EDIT_DURATION_SECONDS = 15;
export const SEEDANCE_2_MINI_EDIT_RESOLUTION = '480p';
export const SEEDANCE_2_MINI_EDIT_MAX_VIDEO_BYTES = 19 * 1024 * 1024;
export const SEEDANCE_2_MINI_EDIT_MAX_IMAGES = 5;
export const SEEDANCE_2_FAST_EDIT_MODEL = 'seedance_2_0_fast';
export const SEEDANCE_2_FAST_EDIT_DURATION_SECONDS = 15;
export const SEEDANCE_2_FAST_EDIT_RESOLUTION = '480p';
export const SEEDANCE_2_FAST_EDIT_MAX_VIDEO_BYTES = 19 * 1024 * 1024;
export const SEEDANCE_2_FAST_EDIT_MAX_IMAGES = 5;
export const SEEDANCE_2_EDIT_MODEL = 'seedance_2_0';
export const SEEDANCE_2_EDIT_DURATION_SECONDS = 15;
export const SEEDANCE_2_EDIT_RESOLUTION = '480p';
export const SEEDANCE_2_EDIT_MAX_VIDEO_BYTES = 19 * 1024 * 1024;
export const SEEDANCE_2_EDIT_MAX_IMAGES = 5;

type SeedanceVideoEditConfig = {
  model: string;
  driveModel: string;
  defaultOutputName: string;
};

const SEEDANCE_2_MINI_EDIT_CONFIG: SeedanceVideoEditConfig = {
  model: SEEDANCE_2_MINI_EDIT_MODEL,
  driveModel: 'seedance-2.0-mini-video-edit',
  defaultOutputName: 'seedance-2-0-mini-video-edit-ai-playground.mp4',
};

const SEEDANCE_2_FAST_EDIT_CONFIG: SeedanceVideoEditConfig = {
  model: SEEDANCE_2_FAST_EDIT_MODEL,
  driveModel: 'seedance-2.0-fast-video-edit',
  defaultOutputName: 'seedance-2-0-fast-video-edit-ai-playground.mp4',
};

const SEEDANCE_2_EDIT_CONFIG: SeedanceVideoEditConfig = {
  model: SEEDANCE_2_EDIT_MODEL,
  driveModel: 'seedance-2.0-video-edit',
  defaultOutputName: 'seedance-2-0-video-edit-ai-playground.mp4',
};

type PicsartI2vModelConfig = {
  label: string;
  settingsLabel: string;
  workflowPath: string;
  pollWorkflowPath?: string;
  // Historical pool metadata; generation uses all credit tiers.
  pool: PicsartPool | null;
  strictPool?: boolean;
  pollAttempts: number;
};

export const PICSART_I2V_MODELS: Record<PicsartI2vModelKey, PicsartI2vModelConfig> = {
  ltx_pro: {
    label: 'LTX 2.5 PRO',
    settingsLabel: '10 detik · 1080p native · audio',
    workflowPath: 'lightricks/ltx-2.5/image-to-video/pro',
    // The captured i2v submit was polled through the t2v endpoint for the same job ID.
    pollWorkflowPath: 'lightricks/ltx-2.5/text-to-video/pro',
    pool: null,
    pollAttempts: 240,
  },
  ltx_fast: {
    label: 'LTX 2.5 Fast',
    settingsLabel: '20 detik · 1080p native · audio',
    workflowPath: 'lightricks/ltx-2.5/image-to-video/fast',
    // The captured fast i2v submit is likewise polled on its t2v endpoint.
    pollWorkflowPath: 'lightricks/ltx-2.5/text-to-video/fast',
    pool: null,
    pollAttempts: 240,
  },
  creatify_boreal: {
    label: 'Creatify Boreal',
    settingsLabel: '20 detik · 1080p native',
    workflowPath: 'creatify/boreal',
    pool: null,
    pollAttempts: 240,
  },
  seedance_2_mini: {
    label: 'Seedance 2.0 Mini 1080p',
    settingsLabel: '15 detik · 480p native · audio',
    workflowPath: 'seedance',
    pool: 'p500',
    pollAttempts: 300,
  },
  seedance_2_fast: {
    label: 'Seedance 2.0 Fast 1080p',
    settingsLabel: '15 detik · 480p native · audio',
    workflowPath: 'seedance',
    pool: 'p500',
    pollAttempts: 300,
  },
  seedance_2: {
    label: 'Seedance 2.0 1080p',
    settingsLabel: '15 detik · 480p native · audio',
    workflowPath: 'seedance',
    pool: 'p500',
    pollAttempts: 300,
  },
  grok_imagine: {
    label: 'Grok Imagine Video',
    settingsLabel: '9:16 · 15 detik',
    workflowPath: 'x-ai/v1/videos/generations',
    pool: null,
    pollAttempts: 180,
  },
  kling_v3_turbo: {
    label: 'Kling v3 Turbo',
    settingsLabel: '9:16 · 12 detik · 720p',
    workflowPath: 'kling-image-to-video',
    pool: null,
    pollAttempts: 180,
  },
  kling_v26_pro: {
    label: 'Kling v2.6 Pro',
    settingsLabel: '9:16 · 10 detik · audio · Pro',
    workflowPath: 'kling-image-to-video',
    pool: 'p500',
    strictPool: true,
    pollAttempts: 180,
  },
  kling_v21_pro: {
    label: 'Kling 2.1 Pro',
    settingsLabel: '9:16 · 10 detik · tanpa audio · Pro',
    workflowPath: 'kling-image-to-video',
    pool: 'p500',
    strictPool: true,
    pollAttempts: 180,
  },
  kling_v3: {
    label: 'Kling v3 Pro 1080',
    settingsLabel: '9:16 · 15 detik · 1080p · audio',
    workflowPath: 'kling-image-to-video',
    pool: null,
    pollAttempts: 180,
  },
  kling_omni: {
    label: 'Kling Omni 720p',
    settingsLabel: '12 detik · 720p native · audio · Standard',
    workflowPath: 'kling-omni-video',
    pool: 'p100',
    pollAttempts: 240,
  },
  kling_v4: {
    label: 'Kling 4 720p · Image to Video',
    settingsLabel: '10/15 detik · 720p native',
    workflowPath: 'kling-omni-video',
    pool: null,
    pollAttempts: 360,
  },
  kling_v4_t2v: {
    label: 'Kling 4 720p · Text to Video',
    settingsLabel: '10/15 detik · 720p native',
    workflowPath: 'kling-text-to-video',
    pool: null,
    pollAttempts: 360,
  },
  kling_v4_omni: {
    label: 'Kling 4 Omni',
    settingsLabel: '10/15 detik · 720p native',
    workflowPath: 'kling-omni-video',
    pool: null,
    pollAttempts: 360,
  },
  kling_v4_regular: {
    label: 'Kling 4 Pro 720p · Image to Video',
    settingsLabel: '30 detik · 720p native',
    workflowPath: 'kling-image-to-video',
    pool: null,
    pollAttempts: 360,
  },
  kling_v4_frames: {
    label: 'Kling 4 Pro 720p · Start–End Frame',
    settingsLabel: '30 detik · 720p native',
    workflowPath: 'kling-image-to-video',
    pool: null,
    pollAttempts: 360,
  },
  kling_v45_i2v: {
    label: 'Kling 4.5 Preview',
    settingsLabel: '25 detik · 480p draft',
    workflowPath: 'v1/models',
    pool: null,
    pollAttempts: 360,
  },
  kling_v45_t2v: {
    label: 'Kling 4.5 Preview',
    settingsLabel: '25 detik · 480p draft',
    workflowPath: 'v1/models',
    pool: null,
    pollAttempts: 360,
  },
  wan_v2: {
    label: 'Wan v2 Image-to-Video',
    settingsLabel: '15 detik · 720p · prompt extend',
    workflowPath: 'wan/v2/image-to-video',
    pool: 'p500',
    pollAttempts: 180,
  },
  wan_v3: {
    label: 'Wan 3.0',
    settingsLabel: '30 detik · 480p source → 1080p',
    workflowPath: 'wan/v3/video',
    pool: null,
    pollAttempts: 240,
  },
  happywan: {
    label: 'HappyWAN',
    settingsLabel: '25 detik · 480p native · audio',
    workflowPath: 'v1/models',
    pool: null,
    pollAttempts: 240,
  },
  pixverse_v6: {
    label: 'PixVerse v6',
    settingsLabel: '15 detik · 720p native · audio',
    workflowPath: 'pixverse/v2/image-to-video',
    pool: null,
    pollAttempts: 240,
  },
  pixverse_v7_fusion: {
    label: 'PixVerse V7 Fusion',
    settingsLabel: '25 detik · 480p native · hingga 30 foto',
    workflowPath: 'v1/models',
    pool: null,
    pollAttempts: 360,
  },
};

export function isPixverseV7FusionReady(): boolean {
  return Boolean(process.env.PICSART_API_KEY?.trim());
}

export function picsartI2vAccountPolicy(
  _model: PicsartI2vModelKey,
  _duration?: Kling4Duration,
): { pool: PicsartPool | null } {
  return { pool: null };
}

function isKling45Model(model: PicsartI2vModelKey): boolean {
  return model === 'kling_v45_i2v' || model === 'kling_v45_t2v';
}

function isKling4Model(model: PicsartI2vModelKey): boolean {
  return model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_omni'
    || model === 'kling_v4_regular' || model === 'kling_v4_frames';
}

function isKling4Or45Model(model: PicsartI2vModelKey): boolean {
  return isKling4Model(model) || isKling45Model(model);
}

export function buildHappyWanModelV1OptionsRequest(params: Record<string, unknown>): Record<string, unknown> {
  return {
    params: {
      model: 'happywan',
      params,
    },
  };
}

export function buildHappyWanModelV1SubmitRequest(
  params: Record<string, unknown>,
  outputName = 'happywan-ai-playground.mp4',
): Record<string, unknown> {
  const prompt = typeof params.prompt === 'string' ? params.prompt : '';
  return {
    params: {
      model: 'happywan',
      params,
      options: {
        inputs_transformation: { downscale_oversized_images: true },
        drive: {
          name: outputName,
          attributes: {
            model: 'happywan',
            aiSDKPayload: JSON.stringify(params),
            appId: 'com.picsart.ai-playground',
            appType: 'miniapp',
          },
          folder: { path: 'AI Playground' },
        },
      },
    },
    notification: {
      enabled: true,
      templateVariables: { prompt },
    },
  };
}

export function buildPicsartI2vParams(
  model: PicsartI2vModelKey,
  prompt: string,
  imageUrl: string,
  options?: { ratio?: WanV3AspectRatio; happyWanAspectRatio?: HappyWanAspectRatio; outputName?: string; imageUrls?: string[]; audioUrls?: string[]; duration?: Kling4Duration; videoUrl?: string; referType?: 'feature' | 'base' }
): Record<string, unknown> {
  switch (model) {
    case 'kling_v4_regular':
    case 'kling_v4_frames':
      return buildKling4RegularParams({
        mode: model === 'kling_v4_regular' ? 'i2v' : 'frames',
        prompt, imageUrls: options?.imageUrls ?? (imageUrl ? [imageUrl] : []),
        ratio: options?.ratio ?? '9:16', duration: options?.duration,
        outputName: options?.outputName,
      });
    case 'kling_v4_omni':
      return buildKling4OmniParams({
        prompt,
        ratio: options?.ratio ?? '9:16',
        imageUrl,
        imageUrls: options?.imageUrls, videoUrl: options?.videoUrl, referType: options?.referType,
        duration: options?.duration,
        outputName: options?.outputName,
      });
    case 'kling_v4':
    case 'kling_v4_t2v':
      return buildKling4Params({
        mode: model === 'kling_v4' ? 'i2v' : 't2v',
        prompt,
        ratio: options?.ratio ?? '9:16',
        imageUrl: imageUrl || undefined,
        imageUrls: options?.imageUrls,
        videoUrl: options?.videoUrl, referType: options?.referType,
        duration: options?.duration,
        outputName: options?.outputName,
      });
    case 'kling_v45_i2v':
    case 'kling_v45_t2v':
      return buildKling45Params({
        mode: model === 'kling_v45_i2v' ? 'i2v' : 't2v',
        prompt,
        ratio: options?.ratio ?? '9:16',
        imageUrl: imageUrl || undefined,
      });
    case 'happywan':
      return {
        prompt: prompt.trim(),
        taskType: 'auto',
        duration: HAPPYWAN_DURATION_SECONDS,
        resolution: HAPPYWAN_RESOLUTION,
        aspectRatio: options?.happyWanAspectRatio ?? options?.ratio ?? 'adaptive',
        ...(options?.imageUrls?.length ? { imageUrls: options.imageUrls } : {}),
        generateAudio: true,
        outputFormat: 'mp4',
        watermark: false,
      };
    case 'ltx_fast':
      return {
        prompt,
        image_url: imageUrl,
        duration: 20,
        resolution: '1080p',
        aspect_ratio: options?.ratio ?? '9:16',
        fps: 25,
        generate_audio: true,
        options: {
          inputs_transformation: { downscale_oversized_images: true },
          drive: {
            name: options?.outputName || 'ltx-2-5-fast-ai-playground.mp4',
            attributes: {
              model: 'ltx-v2.5-fast',
              aiSDKPayload: JSON.stringify({
                prompt,
                duration: 20,
                resolution: '1080p',
                aspectRatio: options?.ratio ?? '9:16',
                fps: 25,
                cameraMotion: 'none',
                generateAudio: true,
                startFrame: imageUrl,
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'ltx_pro':
      return {
        prompt,
        image_url: imageUrl,
        duration: 10,
        resolution: '1080p',
        aspect_ratio: options?.ratio ?? '9:16',
        fps: 50,
        generate_audio: true,
        options: {
          inputs_transformation: { downscale_oversized_images: true },
          drive: {
            name: options?.outputName || 'ltx-2-5-pro-ai-playground.mp4',
            attributes: {
              model: 'ltx-v2.5-pro',
              aiSDKPayload: JSON.stringify({
                prompt,
                duration: 10,
                resolution: '1080p',
                aspectRatio: options?.ratio ?? '9:16',
                fps: 50,
                cameraMotion: 'none',
                generateAudio: true,
                startFrame: imageUrl,
                outputMegapixels: 1.032192,
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'creatify_boreal':
      return {
        prompt,
        image_url: imageUrl,
        negative_prompt: '',
        resolution: '1080p',
        aspect_ratio: options?.ratio ?? '9:16',
        duration: 20,
        manifest_disclosure: false,
        options: {
          inputs_transformation: { downscale_oversized_images: true },
          drive: {
            name: options?.outputName || 'creatify-boreal-ai-playground.mp4',
            attributes: {
              model: 'creatify-boreal',
              aiSDKPayload: JSON.stringify({
                prompt,
                resolution: '1080p',
                aspectRatio: options?.ratio ?? '9:16',
                duration: 20,
                manifestDisclosure: false,
                imageUrls: [imageUrl],
                outputMegapixels: 1.032192,
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'seedance_2_mini':
      const seedanceMiniReferenceUrls = (options?.imageUrls?.length ? options.imageUrls : [imageUrl])
        .slice(0, PICSART_I2V_MAX_IMAGES);
      return {
        model: 'seedance_2_0_mini',
        content: [
          ...seedanceMiniReferenceUrls.map((url) => ({
            type: 'image_url',
            image_url: { url },
            role: 'reference_image',
          })),
          ...seedanceAudioContent(options?.audioUrls),
          { type: 'text', text: prompt },
        ],
        ratio: options?.ratio ?? '9:16',
        duration: 15,
        resolution: '480p',
        generate_audio: true,
        options: {},
      };
    case 'seedance_2_fast':
      const seedanceFastReferenceUrls = (options?.imageUrls?.length ? options.imageUrls : [imageUrl])
        .slice(0, PICSART_I2V_MAX_IMAGES);
      return {
        model: 'seedance_2_0_fast',
        content: [
          ...seedanceFastReferenceUrls.map((url) => ({
            type: 'image_url',
            image_url: { url },
            role: 'reference_image',
          })),
          ...seedanceAudioContent(options?.audioUrls),
          { type: 'text', text: prompt },
        ],
        ratio: options?.ratio ?? '9:16',
        duration: 15,
        resolution: '480p',
        generate_audio: true,
        options: {},
      };
    case 'seedance_2':
      const seedanceReferenceUrls = (options?.imageUrls?.length ? options.imageUrls : [imageUrl])
        .slice(0, PICSART_I2V_MAX_IMAGES);
      return {
        model: 'seedance_2_0',
        content: [
          ...seedanceReferenceUrls.map((url) => ({
            type: 'image_url',
            image_url: { url },
            role: 'reference_image',
          })),
          ...seedanceAudioContent(options?.audioUrls),
          { type: 'text', text: prompt },
        ],
        ratio: options?.ratio ?? '9:16',
        duration: 15,
        resolution: '480p',
        generate_audio: true,
        options: {},
      };
    case 'grok_imagine':
      return {
        model: 'grok-imagine-video',
        prompt,
        image: { url: imageUrl },
        duration: 15,
        aspect_ratio: options?.ratio ?? '9:16',
        options: {},
      };
    case 'kling_v3_turbo':
      return {
        prompt,
        aspect_ratio: '9:16',
        duration: '12',
        model_name: 'kling-v3-turbo',
        resolution: '720p',
        image: imageUrl,
        options: {},
      };
    case 'kling_v26_pro':
      return {
        prompt,
        aspect_ratio: '9:16',
        duration: '10',
        model_name: 'kling-v2-6',
        image: imageUrl,
        sound: 'on',
        mode: 'pro',
        cfg_scale: 0.5,
        options: {},
      };
    case 'kling_v21_pro':
      return {
        prompt,
        aspect_ratio: '9:16',
        duration: '10',
        model_name: 'kling-v2-6',
        image: imageUrl,
        sound: 'off',
        mode: 'pro',
        cfg_scale: 0.5,
        options: {},
      };
    case 'kling_v3':
      throw new Error('KLING_V3_PRO_USES_EDANBOT');
    case 'kling_omni':
      return {
        prompt,
        model_name: 'kling-v3-omni',
        aspect_ratio: options?.ratio ?? '9:16',
        duration: '12',
        mode: 'std',
        multi_shot: false,
        shot_type: 'customize',
        image_list: [{ image_url: imageUrl }],
        sound: 'on',
        options: {
          drive: {
            name: options?.outputName || 'storyboard-creation-kling-v3-omni-ai-playground.mp4',
            attributes: {
              model: 'kling-v3-omni',
              aiSDKPayload: JSON.stringify({
                prompt,
                aspectRatio: options?.ratio ?? '9:16',
                duration: 12,
                resolution: '720p',
                generateAudio: true,
                referType: 'feature',
                keepOriginalSound: 'yes',
                multiShot: false,
                shotType: 'customize',
                imageUrls: [imageUrl],
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'wan_v2':
      return {
        media: [{ type: 'first_frame', url: imageUrl }],
        resolution: '720P',
        duration: 15,
        prompt_extend: true,
        prompt,
        options: {},
      };
    case 'wan_v3':
      const wanReferenceImageUrl = options?.imageUrls?.[0] ?? imageUrl;
      return {
        model: 'wan3.0-video',
        resolution: '720P',
        duration: 30,
        ratio: options?.ratio ?? '9:16',
        audio: true,
        enable_thinking: true,
        watermark: false,
        media: [{ type: 'reference_image', url: wanReferenceImageUrl }],
        prompt,
        options: {
          drive: {
            name: options?.outputName || 'storyboard-creation-wan-3-0-ai-playground.mp4',
            attributes: {
              model: 'wan-3.0-video',
              aiSDKPayload: JSON.stringify({
                prompt,
                duration: 30,
                resolution: '720P',
                aspectRatio: options?.ratio ?? '9:16',
                generateAudio: true,
                enableThinking: true,
                watermark: false,
                imageUrls: [wanReferenceImageUrl],
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'pixverse_v6':
      return {
        model: 'v6',
        prompt,
        quality: '720p',
        duration: 15,
        generate_audio_switch: true,
        image_url: imageUrl,
        options: {
          drive: {
            name: options?.outputName || 'pixverse-v6-image-ai-playground.mp4',
            attributes: {
              model: 'pixverse-v6-image',
              aiSDKPayload: JSON.stringify({
                prompt,
                quality: '720p',
                duration: 15,
                generateAudio: true,
                imageUrls: [imageUrl],
                outputMegapixels: 1.032192,
              }),
              appId: 'com.picsart.ai-playground',
              appType: 'miniapp',
            },
            folder: { path: 'AI Playground' },
          },
        },
      };
    case 'pixverse_v7_fusion':
      return buildPixverseV7FusionRequest(
        prompt,
        options?.imageUrls ?? (imageUrl ? [imageUrl] : []),
        options?.ratio ?? 'auto',
      );
  }
}

function buildSeedanceVideoEditParams(
  input: {
  prompt: string;
  videoUrl: string;
  imageUrl?: string;
  imageUrls?: string[];
  audioUrls?: string[];
  ratio: WanV3AspectRatio;
  outputName?: string;
  },
  config: SeedanceVideoEditConfig,
): Record<string, unknown> {
  const {
    prompt,
    videoUrl,
    imageUrl,
    imageUrls,
    ratio,
    outputName = config.defaultOutputName,
  } = input;
  const referenceImageUrls = (imageUrls?.length ? imageUrls : imageUrl ? [imageUrl] : []).slice(0, 5);
  const content: Array<Record<string, unknown>> = [
    { type: 'text', text: prompt },
    {
      type: 'video_url',
      video_url: { url: videoUrl },
      role: 'reference_video',
    },
  ];
  for (const referenceImageUrl of referenceImageUrls) {
    content.push({
      type: 'image_url',
      image_url: { url: referenceImageUrl },
      role: 'reference_image',
    });
  }
  content.push(...seedanceAudioContent(input.audioUrls));

  return {
    model: config.model,
    content,
    ratio,
    duration: 15,
    resolution: '480p',
    generate_audio: true,
    options: {
      drive: {
        name: outputName,
        attributes: {
          model: config.driveModel,
          aiSDKPayload: JSON.stringify({
            prompt,
            aspectRatio: ratio,
            resolution: '480p',
            duration: 15,
            generateAudio: true,
            returnLastFrame: false,
            videoUrl,
            ...(referenceImageUrls.length ? { imageUrls: referenceImageUrls } : {}),
            ...(input.audioUrls?.length ? { audioUrls: input.audioUrls } : {}),
          }),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
}

export function buildSeedanceMiniVideoEditParams(input: {
  prompt: string;
  videoUrl: string;
  imageUrl?: string;
  imageUrls?: string[];
  audioUrls?: string[];
  ratio: WanV3AspectRatio;
  outputName?: string;
}): Record<string, unknown> {
  return buildSeedanceVideoEditParams(input, SEEDANCE_2_MINI_EDIT_CONFIG);
}

export function buildSeedanceFastVideoEditParams(input: {
  prompt: string;
  videoUrl: string;
  imageUrl?: string;
  imageUrls?: string[];
  audioUrls?: string[];
  ratio: WanV3AspectRatio;
  outputName?: string;
}): Record<string, unknown> {
  return buildSeedanceVideoEditParams(input, SEEDANCE_2_FAST_EDIT_CONFIG);
}

export function buildSeedance2VideoEditParams(input: {
  prompt: string;
  videoUrl: string;
  imageUrl?: string;
  imageUrls?: string[];
  audioUrls?: string[];
  ratio: WanV3AspectRatio;
  outputName?: string;
}): Record<string, unknown> {
  return buildSeedanceVideoEditParams(input, SEEDANCE_2_EDIT_CONFIG);
}

async function submitPicsartI2v(
  credId: number,
  model: PicsartI2vModelKey,
  prompt: string,
  imageUrl: string,
  options?: { ratio?: WanV3AspectRatio; happyWanAspectRatio?: HappyWanAspectRatio; outputName?: string; imageUrls?: string[]; audioUrls?: string[]; duration?: Kling4Duration; videoUrl?: string; referType?: 'feature' | 'base' }
): Promise<string> {
  const cfg = PICSART_I2V_MODELS[model];
  const access = await getAccessToken(credId);
  const isKling4Or45 = isKling4Or45Model(model);
  const isKling45 = isKling45Model(model);
  const usesGateway = model === 'ltx_pro' || model === 'ltx_fast' || model === 'creatify_boreal' || model === 'pixverse_v6' || model === 'wan_v3' || model === 'happywan' || model === 'kling_omni' || isKling4Or45;
  const outputNamePrefix = model === 'ltx_fast'
    ? 'ltx-2-5-fast-ai-playground'
    : model === 'ltx_pro'
    ? 'ltx-2-5-pro-ai-playground'
    : model === 'creatify_boreal'
    ? 'creatify-boreal-ai-playground'
    : model === 'wan_v3'
    ? 'storyboard-creation-wan-3-0-ai-playground'
    : model === 'happywan'
    ? 'happywan-ai-playground'
    : model === 'kling_v4_omni'
    ? 'kling-4-omni-ai-playground'
    : model === 'kling_v4' || model === 'kling_v4_t2v'
    ? `kling-4-${model === 'kling_v4' ? 'i2v' : 't2v'}-ai-playground`
    : isKling45
    ? `kling-4-5-preview-${model === 'kling_v45_i2v' ? 'i2v' : 't2v'}-ai-playground`
    : model === 'kling_omni'
      ? 'storyboard-creation-kling-v3-omni-ai-playground'
      : 'pixverse-v6-image-ai-playground';
  const workflowBase = usesGateway
    ? `${API_BASE}/gw-v2/workflows/${cfg.workflowPath}`
    : `${API_BASE}/workflows/${cfg.workflowPath}`;
  const outputName = `${outputNamePrefix}-${Date.now()}.mp4`;
  const modelParams = buildPicsartI2vParams(
    model,
    prompt,
    imageUrl,
    usesGateway
      ? { ...options, outputName }
      : options,
  );
  const requestBody = model === 'happywan'
    ? buildHappyWanModelV1SubmitRequest(modelParams, outputName)
    : isKling45
    ? buildKling45ModelV1SubmitRequest(modelParams as Kling45Params, outputName)
    : { params: modelParams };
  const r = await http.post(
    `${workflowBase}/submit`,
    requestBody,
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        ...(usesGateway
          ? {
              'x-app-authorization': X_APP_AUTHORIZATION,
              'x-sub-package-id': 'subscription_pro_monthly',
            }
          : {}),
      }),
      validateStatus: () => true,
    }
  ).catch(error => {
    if (isKling4Or45) {
      throw new Error(isKling45 ? 'PICSART_KLING45_SUBMIT_AMBIGUOUS' : 'PICSART_KLING4_SUBMIT_AMBIGUOUS');
    }
    throw error;
  });
  const id = r.data?.response?.id;
  if (isKling4Or45 && (!ok2xx(r.status) || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,160}$/.test(id))) {
    const prefix = isKling45 ? 'PICSART_KLING45' : 'PICSART_KLING4';
    throw new Error(!ok2xx(r.status) ? `${prefix}_SUBMIT_HTTP_${r.status}` : `${prefix}_SUBMIT_NO_JOB_ID`);
  }
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

export async function quoteKling4Regular(
  credId: number,
  input: Parameters<typeof buildKling4RegularParams>[0],
): Promise<number> {
  const access = await getAccessToken(credId);
  const { options: _options, ...params } = buildKling4RegularParams(input);
  const result = await http.post(`${API_BASE}/gw-v2/workflows/kling-image-to-video/options`,
    { params }, {
      headers: commonHeaders({
        'content-type': 'application/json', authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    });
  const required = result.data?.response?.credits;
  if (!ok2xx(result.status) || typeof required !== 'number' || !Number.isFinite(required) || required <= 0) {
    throw Error('PICSART_KLING4_REGULAR_QUOTE_UNAVAILABLE');
  }
  return required;
}

async function quoteKling45Credits(credId: number, params: Kling45Params): Promise<number> {
  const access = await getAccessToken(credId);
  const quote = await http.post(
    `${API_BASE}/gw-v2/workflows/v1/models/options`,
    buildKling45ModelV1OptionsRequest(params),
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    },
  );
  const required = quote.data?.response?.credits;
  if (!ok2xx(quote.status) || typeof required !== 'number' || !Number.isFinite(required) || required <= 0) {
    throw Error('PICSART_KLING45_QUOTE_UNAVAILABLE');
  }
  const { credits } = await getCredits(credId);
  if (!Number.isFinite(credits)) throw Error('PICSART_CREDITS_UNKNOWN');
  if (credits < required) throw Error(ERR_INSUFFICIENT_CREDITS);
  return required;
}

async function quoteHappyWanCredits(credId: number, params: Record<string, unknown>): Promise<number> {
  const access = await getAccessToken(credId);
  const result = await http.post(
    `${API_BASE}/gw-v2/workflows/${PICSART_I2V_MODELS.happywan.workflowPath}/options`,
    buildHappyWanModelV1OptionsRequest(params),
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    },
  );
  if (result.status === 401) throw Error('PICSART_SUBMIT_FAILED status 401: HappyWAN options rejected account token');
  const required = result.data?.response?.credits;
  if (!ok2xx(result.status) || typeof required !== 'number' || !Number.isFinite(required) || required <= 0) {
    throw Error(`PICSART_HAPPYWAN_QUOTE_UNAVAILABLE status ${result.status}`);
  }
  const { credits } = await getCredits(credId);
  if (!Number.isFinite(credits)) throw Error('PICSART_CREDITS_UNKNOWN');
  if (credits < required) throw Error(ERR_INSUFFICIENT_CREDITS);
  return required;
}

async function preflightKling4OmniCredits(
  credId: number,
  prompt: string,
  imageUrl: string,
  ratio: WanV3AspectRatio,
  shortInput?: { mode: 'i2v' | 't2v'; duration: Kling4Duration; imageUrls: string[]; videoUrl?: string; referType?: 'feature' | 'base' },
): Promise<void> {
  // Both Flash models need a fresh full-input quote; old non-Flash pricing
  // must never be used as the credit requirement.
  const access = await getAccessToken(credId);
  const { options: _options, ...params } = shortInput
    ? buildKling4Params({ prompt, ratio, ...shortInput })
    : buildKling4OmniParams({ prompt, imageUrl, ratio });
  const workflow = shortInput?.mode === 't2v' ? 'kling-text-to-video' : 'kling-omni-video';
  const quote = await http.post(`${API_BASE}/gw-v2/workflows/${workflow}/options`,
    { params },
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    });
  const required = quote.data?.response?.credits;
  if (!ok2xx(quote.status) || typeof required !== 'number' || !Number.isFinite(required) || required <= 0) {
    throw new Error('PICSART_KLING4_OMNI_QUOTE_UNAVAILABLE');
  }
  const { credits } = await getCredits(credId);
  if (!Number.isFinite(credits)) throw new Error('PICSART_CREDITS_UNKNOWN');
  if (credits < required) throw new Error(ERR_INSUFFICIENT_CREDITS);
}

export function getPicsartI2vExportSize(ratio: WanV3AspectRatio): { width: number; height: number } {
  return ratio === '16:9'
    ? { width: 1920, height: 1080 }
    : { width: 1080, height: 1920 };
}

export function getPicsartExportSize(
  ratio: WanV3AspectRatio,
  resolution: PicsartExportResolution = '1080p'
): { width: number; height: number } {
  if (resolution === '4K') {
    return ratio === '16:9'
      ? { width: 3840, height: 2160 }
      : { width: 2160, height: 3840 };
  }
  return getPicsartI2vExportSize(ratio);
}

export function shouldExportPicsartI2v(model: PicsartI2vModelKey): boolean {
  void model;
  return false;
}

async function cropImageToAspectRatio(
  imageBuffer: Buffer,
  ratio: WanV3AspectRatio
): Promise<Buffer> {
  const normalized = await sharp(imageBuffer).rotate().toBuffer();
  const metadata = await sharp(normalized).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error('PICSART_PIXVERSE_IMAGE_DIMENSIONS_MISSING');
  }

  const targetRatio = ratio === '16:9' ? 16 / 9 : 9 / 16;
  const sourceRatio = metadata.width / metadata.height;
  let width = metadata.width;
  let height = metadata.height;
  let left = 0;
  let top = 0;

  if (sourceRatio > targetRatio) {
    width = Math.max(1, Math.floor(metadata.height * targetRatio));
    left = Math.floor((metadata.width - width) / 2);
  } else if (sourceRatio < targetRatio) {
    height = Math.max(1, Math.floor(metadata.width / targetRatio));
    top = Math.floor((metadata.height - height) / 2);
  }

  return sharp(normalized)
    .extract({ left, top, width, height })
    .jpeg({ quality: 95 })
    .toBuffer();
}

export function extractPicsartVideoUrl(response: any): string | null {
  const result = response?.result ?? response?.data ?? response;
  const candidates = [
    result?.video?.url,
    result?.video_url,
    result?.videoUrl,
    result?.url,
    response?.result?.video?.url,
    response?.video_url,
    response?.videoUrl,
    response?.url,
    Array.isArray(result?.urls) ? result.urls[0] : undefined,
    Array.isArray(result?.videos) ? result.videos[0]?.url ?? result.videos[0] : undefined,
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value.startsWith('http')) return value;
  }
  return null;
}

export function isPicsartPostSubmitAuthFailure(error: unknown): boolean {
  const message = String((error as any)?.message ?? error ?? '');
  return message.includes('PICSART_AUTH_DEAD') || message.includes('PICSART_REFRESH_DEAD');
}

// Only expose the nested message, never Axios request configs/headers. Keep
// diagnostics out of the wrapper message: account failover examines that string.
export function describePicsartPostSubmitCause(error: unknown): string | undefined {
  const cause = (error as any)?.cause;
  if (!cause) return undefined;
  return String(cause.message ?? cause)
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[url]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[jwt]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+/gi, 'Bearer [redacted]')
    .replace(/(["']?(?:access_token|refresh_token|authorization|cookie|password|api[_-]?key)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}]+)/gi, '$1[redacted]')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 600);
}

async function pollPicsartI2vResult(
  credId: number,
  model: PicsartI2vModelKey,
  id: string,
  opts?: { intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const cfg = PICSART_I2V_MODELS[model];
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < cfg.pollAttempts; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const usesGateway = model === 'ltx_pro' || model === 'ltx_fast' || model === 'creatify_boreal' || model === 'pixverse_v6' || model === 'wan_v3' || model === 'happywan' || model === 'kling_omni' || isKling4Or45Model(model);
    const workflowBase = usesGateway
      ? `${API_BASE}/gw-v2/workflows/${cfg.pollWorkflowPath ?? cfg.workflowPath}`
      : `${API_BASE}/workflows/${cfg.pollWorkflowPath ?? cfg.workflowPath}`;
    let r;
    try {
      const access = await getAccessToken(credId);
      r = await http.get(`${workflowBase}/${id}/result`, {
        headers: commonHeaders({
          authorization: `Bearer ${access}`,
          ...(usesGateway
            ? {
                'x-app-authorization': X_APP_AUTHORIZATION,
                'x-sub-package-id': 'subscription_pro_monthly',
              }
            : {}),
        }),
        validateStatus: () => true,
      });
    } catch (error) {
      if (!isTransientPicsartNetworkError(error)) throw error;
      console.log(
        `[picsart-i2v:poll] model=${model} transient network error; ` +
        `continuing poll ${i + 1}/${cfg.pollAttempts}: ${String((error as any)?.message ?? error)}`
      );
      continue;
    }
    const ok = diag.note(r);
    if (!ok) {
      const topStatus = String((r.data as any)?.status ?? '').toLowerCase();
      const reason = String((r.data as any)?.reason ?? '');
      const message = String((r.data as any)?.message ?? '');
      if (r.status >= 400 && (topStatus === 'error' || reason || message)) {
        throw new Error(`PICSART_GEN_FAILED: ${r.status} ${reason || topStatus} — ${message}`.slice(0, 300));
      }
      continue;
    }
    const response = r.data?.response ?? r.data;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'COMPLETED' || status === 'SUCCESS') {
      const url = extractPicsartVideoUrl(response);
      if (!url) throw new Error(`PICSART_NO_RESULT_URL: ${JSON.stringify(response).slice(0, 250)}`);
      return { url, credits: response?.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(response).slice(0, 250)}`);
    }
  }
  throw diag.timeoutError();
}

async function submitSeedanceVideoEdit(
  credId: number,
  input: {
    prompt: string;
    videoUrl: string;
    imageUrl?: string;
    imageUrls?: string[];
    audioUrls?: string[];
    ratio: WanV3AspectRatio;
  },
  config: SeedanceVideoEditConfig,
): Promise<string> {
  const access = await getAccessToken(credId);
  const r = await http.post(
    `${API_BASE}/gw-v2/workflows/seedance/submit`,
    {
      params: buildSeedanceVideoEditParams({
        ...input,
        outputName: `${config.driveModel}-ai-playground-${Date.now()}.mp4`,
      }, config),
    },
    {
      headers: commonHeaders({
        'content-type': 'application/json',
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    }
  );
  const id = r.data?.response?.id;
  if (!ok2xx(r.status) || !id) {
    throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
  }
  return id;
}

async function pollSeedanceVideoEditResult(
  credId: number,
  id: string,
  opts?: { intervalMs?: number; onTick?: (elapsedMs: number) => void }
): Promise<{ url: string; credits?: number }> {
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < 300; i++) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const r = await http.get(`${API_BASE}/gw-v2/workflows/seedance/${id}/result`, {
      headers: commonHeaders({
        authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro_monthly',
      }),
      validateStatus: () => true,
    });
    const ok = diag.note(r);
    if (!ok) {
      const topStatus = String((r.data as any)?.status ?? '').toLowerCase();
      const reason = String((r.data as any)?.reason ?? '');
      const message = String((r.data as any)?.message ?? '');
      if (r.status >= 400 && (topStatus === 'error' || reason || message)) {
        throw new Error(`PICSART_GEN_FAILED: ${r.status} ${reason || topStatus} — ${message}`.slice(0, 300));
      }
      continue;
    }
    const response = r.data?.response ?? r.data;
    const status = String(response?.status ?? '').toUpperCase();
    if (status === 'COMPLETED' || status === 'SUCCESS') {
      const url = extractPicsartVideoUrl(response);
      if (!url) throw new Error(`PICSART_NO_RESULT_URL: ${JSON.stringify(response).slice(0, 250)}`);
      return { url, credits: response?.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(response).slice(0, 250)}`);
    }
  }
  throw diag.timeoutError();
}

async function generateSeedanceVideoEdit(input: {
  userId: number;
  prompt: string;
  video: { buffer: Buffer; name?: string; mime?: string };
  image?: { buffer: Buffer; name?: string; mime?: string };
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  audios?: SeedanceAudioBuffer[];
  ratio: WanV3AspectRatio;
  config: SeedanceVideoEditConfig;
  maxVideoBytes: number;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  validateSeedanceAudioBuffers(input.audios);
  return runWithAccount(input.userId, 'p500', async (credId) => {
    input.onStatus?.('upload');
    if (input.video.buffer.length > input.maxVideoBytes) {
      throw new Error('PICSART_REFERENCE_VIDEO_TOO_LARGE');
    }
    const videoUrl = await uploadFile(
      credId,
      input.video.buffer,
      input.video.name || 'reference-video.mp4',
      input.video.mime || 'video/mp4'
    );
    const imageUrls: string[] = [];
    for (const [index, image] of (input.images ?? []).entries()) {
      input.onStatus?.('upload');
      imageUrls.push(await uploadFile(
        credId,
        image.buffer,
        image.name || `reference-image-${index + 1}.jpg`,
        image.mime || 'image/jpeg'
      ));
    }

    const audioUrls: string[] = [];
    for (const audio of input.audios ?? []) {
      audioUrls.push(await uploadFile(credId, audio.buffer, audio.name || 'reference.mp3', audio.mime || 'audio/mpeg'));
    }
    input.onStatus?.('submit');
    const id = await submitSeedanceVideoEdit(credId, {
      prompt: input.prompt,
      videoUrl,
      imageUrls,
      audioUrls,
      ratio: input.ratio,
    }, input.config);
    input.onStatus?.('poll');
    try {
      return await pollSeedanceVideoEditResult(credId, id, {
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
    } catch (e: any) {
      // Once the paid provider job is accepted, never submit it through another
      // account. The caller refunds this whole attempt instead.
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling Seedance Video Edit (${input.config.driveModel}). ` +
          'Job tidak diulang agar tidak membuat generate ganda.'
        );
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`);
      }
      throw e;
    }
  });
}

export async function generateSeedanceMiniVideoEdit(input: {
  userId: number;
  prompt: string;
  video: { buffer: Buffer; name?: string; mime?: string };
  image?: { buffer: Buffer; name?: string; mime?: string };
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  audios?: SeedanceAudioBuffer[];
  ratio: WanV3AspectRatio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return generateSeedanceVideoEdit({
    ...input,
    config: SEEDANCE_2_MINI_EDIT_CONFIG,
    maxVideoBytes: SEEDANCE_2_MINI_EDIT_MAX_VIDEO_BYTES,
  });
}

export async function generateSeedanceFastVideoEdit(input: {
  userId: number;
  prompt: string;
  video: { buffer: Buffer; name?: string; mime?: string };
  image?: { buffer: Buffer; name?: string; mime?: string };
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  audios?: SeedanceAudioBuffer[];
  ratio: WanV3AspectRatio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return generateSeedanceVideoEdit({
    ...input,
    config: SEEDANCE_2_FAST_EDIT_CONFIG,
    maxVideoBytes: SEEDANCE_2_FAST_EDIT_MAX_VIDEO_BYTES,
  });
}

export async function generateSeedance2VideoEdit(input: {
  userId: number;
  prompt: string;
  video: { buffer: Buffer; name?: string; mime?: string };
  image?: { buffer: Buffer; name?: string; mime?: string };
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  audios?: SeedanceAudioBuffer[];
  ratio: WanV3AspectRatio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return generateSeedanceVideoEdit({
    ...input,
    config: SEEDANCE_2_EDIT_CONFIG,
    maxVideoBytes: SEEDANCE_2_EDIT_MAX_VIDEO_BYTES,
  });
}

export async function generatePicsartI2v(input: {
  userId: number;
  model: PicsartI2vModelKey;
  prompt: string;
  images?: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  audios?: SeedanceAudioBuffer[];
  video?: { buffer: Buffer; name?: string; mime?: string };
  referType?: 'feature' | 'base';
  imageBuffer?: Buffer;
  imageName?: string;
  imageMime?: string;
  ratio?: WanV3AspectRatio;
  happyWanAspectRatio?: HappyWanAspectRatio;
  duration?: Kling4Duration;
  onStatus?: (stage: 'upload' | 'submit' | 'poll' | 'export') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  // The public Wan route uses the separate OneOver REST adapter; fail closed here.
  if (input.model === 'wan_v3') throw Error('WAN_V3_ROUTE_REPLACED_BY_NEWTAKE');
  if (input.model === 'pixverse_v7_fusion') {
    const apiKey = process.env.PICSART_API_KEY?.trim();
    if (!apiKey) throw Error('PICSART_API_PLATFORM_KEY_MISSING');
    if (input.video || input.audios?.length) throw Error('PICSART_PIXVERSE_V7_FUSION_IMAGE_INPUT_ONLY');
    const images = input.images?.length
      ? input.images
      : input.imageBuffer
        ? [{ buffer: input.imageBuffer, name: input.imageName, mime: input.imageMime }]
        : [];
    if (images.length < 1 || images.length > PIXVERSE_V7_FUSION_MAX_IMAGES) {
      throw Error('PICSART_PIXVERSE_V7_FUSION_INVALID_IMAGES');
    }
    const prompt = input.prompt.trim();
    if (!prompt || prompt.length > 5000) throw Error('PICSART_PIXVERSE_V7_FUSION_INVALID_PROMPT');
    const credId = await acquireAccount(input.userId, null, [], false, true);
    if (credId == null) throw Error('PICSART_NO_CREDENTIAL');
    const imageUrls: string[] = [];
    for (const [index, image] of images.entries()) {
      input.onStatus?.('upload');
      imageUrls.push(await uploadFile(
        credId,
        image.buffer,
        image.name || `pixverse-v7-fusion-reference-${index + 1}.jpg`,
        image.mime || 'image/jpeg',
      ));
    }
    console.log(`[picsart:i2v] model=pixverse_v7_fusion cred=${credId} stage=submit images=${imageUrls.length}`);
    input.onStatus?.('submit');
    return executePixverseV7Fusion({
      apiKey,
      prompt,
      imageUrls,
      aspectRatio: input.ratio ?? 'auto',
      http,
      onSubmitted: () => input.onStatus?.('poll'),
      onPoll: input.onPoll,
    });
  }
  const cfg = PICSART_I2V_MODELS[input.model];
  if (input.audios?.length && !['seedance_2', 'seedance_2_fast', 'seedance_2_mini'].includes(input.model)) {
    throw Error('SEEDANCE2_AUDIO_UNSUPPORTED_MODEL');
  }
  validateSeedanceAudioBuffers(input.audios);
  const regularKling4 = input.model === 'kling_v4_regular' || input.model === 'kling_v4_frames';
  const referenceKling4 = input.model === 'kling_v4' || input.model === 'kling_v4_omni';
  if (input.video) {
    if (!referenceKling4) throw Error('PICSART_KLING4_UNEXPECTED_VIDEO');
    await validateKling4ReferenceVideo(input.video.buffer);
  }
  const publicKling4 = referenceKling4 || input.model === 'kling_v4_t2v' || regularKling4;
  if (publicKling4 && !kling4DurationsForModel(input.model).includes(input.duration ?? kling4DefaultDuration(input.model))) {
    throw new Error('PICSART_KLING4_INVALID_DURATION');
  }
  const accountPolicy = picsartI2vAccountPolicy(input.model, input.duration);
  return runWithAccount(input.userId, accountPolicy.pool, async (credId) => {
    const isKling4 = isKling4Model(input.model);
    const isKling45 = isKling45Model(input.model);
    const isKling4Or45 = isKling4 || isKling45;
    const textOnly = input.model === 'kling_v4_t2v' || input.model === 'kling_v45_t2v';
    const inputImages = input.images?.length
      ? input.images
      : input.imageBuffer
        ? [{ buffer: input.imageBuffer, name: input.imageName, mime: input.imageMime }]
        : [];
    if (regularKling4 && inputImages.length !== (input.model === 'kling_v4_frames' ? 2 : 1)) {
      throw Error('PICSART_KLING4_INVALID_FRAME_COUNT');
    }
    if (input.model === 'kling_v45_i2v' && inputImages.length !== 1) {
      throw Error('PICSART_KLING45_IMAGE_REQUIRED');
    }
    if (referenceKling4 && inputImages.length > KLING4_MAX_REFERENCE_IMAGES) throw Error('PICSART_KLING4_TOO_MANY_IMAGES');
    const maxImages = input.model === 'happywan' ? HAPPYWAN_MAX_IMAGES : PICSART_I2V_MAX_IMAGES;
    const multiImageModel = input.model === 'happywan'
      || input.model === 'seedance_2_mini'
      || input.model === 'seedance_2_fast'
      || input.model === 'seedance_2'
      || input.model === 'wan_v3'
      || input.model === 'kling_v4';
    if (input.model === 'happywan' && inputImages.length > HAPPYWAN_MAX_IMAGES) {
      throw new Error('PICSART_HAPPYWAN_TOO_MANY_IMAGES');
    }
    const imagesToUpload = regularKling4 || referenceKling4 ? inputImages : multiImageModel
      ? inputImages.slice(0, maxImages)
      : inputImages.slice(0, 1);
    if (textOnly && imagesToUpload.length > 0) {
      throw new Error('PICSART_KLING4_UNEXPECTED_IMAGE');
    }
    if (!textOnly && input.model !== 'happywan' && imagesToUpload.length === 0 && !input.video) {
      throw new Error('PICSART_NO_REFERENCE_IMAGE');
    }

    const imageUrls: string[] = [];
    for (const [index, image] of imagesToUpload.entries()) {
      console.log(
        `[picsart:i2v] model=${input.model} cred=${credId} stage=upload ` +
        `image=${index + 1}/${imagesToUpload.length} bytes=${image.buffer.length} mime=${image.mime || 'image/jpeg'}`
      );
      input.onStatus?.('upload');
      const uploadBuffer = input.model === 'pixverse_v6'
        ? await cropImageToAspectRatio(image.buffer, input.ratio ?? '9:16')
        : image.buffer;
      const imageUrl = await uploadFile(
        credId,
        uploadBuffer,
        input.model === 'pixverse_v6'
          ? 'pixverse-reference.jpg'
          : (image.name || `reference-${index + 1}.jpg`),
        input.model === 'pixverse_v6' ? 'image/jpeg' : (image.mime || 'image/jpeg'),
        { gateway: input.model === 'ltx_pro' || input.model === 'ltx_fast' || input.model === 'creatify_boreal' || input.model === 'happywan' || isKling4Or45 }
      );
      imageUrls.push(imageUrl);
      console.log(`[picsart:i2v] model=${input.model} cred=${credId} stage=upload-complete image=${index + 1}/${imagesToUpload.length}`);
    }
    const audioUrls: string[] = [];
    for (const audio of input.audios ?? []) {
      input.onStatus?.('upload');
      audioUrls.push(await uploadFile(credId, audio.buffer, audio.name || 'reference.mp3', audio.mime || 'audio/mpeg'));
    }
    let videoUrl: string | undefined;
    if (input.video) {
      input.onStatus?.('upload');
      videoUrl = await uploadFile(credId, input.video.buffer, 'kling4-reference.mp4', 'video/mp4', { gateway: true });
    }
    if (publicKling4 && !regularKling4) {
      await preflightKling4OmniCredits(credId, input.prompt, imageUrls[0] ?? '', input.ratio ?? '9:16', {
        mode: textOnly ? 't2v' : 'i2v', duration: input.duration ?? kling4DefaultDuration(input.model),
        imageUrls, videoUrl, referType: input.referType,
      });
    }
    if (regularKling4) {
      const required = await quoteKling4Regular(credId, {
        mode: input.model === 'kling_v4_frames' ? 'frames' : 'i2v',
        prompt: input.prompt, imageUrls, ratio: input.ratio ?? '9:16',
        duration: input.duration,
      });
      const { credits } = await getCredits(credId);
      if (!Number.isFinite(credits)) throw Error('PICSART_CREDITS_UNKNOWN');
      if (credits < required) throw Error(ERR_INSUFFICIENT_CREDITS);
    }
    if (input.model === 'happywan') {
      await quoteHappyWanCredits(credId, buildPicsartI2vParams(input.model, input.prompt, '', {
        ratio: input.ratio,
        happyWanAspectRatio: input.happyWanAspectRatio,
        imageUrls,
      }));
    }
    if (isKling45) {
      await quoteKling45Credits(credId, buildPicsartI2vParams(
        input.model, input.prompt, imageUrls[0] ?? '', { ratio: input.ratio ?? '9:16' },
      ) as Kling45Params);
    }
    console.log(`[picsart:i2v] model=${input.model} cred=${credId} stage=submit images=${imageUrls.length} ratio=${input.model === 'happywan' ? input.happyWanAspectRatio ?? input.ratio ?? 'adaptive' : input.ratio ?? '9:16'}`);
    input.onStatus?.('submit');
    const id = await submitPicsartI2v(
      credId,
      input.model,
      input.prompt,
      imageUrls[0] ?? '',
      { ratio: input.ratio, happyWanAspectRatio: input.happyWanAspectRatio, imageUrls, audioUrls, duration: input.duration, videoUrl, referType: input.referType }
    );
    console.log(`[picsart:i2v] model=${input.model} cred=${credId} stage=submit-accepted job=${id}`);
    input.onStatus?.('poll');
    try {
      const rawResult = await pollPicsartI2vResult(credId, input.model, id, {
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
      console.log(`[picsart:i2v] model=${input.model} cred=${credId} stage=generation-complete job=${id}`);
      return rawResult;
    } catch (e: any) {
      // An accepted provider job must never be replayed. runWithAccount normally
      // fails over after PICSART_AUTH_DEAD, but at this point a second account
      // would create a duplicate paid job. Mark the bad credential and surface a
      // distinct error so the caller refunds without resubmitting.
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(
          `UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`,
          [credId]
        );
        notifyOwner(
          `⚠️ Akun Picsart #${credId} ditolak saat polling job I2V ${id}. ` +
          'Job tidak diulang agar tidak membuat generate ganda. Tambahkan token baru bila perlu:\n' +
          '/addpicsartkey rt:...'
        );
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`, { cause: e });
      }
      // Never let generic account failover interpret a post-acceptance error as
      // permission to submit a second paid Kling 4 job.
      if (isKling4Or45) {
        const prefix = isKling45 ? 'PICSART_KLING45' : 'PICSART_KLING4';
        throw new Error(`${prefix}_POST_SUBMIT_FAILED job=${id}`, { cause: e });
      }
      throw e;
    }
  });
}

// ─── Seedream 2.7 4K & GPT Image 2 (image generation via Picsart workflows) ──

export const SEEDREAM_MODEL = 'seedream_4_7';
export const GPT_IMAGE_MODEL = 'gpt-image-2';

/** Generic poll for workflows that return result.urls[] (Seedream, GPT Image). */
async function pollPicsartImageResult(
  credId: number,
  workflowPath: string, // e.g. 'seedream' or 'openai-image-editing'
  id: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedMs: number) => void; gateway?: boolean }
): Promise<{ url: string; credits?: number }> {
  const maxAttempts = opts?.maxAttempts ?? 120; // ~10 min at 5s
  const intervalMs = opts?.intervalMs ?? 5000;
  const start = Date.now();
  const diag = new PollDiag();
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((res) => setTimeout(res, intervalMs));
    opts?.onTick?.(Date.now() - start);
    const access = await getAccessToken(credId);
    const base = opts?.gateway ? 'gw-v2/workflows' : 'workflows';
    const r = await http.get(`${API_BASE}/${base}/${workflowPath}/${id}/result`, {
      headers: commonHeaders({
        authorization: `Bearer ${access}`,
        ...(opts?.gateway ? {
          'x-app-authorization': X_APP_AUTHORIZATION,
          'x-sub-package-id': 'subscription_pro_monthly',
        } : {}),
      }),
      validateStatus: () => true,
    });
    const ok = diag.note(r);
    if (!ok) {
      const topStatus = String((r.data as any)?.status ?? '').toLowerCase();
      const reason    = String((r.data as any)?.reason ?? '');
      const msg       = String((r.data as any)?.message ?? '');
      if (r.status >= 400 && (topStatus === 'error' || reason || msg)) {
        throw new Error(`PICSART_GEN_FAILED: ${r.status} ${reason || topStatus} — ${msg}`.slice(0, 300));
      }
      continue;
    }
    const resp = r.data?.response;
    const status = String(resp?.status ?? '').toUpperCase();
    if (status === 'COMPLETED') {
      const url = resp?.result?.urls?.[0];
      if (!url) throw new Error('PICSART_NO_RESULT_URL');
      return { url, credits: resp.usage?.credits };
    }
    if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
      throw new Error(`PICSART_GEN_FAILED: ${JSON.stringify(resp).slice(0, 200)}`);
    }
  }
  throw diag.timeoutError();
}

async function submitSeedream(
  credId: number,
  opts: { prompt: string; imageUrls: string[]; ratio: string; resolution?: string }
): Promise<string> {
  const access = await getAccessToken(credId);
  const r = await http.post(
    `${API_BASE}/workflows/seedream/submit`,
    {
      params: {
        prompt: opts.prompt,
        model: SEEDREAM_MODEL,
        count: 1,
        resolution: opts.resolution ?? '4K',
        aspect_ratio: opts.ratio,
        image: opts.imageUrls,
        options: {
          drive: {
            name: `seedream-4k-${Date.now()}.jpeg`,
            attributes: { model: 'seedream-4.7', appId: 'com.picsart.ai-playground', appType: 'miniapp' },
            folder: { path: 'AI Playground' },
          },
        },
      },
    },
    { headers: commonHeaders({ authorization: `Bearer ${access}` }), validateStatus: () => true }
  );
  if (r.status < 200 || r.status >= 300)
    throw new Error(`PICSART_SUBMIT_FAILED: ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
  const id = r.data?.response?.id;
  if (!id) throw new Error('PICSART_NO_JOB_ID');
  return id;
}

export async function generateSeedream(input: {
  userId: number;
  prompt: string;
  images: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  ratio: string;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p100', async (credId) => {
    const imageUrls: string[] = [];
    for (const img of (input.images ?? []).slice(0, 2)) {
      input.onStatus?.('upload');
      const url = await uploadFile(credId, img.buffer, img.name || 'reference.jpg', img.mime || 'image/jpeg');
      imageUrls.push(url);
    }
    input.onStatus?.('submit');
    const id = await submitSeedream(credId, {
      prompt: input.prompt,
      imageUrls,
      ratio: input.ratio,
    });
    input.onStatus?.('poll');
    return pollPicsartImageResult(credId, 'seedream', id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

async function submitGptImage(
  credId: number,
  opts: { prompt: string; imageUrls: string[]; size?: string; quality?: string }
): Promise<string> {
  const access = await getAccessToken(credId);
  const r = await http.post(
    `${API_BASE}/workflows/openai-image-editing/submit`,
    {
      params: {
        prompt: opts.prompt,
        model: GPT_IMAGE_MODEL,
        images: opts.imageUrls,
        n: 1,
        size: opts.size ?? 'auto',
        quality: opts.quality ?? 'high',
        output_format: 'png',
        options: {
          drive: {
            name: `gpt-image-2-${Date.now()}.png`,
            attributes: { model: 'gpt-image-2', appId: 'com.picsart.ai-playground', appType: 'miniapp' },
            folder: { path: 'AI Playground' },
          },
        },
      },
    },
    { headers: commonHeaders({ authorization: `Bearer ${access}` }), validateStatus: () => true }
  );
  if (r.status < 200 || r.status >= 300)
    throw new Error(`PICSART_SUBMIT_FAILED: ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
  const id = r.data?.response?.id;
  if (!id) throw new Error('PICSART_NO_JOB_ID');
  return id;
}

export async function generateGptImage(input: {
  userId: number;
  prompt: string;
  images: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  ratio: string; // used for display only; GPT Image uses size='auto'
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  return runWithAccount(input.userId, 'p100', async (credId) => {
    const imageUrls: string[] = [];
    for (const img of (input.images ?? []).slice(0, 2)) {
      input.onStatus?.('upload');
      const url = await uploadFile(credId, img.buffer, img.name || 'reference.jpg', img.mime || 'image/jpeg');
      imageUrls.push(url);
    }
    input.onStatus?.('submit');
    const id = await submitGptImage(credId, {
      prompt: input.prompt,
      imageUrls,
    });
    input.onStatus?.('poll');
    return pollPicsartImageResult(credId, 'openai-image-editing', id, {
      onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
    });
  });
}

export async function generateHarModel(input: {
  userId: number;
  model: HarModelKey;
  prompt: string;
  ratio: HarAspectRatio;
  image?: { buffer: Buffer; name: string; mime: string };
  images?: Array<{ buffer: Buffer; name: string; mime: string }>;
  video?: { buffer: Buffer; name: string; mime: string };
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
}): Promise<{ url: string; credits?: number }> {
  const cfg = HAR_MODELS[input.model];
  const images = input.images ?? (input.image ? [input.image] : []);
  if (!cfg || (input.images && input.image) || cfg.needsImage !== Boolean(images.length)
    || cfg.needsVideo !== Boolean(input.video) || images.length > (cfg.video ? 1 : 2)) {
    throw new Error('PICSART_INVALID_HAR_MEDIA');
  }
  return runWithAccount(input.userId, null, async credId => {
    input.onStatus?.('upload');
    const imageUrls: string[] = [];
    for (const image of images) {
      imageUrls.push(await uploadFile(credId, image.buffer, image.name, image.mime, { gateway: true }));
    }
    const videoUrl = input.video
      ? await uploadFile(credId, input.video.buffer, input.video.name, input.video.mime, { gateway: true }) : undefined;
    const params = buildHarModelParams({ model: input.model, prompt: input.prompt, ratio: input.ratio, imageUrls, videoUrl });
    const path = harWorkflow(input.model);
    const access = await getAccessToken(credId);
    input.onStatus?.('submit');
    const r = await http.post(`${API_BASE}${path}/submit`, { params }, {
      headers: commonHeaders({
        'content-type': 'application/json', authorization: `Bearer ${access}`,
        'x-app-authorization': X_APP_AUTHORIZATION,
        'x-sub-package-id': 'subscription_pro',
      }),
      validateStatus: () => true,
    });
    if (!ok2xx(r.status)) throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 200)}`);
    const id = r.data?.response?.id;
    if (!id) throw new Error('PICSART_NO_JOB_ID');
    input.onStatus?.('poll');
    // After acceptance, wrap ALL errors so account failover cannot replay the job.
    try {
      const diag = new PollDiag();
      for (let i = 0; i < 240; i++) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        const token = await getAccessToken(credId);
        let poll;
        try {
          poll = await http.get(`${API_BASE}${path}/${id}/result`, {
            headers: commonHeaders({
              authorization: `Bearer ${token}`,
              'x-app-authorization': X_APP_AUTHORIZATION,
              'x-sub-package-id': 'subscription_pro',
            }), validateStatus: () => true,
          });
        } catch (error: any) {
          if (/ETIMEDOUT|ECONNRESET|ECONNABORTED|EPIPE/.test(error?.code || '')) continue;
          throw error;
        }
        if (!diag.note(poll)) continue;
        const response = poll.data?.response;
        const status = String(response?.status ?? '').toUpperCase();
        if (status === 'COMPLETED') {
          const url = harResultUrl(response.result, cfg.video);
          if (!url) throw new Error('PICSART_NO_RESULT_URL');
          return { url, credits: response.usage?.credits };
        }
        if (['FAILED', 'ERROR', 'CANCELLED'].includes(status)) {
          throw new Error('PICSART_GEN_FAILED', { cause: {
            error: response?.error, message: response?.message,
            reason: response?.reason, error_message: response?.error_message,
          } });
        }
      }
      throw diag.timeoutError();
    } catch (error) {
      if (isPicsartPostSubmitAuthFailure(error)) {
        await q(`UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`, [credId]).catch(() => {});
      }
      // Do not include original auth/credit sentinels that runWithAccount matches.
      console.error(`[picsart:har] accepted job ${id} failed during poll: ${String(error)}`);
      throw new Error(`PICSART_ACCEPTED_JOB_FAILED job=${id}`, { cause: error });
    }
  });
}

export type GptImage25Model = 'gpt-image-2.5-sunburst' | 'gpt-image-2.5-flare';
export type GptImage25Ratio = '1:1' | '9:16' | '16:9';
export const GPT_IMAGE_25_MAX_REFS = 10;

export function buildGptImage25Params(input: {
  model: GptImage25Model;
  prompt: string;
  imageUrls: string[];
  ratio: GptImage25Ratio;
  outputName?: string;
}): Record<string, unknown> {
  if (input.imageUrls.length > GPT_IMAGE_25_MAX_REFS) throw new Error('PICSART_TOO_MANY_REFERENCE_IMAGES');
  const size = input.ratio === '9:16' ? '1024x1824'
    : input.ratio === '16:9' ? '1824x1024' : '1024x1024';
  return {
    prompt: input.prompt,
    model: input.model,
    ...(input.imageUrls.length ? { images: input.imageUrls } : {}),
    n: 1,
    size,
    quality: 'high',
    background: 'opaque',
    output_format: 'png',
    options: {
      inputs_transformation: { downscale_oversized_images: true },
      drive: {
        name: input.outputName ?? `${input.model}-${Date.now()}.png`,
        attributes: {
          model: input.model,
          aiSDKPayload: JSON.stringify({
            prompt: input.prompt,
            aspectRatio: input.ratio,
            quality: 'high',
            background: 'opaque',
            outputFormat: 'png',
            count: 1,
            ...(input.imageUrls.length ? { imageUrls: input.imageUrls } : {}),
          }),
          appId: 'com.picsart.ai-playground',
          appType: 'miniapp',
        },
        folder: { path: 'AI Playground' },
      },
    },
  };
}

export async function generateGptImage25(input: {
  userId: number;
  model: GptImage25Model;
  prompt: string;
  images: Array<{ buffer: Buffer; name?: string; mime?: string }>;
  ratio: GptImage25Ratio;
  onStatus?: (stage: 'upload' | 'submit' | 'poll') => void;
  onPoll?: (elapsedSec: number) => void;
}): Promise<{ url: string; credits?: number }> {
  if (input.images.length > GPT_IMAGE_25_MAX_REFS) throw new Error('PICSART_TOO_MANY_REFERENCE_IMAGES');
  return runWithAccount(input.userId, null, async (credId) => {
    const imageUrls: string[] = [];
    for (const [index, img] of input.images.entries()) {
      input.onStatus?.('upload');
      imageUrls.push(await uploadFile(credId, img.buffer, img.name || `reference-${index + 1}.jpg`, img.mime || 'image/jpeg', { gateway: true }));
    }
    input.onStatus?.('submit');
    const access = await getAccessToken(credId);
    const workflow = imageUrls.length ? 'openai-image-editing' : 'openai-images-generate';
    const r = await http.post(
      `${API_BASE}/gw-v2/workflows/${workflow}/submit`,
      { params: buildGptImage25Params({ model: input.model, prompt: input.prompt, imageUrls, ratio: input.ratio }) },
      {
        headers: commonHeaders({
          'content-type': 'application/json',
          authorization: `Bearer ${access}`,
          'x-app-authorization': X_APP_AUTHORIZATION,
          'x-sub-package-id': 'subscription_pro_monthly',
        }),
        validateStatus: () => true,
      }
    );
    const id = r.data?.response?.id;
    if (!ok2xx(r.status) || !id) {
      throw new Error(`PICSART_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(r.data).slice(0, 300)}`);
    }
    input.onStatus?.('poll');
    try {
      // The captured image-editing jobs were polled through images-generate, not image-editing.
      return await pollPicsartImageResult(credId, 'openai-images-generate', id, {
        gateway: true,
        onTick: (ms) => input.onPoll?.(Math.round(ms / 1000)),
      });
    } catch (e) {
      if (isPicsartPostSubmitAuthFailure(e)) {
        await q(`UPDATE picsart_credentials SET status = 'dead', dead_at = NOW(), updated_at = NOW() WHERE id = $1`, [credId]);
        notifyOwner(`⚠️ Akun Picsart #${credId} ditolak saat polling GPT Image 2.5. Job ${id} tidak diulang agar tidak membuat generate ganda.`);
        throw new Error(`PICSART_POST_SUBMIT_AUTH_LOST job=${id}`);
      }
      throw e;
    }
  });
}

