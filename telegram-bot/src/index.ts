import { ONEOVER_WAN3_PROMPT_LIMIT, validateOneOverWan3Prompt } from './oneover-wan3';
import { OneOverWan3KeyPool } from './oneover-wan3-key-pool';
import { registerOneOverWan3Admin } from './oneover-wan3-admin';
import {
  generateOneOverSeedance25FromPool,
  OneOverSeedance25Error,
  type OneOverSeedance25Input,
} from './oneover-seedance25';
import { executeOneOverSeedance25Order } from './oneover-seedance25-order';
import { OneOverSeedance25Orders } from './oneover-seedance25-orders';
import { VivareelKeyPool } from './vivareel-key-pool';
import { registerVivareelAdmin } from './vivareel-admin';
import { generationErrorMessage } from './generation-errors';
import { SEEDANCE12, executeSeedance12Order, seedance12Request, validateSeedance12Output } from './seedance12';
import { createSeedance12Bot, type Seedance12Mode, type Seedance12Draft } from './seedance12-bot';
import { normalizeSeedance12Reference } from './seedance12-media';
import { FLORA_SEEDANCE2_MAX_IMAGES, validateFloraSeedance2Mentions } from './flora-seedance2-references';
import { SEEDANCE_IMAGE_LABEL_HELP, seedanceImageLabels, validateSeedanceImageMentions } from './seedance-reference-labels';
import { createSeedanceAudioHandler, supportsSeedance2Audio, SEEDANCE2_AUDIO_HELP,
  loadSeedanceReferenceAudios, seedanceAudioMime, type SeedanceAudioDraft } from './seedance-reference-audio';
import { Telegraf, Markup } from 'telegraf';
import axios from 'axios';
import { retiredSeedanceVideoEditGuard } from './retired-seedance-video-edit';
import { isRetiredVideoCallback, retiredVideoModelsGuard } from './retired-video-models';
import { retiredFloraImagesGuard } from './retired-flora-images';
import { BUDGET_VIDEO_MODELS, BudgetVideoApi, isBudgetVideoModel } from './budget-video-api';
import { createBudgetVideoBot, executeBudgetVideoOrder, MAX_TELEGRAM_VIDEO_REFERENCE_BYTES, type BudgetVideoMode, type BudgetVideoDraft } from './budget-video-bot';
import { buildVideoMenuScreen } from './video-menu';
import FormData from 'form-data';
import { Client, Pool } from 'pg';
import { HttpsProxyAgent } from 'https-proxy-agent';
import sharp from 'sharp';
import { createGenjutsuFlow, GENJUTSU_PRICES, type GenjutsuDraft, type GenjutsuFile } from './genjutsu';
import { restoreGenjutsuAudio } from './genjutsu-audio';
import express from 'express';
import { promises as fsp, createReadStream } from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import * as picsart from './picsart';
import {
  generateApiFinderSeedance26Flash,
  API_FINDER_SEEDANCE26_FLASH_RATIOS,
  type ApiFinderSeedance26FlashRatio,
  API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS,
} from './api-finder-seedance26-flash';
import {
  FLORA_KLING45_MAX_PROMPT_CHARS,
  FLORA_KLING45_RATIOS,
  type FloraKling45Ratio,
  generateFloraKling45,
} from './flora-kling45';
import { ApiFinderKeyPool, withApiFinderCredential } from './api-finder-key-pool';
import { registerApiFinderAdmin } from './api-finder-admin';
import { VeniceSeedance25, VENICE_SEEDANCE25_PRICE, validateVenicePrompt, type VeniceJob } from './venice-seedance25';
import { prepareVeniceReference, type VeniceMediaKind } from './venice-seedance25-media';
import { executeVeniceSeedance25 } from './venice-seedance25-order';
import { VeniceKeyPool } from './venice-key-pool';
import { registerVeniceAdmin } from './venice-admin';
import { NewtakeAccountPool } from './newtake-account-pool';
import { registerNewtakeAdmin } from './newtake-admin';
import { PicsartTokenStore } from './picsart-token-store';
import { registerPicsartTokenAdmin } from './picsart-token-admin';
import { NewtakeMcpStore } from './newtake-mcp-store';
import { NewtakeMcpOAuth } from './newtake-mcp-oauth';
import { registerNewtakeMcpAdmin } from './newtake-mcp-admin';
import { registerNewtakeMcpRoutes } from './newtake-mcp-routes';
import { registerNewtakePoolImportRoute } from './newtake-pool-import-route';
import { VGENV_PRICE, VGENV_LABEL } from './vgenv';
import { createVgenvBot, type VgenvMode, type VgenvDraft } from './vgenv-bot';
import { inspectVgenv } from './vgenv-media';
import { VgenvStore } from './vgenv-store';
import { VgenvKeyPool } from './vgenv-key-pool';
import { PooledVgenvClient } from './vgenv-pooled';
import { registerVgenvAdmin } from './vgenv-admin';
import { executeVgenvOrder } from './vgenv-order';
import { VgenvRecovery } from './vgenv-recovery';
import {
  NEWTAKE_LABEL, NEWTAKE_PRICE, newtakeModel,
  validateNewtakeVideo, type NewtakeVideoInput,
} from './newtake-video';
import { createNewtakeVideoBot, type NewtakeVideoMode, type NewtakeVideoDraft } from './newtake-video-bot';
import { NewtakeVideoStore } from './newtake-video-store';
import { NewtakeVideoApi } from './newtake-video-api';
import { NewtakeVideoWorker } from './newtake-video-worker';
import { prepareNewtakeDelivery } from './newtake-video-media';
import { OctopusxStore } from './octopusx-store';
import { OctopusxWorker } from './octopusx-worker';
import { registerOctopusxAdmin } from './octopusx-admin';
import { octopusxMenuModel, octopusxResultUrl } from './octopusx';
import * as klikqris from './klikqris';
import { activateOctoberPromo, octoberPromoStatus, octoberPromoPrice, octoberPromoText, type OctoberPromoStatus } from './october-topup-promo';
import {
  activateSeedance25P2WeekendPromo, seedance25P2WeekendPromoStatus,
  seedance25P2WeekendPromoPrice, seedance25P2WeekendPromoText,
  type Seedance25P2WeekendPromoStatus,
} from './seedance25-weekend-promo';
import * as oneover from './oneover';
import {
  FLORA_480_VIDEO_MODELS,
  buildFlora480VideoParams,
  resolveFlora480VideoModelContract,
  validateFloraWan3Prompt,
  type Flora480AspectRatio,
  type Flora480VideoModelKey,
} from './flora-video-models';
import { FreebeatBridgeQueue, type BridgeAgent, type BridgeJob } from './freebeat-bridge';
import { KLING_P4, klingP4VideoError, isFloraWorkspaceSetupError } from './kling-p4-flora';
import { KLING_V3_STANDARD, klingV3StandardVideoError } from './kling-v3-standard-flora';
import { ALRIZ_KLING_P5, generateKlingAlrizFromPool } from './alriz-motion';
import {
  SEEDANCE25_RATIOS, SEEDANCE25_MAX_IMAGES, SEEDANCE25_MAX_VIDEOS, SEEDANCE25_MAX_AUDIOS,
  ONEOVER_SEEDANCE25_MAX_IMAGES,
  SEEDANCE25_MAX_MEDIA_BYTES, SEEDANCE25_MAX_TOTAL_BYTES, SEEDANCE25_MAX_REFERENCE_SECONDS, validateSeedance25Request, seedance25ReferenceName,
  type Seedance25Settings, type Seedance25Media, type Seedance25ResolvedMedia,
} from './seedance25-picsart';
import {
  inspectFloraSeedance25Video, inspectSeedance25Media, inspectPosbotSeedance25Video,
} from './seedance25-media';
import { SEEDANCE25_P2 } from './seedance25-edan';
import { MageSeedance25, mageP2Prompt } from './mage-seedance25';
import { MageP2Orders } from './mage-p2-orders';
import { MageP2Runner } from './mage-p2-runner';
import { MageImageApi, mageImageModel, type MageImageProduct } from './mage-image';
import { MageImageOrders } from './mage-image-orders';
import { MageImageRunner } from './mage-image-runner';
import { SML_P4, SmlSeedance25 } from './sml-seedance25';
import { SmlP4Orders } from './sml-p4-orders';
import { SmlP4Runner } from './sml-p4-runner';
import { SmlKeyPool } from './sml-key-pool';
import { registerSmlAdmin } from './sml-admin';
import { SeaviKeyPool } from './seavi-key-pool';
import { registerSeaviAdmin } from './seavi-admin';
import { KLINGGIARE_MC, KLINGGIARE_MODELS, KlinggiareKeyPool, KlinggiareStore, KlinggiareWorker,
  klinggiareOrderId, registerKlinggiareAdmin, type KlinggiareInput, type KlinggiareModel } from './klinggiare';
import { createSmlP4Bot, type SmlP4Mode, type SmlP4Draft } from './sml-p4-bot';
import { MageDiagnosticError, mageP2Diagnostic } from './mage-p2-diagnostic';
import { MageKeyPool } from './mage-key-pool';
import { registerMageAdmin } from './mage-admin';
import { consumeOctopusxImports, ensureOctopusxImportSchema } from './octopusx-key-import';
import { KLING4_REFERENCE_VIDEO_MAX_BYTES } from './kling4-reference-video';
import { createSeedance25P2Bot, type P2Draft, type P2Job, type P2Mode } from './seedance25-edan-bot';
import {
  createPosbotSeedance25Bot,
  type PosbotSeedance25BotMode,
  type PosbotSeedance25Draft,
  type PosbotSeedance25Job,
} from './posbot-seedance25-bot';
import {
  createSeedance25Edan480Bot,
  type Seedance25Edan480Mode,
  type Seedance25Edan480Draft,
  type Seedance25Edan480Job,
} from './seedance25-edan-480-bot';
import { SEEDANCE25_EDAN_480, generateSeedance25Edan480 } from './seedance25-edan-480';
import {
  createHappyWan45Bot,
  type HappyWan45Mode,
  type HappyWan45Draft,
  type HappyWan45Job,
} from './happywan-edan-45-bot';
import { HAPPYWAN_ALRIZ, generateHappyWanAlriz } from './happywan-edan-45';
import {
  createMageHappyWanBot,
  type MageHappyWanMode,
  type MageHappyWanDraft,
  type MageHappyWanJob,
} from './mage-happywan-bot';
import { generateFloraHappyWan45 } from './flora-happywan45';
import {
  createFloraHappyWan45Bot,
  type FloraHappyWan45BotMode,
  type FloraHappyWan45Draft,
  type FloraHappyWan45Job,
} from './flora-happywan45-bot';
import {
  createMagePixverse7Bot,
  type MagePixverse7Mode,
  type MagePixverse7Draft,
} from './mage-pixverse7-bot';
import { MagePixverse7Client, MAGE_PIXVERSE7_PRICE } from './mage-pixverse7';
import { MagePixverse7Orders } from './mage-pixverse7-orders';
import { MagePixverse7Runner } from './mage-pixverse7-runner';
import {
  createMageSeedance26FlashBot,
  type MageSeedance26FlashMode,
  type MageSeedance26FlashDraft,
} from './mage-seedance26-flash-bot';
import { MageSeedance26FlashClient, MAGE_SEEDANCE26_FLASH_PRICE } from './mage-seedance26-flash';
import { MageSeedance26FlashOrders } from './mage-seedance26-flash-orders';
import { MageSeedance26FlashRunner } from './mage-seedance26-flash-runner';
import {
  generatePosbotSeedance25,
  POSBOT_SEEDANCE25_PRICE,
  POSBOT_SEEDANCE25_MAX_MEDIA_BYTES,
} from './posbot-seedance25';
import {
  SEEDANCE25_MAX_TXT_BYTES, validateSeedance25Prompt,
  validateSeedance25TxtDocument, decodeSeedance25Txt,
} from './seedance25-prompt';
import { AlrizKeyPool } from './alriz-key-pool';
import { registerAlrizAdmin } from './alriz-admin';
import { XCLIP_MOTION, xclipMotionVideoError, prepareXclipMotionReference } from './xclip-motion-media';
import { generateXclipMotionFlora } from './xclip-motion-flora';
import { HAR_MODELS, type HarModelKey, type HarAspectRatio } from './picsart-har-models';
import {
  CHINA_VIDEO_MODELS, ChinaVideoClient, chinaVideoRequest, inspectChinaVideo, isChinaVideoModel, isChinaKeyRejection,
  type ChinaVideoModelKey, type ChinaVideoRatio,
} from './chinaapi-video';
import { ChinaApiKeyPool, type ChinaKeyLease } from './chinaapi-key-pool';
import { registerChinaApiAdmin } from './chinaapi-admin';
import { generateRenderful1080 } from './renderful-auto-upscale';
import { inspectFloraUpscaleVideo, normalizeFlora1080 } from './flora-upscale-media';
import { retryTelegramFileRead, redactTelegramToken } from './telegram-file-retry';
import { isTelegramRateLimitError, telegramRetryAfterSeconds, retryTelegramRateLimit } from './telegram-rate-limit';
import { KLING4_DURATIONS, type Kling4Duration } from './picsart-kling4';
import {
  KLING4_PRO_MAX_TXT_BYTES, KLING4_PRO_PROMPT_HELP, validateKling4ProPrompt,
  validateKling4ProTxtDocument, decodeKling4ProTxt,
} from './kling4-pro-prompt';
import { generateKlingV3Pro, KLING_V3_PRO } from './kling-v3-pro-edan';
import { generateKlingMotionEdan, KLING_MOTION_EDAN, type KlingMotionEdanModel } from './kling-motion-edan';
import { PgDramaStore } from './microdrama-store';
import { registerMicrodrama } from './microdrama-bot';
import { DeapiKeyPool } from './deapi-key-pool';
import { registerDeapiAdmin } from './deapi-admin';
import { PooledDeapiRenderer } from './deapi-pooled-renderer';
import { DeapiEpisodeApi } from './episode-api';
import { registerEpisode } from './episode-bot';
import { generateBananaSnapgen } from './banana-snapgen';
import {
  filterModelRows, isModelControlKey, MODEL_CONTROL_ITEMS, ModelAvailabilityStore, modelControlKeyForCallback,
} from './model-availability';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const RENDERFUL_API_KEY = process.env.RENDERFUL_API_KEY;
const RENDERFUL_BASE = 'https://api.renderful.ai/api/v1';
const DATABASE_URL = process.env.RAILWAY_DATABASE_URL;
const POSBOT_API_KEY = process.env.POSBOT_API_KEY?.trim();
const AIVIDEOAPI_BASE = 'https://api.aivideoapi.ai/v1';
const FREEPIK_API_KEY = process.env.FREEPIK_API_KEY;
const FREEPIK_BASE = 'https://api.freepik.com/v1';
const LEONARDO_BASE = 'https://cloud.leonardo.ai/api/rest/v1';
const SNAPGEN_API_KEY = process.env.SNAPGEN_API_KEY;
const SNAPGEN_BASE = 'https://api.snapgen.ai/uapi/v1';
const AUTOAPP_BASE = 'https://autoapp.biz.id/v1';
const BRIDGE_PUBLIC_URL = (process.env.BRIDGE_PUBLIC_URL
  || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '')
).replace(/\/+$/, '');

if (!BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN is required');
if (!DATABASE_URL) throw new Error('RAILWAY_DATABASE_URL is required');
if (!RENDERFUL_API_KEY) console.warn('⚠️ RENDERFUL_API_KEY tidak diset — backend Renderful nonaktif (Kling MC P1 memakai Picsart).');
if (!SNAPGEN_API_KEY) console.warn('⚠️ SNAPGEN_API_KEY tidak diset — backend SnapGen nonaktif (Veo 3.1 Fast/Lite dan Banana Pro/2/Lite).');

// Decodo rotating proxy — set DECODO_PROXY_URL=http://user:pass@gate.decodo.com:port
const DECODO_PROXY_URL = process.env.DECODO_PROXY_URL;
if (DECODO_PROXY_URL) {
  // Decodo does SSL interception — disable Node TLS verification globally for this process.
  // Safe: Railway is a controlled environment and we only call known trusted APIs.
  process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = '0';
  console.log(`🌐 Decodo rotating proxy aktif untuk Renderful: ${DECODO_PROXY_URL.replace(/:([^@]+)@/, ':****@')}`);
  console.log(`⚠️  NODE_TLS_REJECT_UNAUTHORIZED=0 (SSL verification disabled for proxy compatibility)`);
} else {
  console.log(`ℹ️ DECODO_PROXY_URL tidak diset — Renderful calls pakai IP Railway langsung`);
}

const renderfulHttpsAgent = DECODO_PROXY_URL
  ? new HttpsProxyAgent(DECODO_PROXY_URL, { rejectUnauthorized: false })
  : undefined;

const renderfulHttp = axios.create({
  // Longer timeout when proxy is active — base64 payloads take more time through proxy tunnel
  timeout: DECODO_PROXY_URL ? 120_000 : 30_000,
  ...(renderfulHttpsAgent ? { httpsAgent: renderfulHttpsAgent } : {}),
});

// ByteDance Upscaler must call the official API directly. Do not inherit the
// legacy Decodo proxy used by other Renderful routes.
const bytedanceUpscalerHttp = axios.create({
  timeout: 180_000,
  proxy: false,
});

// Freepik HTTP client — untuk Kling Motion Control (pakai proxy Decodo jika aktif)
const freepikHttpsAgent = DECODO_PROXY_URL
  ? new HttpsProxyAgent(DECODO_PROXY_URL, { rejectUnauthorized: false })
  : undefined;

const freepikHttp = axios.create({
  timeout: 120_000,
  ...(freepikHttpsAgent ? { httpsAgent: freepikHttpsAgent } : {}),
});

// Leonardo AI HTTP client — untuk model Leonardo, termasuk Kling 2.6 Pro legacy
const leonardoHttp = axios.create({ timeout: 120_000 });

// Flora AI HTTP client — shared generation services
const FLORA_BASE = 'https://app.flora.ai/api/v1';
const floraHttp = axios.create({ timeout: 180_000 });

// Direct HTTP client for Telegram downloads — tidak pakai proxy
const telegramHttp = axios.create({ timeout: 60_000 });

// Direct, no-proxy HTTP client for Edanbot models; each product has its own request contract.
const edanbotHttp = axios.create({ timeout: 120_000, proxy: false });
const EDANBOT_JOB_TIMEOUT_MS = 20 * 60 * 1000;


// ─── Database ─────────────────────────────────────────────────────────────────

const db = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  // Railway/managed Postgres silently drops idle TCP connections. keepAlive
  // keeps the socket warm so a long generation (poll loop hits the DB every 5s
  // for up to ~15 min) doesn't get "Connection terminated unexpectedly".
  keepAlive: true,
  keepAliveInitialDelayMillis: 10_000,
  // During an upstream network disruption a connect can hang for a long time.
  // Cap it so a bad attempt fails fast (as ETIMEDOUT) and the q() retry wrapper
  // can try again quickly, instead of one poll cycle stalling for minutes.
  connectionTimeoutMillis: 10_000,
});
const freebeatBridge = new FreebeatBridgeQueue(db);
const chinaKeyPool = new ChinaApiKeyPool(db);
const alrizKeyPool = new AlrizKeyPool({ query: dbq });
const vivareelKeyPool = new VivareelKeyPool({ query: dbq });
const deapiKeyPool = new DeapiKeyPool({ query: dbq });
const veniceKeyPool = new VeniceKeyPool({ query: dbq });
const newtakeAccountPool = new NewtakeAccountPool(db, process.env.SESSION_SECRET);
// Fail closed without the encryption secret, but leave unrelated bot models available.
let newtakeVideoStore: NewtakeVideoStore | undefined;
try { newtakeVideoStore = new NewtakeVideoStore(db, process.env.SESSION_SECRET); } catch {}
let newtakeVideoReady = false;
const newtakeLocalJobs = new Set<string>();
// DB-backed API key pool; encryption reuses Railway's existing SESSION_SECRET.
const octopusxStore = new OctopusxStore(db, process.env.SESSION_SECRET);
let octopusxReady = false;
const octopusxLocalJobs = new Set<string>();
// OAuth code/refresh exchanges use the raw pool, not the auto-retry DB wrapper.
const newtakeMcpStore = new NewtakeMcpStore(db, process.env.SESSION_SECRET);
const newtakeMcpOAuth = new NewtakeMcpOAuth(newtakeMcpStore, publicBaseUrl, async owner => {
  const result = await db.query('SELECT is_admin FROM users WHERE telegram_id=$1', [owner]);
  return result.rows[0]?.is_admin === true;
});
const vgenvJobs = new VgenvStore({ query: dbq });
// Lease mutations must not be automatically replayed after an ambiguous DB response.
const vgenvKeyPool = new VgenvKeyPool(db, process.env.SESSION_SECRET);
let vgenvPoolReady = false;
const vgenvLocalJobs = new Set<string>();
// CRITICAL: a pooled client can error while idle (server closed the socket).
// The pg Pool emits 'error' for that; with NO listener Node treats it as an
// unhandled 'error' event and CRASHES the process — which wipes every
// in-memory login ("login mulu"). This listener downgrades it to a warning;
// the pool discards the bad client and hands out a fresh one on the next query.
db.on('error', (err: any) => {
  console.warn('⚠️ PG pool idle-client error (bot masih jalan):', err?.message ?? err);
});
console.log('✅ Database pool initialized');

// Retry wrapper untuk db.query — sama dengan q() di picsart.ts.
// Railway Postgres kadang drop koneksi idle (ECONNRESET / ETIMEDOUT).
// Tanpa retry, tiap blip langsung error ke user. Dengan ini bot transparently
// recover dalam beberapa detik tanpa user tahu ada gangguan.
const DB_TRANSIENT =
  /Connection terminated|stream has been aborted|connection is closed|ECONNRESET|ETIMEDOUT|EPIPE|terminating connection|server closed the connection|Client has encountered a connection error|timeout exceeded when trying to connect/i;
const DBQ_MAX_RETRIES = 8;

async function dbq<R extends import('pg').QueryResultRow = any>(
  sql: string,
  params?: unknown[]
): Promise<import('pg').QueryResult<R>> {
  for (let attempt = 0; attempt < DBQ_MAX_RETRIES; attempt++) {
    try {
      return await db.query<R>(sql, params as any);
    } catch (e: any) {
      if (attempt < DBQ_MAX_RETRIES - 1 && DB_TRANSIENT.test(e?.message ?? '')) {
        const backoff = (attempt + 1) * 500;
        console.warn(`[db] connection blip (attempt ${attempt + 1}/${DBQ_MAX_RETRIES}), retry in ${backoff}ms: ${e?.message ?? e}`);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }
      throw e;
    }
  }
  throw new Error('[db] unreachable');
}

const modelAvailability = new ModelAvailabilityStore(dbq);

async function checkActiveSubscription(userId: number): Promise<boolean> {
  const res = await db.query(
    `SELECT id FROM subscriptions 
     WHERE user_id = $1 AND status = 'active' AND expired_at > NOW()
     LIMIT 1`,
    [userId]
  );
  return res.rows.length > 0;
}

// ─── Saldo (pay-per-generate) ─────────────────────────────────────────────────

// Harga per generate dalam Rupiah (integer). Sumber kebenaran tunggal — semua
// handler generate baca dari sini, jangan hardcode angka di tempat lain.
const MODEL_PRICES = {
  sora: 2500,
  gemini_omni: 2500,
  gemini_omni_12: 3500,
  gemini_omni_12_4k: 4000,
  gemini_omni_11_flora: 3000,
  flora_minimax_h3_480: 10000,
  flora_wan_v3_480: 15000,
  flora_seedance_2_480: 15000,
  flora_seedance_2_5_480_per_second: 1500,
  chat: 100,           // Chat AI per pesan
  kling_mc: 3500,      // Kling MC3.0 PRO (Picsart Motion Control)
  kling_p3: 4000,      // Kling MC V3.0 PRO P3 (Edanbot primary model)
  kling_mc_std: 3000,  // Kling MC V3 STD (Edanbot)
  kling_p2: 4000,      // Kling MC V3 PRO P2 (Edanbot primary model)
  seedance25_p2: 20000, // Seedance 2.5 P2, 30 seconds, mandatory 1080p finishing.
  seedance25_flash_p2_15: 5000, // Seedance 2.5 Flash P2, 15 seconds, mandatory 1080p finishing.
  seedance25_flash_p2_30: 9000, // Seedance 2.5 Flash P2, 30 seconds, mandatory 1080p finishing.
  seedance25_p4: SML_P4.price,
  seedance25_12: SEEDANCE12.price, // Separate Picsart 12s package, native 480p, no upscale.
  seedance25_p3_i2v: 8500, // Seedance 2.5 P3 uses the native 720p Mage Flash route.
  seedance26_flash: 15000, // Seedance 2.6, 30 seconds, native 720p.
  kling45_flora: 16000, // Kling 4.5, fixed per-video, 45 seconds, native 480p.
  seedance25_edan_480: 10000, // Separate P3 30s/480p source with mandatory Renderful 1080p delivery.
  posbot_seedance25: POSBOT_SEEDANCE25_PRICE, // Seedance 2.5 P3 R2V, 30 seconds.
  kling_p4: 4000,      // Kling MC V3 Pro P4 (Alriz MC)
  kling_v3_standard: 4000, // Kling MC V3 Pro P5 (Alriz native)
  heygen: 2500,
  xclip_motion: 3500,
  banana21: 600,
  mage_banana3_8k: 500,
  mage_seedream55_4k: 500,
  runway: 1500,        // Runway Gen-4.5 (image-to-video)
  veo_fast: 1500,      // Veo 3.1 Fast Full HD (SnapGen)
  veo_lite: 1500,      // Veo 3.1 Lite Full HD (SnapGen, with audio)
  picsart_veo31_4k: 2500, // Veo 3.1 Lite native 720p
  picsart_minimax_h3: 4000, // MiniMax H3 Max, 15s image-to-video / start-end frame
  vgenv_h3: VGENV_PRICE, // Separate Base/Fast Long Videos, 30s, native 768p.
  nb_pro: 500,         // Nano Banana Pro package (SnapGen, shared Banana 2 backend)
  nb_2: 500,           // Nano Banana 2 package (SnapGen, shared Banana 2 backend)
  nb_2lite: 500,       // Nano Banana 2 Lite package (SnapGen, shared Banana 2 backend)
  seedream: 500,       // Seedream 2.7 4K (Picsart, image-to-image)
  gpt_image: 500,      // GPT Image 2 (Picsart openai-image-editing)
  gpt_image_25: 600,   // GPT Image 2.5 Sunburst / Flare
  flora_image: 500,    // Semua model image generation service
  lipsync: 3000,       // Semua model lipsync
  audio: 3000,         // Semua model audio generation/transcription
  bytedance_upscale: 500, // ByteDance Upscaler 1K (Renderful AI)
  picsart_i2v: 3000,   // New I2V models captured from AI Playground HAR
  picsart_pixverse_v7_fusion: 3500, // PixVerse V7 Fusion, fixed 25s/480p package.
  picsart_happywan: 5000, // HappyWAN 25s, 480p; supports T2V or up to 10 image references.
  happywan_45s: 3500, // Alriz HappyWAN, 43s/480p; supports T2V or one I2V image.
  mage_happywan_45s: 12000, // HappyWAN 45s P2 (Newtake), native 480p; supports T2V or up to 10 image references.
  flora_happywan45: 15000, // Flora HappyWan, 45s/480p; supports T2V or up to 10 I2V images.
  mage_pixverse7: MAGE_PIXVERSE7_PRICE, // Mage PixVerse 7.0, fixed 60s/480p package.
  mage_seedance26_flash: MAGE_SEEDANCE26_FLASH_PRICE, // Seedance 2.6 Flash, fixed 30s/720p; T2V or up to 10 images.
  picsart_creatify_boreal: 2500, // Creatify Boreal 20s, native 1080p
  picsart_ltx_pro: 2500, // LTX 2.5 Pro 10s, native 1080p
  picsart_ltx_fast: 3000, // LTX 2.5 Fast 20s, native 1080p
  picsart_kling_omni: 3500, // Kling Omni 12s, native 720p
  picsart_kling4: 15000, // Kling 4 Pro/start-end 30s; non-Pro Flash offers only 10/15s
  picsart_kling4_10: 5000,
  picsart_kling4_15: 7000,
  picsart_kling45: 5000, // Kling 4.5 Preview, 25s, 480p draft
  picsart_seedance_2_mini: 3500, // Seedance 2.0 Mini, native 480p
  picsart_seedance_2_mini_edit: 3500, // Seedance 2.0 Mini Video Edit, native 480p
  picsart_seedance_2_fast_edit: 4000, // Seedance 2.0 Fast Video Edit, native 480p
  picsart_seedance_2_video_edit: 4500, // Seedance 2 Video Edit, native 480p
  picsart_seedance_2: 4000, // Seedance 2.0 Mini/Fast/Standard, native 480p
  picsart_wan_v3: 4500, // Wan 3.0 Newtake T2V 480P → mandatory Renderful 1080p; preserve the existing price
  alriz_seedance_25: 5000, // Historical Alriz tariff; not used for new orders
  oneover_seedance25_primary: 10000, // Public OneOver Seedance 2.5 primary, 30 seconds.
  picsart_seedance_25: VENICE_SEEDANCE25_PRICE, // Venice Seedance 2.5 route, separate from the OneOver price.
  picsart_seedance_25_flash: 6000, // Seedance 2.5 Flash: native 480p → mandatory Renderful 1080p
  oneover_seedance_25: 6000, // Seedance 2.5 I2V (OneOver) — promo
  kling_21_pro: 2500,  // Kling 2.1 Pro Picsart, 10s image-to-video.
  kling_21_p2: 1500,   // Public Kling 2.1 P2; Kling 2.1, 10s, delivered without audio.
  kling45_16: 2500,    // Kling 4.5, 16s 480p image-to-video.
  kling_mc_p6: 1999,   // Kling Motion Control P6, 3–30s reference.
} as const;
type ModelKey = keyof typeof MODEL_PRICES;

async function userModelPrice(dbUserId: number, model: string, normal: number): Promise<number> {
  // Never infer eligibility from saldo: manual credits, refunds and referrals
  // are not qualifying paid top-ups. No cached eligibility after payment.
  if (!['kling_v21_pro', 'heygen', 'pixverse_v6', 'minimax_h3', 'seedance_2_mini'].includes(model)) return normal;
  return octoberPromoPrice(model, normal, await octoberPromoStatus(db, dbUserId));
}

function getPicsartI2vPrice(model: picsart.PicsartI2vModelKey, duration?: Kling4Duration): number {
  if (model === 'kling_v4_omni') throw new Error('MODEL_REMOVED');
  if (model === 'pixverse_v7_fusion') return MODEL_PRICES.picsart_pixverse_v7_fusion;
  if (model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_regular' || model === 'kling_v4_frames') {
    const selected = duration ?? picsart.kling4DefaultDuration(model);
    if (!picsart.kling4DurationsForModel(model).includes(selected)) throw new Error('PICSART_KLING4_INVALID_DURATION');
    if (selected === 10) return MODEL_PRICES.picsart_kling4_10;
    if (selected === 15) return MODEL_PRICES.picsart_kling4_15;
    if (selected === 30) return MODEL_PRICES.picsart_kling4;
    throw new Error('PICSART_KLING4_INVALID_DURATION');
  }
  if (model === 'kling_v45_i2v' || model === 'kling_v45_t2v') return MODEL_PRICES.picsart_kling45;
  if (model === 'ltx_pro') return MODEL_PRICES.picsart_ltx_pro;
  if (model === 'ltx_fast') return MODEL_PRICES.picsart_ltx_fast;
  if (model === 'creatify_boreal') return MODEL_PRICES.picsart_creatify_boreal;
  if (model === 'wan_v3') return MODEL_PRICES.picsart_wan_v3;
  if (model === 'happywan') return MODEL_PRICES.picsart_happywan;
  if (model === 'kling_omni') return MODEL_PRICES.picsart_kling_omni;
  if (model === 'seedance_2_mini') return MODEL_PRICES.picsart_seedance_2_mini;
  if (model === 'seedance_2_fast' || model === 'seedance_2') {
    return MODEL_PRICES.picsart_seedance_2;
  }
  return MODEL_PRICES.picsart_i2v;
}

// Batas durasi video referensi Kling Motion Control (detik).
const KLING_MAX_REF_SECONDS = 16;
// P2/P3 both use Edanbot's primary model; P4/P5 use Alriz MC.
const KLING_P2_P3_MAX_REF_SECONDS = 30;
const SEEDANCE25_P3_I2V_LABEL = 'Seedance 2.5 P3';
const SEEDANCE25_P3_I2V_MAX_IMAGES = 10;
const SEEDANCE25_P3_I2V_RATIOS = ['16:9'] as const;
const SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS = 20_000;

// Deskripsi error yang tahan banting untuk logging/notif admin: message kosong,
// axios error (status + body), atau nilai non-Error tetap menghasilkan info berguna.
function describeError(err: any): string {
  const parts: string[] = [];
  const msg = typeof err?.message === 'string' ? err.message : '';
  if (msg) parts.push(msg);
  if (!msg && err?.name) parts.push(String(err.name));
  if (err?.code && !msg.includes(String(err.code))) parts.push(`code=${err.code}`);
  if (err?.response?.status) {
    let body = '';
    try { body = JSON.stringify(err.response.data ?? '').slice(0, 200); } catch { /* ignore */ }
    parts.push(`http ${err.response.status} ${body}`);
  }
  if (!parts.length) {
    const stackLine = typeof err?.stack === 'string' ? err.stack.split('\n').slice(0, 2).join(' | ') : '';
    parts.push(stackLine || (typeof err === 'object' ? JSON.stringify(err).slice(0, 200) : String(err)) || 'unknown error (pesan kosong)');
  }
  return redactTelegramToken(parts.join(' '));
}

// Provider and bridge names are internal implementation details. Customer-facing
// copy must stay model-led even if a future session/config accidentally carries
// an internal provider name into a display label.
function customerSafeModelLabel(label: string, fallback: string): string {
  const safe = String(label || '')
    .replace(/\b(?:Picsart|Flora(?:\s*AI)?|Freebeat|OneOver|Renderful|Vivareel|Vgenv|Snapgen|Deapi|Alriz|Chinaapi|Aiveed|Botelex|Buatsimpel|Flowy|Novai|Modelrunner|Edanbot|Decodo)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([·:])/g, '$1')
    .trim();
  return safe || fallback;
}

async function notifyGenerationFailure(chatId: number, statusMsgId: number, error: unknown, stage?: string) {
  const text = `${generationErrorMessage(error, { stage })}\n\n/menu untuk coba lagi`;
  await bot.telegram.editMessageText(chatId, statusMsgId, undefined, text)
    .catch(() => bot.telegram.sendMessage(chatId, text).catch(() => {}));
}

function formatRupiah(n: number): string {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}

async function getSaldo(dbUserId: number): Promise<number> {
  const res = await dbq('SELECT saldo FROM users WHERE id = $1', [dbUserId]);
  return Number(res.rows[0]?.saldo ?? 0);
}

// Potong saldo secara ATOMIK. Return true kalau berhasil (saldo cukup), false
// kalau kurang. `WHERE saldo >= $2` mencegah balapan: dua generate barengan tak
// bisa dua-duanya lolos kalau saldonya cuma cukup buat satu. Saldo tak akan minus.
async function deductSaldo(dbUserId: number, amount: number): Promise<boolean> {
  const res = await dbq(
    'UPDATE users SET saldo = saldo - $2 WHERE id = $1 AND saldo >= $2 RETURNING saldo',
    [dbUserId, amount]
  );
  return (res.rowCount ?? 0) > 0;
}

// Bonus referral: pengundang dapat 10% hanya dari TOP-UP PERTAMA user
// undangannya, langsung masuk saldo utama.
const REFERRAL_RATE = 0.10;

// Tambah/kembalikan saldo (top-up sukses ATAU refund saat generate gagal).
async function addSaldo(dbUserId: number, amount: number): Promise<number> {
  const res = await dbq(
    'UPDATE users SET saldo = saldo + $2 WHERE id = $1 RETURNING saldo',
    [dbUserId, amount]
  );
  return Number(res.rows[0]?.saldo ?? 0);
}

// Idempotent — aman dipanggil tiap startup. Menambah kolom saldo & telegram_id,
// tabel topup_orders, lalu (SEKALI seumur hidup, dijaga bot_migrations) kredit
// Rp100.000 ke user yang langganannya MASIH aktif saat cutover. User yang
// langganannya sudah habis / belum pernah langganan mulai dari Rp0.
async function ensureBalanceSchema(): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS venice_seedance25_jobs (
      id UUID PRIMARY KEY,
      db_user_id INTEGER NOT NULL,
      model TEXT NOT NULL,
      stage TEXT NOT NULL,
      quote_usd NUMERIC NOT NULL,
      queue_id TEXT,
      download_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS saldo BIGINT NOT NULL DEFAULT 0`);
  await db.query(`ALTER TABLE venice_seedance25_jobs ADD COLUMN IF NOT EXISTS venice_key_id INTEGER`);
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_id BIGINT`);
  await db.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS users_telegram_id_uq ON users (telegram_id) WHERE telegram_id IS NOT NULL`
  );
  await db.query(`
    CREATE TABLE IF NOT EXISTS topup_orders (
      order_id      TEXT PRIMARY KEY,
      db_user_id    INTEGER NOT NULL,
      telegram_id   BIGINT NOT NULL,
      amount        BIGINT NOT NULL,
      total_amount  BIGINT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'PENDING',
      qris_string   TEXT,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at    TIMESTAMPTZ,
      paid_at       TIMESTAMPTZ
    )
  `);
  await db.query(
    `CREATE TABLE IF NOT EXISTS bot_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`
  );
  await activateOctoberPromo(db);
  await activateSeedance25P2WeekendPromo(db);
  await db.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by INTEGER`);
  await db.query(`
    CREATE TABLE IF NOT EXISTS autoapp_key_pool (
      id         SERIAL PRIMARY KEY,
      api_key    TEXT NOT NULL UNIQUE,
      status     TEXT NOT NULL DEFAULT 'available',
      dead_at    TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS renderful_key_pool (
      id          SERIAL PRIMARY KEY,
      api_key     TEXT NOT NULL UNIQUE,
      status      TEXT NOT NULL DEFAULT 'available',
      assigned_to INTEGER,
      assigned_at TIMESTAMPTZ,
      slot        INTEGER,
      dead_at     TIMESTAMPTZ,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'available'`);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS assigned_to INTEGER`);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ`);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS slot INTEGER`);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS dead_at TIMESTAMPTZ`);
  await db.query(`ALTER TABLE renderful_key_pool ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  await db.query(`
    CREATE INDEX IF NOT EXISTS renderful_key_pool_status_idx
    ON renderful_key_pool (status, id)
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS referral_bonuses (
      id          SERIAL PRIMARY KEY,
      referrer_id INTEGER NOT NULL,
      referred_id INTEGER NOT NULL,
      order_id    TEXT NOT NULL UNIQUE,
      amount      BIGINT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS referral_first_topup_claims (
      referred_id INTEGER PRIMARY KEY,
      order_id    TEXT NOT NULL UNIQUE,
      claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  // Users who already produced any historical referral bonus have already
  // consumed their one-time first-top-up bonus. Preserve old bonus history
  // while preventing all future top-ups from paying another commission.
  await db.query(`
    INSERT INTO referral_first_topup_claims (referred_id, order_id, claimed_at)
    SELECT DISTINCT ON (referred_id) referred_id, order_id, created_at
      FROM referral_bonuses
     ORDER BY referred_id, created_at ASC, id ASC
    ON CONFLICT (referred_id) DO NOTHING
  `);

  // One-time cutover credit — di-guard pakai bot_migrations biar TAK PERNAH
  // dobel walau bot restart berkali-kali.
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const done = await client.query(`SELECT 1 FROM bot_migrations WHERE name = 'cutover_credit_active_100k'`);
    if ((done.rowCount ?? 0) === 0) {
      const upd = await client.query(`
        UPDATE users SET saldo = 100000
        WHERE id IN (
          SELECT user_id FROM subscriptions WHERE status = 'active' AND expired_at > NOW()
        )
      `);
      await client.query(`INSERT INTO bot_migrations (name) VALUES ('cutover_credit_active_100k')`);
      await client.query('COMMIT');
      console.log(`✅ Cutover: kredit Rp100.000 ke ${upd.rowCount ?? 0} user langganan aktif`);
    } else {
      await client.query('COMMIT');
    }
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

// ─── Top-up (KlikQRIS) ────────────────────────────────────────────────────────

async function createTopupOrder(
  orderId: string,
  dbUserId: number,
  telegramId: number,
  amount: number,
  totalAmount: number,
  qrisString: string | undefined,
  expiresAt: Date | null
): Promise<void> {
  await db.query(
    `INSERT INTO topup_orders (order_id, db_user_id, telegram_id, amount, total_amount, status, qris_string, expires_at)
     VALUES ($1, $2, $3, $4, $5, 'PENDING', $6, $7)`,
    [orderId, dbUserId, telegramId, amount, totalAmount, qrisString ?? null, expiresAt]
  );
}

interface PendingTopup {
  order_id: string;
  db_user_id: number;
  telegram_id: string;
  amount: string;
  total_amount: string;
  created_at: Date;
  expires_at: Date | null;
}

async function getPendingTopupOrders(): Promise<PendingTopup[]> {
  const res = await db.query(
    `SELECT order_id, db_user_id, telegram_id, amount, total_amount, created_at, expires_at
     FROM topup_orders WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT 200`
  );
  return res.rows;
}

// Tandai PAID + kredit saldo secara ATOMIK. Return data hanya kalau panggilan
// INI yang membalik status → PAID — mencegah dobel-kredit walau poller &
// /cekbayar jalan bersamaan.
async function markTopupPaidAndCredit(
  orderId: string
): Promise<{
  amount: number; dbUserId: number; telegramId: number; newSaldo: number;
  referral: { referrerTelegramId: number | null; bonus: number } | null;
} | null> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    // status <> 'PAID' (bukan cuma 'PENDING') supaya order yang sempat kita tandai
    // EXPIRED lokal tetap BISA dikreditkan kalau ternyata gateway bilang sudah
    // dibayar (pembayaran telat). Tetap anti-dobel: hanya sekali bisa jadi PAID.
    const upd = await client.query(
      `UPDATE topup_orders SET status = 'PAID', paid_at = NOW()
       WHERE order_id = $1 AND status <> 'PAID'
       RETURNING db_user_id, telegram_id, amount`,
      [orderId]
    );
    if ((upd.rowCount ?? 0) === 0) {
      await client.query('COMMIT');
      return null;
    }
    const row = upd.rows[0];
    const bal = await client.query(
      `UPDATE users SET saldo = saldo + $2 WHERE id = $1 RETURNING saldo`,
      [row.db_user_id, row.amount]
    );

    // Bonus referral 10% hanya untuk top-up pertama user undangan. Klaim dan
    // pembayaran bonus berada dalam transaksi yang sama agar atomik.
    let referral: { referrerTelegramId: number | null; bonus: number } | null = null;
    const ref = await client.query(`SELECT referred_by FROM users WHERE id = $1`, [row.db_user_id]);
    const referrerId = ref.rows[0]?.referred_by;
    if (referrerId && Number(referrerId) !== Number(row.db_user_id)) {
      const bonus = Math.floor(Number(row.amount) * REFERRAL_RATE);
      if (bonus > 0) {
        const claim = await client.query(
          `INSERT INTO referral_first_topup_claims (referred_id, order_id)
           VALUES ($1, $2) ON CONFLICT (referred_id) DO NOTHING RETURNING referred_id`,
          [row.db_user_id, orderId]
        );
        if ((claim.rowCount ?? 0) > 0) {
          await client.query(
            `INSERT INTO referral_bonuses (referrer_id, referred_id, order_id, amount)
             VALUES ($1, $2, $3, $4)`,
            [referrerId, row.db_user_id, orderId, bonus]
          );
          const r2 = await client.query(
            `UPDATE users SET saldo = saldo + $2 WHERE id = $1 RETURNING telegram_id`,
            [referrerId, bonus]
          );
          const tg = r2.rows[0]?.telegram_id;
          referral = { referrerTelegramId: tg ? Number(tg) : null, bonus };
        }
      }
    }

    await client.query('COMMIT');
    return {
      amount: Number(row.amount),
      dbUserId: Number(row.db_user_id),
      telegramId: Number(row.telegram_id),
      newSaldo: Number(bal.rows[0]?.saldo ?? 0),
      referral,
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function markTopupExpired(orderId: string): Promise<void> {
  await db.query(
    `UPDATE topup_orders SET status = 'EXPIRED' WHERE order_id = $1 AND status = 'PENDING'`,
    [orderId]
  );
}

async function getRecentTopups(
  dbUserId: number,
  limit = 10
): Promise<Array<{ order_id: string; amount: string; total_amount: string; status: string; created_at: Date; paid_at: Date | null }>> {
  const res = await db.query(
    `SELECT order_id, amount, total_amount, status, created_at, paid_at
     FROM topup_orders WHERE db_user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [dbUserId, limit]
  );
  return res.rows;
}

// ─── Renderful Key Pool ───────────────────────────────────────────────────────

async function getUserKeys(dbUserId: number): Promise<string[]> {
  const res = await db.query(
    `SELECT api_key FROM renderful_key_pool WHERE assigned_to = $1 AND status = 'assigned' ORDER BY slot`,
    [dbUserId]
  );
  return res.rows.map((r: any) => r.api_key);
}

async function assignKeysToUser(dbUserId: number): Promise<string[]> {
  // Load existing assigned keys first — keys are permanent, not returned on logout
  const existing = await getUserKeys(dbUserId);
  const needed = 2 - existing.length;
  if (needed <= 0) return existing;

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Determine next slot numbers
    const slotStart = existing.length + 1;
    const res = await client.query(
      `UPDATE renderful_key_pool SET status = 'assigned', assigned_to = $1, assigned_at = NOW(),
        slot = sub.rn + $2
       FROM (
         SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 AS rn
         FROM renderful_key_pool WHERE status = 'available' LIMIT $3
       ) sub
       WHERE renderful_key_pool.id = sub.id
       RETURNING api_key`,
      [dbUserId, slotStart, needed]
    );

    await client.query('COMMIT');
    return [...existing, ...res.rows.map((r: any) => r.api_key)];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function replaceDeadKey(dbUserId: number, deadKey: string): Promise<string | null> {
  // Mark the dead key
  await db.query(
    `UPDATE renderful_key_pool SET status = 'dead', dead_at = NOW(), assigned_to = NULL, slot = NULL
     WHERE api_key = $1`,
    [deadKey]
  );

  // Get a new key from pool
  const res = await db.query(
    `UPDATE renderful_key_pool SET status = 'assigned', assigned_to = $1, assigned_at = NOW(), slot = (
       SELECT COALESCE(MAX(slot), 0) + 1 FROM renderful_key_pool WHERE assigned_to = $1
     )
     WHERE id = (
       SELECT id FROM renderful_key_pool WHERE status = 'available' LIMIT 1
     )
     RETURNING api_key`,
    [dbUserId]
  );
  return res.rows[0]?.api_key ?? null;
}

async function addKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await db.query(
      `INSERT INTO renderful_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch {
    return false;
  }
}

async function getPoolStats(): Promise<{ available: number; assigned: number; dead: number }> {
  const res = await db.query(
    `SELECT status, COUNT(*) AS cnt FROM renderful_key_pool GROUP BY status`
  );
  const stats: any = { available: 0, assigned: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

let renderfulPoolRoundRobinIndex = 0;

async function getNextRenderfulPoolKey(skipKeys?: Set<string>): Promise<string | null> {
  const res = await dbq(
    `SELECT api_key FROM renderful_key_pool WHERE status <> 'dead' ORDER BY id`
  );
  const available = skipKeys?.size
    ? res.rows.filter((row: any) => !skipKeys.has(row.api_key))
    : res.rows;
  if (available.length === 0) return null;
  const idx = renderfulPoolRoundRobinIndex % available.length;
  renderfulPoolRoundRobinIndex = (renderfulPoolRoundRobinIndex + 1) % available.length;
  return available[idx].api_key;
}

async function markRenderfulPoolKeyDead(apiKey: string): Promise<void> {
  await dbq(
    `UPDATE renderful_key_pool
     SET status = 'dead', dead_at = NOW(), assigned_to = NULL, assigned_at = NULL, slot = NULL
     WHERE api_key = $1`,
    [apiKey]
  );
}

async function isAdmin(dbUserId: number): Promise<boolean> {
  const res = await db.query('SELECT is_admin FROM users WHERE id = $1', [dbUserId]);
  return res.rows[0]?.is_admin === true;
}

// ─── Freepik Key Pool ─────────────────────────────────────────────────────────

let freepikKeyRoundRobinIndex = 0;

async function getNextFreepikKey(skipKeys?: Set<string>): Promise<string | null> {
  const res = await db.query(
    `SELECT id, api_key FROM freepik_key_pool WHERE status = 'available' ORDER BY id`
  );
  if (res.rows.length === 0) return null;
  const available = skipKeys && skipKeys.size > 0
    ? res.rows.filter((r: any) => !skipKeys.has(r.api_key))
    : res.rows;
  if (available.length === 0) return null;
  const idx = freepikKeyRoundRobinIndex % available.length;
  freepikKeyRoundRobinIndex = (freepikKeyRoundRobinIndex + 1) % available.length;
  return available[idx].api_key;
}

async function markFreepikKeyDead(apiKey: string): Promise<void> {
  await db.query(
    `UPDATE freepik_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1`,
    [apiKey]
  );
}

async function addFreepikKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await db.query(
      `INSERT INTO freepik_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch {
    return false;
  }
}

async function getFreepikPoolStats(): Promise<{ available: number; dead: number }> {
  const res = await db.query(
    `SELECT status, COUNT(*) AS cnt FROM freepik_key_pool GROUP BY status`
  );
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

// ─── aivideoapi Key Pool ──────────────────────────────────────────────────────

let i2vKeyRoundRobinIndex = 0;

async function getNextI2vKey(skipKeys?: Set<string>): Promise<string | null> {
  const res = await db.query(
    `SELECT id, api_key FROM aivideoapi_key_pool WHERE status = 'available' ORDER BY id`
  );
  if (res.rows.length === 0) return null;
  const available = skipKeys && skipKeys.size > 0
    ? res.rows.filter((r: any) => !skipKeys.has(r.api_key))
    : res.rows;
  if (available.length === 0) return null;
  const idx = i2vKeyRoundRobinIndex % available.length;
  i2vKeyRoundRobinIndex = (i2vKeyRoundRobinIndex + 1) % available.length;
  return available[idx].api_key;
}

async function markI2vKeyDead(apiKey: string): Promise<void> {
  await db.query(
    `UPDATE aivideoapi_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1`,
    [apiKey]
  );
}

async function addI2vKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await db.query(
      `INSERT INTO aivideoapi_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch {
    return false;
  }
}

async function getI2vPoolStats(): Promise<{ available: number; dead: number }> {
  const res = await db.query(
    `SELECT status, COUNT(*) AS cnt FROM aivideoapi_key_pool GROUP BY status`
  );
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

// ─── Leonardo AI Key Pool ─────────────────────────────────────────────────────

let leonardoKeyRoundRobinIndex = 0;

async function getNextLeonardoKey(skipKeys?: Set<string>): Promise<string | null> {
  const res = await db.query(
    `SELECT id, api_key FROM leonardo_key_pool WHERE status = 'available' ORDER BY id`
  );
  if (res.rows.length === 0) return null;
  const available = skipKeys && skipKeys.size > 0
    ? res.rows.filter((r: any) => !skipKeys.has(r.api_key))
    : res.rows;
  if (available.length === 0) return null;
  const idx = leonardoKeyRoundRobinIndex % available.length;
  leonardoKeyRoundRobinIndex = (leonardoKeyRoundRobinIndex + 1) % available.length;
  return available[idx].api_key;
}

async function markLeonardoKeyDead(apiKey: string): Promise<void> {
  await db.query(
    `UPDATE leonardo_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1`,
    [apiKey]
  );
}

async function addLeonardoKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await db.query(
      `INSERT INTO leonardo_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch {
    return false;
  }
}

async function getLeonardoPoolStats(): Promise<{ available: number; dead: number }> {
  const res = await db.query(
    `SELECT status, COUNT(*) AS cnt FROM leonardo_key_pool GROUP BY status`
  );
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

function isLeonardoKeyExhaustedError(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid api key')
    || lower.includes('quota') || lower.includes('exhausted') || lower.includes('limit exceeded')
    || lower.includes('insufficient') || lower.includes('402') || lower.includes('payment required')
    || lower.includes('forbidden') || lower.includes('403') || lower.includes('token limit');
}

// ─── Flora AI Key Pool ─────────────────────────────────────────────────────

let floraKeyRoundRobinIndex = 0;

async function getNextFloraKey(skipKeys?: Set<string>): Promise<string | null> {
  const res = await dbq(`SELECT id, api_key FROM flora_key_pool WHERE status = 'available' ORDER BY id`);
  if (res.rows.length === 0) return null;
  const available = (skipKeys && skipKeys.size > 0)
    ? res.rows.filter((r: any) => !skipKeys.has(r.api_key))
    : res.rows;
  if (available.length === 0) return null;
  const idx = floraKeyRoundRobinIndex % available.length;
  floraKeyRoundRobinIndex = (floraKeyRoundRobinIndex + 1) % available.length;
  return available[idx].api_key;
}

async function markFloraKeyDead(apiKey: string): Promise<void> {
  floraWorkspaceCache.delete(apiKey);
  await dbq(`UPDATE flora_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1`, [apiKey]);
}

async function addFloraKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await dbq(
      `INSERT INTO flora_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch { return false; }
}

async function getFloraPoolStats(): Promise<{ available: number; dead: number }> {
  const res = await dbq(`SELECT status, COUNT(*) AS cnt FROM flora_key_pool GROUP BY status`);
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

async function floraKeyPoolAvailable(): Promise<boolean> {
  try { return (await getFloraPoolStats()).available > 0; }
  catch { return false; }
}

function isFloraKeyExhaustedError(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid api key')
    || lower.includes('quota') || lower.includes('exhausted') || lower.includes('limit exceeded')
    || lower.includes('insufficient') || lower.includes('402') || lower.includes('payment required')
    || lower.includes('forbidden') || lower.includes('403') || lower.includes('invalid_credentials')
    || lower.includes('billing');
}

function isFloraRetryablePreSubmitError(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.includes('server error')
    || lower.includes('internal server error')
    || lower.includes('status code 500')
    || lower.includes('status code 502')
    || lower.includes('status code 503')
    || lower.includes('status code 504')
    || lower.includes('econnreset')
    || lower.includes('etimedout')
    || lower.includes('socket hang up');
}

interface FloraWorkspace { workspaceId: string; projectId: string; }
const floraWorkspaceCache = new Map<string, FloraWorkspace>();

async function floraGetWorkspace(apiKey: string): Promise<FloraWorkspace> {
  if (floraWorkspaceCache.has(apiKey)) return floraWorkspaceCache.get(apiKey)!;

  // Step 1: get workspace_id
  const wsRes = await floraHttp.get(`${FLORA_BASE}/workspaces`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  console.log('[Flora] /workspaces raw:', JSON.stringify(wsRes.data).slice(0, 500));
  const ws = wsRes.data.workspaces?.[0] ?? wsRes.data?.[0];
  if (!ws) throw new Error('FLORA_NO_WORKSPACE: tidak ada workspace ditemukan untuk key ini');
  const workspaceId: string = ws.workspace_id ?? ws.id;
  if (!workspaceId) throw new Error('FLORA_NO_WORKSPACE: workspace_id tidak ditemukan');

  // Step 2: get project_id (must start with prj_)
  // Try nested in workspace first, then call /projects
  let projectId: string = ws.project_id ?? ws.projects?.[0]?.project_id ?? ws.projects?.[0]?.id ?? '';
  if (!projectId.startsWith('prj_')) {
    const projRes = await floraHttp.get(`${FLORA_BASE}/projects`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      params: { workspace_id: workspaceId },
    });
    console.log('[Flora] /projects raw:', JSON.stringify(projRes.data).slice(0, 500));
    const proj = projRes.data.projects?.[0] ?? projRes.data?.[0];
    projectId = proj?.project_id ?? proj?.id ?? proj?.id ?? '';
  }
  if (!projectId) throw new Error('FLORA_NO_PROJECT: project_id tidak ditemukan');

  const result: FloraWorkspace = { workspaceId, projectId };
  floraWorkspaceCache.set(apiKey, result);
  return result;
}

async function floraUploadAsset(
  apiKey: string,
  workspaceId: string,
  buf: Buffer,
  name: string,
  contentType: string
): Promise<string> {
  // 1. Create asset → get GCS signed URL
  const createRes = await floraHttp.post(`${FLORA_BASE}/assets`, {
    source: 'signed-url',
    workspace_id: workspaceId,
    name,
    content_type: contentType,
  }, { headers: { Authorization: `Bearer ${apiKey}` } });

  const { asset_id, url: assetUrl, upload } = createRes.data;

  // 2. Multipart upload to GCS
  const form = new FormData();
  for (const [k, v] of Object.entries(upload.form_fields as Record<string, string>)) {
    form.append(k, v);
  }
  form.append(upload.file_field || 'file', buf, { filename: name, contentType });

  await axios.post(upload.url, form, {
    headers: { ...form.getHeaders() },
    timeout: 180_000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });

  // 3. Complete upload. Prefer the finalized URL returned by Flora because
  // some providers validate the completed asset rather than the reservation
  // URL returned before the multipart upload.
  const completeRes = await floraHttp.post(`${FLORA_BASE}/assets/${asset_id}/complete`, {}, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  return completeRes.data?.url || assetUrl;
}

async function floraUploadImage(apiKey: string, workspaceId: string, buf: Buffer, name: string, contentType: string): Promise<string> {
  return floraUploadAsset(apiKey, workspaceId, buf, name, contentType);
}

async function floraGenerate(
  apiKey: string,
  ws: FloraWorkspace,
  modelId: string,
  params: Record<string, any>,
  prompt = 'upscale video to 4K',
  type: 'video' | 'image' | 'audio' | 'text' = 'video'
): Promise<string> {
  const body: Record<string, any> = {
    model: modelId,
    workspace_id: ws.workspaceId,
    project_id: ws.projectId,
    type,
    prompt,
    params,
  };
  console.log('[Flora] /generate body:', JSON.stringify(body).slice(0, 400));
  const res = await floraHttp.post(`${FLORA_BASE}/generate`, body,
    { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' } }
  );

  const runId: string = res.data?.run_id || res.data?.id;
  if (!runId) throw new Error(`FLORA_SUBMIT_FAILED: no run_id — ${JSON.stringify(res.data).slice(0, 200)}`);
  return runId;
}

interface FloraPollResult {
  url?: string;
  text?: string;
}

async function floraPollRunResult(apiKey: string, runId: string, maxMs = 600_000): Promise<FloraPollResult> {
  const deadline = Date.now() + maxMs;
  let lastStatus = '';
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 10_000));
    const res = await floraHttp.get(`${FLORA_BASE}/runs/${runId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const { status, output, outputs, error } = res.data;
    if (status !== lastStatus) { lastStatus = status; console.log(`[Flora] run ${runId}: ${status}`); }
    if (status === 'COMPLETED' || status === 'completed') {
      // outputs[] array (new format) or output object (old format)
      const outUrl: string = outputs?.[0]?.url || outputs?.[0]?.audio_url || outputs?.[0]?.video_url
        || output?.url || output?.audio_url || output?.video_url || res.data?.result?.url || res.data?.result?.audio_url;
      if (outUrl) return { url: outUrl };

      const firstOutput = outputs?.[0];
      const outText = firstOutput?.text || firstOutput?.transcript || firstOutput?.transcription
        || firstOutput?.content || firstOutput?.value
        || output?.text || output?.transcript || output?.transcription || output?.content || output?.value
        || res.data?.result?.text || res.data?.result?.transcript || res.data?.result?.content
        || (typeof firstOutput === 'string' && !/^https?:\/\//i.test(firstOutput) ? firstOutput : undefined)
        || (typeof output === 'string' && !/^https?:\/\//i.test(output) ? output : undefined);
      if (typeof outText === 'string' && outText.trim()) return { text: outText };
      throw new Error(`FLORA_RUN_COMPLETED_NO_OUTPUT: ${JSON.stringify(res.data).slice(0, 300)}`);
    }
    if (status === 'FAILED' || status === 'failed' || status === 'error') {
      const errMsg = typeof error === 'string' ? error : JSON.stringify(error ?? res.data).slice(0, 300);
      throw new Error(`FLORA_RUN_FAILED: ${errMsg}`);
    }
  }
  throw new Error('FLORA_RUN_TIMEOUT: melewati batas waktu 10 menit');
}

async function floraPollRun(apiKey: string, runId: string, maxMs = 600_000): Promise<string> {
  const result = await floraPollRunResult(apiKey, runId, maxMs);
  if (!result.url) throw new Error('FLORA_RUN_COMPLETED_NO_URL: hasil bukan file media');
  return result.url;
}

// Katalog image generation Flora. ID model diambil dari endpoint /models saat
// menu dibuka, bukan ditebak dari display name, karena ID/availability dapat
// berubah di Flora.
const FLORA_IMAGE_GENERATION_CATALOG: Array<{ name: string; emoji: string }> = [
  { name: 'Flux 2 Klein 4B', emoji: '⚡' },
  { name: 'Flux 2 Klein 9B', emoji: '⚡' },
  { name: 'Flux 2 Turbo', emoji: '⚡' },
  { name: 'GPT Image', emoji: '🤖' },
  { name: 'GPT Image 1.5', emoji: '🤖' },
  { name: 'GPT Image 2', emoji: '🤖' },
  { name: 'Grok Imagine', emoji: '🌌' },
  { name: 'Grok Imagine Quality', emoji: '🌌' },
  { name: 'Ideogram 3.0', emoji: '✍️' },
  { name: 'Ideogram 4.0', emoji: '✍️' },
  { name: 'Imagen 3', emoji: '🖼️' },
  { name: 'Imagen 4', emoji: '🖼️' },
  { name: 'Kling O1', emoji: '🎬' },
  { name: 'Krea 2 Large', emoji: '🎨' },
  { name: 'Krea 2 References Large', emoji: '🎨' },
  { name: 'Krea 2 References Medium', emoji: '🎨' },
  { name: 'Nano Banana', emoji: '🍌' },
  { name: 'Nano Banana 2', emoji: '🍌' },
  { name: 'Nano Banana 2 Lite', emoji: '🍌' },
  { name: 'Nano Banana Pro', emoji: '🍌' },
  { name: 'Qwen Image 2.0', emoji: '🧠' },
  { name: 'Recraft V4', emoji: '🪄' },
  { name: 'Recraft V4 Pro', emoji: '🪄' },
  { name: 'Recraft V4.1', emoji: '🪄' },
  { name: 'Recraft V4.1 Pro', emoji: '🪄' },
  { name: 'Recraft V4.1 Utility', emoji: '🪄' },
  { name: 'Reve 2.1', emoji: '✨' },
  { name: 'Riverflow 2.0 Fast', emoji: '🌊' },
  { name: 'Riverflow 2.0 Pro', emoji: '🌊' },
  { name: 'Riverflow 2.5 Pro', emoji: '🌊' },
  { name: 'Seedream 3.0', emoji: '🌸' },
  { name: 'Seedream 4.0', emoji: '🌸' },
  { name: 'Seedream 4.5', emoji: '🌸' },
  { name: 'Seedream 5.0 Lite', emoji: '🌸' },
  { name: 'Stable Diffusion 3.5', emoji: '🧩' },
  { name: 'Uni-1', emoji: '🔷' },
  { name: 'Uni-1 Max', emoji: '🔷' },
  { name: 'Wan 2.2', emoji: '🌀' },
  { name: 'Z-Image Turbo', emoji: '⚡' },
];

interface FloraImageModel {
  id: string;
  label: string;
}

const floraImageMenuCache = new Map<number, FloraImageModel[]>();

function normalizeFloraModelName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

async function floraListImageGenerationModels(apiKey: string): Promise<FloraImageModel[]> {
  const res = await floraHttp.get(`${FLORA_BASE}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    params: { type: 'image' },
  });
  const rows = Array.isArray(res.data?.models) ? res.data.models : (Array.isArray(res.data) ? res.data : []);
  const byName = new Map<string, any>();
  for (const row of rows) {
    const displayName = row?.name ?? row?.display_name ?? '';
    if (displayName) byName.set(normalizeFloraModelName(String(displayName)), row);
  }

  const models: FloraImageModel[] = [];
  for (const item of FLORA_IMAGE_GENERATION_CATALOG) {
    const row = byName.get(normalizeFloraModelName(item.name));
    const id = typeof row?.model_id === 'string' ? row.model_id : '';
    if (id) models.push({ id, label: `${item.emoji} ${item.name}` });
  }
  return models;
}

const FLORA_LIPSYNC_CATALOG: Array<{ name: string; emoji: string; mediaType: 'image' | 'video' }> = [
  { name: 'Lipsync 2 Pro', emoji: '🎙️', mediaType: 'video' },
  { name: 'VEED Lipsync', emoji: '🎙️', mediaType: 'video' },
  { name: 'Fabric 1.0', emoji: '🎭', mediaType: 'image' },
  { name: 'Sync 3', emoji: '🎙️', mediaType: 'video' },
];

interface FloraLipsyncModel {
  id: string;
  label: string;
  mediaType: 'image' | 'video';
}

const floraLipsyncMenuCache = new Map<number, FloraLipsyncModel[]>();

async function floraListLipsyncModels(apiKey: string): Promise<FloraLipsyncModel[]> {
  const res = await floraHttp.get(`${FLORA_BASE}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    params: { type: 'video' },
  });
  const rows = Array.isArray(res.data?.models) ? res.data.models : (Array.isArray(res.data) ? res.data : []);
  const byName = new Map<string, any>();
  for (const row of rows) {
    const displayName = row?.name ?? row?.display_name ?? '';
    if (displayName) byName.set(normalizeFloraModelName(String(displayName)), row);
  }

  const models: FloraLipsyncModel[] = [];
  for (const item of FLORA_LIPSYNC_CATALOG) {
    const row = byName.get(normalizeFloraModelName(item.name));
    const id = typeof row?.model_id === 'string' ? row.model_id : '';
    if (id) models.push({ id, label: `${item.emoji} ${item.name}`, mediaType: item.mediaType });
  }
  return models;
}

const FLORA_AUDIO_CATALOG: Array<{ name: string; emoji: string; mode: 'generate' | 'transcribe' }> = [
  { name: 'ElevenLabs Multilingual v2', emoji: '🗣️', mode: 'generate' },
  { name: 'ElevenLabs Scribe v2', emoji: '📝', mode: 'transcribe' },
  { name: 'Gemini 3.1 Flash TTS', emoji: '🎙️', mode: 'generate' },
  { name: 'ElevenLabs Music v1', emoji: '🎵', mode: 'generate' },
  { name: 'ElevenLabs Sound Effects', emoji: '🔊', mode: 'generate' },
];

interface FloraVoiceOption {
  id: string;
  label: string;
}

interface FloraAudioModel {
  id: string;
  label: string;
  mode: 'generate' | 'transcribe';
  voiceOptions: FloraVoiceOption[];
}

const floraAudioMenuCache = new Map<number, FloraAudioModel[]>();

function extractFloraVoiceOptions(row: any): FloraVoiceOption[] {
  const parameterArrays = [row?.parameters, row?.params]
    .filter(Array.isArray)
    .flatMap((params: any[]) => params.filter((param) => /voice/i.test(String(param?.name ?? param?.key ?? param?.id ?? ''))));
  const namedVoiceParams = [row?.parameters, row?.params, row?.input_schema?.properties, row?.schema?.properties]
    .filter((container) => container && !Array.isArray(container))
    .flatMap((container) => Object.entries(container).filter(([key]) => /voice/i.test(key)).map(([, value]) => value));
  const candidates = [
    row?.parameters?.voice?.options,
    row?.parameters?.voice?.values,
    row?.params?.voice?.options,
    row?.params?.voice?.values,
    row?.input_schema?.properties?.voice?.enum,
    row?.schema?.properties?.voice?.enum,
    row?.voice_options,
    row?.voices,
    ...parameterArrays.flatMap((param) => [param?.options, param?.values, param?.enum]),
    ...namedVoiceParams.flatMap((param: any) => [param?.options, param?.values, param?.enum]),
  ];
  const rawOptions = candidates.find((candidate) => Array.isArray(candidate)) ?? [];
  const seen = new Set<string>();
  const options: FloraVoiceOption[] = [];
  for (const option of rawOptions) {
    const id = typeof option === 'string'
      ? option
      : String(option?.id ?? option?.value ?? option?.voice_id ?? option?.name ?? '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const label = typeof option === 'string'
      ? option
      : String(option?.label ?? option?.display_name ?? option?.name ?? id);
    options.push({ id, label });
  }
  return options;
}

async function floraListAudioModels(apiKey: string): Promise<FloraAudioModel[]> {
  const res = await floraHttp.get(`${FLORA_BASE}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    params: { type: 'audio' },
  });
  const rows = Array.isArray(res.data?.models) ? res.data.models : (Array.isArray(res.data) ? res.data : []);
  const byName = new Map<string, any>();
  for (const row of rows) {
    const displayName = row?.name ?? row?.display_name ?? '';
    if (displayName) byName.set(normalizeFloraModelName(String(displayName)), row);
  }

  const models: FloraAudioModel[] = [];
  for (const item of FLORA_AUDIO_CATALOG) {
    const row = byName.get(normalizeFloraModelName(item.name));
    const id = typeof row?.model_id === 'string' ? row.model_id : '';
    if (id) {
      models.push({
        id,
        label: `${item.emoji} ${item.name}`,
        mode: item.mode,
        voiceOptions: item.mode === 'generate' ? extractFloraVoiceOptions(row) : [],
      });
    }
  }
  return models;
}

// ─── Edanbot Cookie Pool (Kling MC P2/P3, Kling v3 Pro I2V, Seedance) ────────
// Cookies disimpan di DB (tabel edanbot_cookie_pool). Bot memakai cookie
// 'available' pertama; kalau ditolak (401/403), cookie di-mark dead dan bot
// otomatis coba cookie berikutnya. Fallback: env EDANBOT_COOKIE.

function normalizeEdanbotCookie(raw: string): string {
  const c = raw.trim();
  return c.startsWith('session=') ? c : 'session=' + c;
}

async function ensureEdanbotPoolTable(): Promise<void> {
  await db.query(
    `CREATE TABLE IF NOT EXISTS edanbot_cookie_pool (
       id SERIAL PRIMARY KEY,
       cookie TEXT UNIQUE NOT NULL,
       status TEXT NOT NULL DEFAULT 'available',
       dead_at TIMESTAMPTZ,
       created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
     )`
  );
}

async function getAvailableEdanbotCookies(): Promise<{ id: number; cookie: string }[]> {
  await ensureEdanbotPoolTable();
  const res = await db.query(
    `SELECT id, cookie FROM edanbot_cookie_pool WHERE status = 'available' ORDER BY id`
  );
  const rows = res.rows.map((r: any) => ({ id: r.id, cookie: normalizeEdanbotCookie(r.cookie) }));
  // Fallback: env cookie kalau pool kosong (id 0 = tidak bisa di-mark dead di DB).
  if (rows.length === 0 && process.env.EDANBOT_COOKIE?.trim()) {
    rows.push({ id: 0, cookie: normalizeEdanbotCookie(process.env.EDANBOT_COOKIE) });
  }
  return rows;
}

async function markEdanbotCookieDead(id: number): Promise<void> {
  if (id === 0) return; // env fallback, bukan baris DB
  await db.query(`UPDATE edanbot_cookie_pool SET status = 'dead', dead_at = NOW() WHERE id = $1`, [id]);
}

async function addEdanbotCookieToPool(cookie: string): Promise<boolean> {
  await ensureEdanbotPoolTable();
  const raw = cookie.trim().replace(/^session=/, '');
  if (!raw) return false;
  const res = await db.query(
    `INSERT INTO edanbot_cookie_pool (cookie, status) VALUES ($1, 'available') ON CONFLICT (cookie) DO NOTHING RETURNING id`,
    [raw]
  );
  return res.rows.length > 0;
}

// Secret ini dipakai untuk rotasi eksplisit dari panel Secrets. Jangan pernah
// mencetak nilainya: pada startup, sesi yang sedang available dinonaktifkan lalu
// satu cookie pengganti dijadikan satu-satunya sesi aktif.
async function applyEdanbotPoolReplacement(): Promise<boolean> {
  const raw = process.env.EDANBOT_POOL_REPLACEMENT_COOKIE?.trim().replace(/^session=/, '');
  if (!raw) return false;

  await ensureEdanbotPoolTable();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const inserted = await client.query(
      `INSERT INTO edanbot_cookie_pool (cookie, status, dead_at)
       VALUES ($1, 'available', NULL)
       ON CONFLICT (cookie) DO UPDATE SET status = 'available', dead_at = NULL
       RETURNING id`,
      [raw]
    );
    await client.query(
      `UPDATE edanbot_cookie_pool
       SET status = 'replaced', dead_at = NOW()
       WHERE status = 'available' AND id <> $1`,
      [inserted.rows[0].id]
    );
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getEdanbotPoolStats(): Promise<{ available: number; dead: number }> {
  await ensureEdanbotPoolTable();
  const res = await db.query(`SELECT status, COUNT(*) AS cnt FROM edanbot_cookie_pool GROUP BY status`);
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

// ─── OneOver Session Pool (Seedance 2.5 I2V) ───────────────────────────────────
// Setiap akun browser adalah satu sesi pool. Sesi diklaim atomik untuk satu job,
// lalu sesi yang sama dipakai sampai polling selesai agar job tidak berpindah akun.
// Kredensial tidak pernah dikirim ke Telegram atau dicetak di log.

type OneOverPoolSession = {
  id: number;
  claimToken: string;
  credentials: oneover.OneOverCredentials;
};
const ONEOVER_SESSION_LEASE_MINUTES = 20;

function oneOverSessionFingerprint(credentials: oneover.OneOverCredentials): string {
  return crypto.createHash('sha256')
    .update(`${credentials.apiKey}\u0000${credentials.authorization ?? ''}\u0000${credentials.cookie ?? ''}`)
    .digest('hex');
}

function readOneOverPoolSeeds(): oneover.OneOverCredentials[] {
  const seeds: oneover.OneOverCredentials[] = [];
  const environmentSession = oneover.getEnvironmentCredentials();
  if (environmentSession) {
    const userId = oneover.resolveOneOverAccountId(environmentSession);
    if (userId) seeds.push({ ...environmentSession, userId });
  }

  const raw = process.env.ONEOVER_POOL_SEED?.trim();
  if (!raw) return seeds;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('must be a JSON array');
    for (const item of parsed) {
      const apiKey = typeof item?.apiKey === 'string' ? item.apiKey.trim()
        : typeof item?.api_key === 'string' ? item.api_key.trim() : '';
      const authorization = typeof item?.authorization === 'string' ? item.authorization.trim() : undefined;
      const cookie = typeof item?.cookie === 'string' ? item.cookie.trim() : undefined;
      const userId = typeof item?.userId === 'string' ? item.userId.trim()
        : typeof item?.user_id === 'string' ? item.user_id.trim() : undefined;
      const credentials = { apiKey, authorization, cookie, userId };
      const accountId = oneover.resolveOneOverAccountId(credentials);
      if (apiKey && (authorization || cookie) && accountId) {
        seeds.push({ ...credentials, userId: accountId });
      }
    }
  } catch (error: any) {
    console.warn(`⚠️ ONEOVER_POOL_SEED diabaikan: ${error?.message ?? 'format JSON tidak valid'}`);
  }
  return seeds;
}

async function ensureOneOverPool(): Promise<void> {
  await dbq(`
    CREATE TABLE IF NOT EXISTS oneover_session_pool (
      id                  SERIAL PRIMARY KEY,
      credential_hash     TEXT UNIQUE NOT NULL,
      api_key             TEXT NOT NULL,
      auth_header         TEXT,
      cookie              TEXT,
      provider_user_id    TEXT UNIQUE NOT NULL,
      status              TEXT NOT NULL DEFAULT 'available',
      active_jobs         INTEGER NOT NULL DEFAULT 0,
      claim_token         TEXT,
      claimed_at          TIMESTAMPTZ,
      lease_expires_at    TIMESTAMPTZ,
      last_used_at        TIMESTAMPTZ,
      dead_at             TIMESTAMPTZ,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (status IN ('available', 'dead')),
      CHECK (active_jobs >= 0)
    )
  `);
  // Compatible with a table that was created before lease-backed claims existed.
  await dbq(`ALTER TABLE oneover_session_pool ADD COLUMN IF NOT EXISTS claim_token TEXT`);
  await dbq(`ALTER TABLE oneover_session_pool ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ`);
  await dbq(`ALTER TABLE oneover_session_pool ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ`);
  await dbq(`CREATE UNIQUE INDEX IF NOT EXISTS oneover_session_pool_provider_user_id_uq ON oneover_session_pool (provider_user_id)`);
  await dbq(`CREATE INDEX IF NOT EXISTS oneover_session_pool_pick_idx ON oneover_session_pool (status, active_jobs, last_used_at, id)`);

  for (const credentials of readOneOverPoolSeeds()) {
    await dbq(
      `INSERT INTO oneover_session_pool
        (credential_hash, api_key, auth_header, cookie, provider_user_id, status)
       VALUES ($1, $2, $3, $4, $5, 'available')
       ON CONFLICT (provider_user_id) DO UPDATE
       SET credential_hash = EXCLUDED.credential_hash,
           api_key = EXCLUDED.api_key,
           auth_header = EXCLUDED.auth_header,
           cookie = EXCLUDED.cookie,
           status = CASE WHEN oneover_session_pool.active_jobs = 0 THEN 'available' ELSE oneover_session_pool.status END,
           dead_at = CASE WHEN oneover_session_pool.active_jobs = 0 THEN NULL ELSE oneover_session_pool.dead_at END`,
      [
        oneOverSessionFingerprint(credentials),
        credentials.apiKey,
        credentials.authorization ?? null,
        credentials.cookie ?? null,
        credentials.userId ?? null,
      ]
    );
  }
}

async function claimOneOverSession(): Promise<OneOverPoolSession | null> {
  await ensureOneOverPool();
  const claimToken = crypto.randomUUID();
  // Do not use dbq here. A lost response after COMMIT is ambiguous; retrying this
  // non-idempotent claim could reserve two sessions for one job. The lease makes
  // an ambiguous claim recoverable without assigning another session.
  const result = await db.query(`
    WITH candidate AS (
      SELECT id
      FROM oneover_session_pool
      WHERE status = 'available' AND provider_user_id IS NOT NULL
        AND (claim_token IS NULL OR lease_expires_at <= NOW())
      ORDER BY last_used_at NULLS FIRST, id
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    UPDATE oneover_session_pool AS pool
    SET active_jobs = 1,
        claim_token = $1,
        claimed_at = NOW(),
        lease_expires_at = NOW() + INTERVAL '${ONEOVER_SESSION_LEASE_MINUTES} minutes',
        last_used_at = NOW()
    FROM candidate
    WHERE pool.id = candidate.id
    RETURNING pool.id, pool.api_key, pool.auth_header, pool.cookie, pool.provider_user_id
  `, [claimToken]);
  const row = result.rows[0];
  if (!row) return null;
  const session: OneOverPoolSession = {
    id: Number(row.id),
    claimToken,
    credentials: {
      apiKey: String(row.api_key),
      authorization: row.auth_header ? String(row.auth_header) : undefined,
      cookie: row.cookie ? String(row.cookie) : undefined,
      userId: row.provider_user_id ? String(row.provider_user_id) : undefined,
    },
  };
  return session;
}

async function renewOneOverSessionLease(session: OneOverPoolSession): Promise<void> {
  await db.query(
    `UPDATE oneover_session_pool
     SET lease_expires_at = NOW() + INTERVAL '${ONEOVER_SESSION_LEASE_MINUTES} minutes'
     WHERE id = $1 AND claim_token = $2 AND status = 'available'`,
    [session.id, session.claimToken]
  );
}

async function releaseOneOverSession(session: OneOverPoolSession): Promise<void> {
  await db.query(
    `UPDATE oneover_session_pool
     SET active_jobs = 0, claim_token = NULL, claimed_at = NULL, lease_expires_at = NULL
     WHERE id = $1 AND claim_token = $2`,
    [session.id, session.claimToken]
  );
}

async function markOneOverSessionDead(session: OneOverPoolSession): Promise<void> {
  await db.query(
    `UPDATE oneover_session_pool
     SET status = 'dead', dead_at = NOW(), active_jobs = 0,
       claim_token = NULL, claimed_at = NULL, lease_expires_at = NULL
     WHERE id = $1 AND claim_token = $2`,
    [session.id, session.claimToken]
  );
}

async function getOneOverPoolStats(): Promise<{ available: number; busy: number; dead: number }> {
  await ensureOneOverPool();
  const result = await dbq(`
    SELECT status,
           COUNT(*) AS count,
           COUNT(*) FILTER (WHERE claim_token IS NOT NULL AND lease_expires_at > NOW()) AS active_jobs
    FROM oneover_session_pool
    GROUP BY status
  `);
  const stats = { available: 0, busy: 0, dead: 0 };
  for (const row of result.rows) {
    if (row.status === 'available') stats.available = Number(row.count);
    if (row.status === 'dead') stats.dead = Number(row.count);
    stats.busy += Number(row.active_jobs);
  }
  return stats;
}

async function hasAvailableOneOverSession(): Promise<boolean> {
  await ensureOneOverPool();
  const result = await dbq(
    `SELECT 1 FROM oneover_session_pool
     WHERE status = 'available' AND provider_user_id IS NOT NULL
       AND (claim_token IS NULL OR lease_expires_at <= NOW())
     LIMIT 1`
  );
  return result.rows.length > 0;
}

// ─── Generate Cooldown ────────────────────────────────────────────────────────

const GEN_COOLDOWN_MS = 0; // cooldown dinonaktifkan
const lastGenSuccessAt = new Map<number, number>();

function getCooldownRemainingMs(userId: number): number {
  const last = lastGenSuccessAt.get(userId);
  if (last === undefined) return 0;
  return Math.max(0, GEN_COOLDOWN_MS - (Date.now() - last));
}

function formatCooldown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return m > 0 ? `${m} menit ${s} detik` : `${s} detik`;
}

function markGenSuccess(userId: number): void {
  lastGenSuccessAt.set(userId, Date.now());
}

// Escape characters that break Telegram's legacy Markdown parser. Labels are
// free text (often emails like "a_b@x.com") and an unescaped `_`/`*`/`[`/`` ` ``
// makes Telegram reject the whole message with a 400 "can't parse entities".
function mdEscape(s: string): string {
  return s.replace(/([_*\[\]`])/g, '\\$1');
}

// Telegram rejects any single message over 4096 chars. Long lists (e.g. a pool
// of 150+ accounts) must be split into several messages. Sends `header` first,
// then packs `lines` into chunks that stay under the limit.
async function replyLong(ctx: any, header: string, lines: string[]): Promise<void> {
  const MAX = 3500; // safe margin under Telegram's 4096 limit
  let buf = header;
  for (const line of lines) {
    if (buf.length + line.length + 1 > MAX) {
      await ctx.reply(buf, { parse_mode: 'Markdown' });
      buf = line;
    } else {
      buf = buf ? `${buf}\n${line}` : line;
    }
  }
  if (buf) await ctx.reply(buf, { parse_mode: 'Markdown' });
}

async function getKlingUsageToday(dbUserId: number): Promise<number> {
  const res = await db.query(
    `SELECT count FROM kling_daily_usage WHERE user_id = $1 AND usage_date = CURRENT_DATE`,
    [dbUserId]
  );
  return parseInt(res.rows[0]?.count ?? '0');
}

async function incrementKlingUsage(dbUserId: number): Promise<number> {
  const res = await db.query(
    `INSERT INTO kling_daily_usage (user_id, usage_date, count)
     VALUES ($1, CURRENT_DATE, 1)
     ON CONFLICT (user_id, usage_date) DO UPDATE
       SET count = kling_daily_usage.count + 1
     RETURNING count`,
    [dbUserId]
  );
  return parseInt(res.rows[0]?.count ?? '1');
}

const bot = new Telegraf(BOT_TOKEN);
const handleSeedance2Audio = createSeedanceAudioHandler({
  getSession, setSession, download: downloadTelegramFileBuffer,
});
registerChinaApiAdmin(bot, chinaKeyPool, requireAdmin);
registerAlrizAdmin(bot, alrizKeyPool, requireAdmin);
registerVivareelAdmin(bot, vivareelKeyPool, requireAdmin);
registerDeapiAdmin(bot, deapiKeyPool, requireAdmin);
registerVeniceAdmin(bot, veniceKeyPool, requireAdmin);
registerNewtakeAdmin(bot, newtakeAccountPool, requireAdmin);
const picsartTokenStore = new PicsartTokenStore(db);
registerPicsartTokenAdmin(bot, {
  requireAdmin,
  add: entry => picsartTokenStore.add(entry),
  categorize: id => picsart.categorizeAccount(id),
  send: (ctx, text) => retryTelegramRateLimit(() => ctx.reply(text)),
  download: async (fileId, maxBytes) => {
    const link = await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: maxBytes,
    });
    return Buffer.from(response.data);
  },
});
registerOctopusxAdmin(bot, octopusxStore, requireAdmin);
registerVgenvAdmin(bot, vgenvKeyPool, requireAdmin);
registerNewtakeMcpAdmin(bot, newtakeMcpOAuth, requireAdmin);
const microdramaStore = new PgDramaStore(db);
function registerLegacyMicrodrama() {
registerMicrodrama(bot, microdramaStore, requireAdmin, async owner => {
  const result = await db.query('SELECT is_admin FROM users WHERE telegram_id=$1', [owner]);
  return result.rows[0]?.is_admin === true;
}, async (project, video) => {
  const caption = `${project.plan!.title}\nMicrodrama • ~20 detik • 9:16 • native audio • tanpa upscale`;
  if (video.length <= 48 * 1024 * 1024) {
    try {
      const result = await bot.telegram.sendVideo(project.chat, { source: video, filename: 'microdrama.mp4' },
        { caption, supports_streaming: true });
      return result.video.file_id;
    } catch {
      // Delivery fallback only. Never generate another clip because a Telegram upload failed.
      try {
        const result = await bot.telegram.sendDocument(project.chat, { source: video, filename: 'microdrama.mp4' }, { caption });
        return result.document.file_id;
      } catch {}
    }
  }
  const url = await publishMedia(video, true);
  await bot.telegram.sendMessage(project.chat, `${caption}\n\nDownload sementara (segera simpan):\n${url}`);
  return undefined;
}, { renderer: new PooledDeapiRenderer(deapiKeyPool), commands: ['microdramatest', 'microdramateststatus'] });
}
registerEpisode(bot, microdramaStore, requireAdmin, async owner => {
  const r = await db.query('SELECT is_admin FROM users WHERE telegram_id=$1', [owner]);
  return r.rows[0]?.is_admin === true;
}, new DeapiEpisodeApi(deapiKeyPool), async (project, files) => {
  const e = project.episode;
  const overrides = e.shots.filter(w => w.takes[w.accepted!]?.quality?.overridden).length;
  const caption = `${e.bible!.title}\nEpisode • ${e.minutes} menit • 9:16 • native audio • tanpa upscale` +
    (overrides ? `\n${overrides} shot diterima manual meski ada catatan QA.` : '');
  let sent = false;
  if ((await fsp.stat(files.video)).size <= 48 * 1024 * 1024) {
    try {
      const r = await bot.telegram.sendVideo(project.chat, { source: createReadStream(files.video), filename: 'episode.mp4' },
        { caption, supports_streaming: true });
      project.fileId = r.video.file_id; sent = true;
    } catch {
      try {
        const r = await bot.telegram.sendDocument(project.chat, { source: createReadStream(files.video), filename: 'episode.mp4' }, { caption });
        project.fileId = r.document.file_id; sent = true;
      } catch {}
    }
  }
  if (!sent) {
    const url = await publishEpisodeFile(files.video);
    await bot.telegram.sendMessage(project.chat, `${caption}\n\nDownload sementara 24 jam (hilang jika server restart; segera simpan):\n${url}`);
  }
  if ((await fsp.stat(files.subtitles)).size) await bot.telegram.sendDocument(project.chat,
    { source: createReadStream(files.subtitles), filename: 'episode-id.srt' }, { caption: 'Subtitle dari transkripsi audio hasil render; periksa kembali nama dan ejaan.' });
}, { inspect: async (project, shot, file, note) => {
  const caption = `Pratinjau shot ${shot} yang perlu keputusan admin.\n${note}`.slice(0, 1000);
  try {
    if ((await fsp.stat(file)).size > 48 * 1024 * 1024) throw new Error('REVIEW_SIZE');
    await bot.telegram.sendVideo(project.chat, { source: createReadStream(file), filename: `shot-${shot}.mp4` }, { caption, supports_streaming: true });
  } catch {
    const url = await publishEpisodeFile(file);
    await bot.telegram.sendMessage(project.chat, `${caption}\n\nPratinjau sementara (segera simpan):\n${url}`);
  }
} });
registerLegacyMicrodrama();

// Recognizes only genuine transient transport failures (DNS/socket/timeout).
// Kept deliberately narrow — matching by explicit error code, not free-text —
// so real upstream failures (Renderful/Freepik/DB "Network Error" strings) are
// NOT swallowed and still surface with a full stack trace.
const TRANSIENT_NET_CODES = new Set([
  'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ECONNABORTED',
  'EAI_AGAIN', 'ENOTFOUND', 'EPIPE', 'EHOSTUNREACH', 'ENETUNREACH',
]);
function isTransientNetworkError(err: unknown): boolean {
  const e = err as any;
  if (!e) return false;
  if (typeof e.code === 'string' && TRANSIENT_NET_CODES.has(e.code)) return true;
  // node-fetch surfaces low-level socket failures as FetchError{type:'system'}
  // carrying the underlying errno in `code`; only treat those as transient.
  if (e.type === 'system' && typeof e.errno === 'string' && TRANSIENT_NET_CODES.has(e.errno)) return true;
  if (/socket hang up/i.test(e.message || '')) return true;
  return false;
}

// ─── Picsart backend ──────────────────────────────────────────────────────────
picsart.initPicsart(db, (msg: string) => {
  console.error('[picsart]', msg);
  const owner = process.env.PICSART_OWNER_CHAT_ID;
  if (owner) bot.telegram.sendMessage(owner, msg).catch(() => {});
});


// ─── Session state ────────────────────────────────────────────────────────────

type Mode =
  | Seedance12Mode
  | NewtakeVideoMode
  | VgenvMode
  | 'genjutsu'
  | BudgetVideoMode
  | P2Mode
  | SmlP4Mode
  | PosbotSeedance25BotMode
  | Seedance25Edan480Mode
  | HappyWan45Mode
  | MageHappyWanMode
  | FloraHappyWan45BotMode
  | MagePixverse7Mode
  | MageSeedance26FlashMode
  | 'idle'
  | 'kling_wait_image'
  | 'kling_wait_video'
  | 'kling_wait_prompt'
  | 'klingp2_wait_image'
  | 'klingp2_wait_video'
  | 'klingp2_wait_prompt'
  | 'klingp3_wait_image'
  | 'klingp3_wait_video'
  | 'klingp3_wait_prompt'
  | 'klingp4_wait_image'
  | 'klingp4_wait_video'
  | 'klingp4_wait_prompt'
  | 'klingv3std_wait_image'
  | 'klingv3std_wait_video'
  | 'klingv3std_wait_prompt'
  | 'har_wait_ratio'
  | 'har_wait_image'
  | 'har_wait_video'
  | 'har_wait_prompt'
  | 'rw_wait_image'
  | 'rw_wait_prompt'
  | 'sora_wait_image'
  | 'sora_wait_prompt'
  | 'veofast_wait_image'
  | 'veofast_wait_prompt'
  | 'veolite_wait_image'
  | 'veolite_wait_prompt'
  | 'veo31_wait_image'
  | 'veo31_wait_prompt'
  | 'minimax_h3_wait_start_frame'
  | 'minimax_h3_wait_end_frame'
  | 'minimax_h3_wait_reference_video'
  | 'minimax_h3_wait_prompt'
  | 'gomni_wait_image'
  | 'gomni_wait_video'
  | 'gomni_wait_prompt'
  | 'chat_session'
  | 'seedream_wait_image'
  | 'seedream_wait_prompt'
  | 'gptimg_wait_image'
  | 'gptimg_wait_prompt'
  | 'floraimg_wait_prompt'
  | 'lipsync_wait_media'
  | 'lipsync_wait_audio'
  | 'audio_wait_prompt'
  | 'audio_wait_voice'
  | 'audio_wait_file'
  | 'picsart_i2v_wait_ratio'
  | 'picsart_i2v_wait_duration'
  | 'picsart_i2v_wait_image'
  | 'picsart_i2v_wait_prompt'
  | 'seedance_mini_edit_wait_ratio'
  | 'seedance_mini_edit_wait_video'
  | 'seedance_mini_edit_wait_image'
  | 'seedance_mini_edit_wait_prompt'
  | 'seedance_fast_edit_wait_ratio'
  | 'seedance_fast_edit_wait_video'
  | 'seedance_fast_edit_wait_image'
  | 'seedance_fast_edit_wait_prompt'
  | 'seedance_2_edit_wait_ratio'
  | 'seedance_2_edit_wait_video'
  | 'seedance_2_edit_wait_image'
  | 'seedance_2_edit_wait_prompt'
  | 'oneover_wait_image'
  | 'oneover_wait_prompt'
  | 'seedance25_flash_wait_media'
  | 'seedance25_flash_wait_prompt'
  | 'kling21_wait_image'
  | 'kling21_wait_prompt'
  | 'kling21p2_wait_image'
  | 'kling21p2_wait_prompt'
  | 'kgg_wait_image'
  | 'kgg_wait_video'
  | 'kgg_wait_prompt'
  | 'gomni11_flora_wait_ratio'
  | 'gomni11_flora_wait_image'
  | 'gomni11_flora_wait_prompt'
  | 'flora_minimax_h3_480_wait_ratio'
  | 'flora_minimax_h3_480_wait_image'
  | 'flora_minimax_h3_480_wait_prompt'
  | 'flora_wan_v3_480_wait_ratio'
  | 'flora_wan_v3_480_wait_image'
  | 'flora_wan_v3_480_wait_prompt'
  | 'flora_seedance_2_480_wait_ratio'
  | 'flora_seedance_2_480_wait_image'
  | 'flora_seedance_2_480_wait_prompt'
  | 'flora_seedance_2_5_480_wait_ratio'
  | 'flora_seedance_2_5_480_wait_image'
  | 'flora_seedance_2_5_480_wait_video_choice'
  | 'flora_seedance_2_5_480_wait_video'
  | 'flora_seedance_2_5_480_wait_duration'
  | 'flora_seedance_2_5_480_wait_prompt'
  | 'china_video_wait_ratio'
  | 'china_video_wait_image'
  | 'china_video_wait_prompt'
  | 'bytedance_upscale_wait_video'
  | 'img_wait_image'
  | 'img_wait_prompt'
  | 'topup_wait_custom';

type GenerationDraftKind =
  | 'seedance12'
  | 'newtake_video'
  | 'vgenv'
  | 'genjutsu'
  | 'kling'
  | 'klingp2'
  | 'klingp3'
  | 'klingp4'
  | 'klingv3std'
  | 'har_models'
  | 'kling21'
  | 'picsart_i2v'
  | 'oneover'
  | 'seedance25_flash'
  | 'kling45'
  | 'seedance25_edan_480'
  | 'happywan_45s'
  | 'mage_happywan_45s'
  | 'flora_happywan45'
  | 'mage_pixverse7'
  | 'mage_seedance26_flash'
  | 'runway'
  | 'sora'
  | 'veofast'
  | 'veolite'
  | 'veo31'
  | 'minimax_h3'
  | 'gomni'
  | 'image'
  | 'seedream'
  | 'gptimg'
  | 'flora_image'
  | 'lipsync'
  | 'audio'
  | 'bytedance_upscale'
  | 'kling21p2'
  | 'klinggiare'
  | 'gomni11_flora'
  | 'flora_minimax_h3_480'
  | 'flora_wan_v3_480'
  | 'flora_seedance_2_480'
  | 'flora_seedance_2_5_480'
  | 'china_video'
  | 'seedance25_p2'
  | 'seedance25_p4'
  | 'posbot_seedance25'
  | 'budget_video';
// Vgenv's draft is separate from the existing 15-second MiniMax wizard.

interface Session {
  vgenvDraft?: VgenvDraft;
  newtakeDraft?: NewtakeVideoDraft;
  activeModelControlId?: string;
  genjutsuDraft?: GenjutsuDraft;
  seedanceAudioDraft?: SeedanceAudioDraft;
  mode: Mode;
  budgetVideo?: BudgetVideoDraft;
  seedance25P2?: P2Draft;
  smlP4Draft?: SmlP4Draft;
  posbotSeedance25Draft?: PosbotSeedance25Draft;
  seedance25Edan480Draft?: Seedance25Edan480Draft;
  happyWan45Draft?: HappyWan45Draft;
  mageHappyWanDraft?: MageHappyWanDraft;
  floraHappyWan45Draft?: FloraHappyWan45Draft;
  magePixverse7Draft?: MagePixverse7Draft;
  mageSeedance26FlashDraft?: MageSeedance26FlashDraft;
  chinaVideoModel?: ChinaVideoModelKey;
  chinaVideoRatio?: ChinaVideoRatio;
  chinaVideoImageUrl?: string;
  // Menandai wizard generate yang masih dikonfigurasi, termasuk langkah rasio/
  // durasi sebelum mode berubah menjadi *_wait_*. Satu user hanya boleh
  // mengisi satu draft agar media/prompt tidak bisa tertukar.
  generationDraft?: boolean;
  seedance12Draft?: Seedance12Draft;
  generationDraftKind?: GenerationDraftKind;
  dbUserId?: number;
  dbUsername?: string;
  dbIsAdmin?: boolean;
  assignedKeys?: string[];
  keyIndex?: number;
  characterUrl?: string;
  klingCharacterFileId?: string;
  klingVideoFileId?: string;
  // P2/P3 retain public identities while sharing the P5 Standard backend.
  characterUrlP2?: string;
  klingP2ImageFileId?: string;
  klingP2VideoFileId?: string;
  klingP2VideoDuration?: number;
  characterUrlP3?: string;
  klingP3ImageFileId?: string;
  klingP3VideoFileId?: string;
  klingP3VideoDuration?: number;
  klingP3Standard?: boolean;
  klingP4ImageFileId?: string;
  klingP4VideoFileId?: string;
  klingP4VideoDuration?: number;
  klingV3StdImageFileId?: string;
  klingV3StdVideoFileId?: string;
  klingV3StdVideoDuration?: number;
  harModel?: HarModelKey;
  harRatio?: HarAspectRatio;
  harImageFileId?: string;
  harVideoFileId?: string;
  harVideoMime?: string;
  harVideoDuration?: number;
  // Runway Gen-4.5 wizard state (image-to-video only)
  rwDuration?: number;
  rwRatio?: string;
  rwImageUrl?: string;
  // Sora 2 wizard state (text-to-video or image-to-video)
  soraInputMode?: 'i2v' | 't2v';
  soraDuration?: number;
  soraRatio?: string;
  soraImageUrl?: string;
  // Veo 3.1 Fast (SnapGen) wizard state (text-to-video or image-to-video)
  veofastInputMode?: 'i2v' | 't2v';
  veofastImageUrl?: string;
  veofastRatio?: string;
  // Veo 3.1 Lite (SnapGen) wizard state (text-to-video or image-to-video)
  veoliteInputMode?: 'i2v' | 't2v';
  veoliteImageUrl?: string;
  veoliteRatio?: string;
  veo31InputMode?: 'i2v' | 't2v';
  veo31ImageUrl?: string;
  veo31Ratio?: picsart.Veo31LiteAspectRatio;
  // MiniMax H3 Max wizard state.
  minimaxH3InputMode?: 'i2v' | 'start_end' | 'reference_video';
  minimaxH3Ratio?: picsart.MinimaxH3AspectRatio;
  minimaxH3Resolution?: picsart.MinimaxH3OutputResolution;
  minimaxH3StartFrameUrl?: string;
  minimaxH3EndFrameUrl?: string;
  minimaxH3ReferenceVideoUrl?: string;
  // Gemini Omni wizard state (legacy or new 1.2 model)
  gomniModel?: 'legacy' | '1.2';
  gomniInputMode?: 'i2v' | 't2v' | 'v2v';
  gomniDuration?: number;
  gomniRatio?: string;
  gomniResolution?: picsart.PicsartExportResolution;
  gomniImageUrl?: string;
  gomniImageUrls?: string[];
  gomniVideoUrl?: string;
  // Image generation wizard state (Picsart: Nano Banana Pro / 2 / 2 Lite)
  imgModel?: 'nano-banana-pro' | 'nano-banana-2' | 'nano-banana-2-lite' | 'nano-banana-v3' | 'seedream-5.5';
  imgPriceKey?: 'nb_pro' | 'nb_2' | 'nb_2lite' | 'mage_banana3_8k' | 'mage_seedream55_4k';
  imgRatio?: string;
  imgInputMode?: 'i2i' | 't2i';
  imgImageUrls?: string[];
  // Seedream 2.7 4K wizard state
  seedreamRatio?: string;
  seedreamImageUrls?: string[];
  // GPT Image 2 wizard state
  gptimgRatio?: string;
  gptimgImageUrls?: string[];
  gptimgModel?: picsart.GptImage25Model;
  // Flora image generation wizard state
  floraImageModelId?: string;
  floraImageModelLabel?: string;
  // Lipsync wizard state
  lipsyncModelId?: string;
  lipsyncModelLabel?: string;
  lipsyncMediaType?: 'image' | 'video';
  lipsyncMediaFileId?: string;
  lipsyncAudioFileId?: string;
  lipsyncAudioMime?: string;
  // Audio generation/transcription wizard state
  audioModelId?: string;
  audioModelLabel?: string;
  audioModelMode?: 'generate' | 'transcribe';
  audioModelIndex?: number;
  audioVoiceId?: string;
  audioVoiceLabel?: string;
  // Picsart image-to-video wizard state
  picsartI2vModel?: picsart.PicsartI2vModelKey;
  picsartI2vRatio?: picsart.WanV3AspectRatio;
  picsartI2vHappyWanAspectRatio?: picsart.HappyWanAspectRatio;
  picsartI2vDuration?: Kling4Duration;
  picsartI2vDisplayLabel?: string;
  picsartI2vImageUrl?: string;
  picsartI2vImageUrls?: string[];
  picsartSeedanceImageFileIds?: string[];
  picsartI2vVideoFileId?: string;
  picsartI2vVideoMode?: 'feature' | 'base';
  picsartI2vDraftId?: string;
  picsartI2vPendingImages?: number;
  picsartI2vFrameMessageIds?: number[];
  picsartI2vPriceKey?: 'picsart_wan_v3';
  // Separate Seedance 2 Mini Video Edit wizard state.
  seedanceMiniEditRatio?: picsart.WanV3AspectRatio;
  seedanceMiniEditVideoFileId?: string;
  seedanceMiniEditVideoMime?: string;
  seedanceMiniEditImageFileId?: string;
  seedanceMiniEditImageFileIds?: string[];
  // Separate Seedance 2 Fast Video Edit wizard state.
  seedanceFastEditRatio?: picsart.WanV3AspectRatio;
  seedanceFastEditVideoFileId?: string;
  seedanceFastEditVideoMime?: string;
  seedanceFastEditImageFileId?: string;
  seedanceFastEditImageFileIds?: string[];
  // Separate Seedance 2 Video Edit wizard state.
  seedance2EditRatio?: picsart.WanV3AspectRatio;
  seedance2EditVideoFileId?: string;
  seedance2EditVideoMime?: string;
  seedance2EditImageFileId?: string;
  seedance2EditImageFileIds?: string[];
  // Seedance 2.5 media wizard stores Telegram file IDs, not bot-token download URLs.
  oneoverImageUrl?: string;
  seedance25ImageFileIds?: string[];
  seedance25ImageFileSizes?: number[];
  seedance25Videos?: Seedance25Media[];
  seedance25Audios?: Seedance25Media[];
  seedance25PendingUploads?: number;
  seedance25VideoFileId?: string;
  seedance25VideoMime?: string;
  seedance25Ratio?: picsart.SeedanceAspectRatio;
  seedance25Settings?: Seedance25Settings;
  seedance25Step?: 'mode' | 'audio' | 'ratio' | 'media' | 'prompt';
  seedance25FlashDraftId?: string;
  seedance25FlashProvider?: 'picsart' | 'p3_i2v' | 'api_finder_26_flash' | 'flora_kling45';
  seedance25FlashRatio?: picsart.Seedance25FlashAspectRatio;
  seedance26Ratio?: ApiFinderSeedance26FlashRatio;
  kling45Ratio?: FloraKling45Ratio;
  seedance25P3Duration?: 30;
  seedance25FlashImageFileIds?: string[];
  seedance25FlashVideos?: Seedance25Media[];
  seedance25FlashAudios?: Seedance25Media[];
  seedance25FlashPendingUploads?: number;
  // Kling 2.1 Pro (10-second image-to-video) wizard state
  kling21ImageUrl?: string;
  kggDraft?: { model: 'k45' | 'mc'; imageFileId?: string; videoFileId?: string; videoMs?: number };
  // Public Kling 2.1 P2 (10-second image-to-video) wizard state
  kling21P2ImageUrl?: string;
  // Flora Gemini Omni Flash 1.1 (10-second 1080p image-to-video) wizard state
  gomni11FloraRatio?: '9:16' | '16:9';
  gomni11FloraImageUrl?: string;
  // Independent Flora native 480p image-to-video wizard state.
  floraMinimaxH3480Ratio?: Flora480AspectRatio;
  floraMinimaxH3480ImageUrl?: string;
  floraWanV3480Ratio?: Flora480AspectRatio;
  floraWanV3480ImageUrl?: string;
  floraSeedance2480Ratio?: Flora480AspectRatio;
  floraSeedance2480ImageUrl?: string;
  floraSeedance2480ImageFileIds?: string[];
  floraSeedance2480DraftId?: string;
  floraSeedance2480VideoFileId?: string;
  floraSeedance2480VideoMime?: string;
  floraSeedance2480VideoPending?: boolean;
  floraSeedance25480Ratio?: Flora480AspectRatio;
  floraSeedance25480ImageUrl?: string;
  floraSeedance25480Duration?: 10 | 15 | 30;
  floraSeedance25480DraftId?: string;
  floraSeedance25480VideoFileId?: string;
  floraSeedance25480VideoMime?: string;
  floraSeedance25480VideoDuration?: number;
  floraSeedance25480VideoPending?: boolean;
  // Chat AI wizard state (multi-turn conversation)
  chatModel?: string;
  chatHistory?: Array<{ role: string; content: string }>;
}

const sessions = new Map<number, Session>();

const MAX_PARALLEL_GENERATIONS_PER_USER = 3;

// Jumlah generate yang sedang berjalan per dbUserId (anti balapan & double-charge).
// Semua model berbagi limit yang sama supaya user bisa mencampur model tanpa
// melampaui saldo atau kapasitas akun.
const generating = new Map<number, number>();

function releaseGenerating(dbUserId: number): void {
  const n = (generating.get(dbUserId) ?? 0) - 1;
  if (n <= 0) generating.delete(dbUserId);
  else generating.set(dbUserId, n);
}

type ChargeResult = { ok: true } | { ok: false; reason: 'busy' | 'insufficient' | 'error' };

// Kunci in-flight (SINKRON, sebelum await pertama → aman balapan) + potong saldo
// atomik. WAJIB dipanggil paling awal di tiap run*. Kalau gagal, kunci dilepas.
// `maxConcurrent` = berapa job bersamaan yang diizinkan untuk user ini (default 1).
async function beginCharge(
  dbUserId: number,
  price: number,
  maxConcurrent = MAX_PARALLEL_GENERATIONS_PER_USER,
  debit: () => Promise<boolean> = () => deductSaldo(dbUserId, price)
): Promise<ChargeResult> {
  if ((generating.get(dbUserId) ?? 0) >= maxConcurrent) return { ok: false, reason: 'busy' };
  generating.set(dbUserId, (generating.get(dbUserId) ?? 0) + 1); // sinkron sebelum await pertama
  try {
    const ok = await debit();
    if (!ok) { releaseGenerating(dbUserId); return { ok: false, reason: 'insufficient' }; }
    return { ok: true };
  } catch (e) {
    releaseGenerating(dbUserId);
    return { ok: false, reason: 'error' };
  }
}

function chargeFailMsg(reason: 'busy' | 'insufficient' | 'error', price: number): string {
  return reason === 'busy'
    ? `⏳ Maksimal ${MAX_PARALLEL_GENERATIONS_PER_USER} proses generate aktif dalam waktu yang sama. Tunggu salah satu selesai dulu ya.`
    : reason === 'insufficient'
      ? `❌ Saldo kamu tidak cukup (butuh ${formatRupiah(price)}).\n\nKetik /topup untuk isi saldo, atau /saldo untuk cek.`
      : '⚠️ Gagal memproses saldo. Coba lagi sebentar ya.';
}

function getSession(userId: number): Session {
  if (!sessions.has(userId)) sessions.set(userId, { mode: 'idle' });
  return sessions.get(userId)!;
}

function setSession(userId: number, data: Partial<Session>) {
  const current = getSession(userId);
  const generationCompleted = data.mode === 'idle'
    && current.generationDraft === true
    && GENERATION_DRAFT_MODES.has(current.mode);
  sessions.set(userId, {
    ...current,
    ...data,
    ...(generationCompleted ? { generationDraft: false, generationDraftKind: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('vgenv_') ? { vgenvDraft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('s12_') ? { seedance12Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('ntvideo_') ? { newtakeDraft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('s25p4_') ? { smlP4Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('seedance25_edan_480_') ? { seedance25Edan480Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('happywan_45s_') ? { happyWan45Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('mage_hw45_') ? { mageHappyWanDraft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('flora_happywan45_') ? { floraHappyWan45Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('mage_pixverse7_') ? { magePixverse7Draft: undefined } : {}),
    ...(data.mode && !data.mode.startsWith('mage_s26f_') ? { mageSeedance26FlashDraft: undefined } : {}),
  });
}

const GENERATION_DRAFT_MODES = new Set<Mode>([
  's12_ratio', 's12_images', 's12_prompt',
  'ntvideo_ratio', 'ntvideo_images', 'ntvideo_prompt',
  'vgenv_ratio', 'vgenv_image', 'vgenv_prompt',
  'genjutsu',
  'budget_video_ratio', 'budget_video_media', 'budget_video_image', 'budget_video_video', 'budget_video_end', 'budget_video_prompt',
  's25p2_wait_ratio', 's25p2_wait_media', 's25p2_wait_prompt',
  's25p4_ratio', 's25p4_images', 's25p4_prompt',
  'seedance25_edan_480_wait_image', 'seedance25_edan_480_wait_prompt',
  'happywan_45s_wait_ratio', 'happywan_45s_wait_image',
  'mage_hw45_wait_ratio', 'mage_hw45_wait_image',
  'flora_happywan45_wait_ratio', 'flora_happywan45_wait_prompt',
  'mage_pixverse7_wait_ratio', 'mage_pixverse7_wait_media',
  'mage_s26f_wait_ratio', 'mage_s26f_wait_input',
  'posbot_s25_wait_ratio', 'posbot_s25_wait_media', 'posbot_s25_wait_prompt',
  'china_video_wait_ratio', 'china_video_wait_image', 'china_video_wait_prompt',
  'kling_wait_image', 'kling_wait_video', 'kling_wait_prompt',
  'klingp2_wait_image', 'klingp2_wait_video', 'klingp2_wait_prompt',
  'klingp3_wait_image', 'klingp3_wait_video', 'klingp3_wait_prompt',
  'klingp4_wait_image', 'klingp4_wait_video', 'klingp4_wait_prompt',
  'klingv3std_wait_image', 'klingv3std_wait_video', 'klingv3std_wait_prompt',
  'har_wait_ratio', 'har_wait_image', 'har_wait_video', 'har_wait_prompt',
  'rw_wait_image', 'rw_wait_prompt', 'sora_wait_image', 'sora_wait_prompt',
  'veofast_wait_image', 'veofast_wait_prompt', 'veolite_wait_image', 'veolite_wait_prompt',
  'veo31_wait_image', 'veo31_wait_prompt',
  'minimax_h3_wait_start_frame', 'minimax_h3_wait_end_frame',
  'minimax_h3_wait_reference_video', 'minimax_h3_wait_prompt',
  'gomni_wait_image', 'gomni_wait_video', 'gomni_wait_prompt',
  'seedream_wait_image', 'seedream_wait_prompt', 'gptimg_wait_image', 'gptimg_wait_prompt',
  'floraimg_wait_prompt', 'lipsync_wait_media', 'lipsync_wait_audio',
  'audio_wait_prompt', 'audio_wait_voice', 'audio_wait_file',
  'picsart_i2v_wait_ratio', 'picsart_i2v_wait_duration', 'picsart_i2v_wait_image', 'picsart_i2v_wait_prompt',
  'seedance_mini_edit_wait_ratio', 'seedance_mini_edit_wait_video',
  'seedance_mini_edit_wait_image', 'seedance_mini_edit_wait_prompt',
  'seedance_fast_edit_wait_ratio', 'seedance_fast_edit_wait_video',
  'seedance_fast_edit_wait_image', 'seedance_fast_edit_wait_prompt',
  'seedance_2_edit_wait_ratio', 'seedance_2_edit_wait_video',
  'seedance_2_edit_wait_image', 'seedance_2_edit_wait_prompt',
  'oneover_wait_image', 'oneover_wait_prompt', 'seedance25_flash_wait_media', 'seedance25_flash_wait_prompt',
  'kling21_wait_image', 'kling21_wait_prompt',
  'kling21p2_wait_image', 'kling21p2_wait_prompt',
  'kgg_wait_image', 'kgg_wait_video', 'kgg_wait_prompt',
  'gomni11_flora_wait_ratio', 'gomni11_flora_wait_image', 'gomni11_flora_wait_prompt',
  'flora_minimax_h3_480_wait_ratio', 'flora_minimax_h3_480_wait_image', 'flora_minimax_h3_480_wait_prompt',
  'flora_wan_v3_480_wait_ratio', 'flora_wan_v3_480_wait_image', 'flora_wan_v3_480_wait_prompt',
  'flora_seedance_2_480_wait_ratio', 'flora_seedance_2_480_wait_image', 'flora_seedance_2_480_wait_prompt',
  'flora_seedance_2_5_480_wait_ratio', 'flora_seedance_2_5_480_wait_image',
  'flora_seedance_2_5_480_wait_video_choice', 'flora_seedance_2_5_480_wait_video',
  'flora_seedance_2_5_480_wait_duration', 'flora_seedance_2_5_480_wait_prompt',
  'bytedance_upscale_wait_video',
  'img_wait_image', 'img_wait_prompt',
]);

function generationDraftKindForStart(data: string): GenerationDraftKind | undefined {
  if (data === 'mode_ntvideo' || data === 'mode_ntvideo_magi' || data === 'mode_ntvideo_standard') return 'newtake_video';
  if (data === 'mode_vgenv_h3') return 'vgenv';
  if (data.startsWith('mode_bvideo_') && isBudgetVideoModel(data.slice('mode_bvideo_'.length))) return 'budget_video';
  if (data.startsWith('mode_china_') && isChinaVideoModel(data.slice('mode_china_'.length))) return 'china_video';
  if (data.startsWith('mode_har_') && Object.hasOwn(HAR_MODELS, data.slice(9))) return 'har_models';
  if (data.startsWith('mode_pi2v_')) return 'picsart_i2v';
  if (data.startsWith('floraimg_select_')) return 'flora_image';
  if (data.startsWith('lipsync_select_')) return 'lipsync';
  if (data.startsWith('audio_select_')) return 'audio';
  const kinds: Record<string, GenerationDraftKind> = {
    mode_kling: 'kling',
    mode_klingp2: 'klingp2',
    mode_klingp3: 'klingp3',
    mode_klingmcstd: 'klingp3',
    mode_klingp4: 'klingp4',
    mode_klingv3std: 'klingv3std',
    mode_kling21: 'kling21',
    mode_kling21p2: 'kling21p2',
    mode_kgg_k45: 'klinggiare',
    mode_kgg_mc: 'klinggiare',
    mode_gomni11_flora: 'gomni11_flora',
    mode_flora_minimax_h3_480: 'flora_minimax_h3_480',
    mode_flora_wan_v3_480: 'flora_wan_v3_480',
    mode_flora_seedance_2_480: 'flora_seedance_2_480',
    mode_flora_seedance_2_5_480: 'flora_seedance_2_5_480',
    mode_oneover_seedance25: 'oneover',
    mode_seedance25_flash: 'seedance25_flash',
    mode_seedance26_flash: 'seedance25_flash',
    mode_api_finder_kling45: 'kling45',
    mode_seedance12: 'seedance12',
    mode_seedance25_flash_edanbot: 'seedance25_flash',
    mode_genjutsu: 'genjutsu',
    mode_seedance25_p2: 'seedance25_p2',
    mode_seedance25_flash_p2_15: 'seedance25_p2',
    mode_seedance25_flash_p2_30: 'seedance25_p2',
    mode_seedance25_p4: 'seedance25_p4',
    mode_seedance25_edan_480: 'seedance25_edan_480',
    mode_happywan_45s: 'happywan_45s',
    mode_mage_happywan_45s: 'mage_happywan_45s',
    mode_flora_happywan45: 'flora_happywan45',
    mode_mage_pixverse7: 'mage_pixverse7',
    mode_mage_seedance26_flash: 'mage_seedance26_flash',
    mode_posbot_s25_i2v: 'seedance25_flash',
    mode_posbot_s25_r2v: 'posbot_seedance25',
    mode_seedance_mini_edit: 'picsart_i2v',
    mode_seedance_fast_edit: 'picsart_i2v',
    mode_seedance_2_edit: 'picsart_i2v',
    mode_rw: 'runway',
    mode_sora: 'sora',
    mode_veofast: 'veofast',
    mode_veolite: 'veolite',
    mode_veo31: 'veo31',
    mode_gomni: 'gomni',
    mode_gomni12: 'gomni',
    mode_nbpro: 'image',
    mode_nb2: 'image',
    mode_mage_banana3: 'image',
    mode_mage_seedream55: 'image',
    mode_nb2lite: 'image',
    mode_seedream: 'seedream',
    mode_gptimg: 'gptimg',
    mode_gpt25_sunburst: 'gptimg',
    mode_gpt25_flare: 'gptimg',
    mode_bytedance_upscale: 'bytedance_upscale',
  };
  return kinds[data];
}

function generationDraftKindForContinuation(data: string): GenerationDraftKind | undefined {
  if (data.startsWith('kling45_')) return 'kling45';
  if (data.startsWith('s12_')) return 'seedance12';
  if (data.startsWith('ntvideo_')) return 'newtake_video';
  if (data.startsWith('vgenv_')) return 'vgenv';
  if (data.startsWith('genjutsu_')) return 'genjutsu';
  if (data.startsWith('bvideo_')) return 'budget_video';
  if (data.startsWith('s25p2_')) return 'seedance25_p2';
  if (data.startsWith('s25p4_')) return 'seedance25_p4';
  if (data.startsWith('happywan_45s_ratio_')) return 'happywan_45s';
  if (data.startsWith('mage_hw45_ratio_')) return 'mage_happywan_45s';
  if (data.startsWith('flora_happywan45_ratio_')) return 'flora_happywan45';
  if (data.startsWith('mage_pixverse7_ratio_')) return 'mage_pixverse7';
  if (data.startsWith('mage_s26f_ratio_')) return 'mage_seedance26_flash';
  if (data.startsWith('pb25_')) return 'posbot_seedance25';
  if (data.startsWith('china_ratio_')) return 'china_video';
  if (data.startsWith('har_ratio_')) return 'har_models';
  if (data.startsWith('rw_')) return 'runway';
  if (data.startsWith('so_')) return 'sora';
  if (data.startsWith('vf_')) return 'veofast';
  if (data.startsWith('vl_')) return 'veolite';
  if (data.startsWith('v31_')) return 'veo31';
  if (data.startsWith('go_')) return 'gomni';
  if (data.startsWith('img_')) return 'image';
  if (data.startsWith('sdm_')) return 'seedream';
  if (data.startsWith('gi_')) return 'gptimg';
  if (data.startsWith('picsart_ratio_')) return 'picsart_i2v';
  if (data.startsWith('picsart_duration_')) return 'picsart_i2v';
  if (data.startsWith('picsart_i2v_')) return 'picsart_i2v';
  if (data.startsWith('seedance_edit_')) return 'picsart_i2v';
  if (data.startsWith('seedance_fast_edit_')) return 'picsart_i2v';
  if (data.startsWith('seedance_2_edit_')) return 'picsart_i2v';
  if (data.startsWith('seedance25_p3_i2v_')) return 'seedance25_flash';
  if (data.startsWith('seedance26_flash_')) return 'seedance25_flash';
  // Flash has its own active draft kind; keep it ahead of the broad OneOver prefix.
  if (data.startsWith('seedance25_flash_')) return 'seedance25_flash';
  if (data.startsWith('seedance25_')) return 'oneover';
  if (data === 'seedance25_inputs_done') return 'oneover';
  if (data.startsWith('audio_voice_')) return 'audio';
  if (data.startsWith('flora480_minimax_')) return 'flora_minimax_h3_480';
  if (data.startsWith('flora480_wan_')) return 'flora_wan_v3_480';
  if (data.startsWith('flora480_seedance_')) return 'flora_seedance_2_480';
  if (data.startsWith('flora480_seedance25_')) return 'flora_seedance_2_5_480';
  return undefined;
}

function generationDraftBlockReason(userId: number): 'draft' | 'busy' | null {
  const session = getSession(userId);
  if (session.generationDraft === true || GENERATION_DRAFT_MODES.has(session.mode)) return 'draft';
  if (session.dbUserId && (generating.get(session.dbUserId) ?? 0) >= MAX_PARALLEL_GENERATIONS_PER_USER) return 'busy';
  return null;
}

function reserveGenerationDraft(userId: number, kind: GenerationDraftKind): 'draft' | 'busy' | null {
  const reason = generationDraftBlockReason(userId);
  if (reason) return reason;
  // Synchronous reservation: two rapid callback updates cannot both start a wizard.
  setSession(userId, { generationDraft: true, generationDraftKind: kind });
  return null;
}

function isGenerationEntryCallback(data: string): boolean {
  return generationDraftKindForStart(data) !== undefined
    || ['menu_kling_list', 'menu_banana21', 'menu_flora_image', 'menu_lipsync', 'menu_audio'].includes(data);
}

async function replyGenerationDraftBlock(ctx: any, reason: 'draft' | 'busy'): Promise<void> {
  if (reason === 'draft') {
    await ctx.reply(
      '⚠️ Kamu masih mengisi satu generate yang belum dikirim. Selesaikan inputnya dulu, atau ketik /menu untuk membatalkannya.\n\n' +
      'Setelah statusnya “diproses”, kamu bisa langsung mulai model lain secara paralel.'
    ).catch(() => {});
    return;
  }
  if (reason === 'busy') {
    await ctx.reply(
      `⏳ Kamu sudah memiliki ${MAX_PARALLEL_GENERATIONS_PER_USER} generate aktif. Tunggu salah satunya selesai dulu sebelum membuat job baru.`
    ).catch(() => {});
  }
}

function isLoggedIn(userId: number): boolean {
  return !!getSession(userId).dbUserId;
}

function getNextKey(userId: number): string {
  const session = getSession(userId);
  const keys = session.assignedKeys;
  if (!keys || keys.length === 0) return RENDERFUL_API_KEY!;
  const idx = (session.keyIndex ?? 0) % keys.length;
  setSession(userId, { keyIndex: idx + 1 });
  return keys[idx];
}

function isKeyExhaustedError(raw: string): boolean {
  const lower = raw.toLowerCase();
  // Renderful/fal.ai backend issues = their infrastructure, NOT the user's API key being bad.
  if (lower.includes('fal api account') || lower.includes('fal.ai') || lower.includes('user is locked')) return false;
  // 401 from Renderful = key invalid/revoked, rotate it out
  if (lower.includes('status code 401') || lower.includes('401')) return true;
  return lower.includes('quota') || lower.includes('exhausted') || lower.includes('limit exceeded')
    || lower.includes('rate limit') || lower.includes('insufficient') || lower.includes('402')
    || lower.includes('balance') || lower.includes('credit') || lower.includes('payment')
    || lower.includes('invalid key') || lower.includes('invalid api key') || lower.includes('invalid_api_key')
    || lower.includes('unauthorized');
}

function isNotFoundError(raw: string): boolean {
  const lower = raw.toLowerCase();
  return lower.includes('not found') || lower.includes('404') || lower.includes('no such');
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function handleDeadKey(userId: number, deadKey: string): Promise<void> {
  const session = getSession(userId);
  if (!session.dbUserId) return;
  console.log(`[${userId}] Key exhausted, replacing: ${deadKey.slice(0, 10)}...`);
  const newKey = await replaceDeadKey(session.dbUserId, deadKey).catch(() => null);
  const updatedKeys = await getUserKeys(session.dbUserId).catch(() => session.assignedKeys ?? []);
  setSession(userId, { assignedKeys: updatedKeys, keyIndex: 0 });
  console.log(`[${userId}] Key replaced: ${newKey ? newKey.slice(0, 10) + '...' : 'no key available'}`);
}

async function findUserByTelegramId(tgId: number) {
  const res = await dbq('SELECT * FROM users WHERE telegram_id = $1 LIMIT 1', [tgId]);
  return res.rows[0] || null;
}

// Auto-register: user Telegram yang belum pernah ada → bikin akun baru saldo Rp0.
// Dipakai saat /start atau generate pertama. Aman terhadap balapan /start ganda.
async function getOrCreateTelegramUser(ctx: any, refTgId?: number) {
  const tgId = ctx.from.id;
  const existing = await findUserByTelegramId(tgId);
  if (existing) return existing;
  // Referral: hanya di-set SEKALI saat akun dibuat, tak bisa refer diri sendiri.
  let referredBy: number | null = null;
  if (refTgId && refTgId !== tgId) {
    const refUser = await findUserByTelegramId(refTgId).catch(() => null);
    if (refUser) referredBy = refUser.id;
  }
  const uname = 'tg_' + tgId;
  const email = 'tg_' + tgId + '@telegram.local';
  try {
    const res = await dbq(
      `INSERT INTO users (username, email, password_hash, is_admin, saldo, telegram_id, referred_by)
       VALUES ($1, $2, '', false, 0, $3, $4) RETURNING *`,
      [uname, email, tgId, referredBy]
    );
    return res.rows[0];
  } catch (e) {
    // Balapan: baris sudah dibuat pemanggil lain. Ambil saja.
    const again = await findUserByTelegramId(tgId);
    if (again) return again;
    throw e;
  }
}

function hydrateSession(userId: number, user: any): void {
  setSession(userId, {
    dbUserId: user.id,
    dbUsername: user.username,
    dbIsAdmin: user.is_admin === true,
  });
}

// Pastikan user teridentifikasi (auto-register kalau perlu). Sistem sekarang
// pay-per-generate: TAK ada cek langganan di sini — saldo dicek & dipotong
// per-model di dalam tiap fungsi generate (run*).
async function requireLogin(ctx: any, refTgId?: number): Promise<boolean> {
  const userId = ctx.from.id;
  const session = getSession(userId);
  if (session.dbUserId) return true;
  try {
    const user = await getOrCreateTelegramUser(ctx, refTgId);
    if (!user) { await ctx.reply('⚠️ Gagal memuat akun kamu. Coba /start lagi.'); return false; }
    hydrateSession(userId, user);
    return true;
  } catch (e: any) {
    console.error(`[${userId}] requireLogin error:`, e?.message ?? e);
    await ctx.reply('⚠️ Gagal memuat akun. Coba lagi nanti.');
    return false;
  }
}

// Cek admin: auto-hydrate akun dari telegram_id (login sudah dihapus),
// lalu cek flag is_admin LANGSUNG dari DB (bukan cache sesi — supaya user yang
// baru dijadikan admin langsung bisa pakai perintah admin tanpa restart bot).
async function requireAdmin(ctx: any): Promise<boolean> {
  if (!(await requireLogin(ctx))) return false;
  const session = getSession(ctx.from.id);
  const admin = session.dbUserId ? await isAdmin(session.dbUserId) : false;
  setSession(ctx.from.id, { dbIsAdmin: admin });
  if (!admin) {
    await ctx.reply('❌ Hanya admin yang bisa menggunakan perintah ini.');
    return false;
  }
  return true;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────


function extractOutputUrl(output: unknown): string {
  if (typeof output === 'string') return output;
  if (Array.isArray(output) && output.length > 0) return String(output[0]);
  if (output && typeof output === 'object') {
    const o = output as Record<string, unknown>;
    if (o.url) return String(o.url);
    if (o.image) return String(o.image);
    if (o.video) return String(o.video);
  }
  throw new Error(`Format output tidak dikenal: ${JSON.stringify(output)}`);
}

function translateError(raw: string): string {
  if (!raw) return 'Error tidak diketahui';
  if (raw.includes('InvalidImage.FrontBody'))
    return '❌ *Foto tidak valid*: Pastikan foto menampilkan *seluruh tubuh dari depan* (bukan close-up wajah).';
  if (raw.includes('InvalidImage.Resolution'))
    return '❌ *Resolusi foto tidak valid*: Gunakan foto dengan resolusi antara 200–4096 piksel.';
  if (raw.includes('InvalidImage.'))
    return `❌ *Foto tidak valid*: ${raw.split(':').slice(1).join(':').trim() || raw}`;
  if (raw.includes('InvalidVideo.NoHuman'))
    return '❌ *Video tidak valid*: Video harus mengandung *manusia yang terlihat jelas*.';
  if (raw.includes('InvalidVideo.FrontBody'))
    return '❌ *Video tidak valid*: Orang dalam video harus *menghadap ke depan*.';
  if (raw.includes('InvalidVideo.Resolution'))
    return '❌ *Resolusi video tidak valid*: Pastikan resolusi video antara 200–2048 piksel.';
  if (raw.includes('InvalidVideo.Duration'))
    return '❌ *Durasi video tidak valid*: Video harus berdurasi *2–30 detik*.';
  if (raw.includes('InvalidVideo.'))
    return `❌ *Video tidak valid*: ${raw.split(':').slice(1).join(':').trim() || raw}`;
  if (raw.includes('InvalidURL'))
    return '❌ *File tidak dapat diakses*: Gagal mengunduh file. Coba kirim file langsung ke bot.';
  if (raw.includes('InternalError.Algo'))
    return '❌ *Error internal model*: Konten foto/video tidak kompatibel. Coba dengan foto atau video yang berbeda.';
  if (raw.includes('Exhausted balance') || raw.includes('fal.ai') || raw.includes('User is locked'))
    return '❌ *Error*: Layanan AI sedang bermasalah. Coba lagi beberapa saat.';
  if (raw.toLowerCase().includes('developer account is disabled') || raw.toLowerCase().includes('account is disabled'))
    return '❌ *Error*: API key tidak aktif. Hubungi admin.';
  if (raw.includes('401') || raw.toLowerCase().includes('unauthorized'))
    return '❌ *API key tidak valid*: Key sudah diganti otomatis. Coba lagi dengan /menu';
  const short = raw.length > 200 ? raw.slice(0, 200) + '…' : raw;
  return `❌ Gagal: ${short}`;
}

// ─── Convert Telegram image URL to base64 data URI ───────────────────────────

function detectMime(buf: Buffer): { mime: string; ext: string } {
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47)
    return { mime: 'image/png', ext: 'png' };
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF)
    return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP')
    return { mime: 'image/webp', ext: 'webp' };
  return { mime: 'image/jpeg', ext: 'jpg' };
}

function detectAudioType(mimeHint: string): { mime: string; ext: string } {
  const extensions: Record<string, string> = {
    'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a',
    'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm',
    'audio/flac': 'flac', 'audio/x-flac': 'flac', 'audio/aac': 'aac',
  };
  const ext = extensions[mimeHint];
  if (!ext) throw new Error('UNSUPPORTED_AUDIO_REFERENCE_TYPE');
  return { mime: mimeHint, ext };
}

// Detect a VIDEO container — detectMime() only handles images and defaults unknown to jpeg,
// which would mislabel Telegram video bytes. Falls back to the source URL extension, then mp4.
function detectVideoType(buf: Buffer, sourceUrl?: string): { mime: string; ext: string } {
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.slice(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('qt')) return { mime: 'video/quicktime', ext: 'mov' };
    return { mime: 'video/mp4', ext: 'mp4' };
  }
  if (buf[0] === 0x1A && buf[1] === 0x45 && buf[2] === 0xDF && buf[3] === 0xA3)
    return { mime: 'video/webm', ext: 'webm' };
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'AVI ')
    return { mime: 'video/x-msvideo', ext: 'avi' };
  const m = (sourceUrl ?? '').toLowerCase().split('?')[0].match(/\.(mp4|m4v|mov|webm|avi|mkv)$/);
  if (m) {
    const ext = m[1];
    const map: Record<string, string> = {
      mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime',
      webm: 'video/webm', avi: 'video/x-msvideo', mkv: 'video/x-matroska',
    };
    return { mime: map[ext] ?? 'video/mp4', ext };
  }
  return { mime: 'video/mp4', ext: 'mp4' };
}

async function toDataUri(telegramUrl: string): Promise<string> {
  console.log(`Downloading from Telegram: ${telegramUrl}`);
  let res;
  try {
    res = await telegramHttp.get(telegramUrl, { responseType: 'arraybuffer', timeout: 60_000 });
  } catch (e: any) {
    console.error(`❌ Download gagal: ${e.message}`);
    throw new Error(`Gagal download dari Telegram: ${e.message}`);
  }
  const buf = Buffer.from(res.data);
  const { mime } = detectMime(buf);
  const b64 = buf.toString('base64');
  console.log(`  ✅ ${mime}, ${(buf.length / 1024).toFixed(1)} KB → base64 ${(b64.length / 1024).toFixed(0)} KB`);
  return `data:${mime};base64,${b64}`;
}

// ─── Self-hosted media links ────────────────────────────────────────────────
// When a result is too big to push through Telegram (or sending fails), we serve
// it from our own server and hand the user a link on OUR domain. This both hides
// the upstream provider (the user only ever sees our Railway URL) and sidesteps
// Telegram's ~50MB upload cap, since a download has no such limit.

const MEDIA_DIR = path.join(os.tmpdir(), 'tg-media');
const MEDIA_TTL_MS = 24 * 60 * 60 * 1000; // links live 24h
type MediaEntry = { filePath: string; filename: string; contentType: string; expiresAt: number };
const mediaStore = new Map<string, MediaEntry>();

// Base URL of our own server. Railway injects RAILWAY_PUBLIC_DOMAIN automatically;
// PUBLIC_BASE_URL lets you override it (e.g. a custom domain).
function publicBaseUrl(): string {
  const explicit = process.env.PUBLIC_BASE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const rw = process.env.RAILWAY_PUBLIC_DOMAIN;
  if (rw) return `https://${rw}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

function hasPublicMediaHost(): boolean {
  try {
    const url = new URL(publicBaseUrl());
    return url.protocol === 'https:' && !['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  } catch { return false; }
}

// Persist a result buffer to disk and return a public download link on our domain.
async function publishMedia(
  buf: Buffer,
  isVideo: boolean,
  sourceUrl?: string,
  includeExtension = false,
  mimeHint?: string,
  ttlMs = MEDIA_TTL_MS,
): Promise<string> {
  await fsp.mkdir(MEDIA_DIR, { recursive: true });
  // Derive the real format from the bytes (with the URL as a hint) so the link's
  // extension and Content-Type match the actual file (mp4/mov/webm/avi, jpg/png/…).
  const { mime, ext } = isVideo
    ? detectVideoType(buf, sourceUrl)
    : mimeHint?.startsWith('audio/') ? detectAudioType(mimeHint) : detectMime(buf);
  const token = crypto.randomBytes(16).toString('hex');
  const filePath = path.join(MEDIA_DIR, `${token}.${ext}`);
  await fsp.writeFile(filePath, buf);
  mediaStore.set(token, {
    filePath,
    filename: `output.${ext}`,
    contentType: mime,
    expiresAt: Date.now() + ttlMs,
  });
  return `${publicBaseUrl()}/dl/${token}${includeExtension ? `.${ext}` : ''}`;
}

async function removePublishedMedia(url: string): Promise<void> {
  try {
    const token = new URL(url).pathname.split('/').at(-1)?.split('.')[0] ?? '';
    if (!/^[a-f0-9]{32}$/.test(token)) return;
    const entry = mediaStore.get(token);
    if (!entry) return;
    mediaStore.delete(token);
    await fsp.rm(entry.filePath, { force: true });
  } catch {
    // Cleanup is best-effort; the hourly media sweeper is the final fallback.
  }
}

// Long episodes must not be loaded into a single in-memory Buffer.
async function publishEpisodeFile(source: string): Promise<string> {
  await fsp.mkdir(MEDIA_DIR, { recursive: true });
  const token = crypto.randomBytes(16).toString('hex'), filePath = path.join(MEDIA_DIR, `${token}.mp4`);
  await fsp.copyFile(source, filePath);
  mediaStore.set(token, { filePath, filename: 'episode.mp4', contentType: 'video/mp4', expiresAt: Date.now() + MEDIA_TTL_MS });
  return `${publicBaseUrl()}/dl/${token}`;
}

// Sweep expired media off disk hourly so we don't leak storage.
setInterval(async () => {
  const now = Date.now();
  for (const [token, e] of mediaStore) {
    if (e.expiresAt < now) {
      mediaStore.delete(token);
      try { await fsp.rm(e.filePath, { force: true }); } catch {}
    }
  }
}, 60 * 60 * 1000).unref();

// ─── Result sender ────────────────────────────────────────────────────────────

// Mengembalikan true HANYA jika hasil benar-benar sampai ke user (inline / link).
// Dipakai run* untuk memutuskan refund kalau pengiriman gagal.
async function sendResult(chatId: number, outputUrl: string, caption: string, isVideo: boolean, forceDocument = false, preparedBuffer?: Buffer, onFailure?: (error: unknown) => void): Promise<boolean> {
  const TELEGRAM_MAX_BYTES = 48 * 1024 * 1024; // 48MB safe limit
  const report = (error: unknown, legacyMessage: string) => {
    if (!onFailure) console.log(legacyMessage);
    else { try { onFailure(error); } catch {} }
  };

  // Auto-detect type from URL extension if not forced
  const lowerUrl = outputUrl.toLowerCase().split('?')[0];
  const looksLikeVideo = isVideo
    || lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.mov')
    || lowerUrl.endsWith('.webm') || lowerUrl.endsWith('.avi');

  // Plain text opts — no Markdown to avoid parse errors from URLs with special chars
  const opts = { caption };

  // Download the file server-side. The user must NEVER see the upstream CDN URL,
  // so everything is fetched by us and re-delivered from our own side.
  let buf: Buffer | null = preparedBuffer ?? null;
  let downloadError: unknown;
  if (!buf) {
    try {
      const res = await telegramHttp.get(outputUrl, { responseType: 'arraybuffer', timeout: 300_000 });
      buf = Buffer.from(res.data);
      console.log(`Downloaded result: ${(buf.length / 1024 / 1024).toFixed(1)} MB, isVideo: ${looksLikeVideo}`);
    } catch (e: any) {
      report(e, onFailure ? '' : `Download failed: ${e.message}`);
      downloadError = e;
    }
  }

  if (!buf) {
    await bot.telegram.sendMessage(chatId,
      `${generationErrorMessage(downloadError, { stage: 'delivery' })}\n\n/menu untuk coba lagi`
    );
    return false;
  }

  const sizeMB = (buf.length / 1024 / 1024).toFixed(1);

  // Small enough for Telegram → send inline so it plays right in the chat. We
  // upload our own bytes (never a URL), so the upstream provider stays hidden.
  if (buf.length <= TELEGRAM_MAX_BYTES) {
    // For images we deliver as a document by default so the full-resolution PNG
    // is preserved (sendPhoto re-compresses and downscales).
    const sendAsDocument = forceDocument && !looksLikeVideo;
    if (!sendAsDocument) {
      try {
        if (looksLikeVideo) {
          await bot.telegram.sendVideo(chatId, { source: buf, filename: 'output.mp4' }, opts);
        } else {
          await bot.telegram.sendPhoto(chatId, { source: buf, filename: 'output.jpg' }, opts);
        }
        console.log(`Result sent via buffer (${sizeMB} MB)`);
        return true;
      } catch (e: any) {
        report(e, onFailure ? '' : `Buffer strategy failed: ${e.message}`);
      }
    }

    try {
      await bot.telegram.sendDocument(chatId,
        { source: buf, filename: looksLikeVideo ? 'output.mp4' : 'output.png' },
        opts
      );
      console.log(`Result sent as document (${sizeMB} MB)`);
      return true;
    } catch (e: any) {
      report(e, onFailure ? '' : `Document strategy failed: ${e.message}`);
    }
  }

  // Too big for Telegram (or the upload failed) → host it on our own server and
  // hand the user a download link on our domain. No size cap on a download, and
  // the link points at us, so the upstream provider is never exposed.
  try {
    const link = await publishMedia(buf, looksLikeVideo, outputUrl);
    await bot.telegram.sendMessage(chatId,
      `✅ Hasil selesai!\n\n📥 Download (${sizeMB} MB — segera simpan, link berlaku sementara):\n${link}\n\n${caption}`
    );
    console.log(`Result delivered via self-hosted link (${sizeMB} MB)`);
    return true;
  } catch (e: any) {
    report(e, onFailure ? '' : `Self-hosted link failed: ${e.message}`);
    await bot.telegram.sendMessage(chatId,
      `${generationErrorMessage(e, { stage: 'delivery' })}\n\n/menu untuk coba lagi`
    );
    return false;
  }
}

async function pollForResult(taskId: string, userId: number, apiKey: string, pollPath?: string, maxAttempts = 60, safeDiagnostics = false): Promise<string> {
  // Use poll_url from response if provided, otherwise construct from taskId
  const pollUrl = pollPath
    ? (pollPath.startsWith('http') ? pollPath : `https://api.renderful.ai${pollPath}`)
    : `${RENDERFUL_BASE}/generations/${taskId}`;
  console.log(safeDiagnostics ? '[mage-p2] Finishing poll started; URL withheld' : `[${userId}] Polling: ${pollUrl}`);
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(10_000);
    const res = await bytedanceUpscalerHttp.get(pollUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const { status, output, outputs, error } = res.data;
    if (!safeDiagnostics) console.log(`[${userId}] Poll ${i + 1}: ${status}`);
    if (status === 'completed') {
      const result = output ?? outputs?.[0];
      if (!result) throw new Error('Completed tapi tidak ada output');
      return extractOutputUrl(result);
    }
    if (status === 'failed') {
      if (safeDiagnostics) throw new MageDiagnosticError('MAGE_1080_FINISH_FAILED',
        { response: { status: 200, data: { status, error } } });
      throw new Error(error || 'Generation gagal');
    }
  }
  throw new Error('Timeout: proses terlalu lama (>10 menit)');
}

// Renderful finishing for selected generated videos. Callers keep their own native
// fallback or mandatory-1080p refund policy; generation is never repeated.
async function upscaleGeneratedVideo(
  sourceUrl: string,
  userId: number,
  chatId: number,
  statusMsgId: number | undefined,
  statusText = '⏳ Video sedang diproses. Hasil akan dikirim otomatis.',
  diagnostic?: (error: unknown) => void,
): Promise<{ url: string; upscaled: boolean }> {
  if (statusMsgId !== undefined) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, statusText).catch(() => {});
  }
  return generateRenderful1080(sourceUrl, {
    key: getNextRenderfulPoolKey,
    disable: markRenderfulPoolKeyDead,
    download: async url => {
      const res = await telegramHttp.get(url, {
        responseType: 'arraybuffer', timeout: 300_000,
        maxContentLength: 250 * 1024 * 1024,
      });
      return Buffer.from(res.data);
    },
    inspect: inspectFloraUpscaleVideo,
    submit: async (key, videoUrl) => {
      const res = await bytedanceUpscalerHttp.post(`${RENDERFUL_BASE}/generations`, {
        type: 'video-to-video',
        model: 'bytedance-video-upscaler',
        video_url: videoUrl,
        resolution: '1080p',
      }, {
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        timeout: 120_000,
      });
      return { id: res.data?.id, pollUrl: res.data?.poll_url };
    },
    poll: (key, taskId, pollUrl) => pollForResult(taskId, userId, key, pollUrl, 120, !!diagnostic),
    normalize: normalizeFlora1080,
    publish: bytes => publishMedia(bytes, true),
    log: event => console.log(`[${userId}] Final video finishing: ${event}`),
    diagnostic,
  });
}

async function downloadGenjutsuFile(ctx: any, file: GenjutsuFile): Promise<Buffer> {
  const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(file.file_id));
  const response = await telegramHttp.get(link.href, {
    responseType: 'arraybuffer', timeout: 60_000,
    maxContentLength: 19 * 1024 * 1024,
  });
  const buffer = Buffer.from(response.data);
  if (!buffer.length || buffer.length > 19 * 1024 * 1024) throw Error('GENJUTSU_INVALID_MEDIA_SIZE');
  return buffer;
}

const genjutsuFlow = createGenjutsuFlow({
  get: userId => {
    const session = getSession(userId);
    return session.mode === 'genjutsu' ? session.genjutsuDraft : undefined;
  },
  set: (userId, draft) => setSession(userId, { mode: 'genjutsu', genjutsuDraft: draft }),
  price: seconds => formatRupiah(GENJUTSU_PRICES[seconds]),
  inspectVideo: async (ctx, file) => inspectSeedance25Media(await downloadGenjutsuFile(ctx, file), 'video'),
  inspectImage: async (ctx, file) => {
    const buffer = await downloadGenjutsuFile(ctx, file);
    const facts = await sharp(buffer).metadata();
    if (!facts.width || !facts.height || !['jpeg', 'png', 'webp'].includes(facts.format ?? '')) {
      throw Error('GENJUTSU_INVALID_IMAGE');
    }
  },
  submit: async (ctx, draft, prompt) => {
    const current = getSession(ctx.from.id);
    const images = draft.imageFileIds ?? (draft.imageFileId ? [draft.imageFileId] : []);
    if (current.mode !== 'genjutsu' || current.genjutsuDraft?.id !== draft.id
      || current.genjutsuDraft.step !== 'submitting' || !draft.video
      || images.length < 1 || images.length > 10 || draft.pendingImageFileIds?.length
      || !draft.prompt || prompt !== draft.prompt) return;
    // Reuse media collection and delivery, but Genjutsu's runner selects
    // standard Seedance 2.5 edit instead of the ordinary Flash backend.
    setSession(ctx.from.id, {
      mode: 'seedance25_flash_wait_prompt',
      genjutsuDraft: undefined,
      seedance25FlashDraftId: draft.id,
      seedance25FlashProvider: undefined,
      seedance25FlashRatio: undefined,
      seedance25FlashImageFileIds: [...images],
      seedance25FlashVideos: [draft.video],
      seedance25FlashAudios: [],
      seedance25FlashPendingUploads: 0,
    });
    return submitSeedance25FlashPrompt(ctx, prompt, 'Genjutsu · Character Swap', true, draft.maxReferenceSeconds ?? 30);
  },
});

// ─── Keyboards ────────────────────────────────────────────────────────────────

function isKlingMotionControlAvailable(): boolean {
  return [
    'video_kling_mc_p1', 'video_kling_mc_p2', 'video_kling_mc_p3', 'video_kling_mc_p6',
    'video_kling_mc_p4', 'video_kling_mc_p5', 'video_kling_mc_std', 'video_xclip_motion',
  ].some(key => modelAvailability.isEnabled(key));
}

function videoModelRows(seedanceP2Price: number = MODEL_PRICES.seedance25_p2) {
  const rows = [
    ...Object.entries(BUDGET_VIDEO_MODELS).map(([key, config]) => [
      Markup.button.callback(`${config.label} · ${config.duration} detik · ${config.quality} · ${formatRupiah(config.price)}`, `mode_bvideo_${key}`),
    ]),
    [Markup.button.callback('🕹️ Kling Motion Control', 'menu_kling_list')],
    [Markup.button.callback('🎬 Heygen Video · 15 detik · 1080p', 'mode_har_heygen')],
    [Markup.button.callback('🌊 Seedance 2.0 Mini 1080p', 'mode_pi2v_seedance_2_mini')],
    [Markup.button.callback('🌊 Seedance 2.0 Fast 1080p', 'mode_pi2v_seedance_2_fast')],
    [Markup.button.callback('🌊 Seedance 2.0 1080p', 'mode_pi2v_seedance_2')],
    [Markup.button.callback(`🌊 Seedance 2.5 • Teks / hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} Foto Referensi`, 'mode_oneover_seedance25')],
    [Markup.button.callback(`${SEEDANCE12.label} · 480p · 1–10 gambar · ${formatRupiah(MODEL_PRICES.seedance25_12)}`, 'mode_seedance12')],
    [Markup.button.callback(`⚡ Seedance 2.5 Flash · Teks + referensi · maks 15 detik · 1080p · ${formatRupiah(MODEL_PRICES.picsart_seedance_25_flash)}`, 'mode_seedance25_flash')],
    [Markup.button.callback(`⚡ Seedance 2.6 · Teks/gambar/video/audio · 30 detik · 720p · ${formatRupiah(MODEL_PRICES.seedance26_flash)}`, 'mode_seedance26_flash')],
    [Markup.button.callback(`⚡ Seedance 2.6 Flash · Teks/gambar · 30 detik · 720p · rasio opsional · ${formatRupiah(MODEL_PRICES.mage_seedance26_flash)}`, 'mode_mage_seedance26_flash')],
    [Markup.button.callback(`🎬 Kling 4.5 · 45 detik · 480p · ${formatRupiah(MODEL_PRICES.kling45_flora)}`, 'mode_api_finder_kling45')],
    [Markup.button.callback(`${NEWTAKE_LABEL} · 30 detik · 480p · ${formatRupiah(NEWTAKE_PRICE)}`, 'mode_ntvideo')],
    [Markup.button.callback(`${octopusxMenuModel().label} · 30 detik · 480p · ${formatRupiah(octopusxMenuModel().price)} · 1–10 gambar · Prompt/TXT`, 'mode_ntvideo_standard')],
    [Markup.button.callback(`MAGI-2 · 15 detik · 480p · ${formatRupiah(newtakeModel('magi').price)}`, 'mode_ntvideo_magi')],
    [Markup.button.callback(`Genjutsu · 15s ${formatRupiah(GENJUTSU_PRICES[15])} · 30s ${formatRupiah(GENJUTSU_PRICES[30])}`, 'mode_genjutsu')],
    [Markup.button.callback(`Seedance 2.5 P2 · 1–10 Gambar · Prompt/TXT · 30s · 1080p · ${formatRupiah(seedanceP2Price)}${seedanceP2Price < MODEL_PRICES.seedance25_p2 ? ' 🔥PROMO' : ''}`, 'mode_seedance25_p2')],
    [Markup.button.callback(`Seedance 2.5 Flash P2 · 1–10 gambar · Prompt/TXT · 15s · 1080p · ${formatRupiah(MODEL_PRICES.seedance25_flash_p2_15)}`, 'mode_seedance25_flash_p2_15')],
    [Markup.button.callback(`Seedance 2.5 Flash P2 · 1–10 gambar · Prompt/TXT · 30s · 1080p · ${formatRupiah(MODEL_PRICES.seedance25_flash_p2_30)}`, 'mode_seedance25_flash_p2_30')],
    [Markup.button.callback(
      `${SEEDANCE25_P3_I2V_LABEL} · 30s · 1–10 gambar · ${formatRupiah(MODEL_PRICES.seedance25_p3_i2v)} · 720p`,
      'mode_posbot_s25_i2v',
    )],
    [Markup.button.callback(
      `${SEEDANCE25_EDAN_480.label} · 30 detik · 1080p · 1–10 gambar · ${formatRupiah(MODEL_PRICES.seedance25_edan_480)}`,
      'mode_seedance25_edan_480',
    )],
    [Markup.button.callback(`Seedance 2.5 P3 · R2V · 30 detik · ${formatRupiah(MODEL_PRICES.posbot_seedance25)}`, 'mode_posbot_s25_r2v')],
    [Markup.button.callback(`SD 2,5 P4 · Teks / 1–30 gambar · Prompt/TXT · 30s · 720p · ${formatRupiah(MODEL_PRICES.seedance25_p4)}`, 'mode_seedance25_p4')],
    [Markup.button.callback('🌌 Grok Imagine Video', 'mode_pi2v_grok_imagine')],
    [Markup.button.callback('🎬 Creatify Boreal • 20 detik • 1080p', 'mode_pi2v_creatify_boreal')],
    [Markup.button.callback('🎬 LTX 2.5 PRO • 10 detik • 1080p', 'mode_pi2v_ltx_pro')],
    [Markup.button.callback('⚡ LTX 2.5 Fast • 20 detik • 1080p', 'mode_pi2v_ltx_fast')],
    [Markup.button.callback('🎨 PixVerse v6 • 15 detik • 720p', 'mode_pi2v_pixverse_v6')],
    ...(picsart.isPixverseV7FusionReady()
      ? [[Markup.button.callback(`🎨 PixVerse V7 Fusion · 25 detik · 480p · ${formatRupiah(MODEL_PRICES.picsart_pixverse_v7_fusion)}`, 'mode_pi2v_pixverse_v7_fusion')]]
      : []),
    [Markup.button.callback('⚡ Kling v3 Turbo', 'mode_pi2v_kling_v3_turbo')],
    [Markup.button.callback('🎭 Kling v2.6 Pro', 'mode_pi2v_kling_v26_pro')],
    [Markup.button.callback(`🎞️ ${KLING_V3_PRO.label}`, 'mode_pi2v_kling_v3')],
    [Markup.button.callback(`🎬 Kling 4 720p · Image to Video · 10/15 detik · mulai ${formatRupiah(getPicsartI2vPrice('kling_v4', 10))}`, 'mode_pi2v_kling_v4')],
    [Markup.button.callback(`✍️ Kling 4 720p · Text to Video · 10/15 detik · mulai ${formatRupiah(getPicsartI2vPrice('kling_v4_t2v', 10))}`, 'mode_pi2v_kling_v4_t2v')],
    [Markup.button.callback(`🎬 Kling 4 Pro 720p · Image to Video · mulai ${formatRupiah(getPicsartI2vPrice('kling_v4_regular', 10))}`, 'mode_pi2v_kling_v4_regular')],
    [Markup.button.callback(`🎞️ Kling 4 Pro 720p · Start–End Frame · mulai ${formatRupiah(getPicsartI2vPrice('kling_v4_frames', 10))}`, 'mode_pi2v_kling_v4_frames')],
    [Markup.button.callback(`🎬 Kling 4.5 Preview · Gambar awal · 25 detik · 480p draft · ${formatRupiah(MODEL_PRICES.picsart_kling45)}`, 'mode_pi2v_kling_v45_i2v')],
    [Markup.button.callback(`✍️ Kling 4.5 Preview · Teks saja · 25 detik · 480p draft · ${formatRupiah(MODEL_PRICES.picsart_kling45)}`, 'mode_pi2v_kling_v45_t2v')],
    [Markup.button.callback('🌐 Kling Omni • 12 detik • 720p', 'mode_pi2v_kling_omni')],
    ...Object.entries(CHINA_VIDEO_MODELS).filter(([key]) => !isRetiredVideoCallback(`mode_china_${key}`)).map(([key, config]) => [
      Markup.button.callback(`${config.label} • ${config.duration} detik • ${config.resolution} • ${formatRupiah(config.price)}`, `mode_china_${key}`),
    ]),
    [Markup.button.callback('🌀 Wan 3.0 T2V • 30 detik • 1080p', 'mode_pi2v_wan_v3')],
    [Markup.button.callback(`🌀 HappyWAN T2V · 25 detik · 480p · ${formatRupiah(getPicsartI2vPrice('happywan'))}`, 'mode_pi2v_happywan')],
    [Markup.button.callback(`🌀 ${HAPPYWAN_ALRIZ.label} · 43 detik · 480p · ${formatRupiah(MODEL_PRICES.happywan_45s)}`, 'mode_happywan_45s')],
    [Markup.button.callback(`🌀 ${newtakeModel('happywan').label} · 45 detik · 480p · ${formatRupiah(MODEL_PRICES.mage_happywan_45s)}`, 'mode_mage_happywan_45s')],
    [Markup.button.callback(`🌀 HappyWAN · 45 detik · 480p · audio · ${formatRupiah(MODEL_PRICES.flora_happywan45)}`, 'mode_flora_happywan45')],
    [Markup.button.callback(`🎨 PixVerse 7 · 60 detik · 480p · ${formatRupiah(MODEL_PRICES.mage_pixverse7)}`, 'mode_mage_pixverse7')],
    [Markup.button.callback('MiniMax H3 Uncensored • 15 detik • hingga 1K', 'mode_flora_minimax_h3_480')],
    [Markup.button.callback('Wan 3.0 Uncensored • 30 detik • hingga 1K', 'mode_flora_wan_v3_480')],
    [Markup.button.callback('Seedance 2 Uncensored • 15 detik • 1080p', 'mode_flora_seedance_2_480')],
    [Markup.button.callback('Seedance 2.5 Uncensored • 1K • 10/15/30 detik', 'mode_flora_seedance_2_5_480')],
    [Markup.button.callback('🎬 Kling 2.1 Pro (10 detik)', 'mode_kling21')],
    [Markup.button.callback('🎬 Kling 2.1 P2 (10 detik)', 'mode_kling21p2')],
    [Markup.button.callback(`🎬 Kling 4.5 · 16 detik · 480p · ${formatRupiah(MODEL_PRICES.kling45_16)}`, 'mode_kgg_k45')],
    [Markup.button.callback('✨ Gemini Omni Flash 1.1 • 10 detik • 1080p', 'mode_gomni11_flora')],
    [Markup.button.callback('🚀 Runway Gen-4.5', 'mode_rw')],
    [Markup.button.callback('🎥 Sora 2 (OpenAI)', 'mode_sora')],
    [Markup.button.callback('⚡ Veo 3.1 Fast (Full HD)', 'mode_veofast')],
    [Markup.button.callback('🎞️ Veo 3.1 Lite (Full HD)', 'mode_veolite')],
    [Markup.button.callback('🎞️ Veo 3.1 Lite 720p (Rp2.500)', 'mode_veo31')],
    [Markup.button.callback('🎬 MiniMax H3 • 15 detik', 'mode_minimax_h3')],
    [Markup.button.callback(`Xclip · 30 detik · 768p · ${formatRupiah(MODEL_PRICES.vgenv_h3)}`, 'mode_vgenv_h3')],
    [Markup.button.callback('✨ Gemini Omni', 'mode_gomni')],
    [Markup.button.callback('✨ Gemini Omni 1.2', 'mode_gomni12')],
  ];
  return filterModelRows(
    rows.filter(row => row[0].callback_data !== 'menu_kling_list' || isKlingMotionControlAvailable()),
    key => modelAvailability.isEnabled(key),
  );
}

function mainMenuKeyboard() {
  const rows = filterModelRows([
    // ── Akun & Saldo ──
    [
      Markup.button.callback('💳 Isi Saldo', 'menu_topup'),
      Markup.button.callback('💰 Cek Saldo', 'menu_saldo'),
    ],
    [
      Markup.button.callback('📋 Lihat Tarif', 'menu_harga'),
      Markup.button.callback('🧾 Riwayat Top-up', 'menu_riwayat'),
    ],
    [Markup.button.callback('🎁 Program Referral', 'menu_referral')],
    [Markup.button.url('💬 Masuk Grup Diskusi', 'https://t.me/+r9196est92MxNWE1')],
    [Markup.button.callback('🔍 Cek Status Pembayaran', 'menu_cekbayar')],
    // Model video disusun dalam submenu, bukan satu daftar panjang.
    [Markup.button.callback('🎬 Generate Video', 'menu_video')],
    [Markup.button.callback('── 🔧 Video Tools ──', 'noop')],
    [Markup.button.callback('⬆️ ByteDance Upscaler 1K • Rp500', 'mode_bytedance_upscale')],
    [Markup.button.callback('🎙️ AI Lipsync (Rp3.000)', 'menu_lipsync')],
    [Markup.button.callback('🎧 AI Audio (Rp3.000)', 'menu_audio')],
    // ── Chat AI ──
    [Markup.button.callback('── 💬 Chat AI ──', 'noop')],
    [Markup.button.callback('💬 Chat AI (Rp100/pesan)', 'mode_chat')],
    // ── Generate Gambar ──
    [Markup.button.callback('── 🎨 Generate Gambar ──', 'noop')],
    [Markup.button.callback('🌸 Seedream 2.7 4K 🔥PROMO', 'mode_seedream')],
    [Markup.button.callback('🤖 GPT Image 2 🔥PROMO', 'mode_gptimg')],
    [Markup.button.callback('🤖 GPT Image 2.5 Sunburst', 'mode_gpt25_sunburst')],
    [Markup.button.callback('🤖 GPT Image 2.5 Flare', 'mode_gpt25_flare')],
    [Markup.button.callback('🍌 Nano Banana Pro', 'mode_nbpro')],
    [Markup.button.callback('🍌 Nano Banana 2', 'mode_nb2')],
    [Markup.button.callback('🍌 Nano Banana 3 8K', 'mode_mage_banana3')],
    [Markup.button.callback('🌸 Seedream 5.5 4K', 'mode_mage_seedream55')],
    [Markup.button.callback('🍌 Nano Banana 2.1', 'menu_banana21')],
    [Markup.button.callback('🍌 Nano Banana 2 Lite', 'mode_nb2lite')],
  ], key => modelAvailability.isEnabled(key));
  return Markup.inlineKeyboard(rows);
}

const SD_RATIO_MAP: Record<string, string> = {
  '916': '9:16', '169': '16:9', '11': '1:1',
  '34': '3:4', '43': '4:3', '23': '2:3', '32': '3:2', '219': '21:9',
};

function isPicsartI2vModelKey(value: string): value is picsart.PicsartI2vModelKey {
  return value !== 'kling_v4_omni' && Object.prototype.hasOwnProperty.call(picsart.PICSART_I2V_MODELS, value);
}

function isSeedance2I2vModel(model: picsart.PicsartI2vModelKey): boolean {
  return model === 'seedance_2_mini' || model === 'seedance_2_fast' || model === 'seedance_2';
}

function picsartI2vPublicSettings(model: picsart.PicsartI2vModelKey, settings: string, duration?: Kling4Duration): string {
  if (model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_omni' || model === 'kling_v4_regular' || model === 'kling_v4_frames') {
    return settings.replace(/(?:10\/15|30) detik/,
      duration ? `${duration} detik` : `${picsart.kling4DurationsForModel(model).join('/')} detik`);
  }
  if (isSeedance2I2vModel(model)) return settings.replace('480p native', '1080p');
  return settings;
}

function supportsMultiplePicsartI2vImages(model?: picsart.PicsartI2vModelKey): boolean {
  return model === 'kling_v3'
    || model === 'pixverse_v7_fusion'
    || model === 'happywan'
    || model === 'seedance_2_mini'
    || model === 'seedance_2_fast'
    || model === 'seedance_2'
    || model === 'kling_v4'
    || model === 'kling_v4_omni';
}

function maxPicsartI2vImages(model?: picsart.PicsartI2vModelKey): number {
  return model === 'pixverse_v7_fusion' ? picsart.PIXVERSE_V7_FUSION_MAX_IMAGES
    : model === 'happywan' ? picsart.HAPPYWAN_MAX_IMAGES
    : model === 'kling_v4' || model === 'kling_v4_omni' ? 8
    : model === 'kling_v3' ? KLING_V3_PRO.maxImages : picsart.PICSART_I2V_MAX_IMAGES;
}

function picsartI2vRatioKeyboard(model?: picsart.PicsartI2vModelKey) {
  if (model === 'happywan') {
    return Markup.inlineKeyboard([
      [Markup.button.callback('🎛️ Otomatis (adaptive)', 'happywan_ratio_adaptive')],
      [
        Markup.button.callback('21:9', 'happywan_ratio_21_9'),
        Markup.button.callback('16:9', 'happywan_ratio_16_9'),
        Markup.button.callback('9:16', 'happywan_ratio_9_16'),
      ],
      [
        Markup.button.callback('4:3', 'happywan_ratio_4_3'),
        Markup.button.callback('1:1', 'happywan_ratio_1_1'),
        Markup.button.callback('3:4', 'happywan_ratio_3_4'),
      ],
      [Markup.button.callback('« Kembali', 'back_main')],
    ]);
  }
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16 (Portrait)', 'picsart_ratio_916'),
      Markup.button.callback('🖥️ 16:9 (Landscape)', 'picsart_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function seedanceMiniEditRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16 (Portrait)', 'seedance_edit_ratio_916'),
      Markup.button.callback('🖥️ 16:9 (Landscape)', 'seedance_edit_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function seedanceMiniEditOptionalImageKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback('⏭️ Lewati Foto Acuan', 'seedance_edit_skip_image')],
  ]);
}

function seedanceMiniEditImageKeyboard(count: number) {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback(`➕ Tambah Foto (${count}/5)`, 'seedance_edit_add_image')],
    [Markup.button.callback('✅ Lanjut ke Prompt', 'seedance_edit_done_image')],
  ]);
}

function seedanceFastEditRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16 (Portrait)', 'seedance_fast_edit_ratio_916'),
      Markup.button.callback('🖥️ 16:9 (Landscape)', 'seedance_fast_edit_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function seedanceFastEditOptionalImageKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback('⏭️ Lewati Foto Acuan', 'seedance_fast_edit_skip_image')],
  ]);
}

function seedanceFastEditImageKeyboard(count: number) {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback(`➕ Tambah Foto (${count}/5)`, 'seedance_fast_edit_add_image')],
    [Markup.button.callback('✅ Lanjut ke Prompt', 'seedance_fast_edit_done_image')],
  ]);
}

function seedance2EditRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16 (Portrait)', 'seedance_2_edit_ratio_916'),
      Markup.button.callback('🖥️ 16:9 (Landscape)', 'seedance_2_edit_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function seedance2EditOptionalImageKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback('⏭️ Lewati Foto Acuan', 'seedance_2_edit_skip_image')],
  ]);
}

function seedance2EditImageKeyboard(count: number) {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
    [Markup.button.callback(`➕ Tambah Foto (${count}/5)`, 'seedance_2_edit_add_image')],
    [Markup.button.callback('✅ Lanjut ke Prompt', 'seedance_2_edit_done_image')],
  ]);
}

// ─── Runway Gen-4.5 wizard keyboards (image-to-video) ─────────────────────────

function rwDurationKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('5 detik', 'rw_dur_5'),
      Markup.button.callback('10 detik', 'rw_dur_10'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function rwRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16', 'rw_ratio_916'),
      Markup.button.callback('🖥️ 16:9', 'rw_ratio_169'),
      Markup.button.callback('⬛ 1:1', 'rw_ratio_11'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

// Runway pakai rasio format piksel (dari HAR: 9:16 = "720:1280").
const RW_RATIO_MAP: Record<string, { api: string; label: string }> = {
  '916': { api: '720:1280', label: '9:16' },
  '169': { api: '1280:720', label: '16:9' },
  '11': { api: '960:960', label: '1:1' },
};

// ─── Sora 2 wizard keyboards (text-to-video or image-to-video) ────────────────

function soraInputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Foto + Prompt', 'so_in_i2v')],
    [Markup.button.callback('✍️ Prompt Saja', 'so_in_t2v')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function soraDurationKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('4 detik', 'so_dur_4'),
      Markup.button.callback('8 detik', 'so_dur_8'),
      Markup.button.callback('12 detik', 'so_dur_12'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function soraRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16', 'so_ratio_916'),
      Markup.button.callback('🖥️ 16:9', 'so_ratio_169'),
    ],
  ]);
}

// Sora "size" strings (base sora-2 = 720p). Keyed by ratio code.
const SORA_SIZE_MAP: Record<string, string> = { '916': '720x1280', '169': '1280x720' };

// ─── Veo 3.1 Fast/Lite wizard keyboards (SnapGen, text-to-video or image-to-video)
// Durasi 8s, resolusi 1080p (Full HD) tetap. User pilih rasio (16:9 / 9:16) lalu
// input mode: prompt saja (t2v) atau foto + prompt (i2v).

function veofastRatioKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📺 16:9 (Landscape)', 'vf_ratio_169')],
    [Markup.button.callback('📱 9:16 (Portrait)', 'vf_ratio_916')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function veoliteRatioKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📺 16:9 (Landscape)', 'vl_ratio_169')],
    [Markup.button.callback('📱 9:16 (Portrait)', 'vl_ratio_916')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function veofastInputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Foto + Prompt', 'vf_in_i2v')],
    [Markup.button.callback('✍️ Prompt Saja', 'vf_in_t2v')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function veoliteInputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Foto + Prompt', 'vl_in_i2v')],
    [Markup.button.callback('✍️ Prompt Saja', 'vl_in_t2v')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function veo31InputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Foto + Prompt', 'v31_in_i2v')],
    [Markup.button.callback('✍️ Prompt Saja', 'v31_in_t2v')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function veo31RatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16', 'v31_ratio_916'),
      Markup.button.callback('🖥️ 16:9', 'v31_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function minimaxH3InputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Image to Video', 'mh3_mode_i2v')],
    [Markup.button.callback('🎞️ Start + End Frame', 'mh3_mode_start_end')],
    [Markup.button.callback('🎥 Gambar + Video Referensi', 'mh3_mode_reference_video')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function minimaxH3RatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16', 'mh3_ratio_916'),
      Markup.button.callback('🖥️ 16:9', 'mh3_ratio_169'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function minimaxH3ResolutionKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('1K (Full HD)', 'mh3_res_1k')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

// ─── Gemini Omni wizard keyboards ──────────────────────────────────────────────

function gomniInputKeyboard(is12 = false) {
  return Markup.inlineKeyboard([
    [Markup.button.callback(is12 ? '🖼️ 1–5 Foto + Prompt' : '🖼️ Foto + Prompt', 'go_in_i2v')],
    [Markup.button.callback(is12 ? '🎬 1–5 Foto + Video + Prompt' : '🎬 Foto + Video + Prompt', 'go_in_v2v')],
    [Markup.button.callback('✍️ Prompt Saja', 'go_in_t2v')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function gomni12ResolutionKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback(`📺 1080p — ${formatRupiah(MODEL_PRICES.gemini_omni_12)}`, 'go12_res_1080')],
    [Markup.button.callback(`✨ 4K — ${formatRupiah(MODEL_PRICES.gemini_omni_12_4k)}`, 'go12_res_4k')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function gomniAddPhotoKeyboard(imageCount: number, needsVideo: boolean) {
  const rows = [];
  if (imageCount < picsart.GEMINI_OMNI_12_MAX_IMAGES) {
    rows.push([Markup.button.callback('➕ Tambah Foto', 'go_add_photo')]);
  }
  rows.push([Markup.button.callback(needsVideo ? '🎬 Lanjut ke Video' : '✅ Lanjut ke Prompt', 'go_photos_done')]);
  return Markup.inlineKeyboard(rows);
}

function gomniDurationKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('8 detik', 'go_dur_8'),
      Markup.button.callback('10 detik', 'go_dur_10'),
    ],
    [Markup.button.callback('« Kembali', 'mode_gomni')],
  ]);
}

function gomniRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('📱 9:16', 'go_ratio_916'),
      Markup.button.callback('🖥️ 16:9', 'go_ratio_169'),
    ],
  ]);
}

// ─── Chat AI key pool (autoapp.biz.id) ───────────────────────────────────────

let autoappKeyRoundRobinIndex = 0;

async function getNextAutoappKey(): Promise<string | null> {
  const res = await db.query(
    `SELECT api_key FROM autoapp_key_pool WHERE status = 'available' ORDER BY id`
  );
  if (res.rows.length === 0) return null;
  const idx = autoappKeyRoundRobinIndex % res.rows.length;
  autoappKeyRoundRobinIndex = (autoappKeyRoundRobinIndex + 1) % res.rows.length;
  return res.rows[idx].api_key;
}

async function markAutoappKeyDead(apiKey: string): Promise<void> {
  await db.query(
    `UPDATE autoapp_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1`,
    [apiKey]
  );
}

async function addAutoappKeyToPool(apiKey: string): Promise<boolean> {
  try {
    await db.query(
      `INSERT INTO autoapp_key_pool (api_key, status) VALUES ($1, 'available') ON CONFLICT (api_key) DO NOTHING`,
      [apiKey]
    );
    return true;
  } catch { return false; }
}

async function getAutoappPoolStats(): Promise<{ available: number; dead: number }> {
  const res = await db.query(`SELECT status, COUNT(*) AS cnt FROM autoapp_key_pool GROUP BY status`);
  const stats: any = { available: 0, dead: 0 };
  for (const row of res.rows) stats[row.status] = parseInt(row.cnt);
  return stats;
}

// ─── Chat AI models (autoapp.biz.id OpenAI-compatible) ───────────────────────
const CHAT_MODELS: Array<{ id: string; label: string }> = [
  { id: 'auto',                        label: '🤖 Auto' },
  { id: 'gpt-5.6',                     label: '💡 GPT-5.6' },
  { id: 'claude-sonnet-4.5',           label: '🧠 Claude Sonnet 4.5' },
  { id: 'claude-sonnet-4.5-thinking',  label: '🤔 Claude Sonnet 4.5 Thinking' },
  { id: 'deepseek-v4-flash',           label: '⚡ DeepSeek V4 Flash' },
  { id: 'deepseek-v4-pro',             label: '🔬 DeepSeek V4 Pro' },
  { id: 'grok-4.3-b',                  label: '🌌 Grok 4.3' },
  { id: 'hy3',                         label: '✨ HY3' },
  { id: 'kimi-k2.7-code',              label: '💻 Kimi K2.7 Code' },
  { id: 'mimo-v2.5-pro',               label: '🎯 Mimo V2.5 Pro' },
];
const CHAT_MAX_HISTORY = 20; // max messages stored per session (10 turns)

function chatModelKeyboard() {
  const rows = CHAT_MODELS.map((m, i) =>
    [Markup.button.callback(m.label, `cm_${i}`)]
  );
  rows.push([Markup.button.callback('« Kembali', 'back_main')]);
  return Markup.inlineKeyboard(rows);
}

function chatEndKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🛑 Akhiri Chat', 'chat_end')],
  ]);
}

// ─── Nano Banana image wizard keyboards (Picsart, text-to-image / image-to-image)
// Shared wizard untuk 3 model. Model tersimpan di session. User pilih rasio lalu
// input mode: prompt saja (t2i) atau foto + prompt (i2i).

function imgRatioKeyboard(mage = false) {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('⬛ 1:1', 'img_ratio_11'),
      Markup.button.callback('🖥️ 16:9', 'img_ratio_169'),
      Markup.button.callback('📱 9:16', 'img_ratio_916'),
    ],
    ...(!mage ? [[
      Markup.button.callback('🖼️ 4:3', 'img_ratio_43'),
      Markup.button.callback('🖼️ 3:4', 'img_ratio_34'),
    ]] : []),
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function imgInputKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🖼️ Foto + Prompt', 'img_in_i2i')],
    [Markup.button.callback('✍️ Prompt Saja', 'img_in_t2i')],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

// ─── Seedream 2.7 4K & GPT Image 2 keyboards ─────────────────────────────────

function seedreamRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🖥️ 16:9', 'sdm_ratio_169'),
      Markup.button.callback('📱 9:16', 'sdm_ratio_916'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function seedreamAddPhotoKeyboard(count: number) {
  const buttons = [];
  if (count < 2) buttons.push([Markup.button.callback('➕ Tambah 1 Foto Lagi', 'sdm_add_photo')]);
  buttons.push([Markup.button.callback('✅ Lanjut ke Prompt', 'sdm_done')]);
  return Markup.inlineKeyboard(buttons);
}

function gptimgRatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🖥️ 16:9', 'gi_ratio_169'),
      Markup.button.callback('📱 9:16', 'gi_ratio_916'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function gptimg25Label(model: picsart.GptImage25Model): string {
  return model === 'gpt-image-2.5-sunburst' ? 'GPT Image 2.5 Sunburst' : 'GPT Image 2.5 Flare';
}

function gptimg25RatioKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('🖥️ 16:9', 'gi_ratio_169'),
      Markup.button.callback('📱 9:16', 'gi_ratio_916'),
      Markup.button.callback('⬜ 1:1', 'gi_ratio_11'),
    ],
    [Markup.button.callback('« Kembali', 'back_main')],
  ]);
}

function gptimgAddPhotoKeyboard(count: number, max = 2) {
  const buttons = [];
  if (count < max) buttons.push([Markup.button.callback('➕ Tambah 1 Foto Lagi', 'gi_add_photo')]);
  buttons.push([Markup.button.callback('✅ Lanjut ke Prompt', 'gi_done')]);
  return Markup.inlineKeyboard(buttons);
}

const FLORA_IMAGE_PAGE_SIZE = 8;

function floraImageMenuKeyboard(models: FloraImageModel[], page = 0) {
  const pageCount = Math.max(1, Math.ceil(models.length / FLORA_IMAGE_PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 0), pageCount - 1);
  const start = currentPage * FLORA_IMAGE_PAGE_SIZE;
  const pageModels = models.slice(start, start + FLORA_IMAGE_PAGE_SIZE);
  const rows = pageModels.map((model, index) => [
    Markup.button.callback(model.label, `floraimg_select_${currentPage}_${index}`),
  ]);

  const navigation = [];
  if (currentPage > 0) navigation.push(Markup.button.callback('‹ Sebelumnya', `floraimg_page_${currentPage - 1}`));
  if (currentPage < pageCount - 1) navigation.push(Markup.button.callback('Berikutnya ›', `floraimg_page_${currentPage + 1}`));
  if (navigation.length) rows.push(navigation);
  rows.push([Markup.button.callback('« Kembali', 'back_main')]);
  return Markup.inlineKeyboard(rows);
}

function lipsyncMenuKeyboard(models: FloraLipsyncModel[]) {
  const rows = models.map((model, index) => [
    Markup.button.callback(model.label, `lipsync_select_${index}`),
  ]);
  rows.push([Markup.button.callback('« Kembali', 'back_main')]);
  return Markup.inlineKeyboard(rows);
}

function audioMenuKeyboard(models: FloraAudioModel[]) {
  const rows = models.map((model, index) => [
    Markup.button.callback(model.label, `audio_select_${index}`),
  ]);
  rows.push([Markup.button.callback('« Kembali', 'back_main')]);
  return Markup.inlineKeyboard(rows);
}

function audioVoiceKeyboard(modelIndex: number, model: FloraAudioModel) {
  const options = [{ id: '', label: 'Default voice' }, ...model.voiceOptions];
  const rows = options.map((voice, index) => [
    Markup.button.callback(`🎙️ ${voice.label}`, `audio_voice_${modelIndex}_${index}`),
  ]);
  rows.push([Markup.button.callback('« Kembali', 'menu_audio')]);
  return Markup.inlineKeyboard(rows);
}

// ─── Peta callback model → { model API, price key, label + emoji } ────────────

// Peta callback model → { model API, price key, label + emoji }
const IMG_MODELS: Record<string, {
  model: 'nano-banana-pro' | 'nano-banana-2' | 'nano-banana-2-lite' | 'nano-banana-v3' | 'seedream-5.5';
  priceKey: 'nb_pro' | 'nb_2' | 'nb_2lite' | 'mage_banana3_8k' | 'mage_seedream55_4k';
  label: string;
  backend?: 'mage' | 'snapgen';
  maxImages?: number;
  resolution?: '8K' | '4K';
}> = {
  mode_nbpro: { model: 'nano-banana-pro', priceKey: 'nb_pro', label: '🍌 Nano Banana Pro' },
  mode_nb2: { model: 'nano-banana-2', priceKey: 'nb_2', label: '🍌 Nano Banana 2' },
  mode_nb2lite: { model: 'nano-banana-2-lite', priceKey: 'nb_2lite', label: '🍌 Nano Banana 2 Lite' },
  mode_mage_banana3: { model: 'nano-banana-v3', priceKey: 'mage_banana3_8k',
    label: '🍌 Nano Banana 3 8K', backend: 'snapgen', maxImages: 14, resolution: '8K' },
  mode_mage_seedream55: { model: 'seedream-5.5', priceKey: 'mage_seedream55_4k',
    label: '🌸 Seedream 5.5 4K', backend: 'mage', maxImages: 10, resolution: '4K' },
};

const IMG_RATIO_MAP: Record<string, string> = {
  '11': '1:1', '169': '16:9', '916': '9:16', '43': '4:3', '34': '3:4',
};

// ─── Top-up helpers ───────────────────────────────────────────────────────────

const TOPUP_MIN = 25000;
const TOPUP_MAX = 2_000_000;

function hargaText(
  promo: OctoberPromoStatus = { active: false, eligible: false },
  weekendPromo: Seedance25P2WeekendPromoStatus = { active: false, eligible: false },
): string {
  const promoPrice = (model: string, normal: number) => octoberPromoPrice(model, normal, promo);
  const line = (key: string, text: string) => modelAvailability.isEnabled(key) ? `• ${text}` : '';
  const videoLines = [
    line('video_sora', `Sora 2 — ${formatRupiah(MODEL_PRICES.sora)}`),
    line('video_veo_fast', `Veo 3.1 Fast (Full HD) — ${formatRupiah(MODEL_PRICES.veo_fast)}`),
    line('video_veo_lite', `Veo 3.1 Lite (Full HD) — ${formatRupiah(MODEL_PRICES.veo_lite)}`),
    line('video_veo_720', `Veo 3.1 Lite 720p (8 detik) — ${formatRupiah(MODEL_PRICES.picsart_veo31_4k)}`),
    line('video_minimax_h3', `MiniMax H3 (15 detik · hingga 1K) — ${formatRupiah(promoPrice('minimax_h3', MODEL_PRICES.picsart_minimax_h3))}`),
    line('video_minimax_h3_30', `Xclip (30 detik · 768p) — ${formatRupiah(MODEL_PRICES.vgenv_h3)}`),
    line('video_gemini_omni', `Gemini Omni — ${formatRupiah(MODEL_PRICES.gemini_omni)}`),
    line('video_gemini_omni12', `Gemini Omni 1.2 (360p native · 10 detik) — ${formatRupiah(MODEL_PRICES.gemini_omni_12)}`),
    line('chat_ai', `Chat AI — ${formatRupiah(MODEL_PRICES.chat)}/pesan`),
    line('video_runway', `Runway Gen-4.5 — ${formatRupiah(MODEL_PRICES.runway)}`),
    line('video_seedance2_mini', `Seedance 2.0 Mini 1080p — ${formatRupiah(promoPrice('seedance_2_mini', getPicsartI2vPrice('seedance_2_mini')))}`),
    line('video_seedance2_fast', `Seedance 2.0 Fast 1080p — ${formatRupiah(getPicsartI2vPrice('seedance_2_fast'))}`),
    line('video_seedance2', `Seedance 2.0 1080p — ${formatRupiah(getPicsartI2vPrice('seedance_2'))}`),
    line('video_seedance25_oneover', `Seedance 2.5 Teks / hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} foto (30s, 1080p) — ${formatRupiah(MODEL_PRICES.oneover_seedance25_primary)}`),
    line('video_seedance25_12', `${SEEDANCE12.label} (480p, 1–10 gambar) — ${formatRupiah(MODEL_PRICES.seedance25_12)}`),
    line('video_seedance25_flash', `Seedance 2.5 Flash Teks / Referensi (maks 15s, 1080p) — ${formatRupiah(MODEL_PRICES.picsart_seedance_25_flash)}`),
    line('video_seedance26_flash', `Seedance 2.6 (30 detik, 720p, hingga 10 gambar/5 video/5 audio referensi) — ${formatRupiah(MODEL_PRICES.seedance26_flash)}`),
    line('video_kling45_api_finder', `Kling 4.5 (45 detik · 480p) — ${formatRupiah(MODEL_PRICES.kling45_flora)}`),
    line('video_seedance25_flash_30', `${NEWTAKE_LABEL} Teks / 1–10 foto (30s, 480p, audio) — ${formatRupiah(NEWTAKE_PRICE)}`),
    line('video_seedance25_standard_30', `${octopusxMenuModel().label} Teks/TXT / 1–10 foto (30s, 480p, audio) — ${formatRupiah(octopusxMenuModel().price)}`),
    line('video_magi_30', `MAGI-2 Teks / 1–10 foto (15s, hasil 480p) — ${formatRupiah(newtakeModel('magi').price)}`),
    line('video_genjutsu', `Genjutsu 15 detik (video 3–15s + 1–10 gambar, 1080p) — ${formatRupiah(GENJUTSU_PRICES[15])}`),
    line('video_genjutsu', `Genjutsu 30 detik (video 3–30s + 1–10 gambar, 1080p) — ${formatRupiah(GENJUTSU_PRICES[30])}`),
    line('video_seedance25_p2', `Seedance 2.5 P2 · 1–10 gambar · prompt teks/TXT (30s, 1080p melalui upscale) — ${formatRupiah(seedance25P2WeekendPromoPrice('seedance25_p2', MODEL_PRICES.seedance25_p2, weekendPromo))}`),
    line('video_seedance25_flash_p2_15', `Seedance 2.5 Flash P2 · 1–10 gambar · prompt teks/TXT (15s, 1080p) — ${formatRupiah(MODEL_PRICES.seedance25_flash_p2_15)}`),
    line('video_seedance25_flash_p2_30', `Seedance 2.5 Flash P2 · 1–10 gambar · prompt teks/TXT (30s, 1080p) — ${formatRupiah(MODEL_PRICES.seedance25_flash_p2_30)}`),
    line('video_seedance25_p3_i2v', `Seedance 2.5 P3 (30 detik, 1–10 foto, 16:9, tanpa audio/video referensi, hasil 720p) — ${formatRupiah(MODEL_PRICES.seedance25_p3_i2v)}`),
    line('video_seedance25_edan_480', `${SEEDANCE25_EDAN_480.label} (maks. 10 gambar, 30 detik, hasil 1080p) — ${formatRupiah(MODEL_PRICES.seedance25_edan_480)}`),
    line('video_seedance25_p3_r2v', `Seedance 2.5 P3 R2V dari video referensi (30 detik) — ${formatRupiah(MODEL_PRICES.posbot_seedance25)}`),
    line('video_seedance25_p4', `SD 2,5 P4 · teks / 1–30 gambar · prompt teks/TXT (30 detik, 720p) — ${formatRupiah(MODEL_PRICES.seedance25_p4)}`),
    line('video_grok', `Grok Imagine Video — ${formatRupiah(MODEL_PRICES.picsart_i2v)}`),
    line('video_creatify', `Creatify Boreal (20 detik · 1080p) — ${formatRupiah(MODEL_PRICES.picsart_creatify_boreal)}`),
    line('video_ltx_pro', `LTX 2.5 PRO (10 detik · 1080p) — ${formatRupiah(MODEL_PRICES.picsart_ltx_pro)}`),
    line('video_ltx_fast', `LTX 2.5 Fast (20 detik · 1080p) — ${formatRupiah(MODEL_PRICES.picsart_ltx_fast)}`),
    line('video_kling_turbo', `Kling v3 Turbo — ${formatRupiah(MODEL_PRICES.picsart_i2v)}`),
    line('video_kling26', `Kling v2.6 Pro — ${formatRupiah(MODEL_PRICES.picsart_i2v)}`),
    line('video_kling_v3', `${KLING_V3_PRO.label} (15 detik) — ${formatRupiah(MODEL_PRICES.picsart_i2v)}`),
    line('video_kling4_i2v', `Kling 4 720p · Image to Video (10/15 detik) — ${picsart.kling4DurationsForModel('kling_v4').map(duration => `${duration} detik ${formatRupiah(getPicsartI2vPrice('kling_v4', duration))}`).join(' / ')}`),
    line('video_kling4_t2v', `Kling 4 720p · Text to Video (10/15 detik) — ${picsart.kling4DurationsForModel('kling_v4_t2v').map(duration => `${duration} detik ${formatRupiah(getPicsartI2vPrice('kling_v4_t2v', duration))}`).join(' / ')}`),
    line('video_kling4_pro', `Kling 4 Pro 720p · Image to Video — ${KLING4_DURATIONS.map(duration => `${duration} detik ${formatRupiah(getPicsartI2vPrice('kling_v4_regular', duration))}`).join(' / ')}`),
    line('video_kling4_frames', `Kling 4 Pro 720p · Start–End Frame — ${KLING4_DURATIONS.map(duration => `${duration} detik ${formatRupiah(getPicsartI2vPrice('kling_v4_frames', duration))}`).join(' / ')}`),
    line('video_kling45_i2v', `Kling 4.5 Preview · gambar awal · 25 detik · 480p draft — ${formatRupiah(MODEL_PRICES.picsart_kling45)}`),
    line('video_kling45_t2v', `Kling 4.5 Preview · teks saja · 25 detik · 480p draft — ${formatRupiah(MODEL_PRICES.picsart_kling45)}`),
    line('video_kling_omni', `Kling Omni (12 detik · 720p) — ${formatRupiah(MODEL_PRICES.picsart_kling_omni)}`),
    line('video_wan', `Wan 3.0 T2V (30 detik · 1080p) — ${formatRupiah(MODEL_PRICES.picsart_wan_v3)}`),
    line('video_happywan_45s', `${HAPPYWAN_ALRIZ.label} (teks / maks. 1 gambar, 43 detik, 480p) — ${formatRupiah(MODEL_PRICES.happywan_45s)}`),
    line('video_mage_happywan_45s', `${newtakeModel('happywan').label} (teks / maks. 10 gambar, 45 detik, 480p asli) — ${formatRupiah(MODEL_PRICES.mage_happywan_45s)}`),
    line('video_flora_happywan45', `HappyWAN (teks / maks. 10 gambar, 45 detik, 480p, audio) — ${formatRupiah(MODEL_PRICES.flora_happywan45)}`),
    line('video_mage_pixverse7', `PixVerse 7 (60 detik · 480p) — ${formatRupiah(MODEL_PRICES.mage_pixverse7)}`),
    line('video_mage_seedance26_flash', `Seedance 2.6 Flash (teks / maks. 10 gambar, 30 detik, 720p, rasio opsional) — ${formatRupiah(MODEL_PRICES.mage_seedance26_flash)}`),
    line('video_pixverse', `PixVerse v6 (15 detik · 720p) — ${formatRupiah(promoPrice('pixverse_v6', MODEL_PRICES.picsart_i2v))}`),
    picsart.isPixverseV7FusionReady()
      ? line('video_pixverse_v7_fusion', `PixVerse V7 Fusion (25 detik · 480p) — ${formatRupiah(MODEL_PRICES.picsart_pixverse_v7_fusion)}`)
      : '',
    line('video_kling21', `Kling 2.1 Pro (10 detik) — ${formatRupiah(promoPrice('kling_v21_pro', MODEL_PRICES.kling_21_pro))}`),
    line('video_kling21_p2', `Kling 2.1 P2 (10 detik, tanpa audio) — ${formatRupiah(MODEL_PRICES.kling_21_p2)}`),
    line('video_kling45_16', `Kling 4.5 (16 detik · 480p) — ${formatRupiah(MODEL_PRICES.kling45_16)}`),
    line('video_kling_mc_p6', `Kling Motion Control P6 Slow (3–30 detik) — ${formatRupiah(MODEL_PRICES.kling_mc_p6)}`),
    line('video_gemini11', `Gemini Omni Flash 1.1 (10 detik · 1080p) — ${formatRupiah(MODEL_PRICES.gemini_omni_11_flora)}`),
    line('video_minimax_uncensored', `MiniMax H3 Uncensored (15 detik · hingga 1K) — ${formatRupiah(MODEL_PRICES.flora_minimax_h3_480)}`),
    line('video_wan_uncensored', `Wan 3.0 Uncensored (30 detik · hingga 1K) — ${formatRupiah(MODEL_PRICES.flora_wan_v3_480)}`),
    line('video_seedance2_uncensored', `Seedance 2 Uncensored (15 detik · 1080p) — ${formatRupiah(MODEL_PRICES.flora_seedance_2_480)}`),
    line('video_seedance25_uncensored', `Seedance 2.5 Uncensored (1K · 10/15/30 detik) — ${formatRupiah(MODEL_PRICES.flora_seedance_2_5_480_per_second)}/detik`),
    ...Object.entries(CHINA_VIDEO_MODELS)
      .filter(([key]) => !isRetiredVideoCallback(`mode_china_${key}`))
      .map(([key, config]) => line(`video_china_${key}`, `${config.label} (${config.duration} detik · ${config.resolution}) — ${formatRupiah(config.price)}`)),
    line('video_kling_mc_p1', `Kling MC3.0 PRO — ${formatRupiah(MODEL_PRICES.kling_mc)} 🔥PROMO`),
    line('video_kling_mc_p2', `Kling MC V3 PRO P2 — ${formatRupiah(MODEL_PRICES.kling_p2)} 🔥PROMO`),
    line('video_kling_mc_p3', `Kling MC V3.0 PRO P3 — ${formatRupiah(MODEL_PRICES.kling_p3)} 🔥PROMO`),
    line('video_kling_mc_std', `Kling MC V3 STD — ${formatRupiah(MODEL_PRICES.kling_mc_std)}`),
    line('video_kling_mc_p4', `${KLING_P4.label} (native) — ${formatRupiah(MODEL_PRICES.kling_p4)}`),
    line('video_kling_mc_p5', `${ALRIZ_KLING_P5.label} (1K/1080p) — ${formatRupiah(MODEL_PRICES.kling_v3_standard)}`),
    line('video_heygen', `Heygen Video (15 detik · 1080p) — ${formatRupiah(promoPrice('heygen', MODEL_PRICES.heygen))}`),
    line('video_xclip_motion', `Xclip Motion (3–15 detik · 1080p) — ${formatRupiah(MODEL_PRICES.xclip_motion)}`),
    line('image_banana21', `Nano Banana 2.1 (teks/foto) — ${formatRupiah(MODEL_PRICES.banana21)}`),
    line('tool_bytedance_upscale', `ByteDance Upscaler 1K — ${formatRupiah(MODEL_PRICES.bytedance_upscale)}`),
    line('audio_lipsync', `AI Lipsync (semua model) — ${formatRupiah(MODEL_PRICES.lipsync)}`),
    line('audio_generation', `AI Audio (semua model) — ${formatRupiah(MODEL_PRICES.audio)}`),
    ...Object.entries(BUDGET_VIDEO_MODELS).map(([key, config]) =>
      line(`video_${key === 'deapi_ltx' ? 'ltx_budget' : key === 'deapi_h3' ? 'h3_budget' : key}`, `${config.label} (${config.duration} detik · ${config.quality}) — ${formatRupiah(config.price)}`)),
  ].filter(Boolean);
  const imageLines = [
    line('image_seedream', `Seedream 2.7 4K — ${formatRupiah(MODEL_PRICES.seedream)} 🔥PROMO`),
    line('image_mage_banana3_8k', `Nano Banana 3 8K — ${formatRupiah(MODEL_PRICES.mage_banana3_8k)}`),
    line('image_mage_seedream55_4k', `Seedream 5.5 4K — ${formatRupiah(MODEL_PRICES.mage_seedream55_4k)}`),
    line('image_gpt2', `GPT Image 2 — ${formatRupiah(MODEL_PRICES.gpt_image)} 🔥PROMO`),
    line('image_gpt25_sunburst', `GPT Image 2.5 Sunburst — ${formatRupiah(MODEL_PRICES.gpt_image_25)}`),
    line('image_gpt25_flare', `GPT Image 2.5 Flare — ${formatRupiah(MODEL_PRICES.gpt_image_25)}`),
    line('image_banana_pro', `Nano Banana Pro — ${formatRupiah(MODEL_PRICES.nb_pro)}`),
    line('image_banana2', `Nano Banana 2 — ${formatRupiah(MODEL_PRICES.nb_2)}`),
    line('image_banana2_lite', `Nano Banana 2 Lite — ${formatRupiah(MODEL_PRICES.nb_2lite)}`),
    line('image_flora', `AI Image Generation (semua model) — ${formatRupiah(MODEL_PRICES.flora_image)}`),
  ].filter(Boolean);
  const sections = [
    videoLines.length ? `🎬 *Video*\n${videoLines.join('\n')}` : '',
    imageLines.length ? `🎨 *Gambar*\n${imageLines.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
  return `💵 *Tarif per generate:*\n\n${sections}\n\n` +
    'Saldo hanya dipotong kalau hasilnya *berhasil terkirim*. Gagal = saldo balik.\n\n' +
    'Ketik /topup untuk isi saldo · /saldo untuk cek.' +
    octoberPromoText(promo) + seedance25P2WeekendPromoText(weekendPromo);
}

function topupNominalKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('Rp20.000', 'topup_20000'),
      Markup.button.callback('Rp50.000', 'topup_50000'),
    ],
    [
      Markup.button.callback('Rp100.000', 'topup_100000'),
      Markup.button.callback('Rp200.000', 'topup_200000'),
    ],
    [Markup.button.callback('✏️ Nominal lain', 'topup_custom')],
  ]);
}

// Buat order QRIS, simpan ke DB, lalu kirim gambar QRIS ke user. Dipakai baik
// dari tombol nominal maupun dari input nominal custom.
async function startTopupFlow(
  ctx: any,
  dbUserId: number,
  telegramId: number,
  amount: number
): Promise<void> {
  if (!Number.isFinite(amount) || amount < TOPUP_MIN || amount > TOPUP_MAX) {
    await ctx.reply(`⚠️ Nominal harus antara ${formatRupiah(TOPUP_MIN)} dan ${formatRupiah(TOPUP_MAX)}.`);
    return;
  }

  const orderId = klikqris.createTopupOrderId(telegramId);
  let order: klikqris.QrisOrder;
  try {
    order = await klikqris.createQris(orderId, amount, `Top-up saldo XclipAI ${formatRupiah(amount)}`);
  } catch (e: any) {
    console.error(`[${telegramId}] KlikQRIS My PG create error:`, e?.response?.status ?? e?.code ?? 'invalid gateway response');
    await ctx.reply('❌ Gagal membuat QRIS. Coba lagi sebentar lagi.');
    return;
  }

  const validExpires = klikqris.parseQrisExpiry(order.expiredAt);
  try {
    await createTopupOrder(orderId, dbUserId, telegramId, order.amount, order.totalAmount, order.qrisUrl ?? order.directUrl, validExpires);
  } catch (e: any) {
    console.error(`[${telegramId}] Simpan topup order gagal:`, e?.message ?? e);
    await ctx.reply('❌ Gagal menyimpan order. Coba lagi.');
    return;
  }

  const menit = validExpires
    ? Math.max(1, Math.ceil((validExpires.getTime() - Date.now()) / 60_000))
    : order.expiredMinutes;
  const caption =
    `💳 *Top-up ${formatRupiah(order.amount)}*\n\n` +
    `Bayar tepat *${formatRupiah(order.totalAmount)}* (sudah termasuk kode unik).\n` +
    `Scan QRIS di atas pakai aplikasi bank / e-wallet apa pun.\n\n` +
    (menit && Number.isFinite(menit) ? `⏳ Berlaku sekitar *${menit} menit*.\n` : '⏳ Bayar sebelum batas waktu pada halaman pembayaran.\n') +
    `Saldo otomatis masuk setelah dibayar. Cek manual: /cekbayar`;

  try {
    if (order.qrisImageBase64) {
      const buf = Buffer.from(order.qrisImageBase64, 'base64');
      await ctx.replyWithPhoto({ source: buf }, { caption, parse_mode: 'Markdown' });
    } else if (order.qrisUrl) {
      await ctx.replyWithPhoto(order.qrisUrl, { caption, parse_mode: 'Markdown' });
    } else {
      await ctx.reply(caption + (order.directUrl ? `\n\nLink bayar: ${order.directUrl}` : ''), { parse_mode: 'Markdown' });
    }
  } catch (e: any) {
    console.error(`[${telegramId}] Kirim QRIS gagal:`, e?.message ?? e);
    await ctx.reply(caption + (order.directUrl ? `\n\nLink bayar: ${order.directUrl}` : ''), { parse_mode: 'Markdown' }).catch(() => {});
  }
}

// Cek status 1 order ke KlikQRIS. Kalau PAID → kredit saldo (atomik, anti dobel)
// dan (opsional) kabari user. Kalau expired → tandai. Dipakai poller & /cekbayar.
async function reconcileTopupOrder(
  orderId: string,
  opts: { notify?: boolean } = {}
): Promise<'paid' | 'expired' | 'pending'> {
  let status: klikqris.QrisStatus;
  try {
    status = await klikqris.checkQrisStatus(orderId);
  } catch (e: any) {
    console.warn(`[topup] cek status gagal ${orderId}:`, e?.response?.status ?? e?.message ?? e);
    return 'pending';
  }

  if (klikqris.isPaidStatus(status.status)) {
    // Trust the stored nominal, not an arbitrary provider amount. MY PG's status
    // endpoint omits amount, but must match the exact payable total saved at create.
    const expected = await db.query(
      'SELECT amount, total_amount FROM topup_orders WHERE order_id = $1',
      [orderId]
    );
    const invoice = expected.rows[0];
    if (!invoice || Number(invoice.total_amount) !== status.totalAmount
      || (status.amount !== undefined && Number(invoice.amount) !== status.amount)) {
      console.warn(`[topup] jumlah pembayaran tidak cocok ${orderId}; saldo tidak dikreditkan`);
      return 'pending';
    }
    const credited = await markTopupPaidAndCredit(orderId);
    if (credited && opts.notify) {
      await bot.telegram.sendMessage(
        credited.telegramId,
        `✅ Pembayaran diterima!\n\n💰 Saldo +${formatRupiah(credited.amount)}\nSaldo sekarang: *${formatRupiah(credited.newSaldo)}*\n\nKetik /menu untuk mulai generate.` +
          octoberPromoText(await octoberPromoStatus(db, credited.dbUserId)) +
          seedance25P2WeekendPromoText(await seedance25P2WeekendPromoStatus(db, credited.dbUserId)),
        { parse_mode: 'Markdown' }
      ).catch(() => {});
    }
    // Kabari pengundang kalau ada bonus referral cair.
    if (credited?.referral?.referrerTelegramId) {
      await bot.telegram.sendMessage(
        credited.referral.referrerTelegramId,
        `🎁 Bonus referral +${formatRupiah(credited.referral.bonus)} masuk ke saldo kamu!\n\nTeman undanganmu baru saja top-up. Cek /referral untuk statistik.`
      ).catch(() => {});
    }
    return 'paid';
  }

  if (klikqris.isExpiredStatus(status.status)) {
    await markTopupExpired(orderId).catch(() => {});
    return 'expired';
  }

  return 'pending';
}

// Poller: setiap ±15 detik cek semua order PENDING. Kredit yang sudah dibayar,
// tandai expired yang sudah lewat waktu (+grace) walau gateway masih PENDING.
let topupPollerRunning = false;
async function pollPendingTopups(): Promise<void> {
  if (topupPollerRunning) return;
  topupPollerRunning = true;
  try {
    const orders = await getPendingTopupOrders();
    for (const o of orders) {
      const result = await reconcileTopupOrder(o.order_id, { notify: true }).catch(() => 'pending' as const);
      if (result === 'pending') {
        // Berhenti polling kalau sudah jauh lewat masa berlaku QRIS. QRIS yang
        // sudah kedaluwarsa di gateway tak bisa dibayar lagi, jadi aman ditandai
        // EXPIRED. Grace 10 menit menutupi keterlambatan settlement gateway.
        // Fallback created_at+30m untuk kasus response tanpa expired_at (biar tak
        // PENDING selamanya). Kalau ternyata telat dibayar, /cekbayar tetap bisa
        // memulihkan karena markTopupPaidAndCredit menerima status <> 'PAID'.
        const graceMs = 10 * 60 * 1000;
        const base = o.expires_at
          ? new Date(o.expires_at).getTime()
          : new Date(o.created_at).getTime() + 30 * 60 * 1000;
        if (Number.isFinite(base) && Date.now() > base + graceMs) {
          await markTopupExpired(o.order_id).catch(() => {});
        }
      }
    }
  } catch (e: any) {
    console.error('[topup poller] error:', e?.message ?? e);
  } finally {
    topupPollerRunning = false;
  }
}


// ─── Commands ─────────────────────────────────────────────────────────────────

const budgetVideoApi = new BudgetVideoApi(deapiKeyPool, SNAPGEN_API_KEY);
const newtakeVideoWorker = newtakeVideoStore ? new NewtakeVideoWorker({
  store: newtakeVideoStore, accounts: newtakeAccountPool, api: new NewtakeVideoApi(),
  deliver: async (job, url) => {
    const input = newtakeVideoStore!.decodeInput(job);
    const config = newtakeModel(input.model);
    const chatId = Number(job.chat_id);
    let bytes: Buffer;
    let hostedLargeResult: string | undefined;
    let finishingStatusId: number | undefined;
    let keepHostedResult = false;
    try {
      if (input.model === 'happywan' || input.model === 'wan3' || input.model === 'p3_i2v') {
        const native = await downloadBuffer(url);
        await prepareNewtakeDelivery(native.buf, input);
        const finalQuality = input.model === 'happywan' ? '1K' : '1080p';
        const status = await retryTelegramRateLimit(() => bot.telegram.sendMessage(
          chatId, `${config.label}: menyiapkan hasil ${finalQuality}...`,
        )).catch(() => undefined);
        finishingStatusId = status?.message_id;
        const finished = await upscaleGeneratedVideo(
          url, job.user_id, chatId, finishingStatusId,
          `${config.label}: menyiapkan hasil ${finalQuality}...`,
        );
        if (!finished.upscaled) throw Error(input.model === 'happywan'
          ? 'HAPPYWAN_1K_FINISH_FAILED'
          : input.model === 'wan3' ? 'WAN3_1080_FINISH_FAILED' : 'SEEDANCE25_P3_I2V_FINISH_FAILED');
        hostedLargeResult = finished.url;
        bytes = (await downloadBuffer(finished.url)).buf;
      } else {
        const output = await downloadBuffer(url);
        bytes = await prepareNewtakeDelivery(output.buf, input);
      }
      const resolution = input.model === 'happywan' ? '1K'
        : input.model === 'wan3' ? '1080p'
          : input.model === 'p3_i2v' ? '1080p'
            : input.model === 'kling21_p2' ? '1080p' : config.resolution;
      const caption = input.model === 'kling21_p2'
        ? `${config.label} · ${config.duration} detik · ${resolution}\nKode: ${job.id}\n/menu untuk buat lagi`
        : `${config.label} · ${config.duration} detik · ${resolution} · ${input.ratio}\nKode: ${job.id}\n/menu untuk buat lagi`;
      // One send strategy per delivery attempt. Never fall through to a second send after a timeout.
      if (bytes.length <= 48 * 1024 * 1024) {
        await retryTelegramRateLimit(() => bot.telegram.sendVideo(chatId,
          { source: bytes, filename: input.model === 'kling21_p2' ? 'kling-2.1-p2-1080p.mp4'
            : input.model === 'p3_i2v' ? 'seedance-2.5-p3-i2v-1080p.mp4'
            : input.model === 'magi' ? 'magi-2.mp4'
            : input.model === 'standard' ? 'seedance-2.5.mp4'
            : input.model === 'happywan' ? 'happywan-45s-1k.mp4'
            : input.model === 'wan3' ? 'wan-3.0-1080p.mp4' : 'seedance-flash.mp4' },
          { caption, supports_streaming: true }));
      } else {
        const link = hostedLargeResult ?? await publishMedia(bytes, true);
        await retryTelegramRateLimit(() => bot.telegram.sendMessage(chatId,
          `Video selesai. Segera simpan karena tautan berlaku sementara:\n${link}\n\n${caption}`));
        keepHostedResult = hostedLargeResult !== undefined;
      }
      return true;
    } finally {
      if (finishingStatusId !== undefined) {
        await bot.telegram.deleteMessage(chatId, finishingStatusId).catch(() => {});
      }
      if (hostedLargeResult && !keepHostedResult) {
        await removePublishedMedia(hostedLargeResult).catch(() => {});
      }
    }
  },
  refunded: async job => {
    await retryTelegramRateLimit(() => bot.telegram.sendMessage(Number(job.chat_id),
      `Video tidak berhasil dibuat atau pengirimannya tidak dapat dikonfirmasi. Saldo ${formatRupiah(job.price)} dikembalikan penuh.\n` +
      `Kode: ${job.id}\n/menu untuk kembali.`));
  },
  settled: (job, delivered) => {
    if (newtakeLocalJobs.delete(job.id)) releaseGenerating(job.user_id);
    if (delivered) markGenSuccess(Number(job.chat_id));
  },
  log: (key, kind) => console.error(`[newtake] ${kind} request=${key}; details withheld`),
}) : undefined;
const octopusxWorker = new OctopusxWorker({
  store: octopusxStore, baseUrl: publicBaseUrl,
  deliver: async (job, rawUrl) => {
    const input = await octopusxStore.decodeInput(job);
    const output = await downloadBuffer(octopusxResultUrl(rawUrl));
    const bytes = await prepareNewtakeDelivery(output.buf, input);
    const caption = `${octopusxMenuModel().label} · 30 detik · 480p · ${input.ratio}\nKode: ${job.id}\n/menu untuk buat lagi`;
    if (bytes.length <= 48 * 1024 * 1024) {
      await retryTelegramRateLimit(() => bot.telegram.sendVideo(Number(job.chat_id),
        { source: bytes, filename: 'seedance-2.5.mp4' }, { caption, supports_streaming: true }));
    } else {
      const link = await publishMedia(bytes, true);
      await retryTelegramRateLimit(() => bot.telegram.sendMessage(Number(job.chat_id),
        `Video selesai. Segera simpan karena tautan berlaku sementara:\n${link}\n\n${caption}`));
    }
    return true;
  },
  refunded: async job => {
    await retryTelegramRateLimit(() => bot.telegram.sendMessage(Number(job.chat_id),
      `Video tidak berhasil dibuat atau pengirimannya tidak dapat dikonfirmasi. Saldo ${formatRupiah(job.price)} dikembalikan penuh.\n` +
      `Kode: ${job.id}\n/menu untuk kembali.`));
  },
  settled: (job, delivered) => {
    if (octopusxLocalJobs.delete(job.id)) releaseGenerating(job.user_id);
    if (delivered) markGenSuccess(Number(job.chat_id));
  },
  log: (id, category) => console.error(`[octopusx] ${category} request=${id}; details withheld`),
});
const newtakeVideoBot = createNewtakeVideoBot({
  session: getSession, set: setSession,
  available: async model => {
    if (model === 'happywan' || model === 'wan3') {
      try { return newtakeVideoReady && await newtakeAccountPool.hasPower(newtakeModel(model).maxPower); }
      catch { return false; }
    }
    if (model !== 'standard') return newtakeVideoReady;
    try {
      return octopusxReady && hasPublicMediaHost() && await octopusxStore.configured()
        && await octopusxStore.keys.availableCount() > 0;
    } catch { return false; }
  },
  config: model => model === 'standard' ? octopusxMenuModel() : newtakeModel(model),
  downloadPrompt: async (fileId, maxBytes) => {
    const link = await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: maxBytes,
    });
    const bytes = Buffer.from(response.data);
    if (!bytes.length || bytes.length > maxBytes) throw Error('OCTOPUSX_PROMPT_SIZE_INVALID');
    return bytes;
  },
  download: async fileId => {
    const link = await bot.telegram.getFileLink(fileId);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: 10 * 1024 * 1024,
    });
    const { data, info } = await sharp(Buffer.from(response.data), { limitInputPixels: 25_000_000 })
      .rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
    if (data.length > 2 * 1024 * 1024) throw Error('NEWTAKE_IMAGE_TOO_LARGE');
    return { bytes: data.toString('base64'), width: info.width, height: info.height };
  },
  run: async (ctx, userId, key, input) => {
    const useOctopusx = input.model === 'standard';
    const config = useOctopusx ? octopusxMenuModel() : newtakeModel(input.model);
    const orderStore = useOctopusx ? octopusxStore : newtakeVideoStore;
    const localJobs = useOctopusx ? octopusxLocalJobs : newtakeLocalJobs;
    if (!(useOctopusx ? octopusxReady && hasPublicMediaHost() : newtakeVideoReady) || !orderStore) {
      return ctx.reply('Model belum siap. Saldo tidak dipotong.');
    }
    if (useOctopusx && (!await octopusxStore.configured() || !await octopusxStore.keys.availableCount())) {
      return ctx.reply('Model belum tersedia atau kuota habis. Saldo tidak dipotong.');
    }
    if ((generating.get(userId) ?? 0) >= MAX_PARALLEL_GENERATIONS_PER_USER) {
      return ctx.reply(chargeFailMsg('busy', config.price));
    }
    generating.set(userId, (generating.get(userId) ?? 0) + 1);
    let tracked = false;
    try {
      let result: 'created' | 'existing' | 'busy' | 'insufficient' | 'error';
      try {
        result = useOctopusx
          ? await octopusxStore.create(key, userId, ctx.chat.id, input)
          : await newtakeVideoStore!.create(key, userId, ctx.chat.id, config.price, input);
      }
      catch {
        // An ambiguous COMMIT is reconciled by the same key, never another debit.
        const saved = await orderStore.get(key);
        if (!saved || saved.user_id !== userId) throw Error('NEWTAKE_CHARGE_NOT_CONFIRMED');
        result = 'existing';
      }
      if (result !== 'created' && result !== 'existing') {
        return ctx.reply(chargeFailMsg(result === 'error' ? 'error' : result, config.price));
      }
      if (!localJobs.has(key)) { localJobs.add(key); tracked = true; }
      await ctx.reply(`${config.label} · 30 detik · 480p masuk antrean.\n` +
        `Harga ${formatRupiah(config.price)}. Hasil dikirim otomatis; gagal generate/kirim = saldo kembali.\n` +
        `Kode: ${key}\nPesanan yang sudah tersimpan tetap dipulihkan setelah bot restart.`).catch(() => {});
      void (useOctopusx ? octopusxWorker.tick() : newtakeVideoWorker?.tick())
        ?.catch(() => console.error('[seedance] worker requires attention'));
    } catch {
      await ctx.reply(`Status pesanan belum dapat dikonfirmasi. Jangan kirim ulang; hubungi admin dengan kode ${key}.`).catch(() => {});
    } finally {
      if (!tracked) releaseGenerating(userId);
    }
  },
  error: () => console.error('[newtake] draft operation failed; private details withheld'),
});
bot.command('newtakejobs', async ctx => {
  if (ctx.chat?.type !== 'private' || !await requireAdmin(ctx)) return;
  if (!newtakeVideoStore) return ctx.reply('Penyimpanan job belum siap.');
  const rows = await newtakeVideoStore.recent();
  return ctx.reply('Job Flash 30 detik terbaru:\n\n' + (rows.map(row =>
    `${row.id}\n${row.stage} · akun ${row.account_id ?? '-'} · refund ${row.refunded ? 'ya' : 'tidak'} · terkirim ${row.delivered ? 'ya' : 'tidak'}`,
  ).join('\n\n') || 'Belum ada job.') + '\n\nJob diterima tidak pernah disubmit ulang. Status submitting/refunded tanpa hasil terminal tetap mengunci slot untuk pemeriksaan.');
});
const vgenvBot = createVgenvBot({
  session: getSession, set: setSession,
  available: async () => {
    try { return vgenvPoolReady && (await vgenvKeyPool.stats()).enabled > 0; }
    catch { return false; }
  },
  download: async (ctx, fileId, ratio) => {
    const link = await ctx.telegram.getFileLink(fileId);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: 10 * 1024 * 1024,
    });
    const image = sharp(Buffer.from(response.data), { limitInputPixels: 25_000_000 }).rotate();
    const width = ratio === '16:9' ? 1344 : 768, height = ratio === '9:16' ? 1344 : 768;
    return image.resize(width, height, { fit: 'cover' }).flatten({ background: '#fff' }).jpeg({ quality: 92 }).toBuffer();
  },
  run: async (ctx, dbUserId, input, statusId) => {
    const chatId = ctx.chat.id, userId = ctx.from.id, key = crypto.randomUUID();
    let owner: string | undefined;
    const persist = (event: Parameters<VgenvStore['persist']>[0]) => vgenvJobs.persist(event, dbUserId, chatId, owner);
    try {
      await persist({ key, stage: 'prepared' });
      owner = await vgenvJobs.start(key, input.ratio);
    }
    catch {
      await bot.telegram.editMessageText(chatId, statusId, undefined,
        'Penyimpanan tugas belum siap. Saldo tidak dipotong. /menu untuk kembali.').catch(() => {});
      return;
    }
    let lost = false;
    const heartbeat = setInterval(() => {
      void vgenvJobs.touch(key, owner!).catch(() => { lost = true; });
    }, 20000);
    const guard = async () => {
      if (lost) throw Error('VGENV_WORKER_LOST');
      await vgenvJobs.touch(key, owner!);
    };
    let lastProgress = -1;
    await executeVgenvOrder({
      charge: async () => {
        const result = await beginCharge(dbUserId, MODEL_PRICES.vgenv_h3,
          MAX_PARALLEL_GENERATIONS_PER_USER, () => vgenvJobs.charge(key, dbUserId, owner!));
        if (result.ok) vgenvLocalJobs.add(key);
        return result;
      },
      rejected: async reason => {
        await bot.telegram.editMessageText(chatId, statusId, undefined,
          chargeFailMsg(reason, MODEL_PRICES.vgenv_h3)).catch(() => {});
      },
      generate: async () => {
        const client = new PooledVgenvClient(vgenvKeyPool);
        const url = await client.generate(input, async event => {
          await guard();
          await persist(event);
        }, progress => {
          const step = Math.floor(progress / 10) * 10;
          if (step === lastProgress) return;
          lastProgress = step;
          void bot.telegram.editMessageText(chatId, statusId, undefined,
            `${VGENV_LABEL} · 30 detik · 768p: ${step}%.\nHasil dikirim otomatis.`).catch(() => {});
        }, key);
        const output = await downloadBuffer(url);
        await inspectVgenv(output.buf, input.ratio);
        return publishMedia(output.buf, true);
      },
      deliver: async url => {
        await guard();
        await persist({ key, stage: 'delivering' });
        const delivered = await sendResult(chatId, url,
          `${VGENV_LABEL} · 30 detik · 768p · ${input.ratio}\n\n/menu untuk buat lagi`, true);
        if (delivered) {
          markGenSuccess(userId);
          await persist({ key, stage: 'delivered' }).catch(() => {
            console.error(`[vgenv] delivery journal pending request=${key}`);
          });
          await bot.telegram.deleteMessage(chatId, statusId).catch(() => {});
        }
        return delivered;
      },
      refund: () => vgenvJobs.refund(key, owner),
      refunded: async () => {
        await bot.telegram.sendMessage(chatId, `Saldo ${formatRupiah(MODEL_PRICES.vgenv_h3)} dikembalikan.`).catch(() => {});
      },
      failed: async error => {
        const code = error instanceof Error && /^VGENV_[A-Z0-9_]+$/.test(error.message)
          ? error.message : 'PRIVATE_DETAILS_WITHHELD';
        console.error(`[vgenv] generation/delivery failed request=${key}; code=${code}`);
        await bot.telegram.editMessageText(chatId, statusId, undefined,
          'Video tidak berhasil dibuat atau dikirim. Saldo akan dikembalikan penuh.\n/menu untuk kembali.').catch(() => {});
      },
      release: () => { if (vgenvLocalJobs.delete(key)) releaseGenerating(dbUserId); },
    }).catch(async () => {
      console.error(`[vgenv] refund unconfirmed request=${key}`);
      await bot.telegram.sendMessage(chatId,
        `Pengembalian saldo belum dapat dikonfirmasi. Hubungi admin dengan kode ${key}.`).catch(() => {});
    }).finally(() => { clearInterval(heartbeat); });
  },
  error: () => console.error('[vgenv] operation requires attention; credential details withheld'),
});
const vgenvRecovery = new VgenvRecovery({
  store: vgenvJobs, pool: vgenvKeyPool,
  deliver: async (job, url) => {
    const output = await downloadBuffer(url);
    await inspectVgenv(output.buf, job.ratio as '16:9' | '9:16' | '1:1');
    const publicUrl = await publishMedia(output.buf, true);
    // Verify the recovery claim again after download/validation and before sending.
    await vgenvJobs.touch(job.request_key, job.work_owner);
    return sendResult(Number(job.chat_id), publicUrl,
      `${VGENV_LABEL} · 30 detik · 768p · ${job.ratio}\n\n/menu untuk buat lagi`, true);
  },
  refunded: async job => {
    await bot.telegram.sendMessage(Number(job.chat_id),
      `Video tidak berhasil dibuat atau dikirim. Saldo ${formatRupiah(VGENV_PRICE)} dikembalikan.\nKode: ${job.request_key}`);
  },
  settled: job => { if (vgenvLocalJobs.delete(job.request_key)) releaseGenerating(job.user_id); },
  error: (code, key) => console.error(`[vgenv] ${code} request=${key}`),
});
const seedance12Bot = createSeedance12Bot({
  session: getSession, set: setSession,
  download: async fileId => {
    const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: SEEDANCE12.maxImageBytes,
    });
    const buffer = Buffer.from(response.data);
    if (!buffer.length || buffer.length > SEEDANCE12.maxImageBytes) throw Error('SEEDANCE12_IMAGE_SIZE');
    return normalizeSeedance12Reference({ buffer, name: 'reference.jpg', mime: 'image/jpeg' });
  },
  run: async (ctx, dbUserId, input, statusId) => {
    const chatId = ctx.chat.id, userId = ctx.from.id, price = MODEL_PRICES.seedance25_12;
    await executeSeedance12Order(input, {
      charge: () => modelAvailability.isEnabled('video_seedance25_12')
        ? beginCharge(dbUserId, price) : Promise.resolve({ ok: false, reason: 'error' }),
      rejected: async reason => {
        await bot.telegram.editMessageText(chatId, statusId, undefined, chargeFailMsg(reason, price)).catch(() => {});
      },
      generate: async () => {
        await bot.telegram.editMessageText(chatId, statusId, undefined,
          `${SEEDANCE12.label} · 480p · ${input.ratio}\nHarga ${formatRupiah(price)}. Hasil dikirim otomatis; gagal generate/kirim = saldo kembali.`).catch(() => {});
        const result = await picsart.generateSeedance(seedance12Request(input, userId));
        return result.url;
      },
      verify: async url => {
        const response = await telegramHttp.get(url, {
          responseType: 'arraybuffer', timeout: 180000, maxContentLength: 250 * 1024 * 1024,
        });
        validateSeedance12Output(await inspectFloraUpscaleVideo(Buffer.from(response.data)), input.ratio);
      },
      deliver: async url => {
        const sent = await sendResult(chatId, url,
          `${SEEDANCE12.label} · 480p · ${input.ratio}\n${input.images.length} gambar referensi · ${formatRupiah(price)}\n\n/menu untuk buat lagi`, true);
        if (sent) {
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusId).catch(() => {});
        }
        return sent;
      },
      refund: async () => { await addSaldo(dbUserId, price); },
      refunded: async () => {
        await bot.telegram.sendMessage(chatId, `Saldo ${formatRupiah(price)} dikembalikan penuh.`).catch(() => {});
      },
      failed: async () => {
        console.error('[seedance12] Generation, output verification or delivery failed; no replay');
        await bot.telegram.editMessageText(chatId, statusId, undefined,
          'Video 12 detik tidak berhasil dibuat atau dikirim. Saldo dikembalikan penuh. /menu untuk kembali.').catch(() => {});
      },
      release: () => releaseGenerating(dbUserId),
    });
  },
  error: () => {
    console.error('[seedance12] Preparation or refund failed; inspect account before retrying');
    const owner = process.env.PICSART_OWNER_CHAT_ID;
    if (owner) void bot.telegram.sendMessage(owner,
      'Paket Seedance 12 detik gagal diselesaikan. Periksa status refund; jangan ulangi job provider otomatis.').catch(() => {});
  },
});

const budgetVideoBot = createBudgetVideoBot({
  session: getSession, set: setSession,
  download: async (ctx, fileId) => {
    // Download Telegram references ourselves; never expose token-bearing URLs upstream.
    const link = await ctx.telegram.getFileLink(fileId);
    const r = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60_000, maxContentLength: 10 * 1024 * 1024,
    });
    const bytes = Buffer.from(r.data);
    const m = await sharp(bytes, { limitInputPixels: 25_000_000 }).metadata();
    const mime = ({ jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<string, string>)[m.format ?? ''];
    if (!mime || !bytes.length || bytes.length > 10 * 1024 * 1024 || !m.width || !m.height
      || Math.min(m.width, m.height) < 64 || Math.max(m.width, m.height) > 5000) throw Error('VIDEO_REFERENCE_INVALID');
    return { bytes, mime };
  },
  downloadVideo: async (ctx, fileId, mime) => {
    const link = await ctx.telegram.getFileLink(fileId);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 120_000, maxContentLength: MAX_TELEGRAM_VIDEO_REFERENCE_BYTES,
    });
    const bytes = Buffer.from(response.data);
    if (!bytes.length || bytes.length > MAX_TELEGRAM_VIDEO_REFERENCE_BYTES) throw Error('VIDEO_REFERENCE_SIZE_INVALID');
    return { bytes, mime };
  },
  downloadPrompt: async (ctx, fileId, maxBytes) => {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 30_000, maxContentLength: maxBytes,
    });
    return Buffer.from(response.data);
  },
  run: async (ctx, dbUserId, input, statusId) => {
    const config = BUDGET_VIDEO_MODELS[input.model], chatId = ctx.chat.id, userId = ctx.from.id;
    await executeBudgetVideoOrder(input, {
      charge: () => beginCharge(dbUserId, config.price),
      rejected: async reason => {
        await bot.telegram.editMessageText(chatId, statusId, undefined, chargeFailMsg(reason, config.price)).catch(() => {});
      },
      generate: () => budgetVideoApi.generate(input, (jobId, keyId) => {
        console.log(`[budget-video] accepted model=${input.model} user=${userId} job=${jobId} keyId=${keyId ?? 'snapgen'}`);
      }),
      deliver: async url => {
        const delivered = await sendResult(chatId, url,
          `${config.label} · ${config.duration} detik · ${input.ratio} · ${config.quality}\n${formatRupiah(config.price)}/video\n\n/menu untuk buat lagi`, true);
        if (delivered) {
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusId).catch(() => {});
        }
        return delivered;
      },
      failed: async error => {
        const raw = error instanceof Error ? error.message : '';
        const code = /^[A-Z][A-Z0-9_]{1,80}$/.test(raw) ? raw : 'VIDEO_FAILED';
        console.error(`[budget-video] model=${input.model} user=${userId} code=${code}`);
        await notifyGenerationFailure(chatId, statusId, error);
      },
      refund: async () => { await addSaldo(dbUserId, config.price); },
      refunded: async () => { await bot.telegram.sendMessage(chatId, `Saldo ${formatRupiah(config.price)} dikembalikan karena video tidak berhasil dikirim.`).catch(() => {}); },
      release: () => releaseGenerating(dbUserId),
    });
  },
  error: () => {
    console.error('[budget-video] background completion/refund failed');
    const owner = process.env.PICSART_OWNER_CHAT_ID;
    if (owner) void bot.telegram.sendMessage(owner, 'Paket video hemat mengalami kegagalan penyelesaian. Periksa log dan saldo; jangan ulangi job provider secara otomatis.').catch(() => {});
  },
});

// Hidden feature control: never show model-off status or admin commands to users.
// Disabled models disappear from menus and any in-progress draft is cancelled
// before another message or stale inline button can continue it.
bot.use(async (ctx, next) => {
  if (!ctx.from) return next();
  const userId = ctx.from.id;
  const messageText = typeof (ctx.message as any)?.text === 'string' ? (ctx.message as any).text : '';
  if (messageText.startsWith('/')) return next();

  const callbackData = typeof (ctx.callbackQuery as any)?.data === 'string'
    ? (ctx.callbackQuery as any).data as string
    : undefined;
  if (callbackData?.startsWith('modelctl:')) return next();
  const beforeCallback = getSession(userId);
  const inputWasActive = beforeCallback.generationDraft === true
    || GENERATION_DRAFT_MODES.has(beforeCallback.mode)
    || beforeCallback.mode === 'chat_session';
  if (callbackData === 'back_main') {
    setSession(userId, { activeModelControlId: undefined });
  } else if (callbackData) {
    const key = modelControlKeyForCallback(callbackData);
    if (key) {
      if (!modelAvailability.isEnabled(key)) {
        await ctx.answerCbQuery('Pilihan tidak tersedia.').catch(() => {});
        await ctx.reply('Model tidak tersedia. Pilih model lain dari /menu.').catch(() => {});
        return;
      }
      // A rejected attempt to switch models must not relabel the existing draft;
      // otherwise disabling its original model could be bypassed.
      if (!inputWasActive || beforeCallback.activeModelControlId === key) {
        setSession(userId, { activeModelControlId: key });
      }
    }
  }

  const session = getSession(userId);
  const modelInputActive = session.generationDraft === true
    || GENERATION_DRAFT_MODES.has(session.mode)
    || session.mode === 'chat_session';
  if (modelInputActive && session.activeModelControlId
    && !modelAvailability.isEnabled(session.activeModelControlId)) {
    setSession(userId, {
      mode: 'idle',
      generationDraft: false,
      generationDraftKind: undefined,
      activeModelControlId: undefined,
      chatModel: undefined,
      chatHistory: undefined,
    });
    if (ctx.callbackQuery) await ctx.answerCbQuery('Pilihan tidak tersedia.').catch(() => {});
    await ctx.reply('Model tidak tersedia. Pilih model lain dari /menu.').catch(() => {});
    return;
  }
  return next();
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('ntvideo_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return newtakeVideoBot.message(ctx);
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('vgenv_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return vgenvBot.message(ctx);
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('budget_video_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return budgetVideoBot.message(ctx);
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('s12_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return seedance12Bot.message(ctx);
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('kgg_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return klinggiareMessage(ctx);
});

const mageP2Client = new MageSeedance25(undefined); // CDN downloads need no API key.
const smlP4Client = new SmlSeedance25(undefined); // Unauthenticated CDN helper; jobs select DB credentials.
const smlKeyPool = new SmlKeyPool(db, process.env.SESSION_SECRET);
registerSmlAdmin(bot, smlKeyPool, requireAdmin);
const oneOverWan3KeyPool = new OneOverWan3KeyPool(db, process.env.SESSION_SECRET);
const oneOverSeedance25Orders = new OneOverSeedance25Orders(db);
let oneOverWan3Ready = false;
let oneOverSeedance25OrdersReady = false;
registerOneOverWan3Admin(bot, oneOverWan3KeyPool, requireAdmin);
const smlP4Orders = new SmlP4Orders(db);
let smlP4Ready = false;
const inspectSmlP4Image = async (bytes: Buffer) => {
  const info = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
  if (!['jpeg', 'png'].includes(info.format ?? '')) throw Error('SML_IMAGE_INVALID');
};
const smlP4Runner = new SmlP4Runner({
  orders: smlP4Orders, client: smlP4Client,
  pool: smlKeyPool,
  clientForKey: key => new SmlSeedance25(key),
  charge: (job, price, debit) => beginCharge(job.dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER, debit),
  release: releaseGenerating,
  downloadImage: id => downloadMageP2Image(id, SML_P4.maxBytes),
  inspectImage: inspectSmlP4Image,
  publish: (bytes, video) => publishMedia(bytes, video, undefined, true),
  remove: removePublishedMedia,
  inspectVideo: inspectFloraUpscaleVideo,
  deliver: (job, url, bytes) => sendResult(job.chatId, url,
    `${SML_P4.label} · ${job.ratio} · 30 detik · 720p\n${formatRupiah(SML_P4.price)}\n\n/menu untuk buat lagi`,
    true, false, bytes, () => {}),
  status: async (job, text) => {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
  },
  refunded: async (chatId, price) => {
    await bot.telegram.sendMessage(chatId,
      `Saldo ${formatRupiah(price)} untuk ${SML_P4.label} dikembalikan karena video tidak berhasil dikirim.`).catch(() => {});
  },
  success: async job => {
    markGenSuccess(job.userId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
    await incrementKlingUsage(job.dbUserId);
  },
  log: code => console.error(`[sml-p4] ${code}`),
});
const smlP4Bot = createSmlP4Bot({
  getSession, setSession,
  available: async () => smlP4Ready && hasPublicMediaHost() && await smlKeyPool.availableCount() > 0,
  download: downloadMageP2Image,
  inspect: inspectSmlP4Image,
  run: async job => {
    if (!smlP4Ready || !hasPublicMediaHost() || !await smlKeyPool.availableCount()) {
      await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined,
        `${SML_P4.label} belum tersedia. Saldo belum dipotong.`).catch(() => {});
      return;
    }
    return smlP4Runner.run(job);
  },
  failed: () => console.error('[sml-p4] operation interrupted; refund recovery pending'),
});
const seedance25Edan480Bot = createSeedance25Edan480Bot({
  getSession,
  setSession,
  available: async () => (await getAvailableEdanbotCookies()).length > 0,
  price: () => MODEL_PRICES.seedance25_edan_480,
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: downloadMageP2Image,
  inspect: inspectSmlP4Image,
  run: runSeedance25Edan480,
  failed: () => console.error('[seedance25-edan-480] operation interrupted'),
});
const happyWan45Bot = createHappyWan45Bot({
  getSession,
  setSession,
  available: async () => {
    try { return (await alrizKeyPool.stats()).available > 0; }
    catch { return false; }
  },
  price: () => MODEL_PRICES.happywan_45s,
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: downloadMageP2Image,
  inspect: inspectSmlP4Image,
  run: runHappyWanAlriz,
  failed: () => console.error('[happywan-45s] operation interrupted'),
});
const mageHappyWanBot = createMageHappyWanBot({
  getSession,
  setSession,
  available: async () => {
    try { return newtakeVideoReady && await newtakeAccountPool.hasPower(newtakeModel('happywan').maxPower); }
    catch { return false; }
  },
  price: () => MODEL_PRICES.mage_happywan_45s,
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: downloadMageP2Image,
  inspect: inspectSmlP4Image,
  run: runMageHappyWan45,
  failed: () => console.error('[newtake-happywan-45s] operation interrupted'),
});
const floraHappyWan45Bot = createFloraHappyWan45Bot({
  getSession,
  setSession,
  available: floraKeyPoolAvailable,
  price: () => MODEL_PRICES.flora_happywan45,
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: downloadMageP2Image,
  inspect: inspectSmlP4Image,
  run: runFloraHappyWan45,
  failed: () => console.error('[flora-happywan-45s] operation interrupted'),
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('seedance25_edan_480_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return seedance25Edan480Bot.message(ctx);
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('happywan_45s_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return happyWan45Bot.message(ctx);
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('mage_hw45_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return mageHappyWanBot.message(ctx);
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('flora_happywan45_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return floraHappyWan45Bot.message(ctx);
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('s25p4_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return smlP4Bot.message(ctx);
});
const apiFinderKeyPool = new ApiFinderKeyPool(db, process.env.SESSION_SECRET);
registerApiFinderAdmin(bot, apiFinderKeyPool, requireAdmin);
let apiFinderPoolReady = false;
async function apiFinderPoolAvailable() {
  try { return apiFinderPoolReady && await apiFinderKeyPool.availableCount() > 0; }
  catch { return false; }
}
const seaviKeyPool = new SeaviKeyPool(db, process.env.SESSION_SECRET);
registerSeaviAdmin(bot, seaviKeyPool, requireAdmin);
const mageP2Orders = new MageP2Orders(db);
const mageKeyPool = new MageKeyPool(db, process.env.SESSION_SECRET);
registerMageAdmin(bot, mageKeyPool, requireAdmin);
let mageP2Ready = false;
let mageImageReady = false;
let magePixverse7Ready = false;
let mageSeedance26FlashReady = false;
async function downloadMageP2Image(fileId: string, maxBytes = SEEDANCE25_P2.maxBytes): Promise<Buffer> {
  const url = await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId));
  const response = await telegramHttp.get(url.href, {
    responseType: 'arraybuffer', timeout: 60000, maxContentLength: maxBytes,
  });
  return Buffer.from(response.data);
}
const mageP2Runner = new MageP2Runner({
  orders: mageP2Orders, client: mageP2Client, pool: mageKeyPool,
  clientFor: key => new MageSeedance25(key),
  charge: (job, price, debit) => beginCharge(job.dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER, debit),
  release: releaseGenerating,
  download: downloadMageP2Image,
  inspect: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40000000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return metadata.format === 'png' ? 'image/png' : 'image/jpeg';
  },
  finish: async (job, url) => {
    // Mage CDN requires its download headers. Publish our own bytes before
    // finishing; API credentials and Telegram-token URLs never reach Renderful.
    const bytes = await mageP2Client.download(url);
    let native: string;
    try { native = await publishMedia(bytes, true, undefined, true); }
    catch (error) { throw new MageDiagnosticError('MAGE_RESULT_PUBLISH_FAILED', error); }
    try {
      let failure: unknown;
      const result = await upscaleGeneratedVideo(native, job.userId, job.chatId, job.statusMsgId,
        undefined, error => { failure = new MageDiagnosticError('MAGE_1080_FINISH_FAILED', error); });
      if (!result.upscaled) throw failure ?? new MageDiagnosticError('MAGE_1080_FINISH_FAILED');
      if (result.url !== native) await removePublishedMedia(native).catch(() => {});
      return result;
    } catch (error) { await removePublishedMedia(native).catch(() => {}); throw error; }
  },
  deliver: async (job, url) => {
    let failure: unknown;
    const label = job.product === 'flash' ? 'Seedance 2.5 Flash P2' : 'Seedance 2.5 P2';
    const delivered = await sendResult(job.chatId, url,
      `${label} · ${job.ratio} · ${job.duration ?? 30} detik · 1080p\n\n/menu untuk buat lagi`,
      true, false, undefined, error => { failure = new MageDiagnosticError('MAGE_DELIVERY_FAILED', error); });
    if (!delivered && failure) throw failure;
    return delivered;
  },
  status: async (job, text) => {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
  },
  refunded: async (chatId, price) => {
    await bot.telegram.sendMessage(chatId,
      `Saldo ${formatRupiah(price)} dikembalikan karena video P2 tidak berhasil dikirim.`).catch(() => {});
  },
  success: async job => {
    markGenSuccess(job.userId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
    await incrementKlingUsage(job.dbUserId);
  },
  log: code => console.error(`[mage-p2] ${code}`),
});

const magePixverse7Orders = new MagePixverse7Orders(db);
const magePixverse7Runner = new MagePixverse7Runner({
  orders: magePixverse7Orders,
  pool: mageKeyPool,
  clientFor: key => new MagePixverse7Client(key),
  charge: (job, price, debit) => beginCharge(job.dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER, debit),
  release: releaseGenerating,
  downloadInput: fileId => downloadMageP2Image(fileId, 19 * 1024 * 1024),
  inspectInput: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return metadata.format === 'png' ? 'image/png' : 'image/jpeg';
  },
  deliver: async (job, bytes, price) => sendResult(
    job.chatId, '', `PixVerse 7 · ${job.ratio} · 60 detik · 480p · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
    true, false, bytes, error => console.error(`[mage-pixverse7] delivery failed ${JSON.stringify(mageP2Diagnostic(error))}`),
  ),
  status: async (job, text) => {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
  },
  refunded: async (chatId, price) => {
    await bot.telegram.sendMessage(chatId,
      `Saldo ${formatRupiah(price)} dikembalikan karena PixVerse 7 tidak berhasil dikirim.`).catch(() => {});
  },
  success: async job => {
    markGenSuccess(job.userId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
    await incrementKlingUsage(job.dbUserId);
  },
  log: message => console.error(`[mage-pixverse7] ${message}`),
});
const magePixverse7Bot = createMagePixverse7Bot({
  getSession, setSession,
  available: async () => {
    try { return magePixverse7Ready && await mageKeyPool.availableCount() > 0; }
    catch { return false; }
  },
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: downloadMageP2Image,
  inspect: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
  },
  run: job => magePixverse7Runner.run(job, MODEL_PRICES.mage_pixverse7),
  failed: () => console.error('[mage-pixverse7] operation interrupted'),
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('mage_pixverse7_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return magePixverse7Bot.message(ctx);
});

const mageSeedance26FlashOrders = new MageSeedance26FlashOrders(db);
const mageSeedance26FlashRunner = new MageSeedance26FlashRunner({
  orders: mageSeedance26FlashOrders,
  pool: mageKeyPool,
  clientFor: key => new MageSeedance26FlashClient(key),
  charge: (job, price, debit) => beginCharge(job.dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER, debit),
  release: releaseGenerating,
  downloadInput: fileId => downloadMageP2Image(fileId, 19 * 1024 * 1024),
  inspectInput: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return metadata.format === 'png' ? 'image/png' : 'image/jpeg';
  },
  deliver: async (job, bytes, price) => {
    if (job.product !== 'seedance25_p3_i2v') {
      return sendResult(
        job.chatId, '',
        `Seedance 2.6 Flash · ${job.ratio ?? '16:9'} · 30 detik · 720p · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
        true, false, bytes, error => console.error(`[mage-seedance26-flash] delivery failed ${JSON.stringify(mageP2Diagnostic(error))}`),
      );
    }
    return sendResult(
      job.chatId, '',
      `${SEEDANCE25_P3_I2V_LABEL} · 16:9 · 30 detik · 720p · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
      true, false, bytes,
      error => console.error(`[mage-seedance26-flash] P3 delivery failed ${JSON.stringify(mageP2Diagnostic(error))}`),
    );
  },
  status: async (job, text) => {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
  },
  refunded: async (job, chatId, price) => {
    const label = job.product === 'seedance25_p3_i2v' ? SEEDANCE25_P3_I2V_LABEL : 'Seedance 2.6 Flash';
    await bot.telegram.sendMessage(chatId,
      `Saldo ${formatRupiah(price)} dikembalikan karena ${label} tidak berhasil dikirim.`).catch(() => {});
  },
  success: async job => {
    markGenSuccess(job.userId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
    await incrementKlingUsage(job.dbUserId);
  },
  log: message => console.error(`[mage-seedance26-flash] ${message}`),
});
const mageSeedance26FlashBot = createMageSeedance26FlashBot({
  getSession, setSession,
  available: async () => {
    try { return mageSeedance26FlashReady && await mageKeyPool.availableFlashCount() > 0; }
    catch { return false; }
  },
  cooldownMs: getCooldownRemainingMs,
  formatCooldown,
  download: fileId => downloadMageP2Image(fileId, 19 * 1024 * 1024),
  inspect: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
  },
  run: job => mageSeedance26FlashRunner.run(
    job,
    job.product === 'seedance25_p3_i2v'
      ? MODEL_PRICES.seedance25_p3_i2v
      : MODEL_PRICES.mage_seedance26_flash,
  ),
  failed: () => console.error('[mage-seedance26-flash] operation interrupted'),
});
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('mage_s26f_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return mageSeedance26FlashBot.message(ctx);
});

const mageImageOrders = new MageImageOrders(db);
const mageImageRunner = new MageImageRunner({
  orders: mageImageOrders,
  pool: mageKeyPool,
  clientFor: key => new MageImageApi(key),
  charge: (job, price, debit) => beginCharge(job.dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER, debit),
  release: releaseGenerating,
  downloadInput: async url => (await downloadBuffer(url)).buf,
  inspectInput: async bytes => {
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return metadata.format === 'png' ? 'image/png' : 'image/jpeg';
  },
  inspectOutput: async (bytes, model, ratio) => {
    const metadata = await sharp(bytes, { limitInputPixels: 120_000_000 }).metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '')) throw Error('MAGE_IMAGE_OUTPUT_FORMAT_INVALID');
    const width = metadata.width ?? 0, height = metadata.height ?? 0;
    const minLongEdge = model === 'banana3_8k' ? 7_680 : 3_840;
    const [ratioW, ratioH] = ratio.split(':').map(Number);
    const expectedRatio = ratioW / ratioH, actualRatio = width / height;
    if (Math.max(width, height) < minLongEdge || width < 1 || height < 1
      || Math.abs(actualRatio - expectedRatio) / expectedRatio > 0.05) {
      throw Error(model === 'banana3_8k' ? 'MAGE_BANANA3_8K_OUTPUT_INVALID' : 'MAGE_SEEDREAM55_4K_OUTPUT_INVALID');
    }
  },
  deliver: async (job, bytes) => {
    const model = mageImageModel(job.model);
    return sendImageResult(job.chatId, '', `${model.label} · ${model.resolution} · ${job.ratio}\n\n/menu untuk buat lagi`,
      model.resolution, bytes);
  },
  status: async (job, text) => {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
  },
  refunded: async (chatId, price) => {
    await bot.telegram.sendMessage(chatId, `Saldo ${formatRupiah(price)} dikembalikan karena gambar Mage tidak berhasil dikirim.`)
      .catch(() => {});
  },
  success: async job => {
    markGenSuccess(job.userId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
    await incrementKlingUsage(job.dbUserId);
  },
  log: message => console.error(`[mage-image] ${message}`),
});

const seedance25P2Bot = createSeedance25P2Bot({
  available: async product => mageP2Ready && (product === 'flash'
    ? await mageKeyPool.availableFlashCount() > 0
    : await mageKeyPool.availableCount() > 0),
  getSession, setSession,
  quote: async (dbUserId, product, duration) => {
    if (product === 'flash') {
      return { price: duration === 15
        ? MODEL_PRICES.seedance25_flash_p2_15 : MODEL_PRICES.seedance25_flash_p2_30, notice: '' };
    }
    const promo = await seedance25P2WeekendPromoStatus(db, dbUserId);
    return {
      price: seedance25P2WeekendPromoPrice('seedance25_p2', MODEL_PRICES.seedance25_p2, promo),
      notice: seedance25P2WeekendPromoText(promo),
    };
  },
  cooldown: getCooldownRemainingMs,
  download: downloadMageP2Image,
  inspect: async (bytes, kind) => {
    if (kind === 'audio') return { duration: await inspectSeedance25Media(bytes, 'audio') };
    if (kind === 'video') {
      if (bytes.subarray(4, 8).toString('ascii') !== 'ftyp') throw Error('INVALID_MP4');
      return { duration: await inspectSeedance25Media(bytes, 'video') };
    }
    const metadata = await sharp(bytes, { limitInputPixels: 40000000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return {};
  },
  run: runSeedance25P2,
});

// Intercept only this new product's messages; existing models stay untouched.
// Slash commands must continue to /menu, /cancel, etc. before media intake.
bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('s25p2_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return seedance25P2Bot.message(ctx);
});

const posbotSeedance25Bot = createPosbotSeedance25Bot({
  getSession, setSession,
  available: () => Boolean(POSBOT_API_KEY) && hasPublicMediaHost(),
  price: () => MODEL_PRICES.posbot_seedance25,
  download: async (fileId, maxBytes) => {
    const link = await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60_000, maxContentLength: maxBytes,
    });
    return Buffer.from(response.data);
  },
  inspect: async (bytes, kind) => {
    if (kind === 'video') return inspectPosbotSeedance25Video(bytes);
    const metadata = await sharp(bytes, { limitInputPixels: 40_000_000 }).metadata();
    if (!['jpeg', 'png'].includes(metadata.format ?? '')) throw Error('INVALID_IMAGE');
    return { width: metadata.width, height: metadata.height };
  },
  run: runSeedance25Posbot,
  failed: () => console.error('[posbot-seedance25] Background task failed; inspect safe error codes and refund status.'),
});

bot.use(async (ctx, next) => {
  if (!ctx.from || !ctx.message || !getSession(ctx.from.id).mode.startsWith('posbot_s25_')
    || ('text' in ctx.message && ctx.message.text.startsWith('/'))) return next();
  if (!await requireLogin(ctx)) return;
  return posbotSeedance25Bot.message(ctx);
});

// Register before every handler so old buttons/media/prompts cannot reach billing.
bot.use(retiredFloraImagesGuard({
  mode: userId => getSession(userId).mode,
  reset: userId => {
    floraImageMenuCache.delete(userId);
    setSession(userId, {
      mode: 'idle', generationDraft: false, generationDraftKind: undefined,
      floraImageModelId: undefined, floraImageModelLabel: undefined,
    });
  },
}));
bot.use(retiredVideoModelsGuard({
  session: userId => getSession(userId),
  reset: userId => setSession(userId, {
    mode: 'idle', generationDraft: false, generationDraftKind: undefined,
    picsartI2vModel: undefined, picsartI2vImageUrl: undefined, seedanceAudioDraft: undefined,
    chinaVideoModel: undefined, chinaVideoImageUrl: undefined, chinaVideoRatio: undefined,
  }),
}));
bot.use(retiredSeedanceVideoEditGuard({
  mode: userId => getSession(userId).mode,
  reset: userId => setSession(userId, {
    mode: 'idle', generationDraft: false, generationDraftKind: undefined,
    seedanceMiniEditRatio: undefined, seedanceMiniEditVideoFileId: undefined,
    seedanceMiniEditVideoMime: undefined, seedanceMiniEditImageFileId: undefined,
    seedanceMiniEditImageFileIds: undefined,
    seedanceFastEditRatio: undefined, seedanceFastEditVideoFileId: undefined,
    seedanceFastEditVideoMime: undefined, seedanceFastEditImageFileId: undefined,
    seedanceFastEditImageFileIds: undefined,
    seedance2EditRatio: undefined, seedance2EditVideoFileId: undefined,
    seedance2EditVideoMime: undefined, seedance2EditImageFileId: undefined,
    seedance2EditImageFileIds: undefined,
  }),
}));

bot.start(async (ctx) => {
  setSession(ctx.from.id, {
    mode: 'idle', generationDraft: false, generationDraftKind: undefined, activeModelControlId: undefined,
  });
  // Deteksi link referral: t.me/<bot>?start=ref_<telegramId>
  const refMatch = ((ctx.message as any)?.text ?? '').match(/^\/start\s+ref_(\d+)/i);
  const refTgId = refMatch ? Number(refMatch[1]) : undefined;
  if (!await requireLogin(ctx, refTgId)) return;
  const dbUserId = getSession(ctx.from.id).dbUserId!;
  const saldo = await getSaldo(dbUserId).catch(() => 0);
  return ctx.reply(
    `👋 Selamat datang di *XclipAI Bot*!\n\n` +
    `💰 Saldo kamu: *${formatRupiah(saldo)}*\n\n` +
    (saldo <= 0
      ? `Saldomu masih kosong. Ketik /topup untuk isi saldo.\n\n`
      : ``) +
    `Ketik /harga untuk lihat tarif tiap model.\n\nPilih mode generasi:`,
    { parse_mode: 'Markdown', ...mainMenuKeyboard() }
  );
});

bot.command('menu', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  setSession(ctx.from.id, {
    mode: 'idle', generationDraft: false, generationDraftKind: undefined, activeModelControlId: undefined,
  });
  return ctx.reply('Pilih mode generasi:', mainMenuKeyboard());
});

bot.command('status', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  const [saldo, klingUsed] = await Promise.all([
    getSaldo(session.dbUserId!),
    getKlingUsageToday(session.dbUserId!),
  ]);
  return ctx.reply(
    `👤 *Akun:* ${session.dbUsername}\n` +
    `💰 *Saldo:* ${formatRupiah(saldo)}\n` +
    `🕹️ *Generate hari ini:* ${klingUsed}\n\n` +
    `Ketik /topup untuk isi saldo · /harga untuk tarif.`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('saldo', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  const saldo = await getSaldo(session.dbUserId!);
  return ctx.reply(
    `💰 *Saldo kamu:* ${formatRupiah(saldo)}\n\n` +
    (saldo <= 0 ? `Saldo kosong. Ketik /topup untuk isi.\n` : `Ketik /topup untuk isi saldo.\n`) +
    `Ketik /harga untuk lihat tarif tiap model.`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('harga', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const dbUserId = getSession(ctx.from.id).dbUserId!;
  const [promo, weekendPromo] = await Promise.all([
    octoberPromoStatus(db, dbUserId),
    seedance25P2WeekendPromoStatus(db, dbUserId),
  ]);
  return ctx.reply(hargaText(promo, weekendPromo), { parse_mode: 'Markdown' });
});

bot.command('endchat', async (ctx) => {
  const userId = ctx.from.id;
  const session = getSession(userId);
  if (session.mode !== 'chat_session') {
    return ctx.reply('ℹ️ Tidak ada sesi Chat AI yang aktif. Gunakan /menu untuk mulai.');
  }
  const turns = Math.floor((session.chatHistory?.length ?? 0) / 2);
  setSession(userId, { mode: 'idle', chatHistory: undefined, chatModel: undefined });
  return ctx.reply(
    `✅ Sesi Chat AI diakhiri.\n\nTotal pesan: ${session.chatHistory?.length ?? 0} (${turns} bolak-balik).\n\n/menu untuk mulai lagi.`,
    { parse_mode: 'Markdown' }
  );
});

async function buildReferralView(ctx: any) {
  const session = getSession(ctx.from.id);
  const botUsername = ctx.botInfo?.username ?? 'bot';
  const link = `https://t.me/${botUsername}?start=ref_${ctx.from.id}`;
  const [cnt, sum] = await Promise.all([
    db.query(`SELECT COUNT(*) AS n FROM users WHERE referred_by = $1`, [session.dbUserId]),
    db.query(`SELECT COALESCE(SUM(amount), 0) AS total FROM referral_bonuses WHERE referrer_id = $1`, [session.dbUserId]),
  ]);
  const text =
    `🎁 Program Referral\n\n` +
    `Ajak teman pakai link di bawah. Saat mereka melakukan top-up pertama, kamu dapat bonus 10% dari nominalnya — langsung masuk saldo.\n\n` +
    `🔗 Link kamu:\n${link}\n\n` +
    `👥 Teman diundang: ${cnt.rows[0]?.n ?? 0}\n` +
    `💰 Total bonus diterima: ${formatRupiah(Number(sum.rows[0]?.total ?? 0))}`;
  const shareUrl =
    `https://t.me/share/url?url=${encodeURIComponent(link)}` +
    `&text=${encodeURIComponent('Gabung XclipAI lewat link referral saya dan coba berbagai model AI video!')}`;
  return {
    text,
    keyboard: Markup.inlineKeyboard([
      [Markup.button.url('📤 Bagikan Link Referral', shareUrl)],
      [Markup.button.callback('« Kembali ke Menu', 'back_main')],
    ]),
  };
}

bot.command('referral', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const view = await buildReferralView(ctx);
  // Tanpa parse_mode: link mengandung underscore yang bisa merusak Markdown.
  return ctx.reply(view.text, view.keyboard);
});

bot.command('riwayat', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  const rows = await getRecentTopups(session.dbUserId!, 10);
  if (rows.length === 0) {
    return ctx.reply('📭 Belum ada riwayat top-up.\n\nKetik /topup untuk isi saldo.');
  }
  const lines = rows.map((r) => {
    const icon = r.status === 'PAID' ? '✅' : r.status === 'PENDING' ? '⏳' : '❌';
    const when = new Date(r.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `${icon} ${formatRupiah(Number(r.amount))} · ${r.status} · ${when}`;
  });
  return ctx.reply(`🧾 *Riwayat top-up terakhir:*\n\n${lines.join('\n')}`, { parse_mode: 'Markdown' });
});

bot.command('topup', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  if (!klikqris.klikqrisConfigured()) {
    return ctx.reply('⚠️ Top-up sedang tidak tersedia. Hubungi admin.');
  }
  setSession(ctx.from.id, { mode: 'idle' });
  return ctx.reply(
    '💳 *Isi Saldo (QRIS)*\n\nPilih nominal top-up:' +
      octoberPromoText(await octoberPromoStatus(db, getSession(ctx.from.id).dbUserId!)) +
      seedance25P2WeekendPromoText(await seedance25P2WeekendPromoStatus(db, getSession(ctx.from.id).dbUserId!)),
    { parse_mode: 'Markdown', ...topupNominalKeyboard() }
  );
});

bot.command('cekbayar', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  // Ambil order terbaru yang BELUM PAID (termasuk yang sudah EXPIRED lokal) dalam
  // 1 jam terakhir — supaya pembayaran yang telat masuk masih bisa dipulihkan.
  const pending = await db.query(
    `SELECT order_id FROM topup_orders
     WHERE db_user_id = $1 AND status <> 'PAID' AND created_at > NOW() - INTERVAL '1 hour'
     ORDER BY created_at DESC LIMIT 1`,
    [session.dbUserId!]
  );
  if (pending.rowCount === 0) {
    return ctx.reply('ℹ️ Tidak ada top-up yang menunggu pembayaran.\n\nKetik /topup untuk isi saldo.');
  }
  const orderId = pending.rows[0].order_id as string;
  await ctx.reply('🔄 Mengecek status pembayaran...');
  await reconcileTopupOrder(orderId).catch((e) => console.error('cekbayar reconcile error:', e?.message ?? e));
  const saldo = await getSaldo(session.dbUserId!);
  const still = await db.query(`SELECT status FROM topup_orders WHERE order_id = $1`, [orderId]);
  const st = still.rows[0]?.status;
  if (st === 'PAID') {
    return ctx.reply(`✅ Pembayaran diterima!\n\n💰 Saldo kamu sekarang: *${formatRupiah(saldo)}*`, { parse_mode: 'Markdown' });
  }
  if (st === 'EXPIRED') {
    return ctx.reply('❌ QRIS sudah kadaluarsa. Ketik /topup untuk buat baru.');
  }
  return ctx.reply('⏳ Belum terbayar. Selesaikan pembayaran QRIS-nya, lalu cek lagi dengan /cekbayar.');
});

// ─── Admin commands ───────────────────────────────────────────────────────────

bot.command('broadcast', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const text = ctx.message.text.replace(/^\/broadcast\s*/i, '').trim();
  if (!text) {
    return ctx.reply('📢 Format:\n/broadcast <pesan>\n\nPesan dikirim ke semua user yang punya Telegram ID terdaftar.');
  }

  const res = await db.query(`SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL`);
  const ids = res.rows.map((r: any) => Number(r.telegram_id)).filter((n: number) => Number.isFinite(n));
  await ctx.reply(`📤 Mengirim ke ${ids.length} user...`);

  let sent = 0;
  let failed = 0;
  // Kirim tanpa parse_mode — teks admin bebas, kalau di-Markdown bisa error format.
  for (const id of ids) {
    try {
      await bot.telegram.sendMessage(id, `📢 Pengumuman\n\n${text}`);
      sent++;
    } catch {
      failed++;
    }
    await new Promise((r) => setTimeout(r, 40)); // ~25 pesan/detik, hormati rate limit
  }

  return ctx.reply(`✅ Broadcast selesai.\n• Terkirim: ${sent}\n• Gagal: ${failed}`);
});

bot.command('addkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  // Ambil semua teks setelah /addkey, pisah berdasarkan spasi atau baris baru
  const raw = ctx.message.text.replace(/^\/addkey\s*/i, '').trim();
  if (!raw) {
    return ctx.reply(
      '📝 Format (pisah dengan koma):\n' +
      '/addkey rf_abc123\n\n' +
      'Atau banyak sekaligus:\n' +
      '/addkey rf_abc123,rf_def456,rf_ghi789'
    );
  }

  const keys = raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
  let added = 0;
  let skipped = 0;
  const failedKeys: string[] = [];

  for (const key of keys) {
    const ok = await addKeyToPool(key);
    if (ok) added++;
    else { skipped++; failedKeys.push(key.slice(0, 12) + '...'); }
  }

  const stats = await getPoolStats();
  let msg = `✅ Selesai menambahkan key!\n\n`;
  msg += `• Berhasil ditambah: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Status pool sekarang:\n`;
  msg += `• Available: ${stats.available}\n`;
  msg += `• Assigned: ${stats.assigned}\n`;
  msg += `• Dead: ${stats.dead}`;

  return ctx.reply(msg);
});

bot.command('addedancookie', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const raw = ctx.message.text.replace(/^\/addedancookie\s*/i, '').trim();
  if (!raw) {
    return ctx.reply(
      '📝 Format:\n/addedancookie <cookie>\n\n' +
      'Atau banyak sekaligus (satu per baris):\n/addedancookie cookie1\ncookie2\ncookie3\n\n' +
      'Boleh dengan atau tanpa awalan session='
    );
  }
  const cookies = raw.split(/\r?\n/).map((c) => c.trim()).filter((c) => c.length > 0);
  let added = 0, skipped = 0;
  for (const c of cookies) {
    if (await addEdanbotCookieToPool(c)) added++;
    else skipped++;
  }
  const stats = await getEdanbotPoolStats();
  return ctx.reply(
    `✅ Selesai!\n• Ditambah: ${added}\n${skipped > 0 ? `• Sudah ada / gagal: ${skipped}\n` : ''}\n📊 Pool cookie:\n• Available: ${stats.available}\n• Dead: ${stats.dead}`
  );
});

bot.command('edanpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const stats = await getEdanbotPoolStats();
  const res = await db.query(
    `SELECT id, status, dead_at, LEFT(cookie, 16) AS head FROM edanbot_cookie_pool ORDER BY id`
  );
  const lines = res.rows.map((r: any) =>
    `• #${r.id} \`${r.head}...\` — ${r.status === 'available' ? '✅ available' : '❌ dead'}`
  );
  return ctx.reply(
    `📊 *Pool Cookie (P3)*\n\n` +
    `• ✅ Available: *${stats.available}*\n• ❌ Dead: *${stats.dead}*\n\n` +
    (lines.length ? lines.join('\n') : '_Pool kosong — bot pakai fallback env._'),
    { parse_mode: 'Markdown' }
  );
});

bot.command('oneoverpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const stats = await getOneOverPoolStats();
  const result = await dbq(
    `SELECT id, status, active_jobs
     FROM oneover_session_pool
     ORDER BY id`
  );
  const rows = result.rows.map((row: any) => {
    const status = row.status === 'available' ? '✅ tersedia' : '❌ nonaktif';
    const usage = row.status === 'available' && Number(row.active_jobs) > 0
      ? ` • ${row.active_jobs} job`
      : '';
    return `• #${row.id} ${status}${usage}`;
  });
  return ctx.reply(
    `📊 Pool Seedance 2.5\n\n` +
    `• Tersedia: ${stats.available}\n` +
    `• Sedang dipakai: ${stats.busy}\n` +
    `• Nonaktif: ${stats.dead}\n\n` +
    (rows.length ? rows.join('\n') : 'Belum ada sesi di pool.')
  );
});

bot.command('poolstatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const stats = await getPoolStats();
  const total = stats.available + stats.assigned + stats.dead;
  return ctx.reply(
    `📊 *Status Renderful Key Pool*\n\n` +
    `• ✅ Available: *${stats.available}*\n` +
    `• 🔒 Assigned: *${stats.assigned}*\n` +
    `• ❌ Dead: *${stats.dead}*\n` +
    `• 📦 Total: *${total}*\n\n` +
    `_Kapasitas user aktif: ~${Math.floor(stats.available / 2)} user baru_`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('bridgecode', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  if (!BRIDGE_PUBLIC_URL) {
    return ctx.reply('⚠️ BRIDGE_PUBLIC_URL belum diset di Railway. Isi dengan domain publik bot terlebih dahulu.');
  }
  const code = await freebeatBridge.createEnrollmentCode();
  return ctx.reply(
    `🖥️ *Setup Freebeat Bridge*\n\n` +
    `1. Jalankan freebeat-bridge.bat di PC Windows.\n` +
    `2. Saat diminta, masukkan URL ini:\n${BRIDGE_PUBLIC_URL}\n` +
    `3. Masukkan kode satu kali ini:\n${code}\n\n` +
    `Kode berlaku 15 menit dan hanya dapat dipakai satu PC.`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removekey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) {
    return ctx.reply('📝 *Format:* `/removekey <api_key>`', { parse_mode: 'Markdown' });
  }

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE renderful_key_pool SET status = 'dead', dead_at = NOW(), assigned_to = NULL WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool.');
  return ctx.reply('✅ Key berhasil dinonaktifkan (dead).');
});

bot.command('restorekey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) {
    return ctx.reply('📝 *Format:* `/restorekey <api_key>`\n\nKey akan dikembalikan ke status `available`.', { parse_mode: 'Markdown' });
  }

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE renderful_key_pool SET status = 'available', dead_at = NULL, assigned_to = NULL, slot = NULL WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool.');
  return ctx.reply('✅ Key berhasil dipulihkan ke status *available*.', { parse_mode: 'Markdown' });
});

bot.command('restoredeadkeys', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(
    `UPDATE renderful_key_pool SET status = 'available', dead_at = NULL, assigned_to = NULL, slot = NULL WHERE status = 'dead' RETURNING api_key`
  );
  if (res.rows.length === 0) return ctx.reply('ℹ️ Tidak ada key berstatus dead.');
  return ctx.reply(
    `✅ *${res.rows.length} key* berhasil dipulihkan ke status *available*.\n\n` +
    `_Key yang dipulihkan:_\n` +
    res.rows.map((r: any) => `• \`${r.api_key.slice(0, 12)}...\``).join('\n'),
    { parse_mode: 'Markdown' }
  );
});

bot.command('validatekeys', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(
    `SELECT api_key, status FROM renderful_key_pool WHERE status != 'dead' ORDER BY status, id`
  );
  if (res.rows.length === 0) return ctx.reply('ℹ️ Tidak ada key aktif di pool.');

  const total = res.rows.length;
  const statusMsg = await ctx.reply(`🔍 Memvalidasi *${total}* key... Harap tunggu.`, { parse_mode: 'Markdown' });

  const results: { key: string; status: string; valid: boolean; code?: number }[] = [];

  // Validate 5 keys at a time (avoid rate limit)
  const BATCH = 5;
  for (let i = 0; i < res.rows.length; i += BATCH) {
    const batch = res.rows.slice(i, i + BATCH);
    await Promise.all(batch.map(async (row: any) => {
      try {
        await renderfulHttp.get(`${RENDERFUL_BASE}/generations?limit=1`, {
          headers: { Authorization: `Bearer ${row.api_key}` },
        });
        results.push({ key: row.api_key, status: row.status, valid: true });
      } catch (e: any) {
        const code = e?.response?.status ?? 0;
        results.push({ key: row.api_key, status: row.status, valid: false, code });
      }
    }));
  }

  // Auto-mark invalid keys as dead
  const invalid = results.filter(r => !r.valid);
  const valid = results.filter(r => r.valid);

  if (invalid.length > 0) {
    await db.query(
      `UPDATE renderful_key_pool SET status = 'dead', dead_at = NOW(), assigned_to = NULL, slot = NULL
       WHERE api_key = ANY($1)`,
      [invalid.map(r => r.key)]
    );
  }

  const poolStats = await getPoolStats();

  let msg = `✅ *Validasi selesai!*\n\n`;
  msg += `• ✅ Valid: *${valid.length}*\n`;
  msg += `• ❌ Invalid (auto-dead): *${invalid.length}*\n`;
  msg += `• 📦 Pool tersisa: available=${poolStats.available}, assigned=${poolStats.assigned}\n\n`;

  if (valid.length > 0) {
    msg += `*Key valid:*\n`;
    for (const r of valid) {
      msg += `  ✅ \`${r.key.slice(0, 16)}...\` _(${r.status})_\n`;
    }
  }
  if (invalid.length > 0) {
    msg += `\n*Key invalid (sudah di-dead):*\n`;
    for (const r of invalid) {
      msg += `  ❌ \`${r.key.slice(0, 16)}...\` _(HTTP ${r.code || '?'})_\n`;
    }
  }

  await bot.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, undefined, msg, { parse_mode: 'Markdown' }).catch(() =>
    ctx.reply(msg, { parse_mode: 'Markdown' })
  );
});

bot.command('clearpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(`DELETE FROM renderful_key_pool RETURNING api_key`);
  if (res.rows.length === 0) return ctx.reply('ℹ️ Pool sudah kosong.');
  return ctx.reply(
    `🗑️ Pool dikosongkan — *${res.rows.length} key* dihapus.`,
    { parse_mode: 'Markdown' }
  );
});

// ─── Admin commands: aivideoapi key pool ─────────────────────────────────────

bot.command('addfreepikkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const raw = ctx.message.text.replace(/^\/addfreepikkey\s*/i, '').trim();
  if (!raw) {
    return ctx.reply(
      '📝 Format (pisah dengan koma):\n' +
      '/addfreepikkey fpk_abc123\n\n' +
      'Atau banyak sekaligus:\n' +
      '/addfreepikkey fpk_abc123,fpk_def456,fpk_ghi789'
    );
  }

  const keys = raw.split(',').map((k: string) => k.trim()).filter((k: string) => k.length > 0);
  let added = 0, skipped = 0;

  for (const key of keys) {
    const ok = await addFreepikKeyToPool(key);
    if (ok) added++; else skipped++;
  }

  const stats = await getFreepikPoolStats();
  let msg = `✅ Selesai menambahkan key Freepik!\n\n`;
  msg += `• Berhasil ditambah: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Status pool Freepik sekarang:\n`;
  msg += `• Available: ${stats.available}\n`;
  msg += `• Dead: ${stats.dead}`;
  return ctx.reply(msg);
});

bot.command('freepikpoolstatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const stats = await getFreepikPoolStats();
  const total = stats.available + stats.dead;
  return ctx.reply(
    `📊 *Status Freepik Key Pool*\n\n` +
    `• ✅ Available: *${stats.available}*\n` +
    `• ❌ Dead: *${stats.dead}*\n` +
    `• 📦 Total: *${total}*`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removefreepikkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/removefreepikkey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE freepik_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool Freepik.');
  return ctx.reply('✅ Key Freepik berhasil dinonaktifkan (dead).');
});

// Picsart token commands and captioned TXT imports are registered before generation middleware.

bot.command('picsartstatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);
  const st = await picsart.getStatus();
  const counts = Object.entries(st.counts).map(([k, v]) => `• ${k}: ${v}`).join('\n') || '• (kosong)';
  const poolLabel: Record<string, string> = { p500: 'Pool 500 (premium)', p100: 'Pool 5-100', uncategorized: 'Belum dikategori (wildcard)' };
  const pools = Object.entries(st.pools).map(([k, v]) => `• ${poolLabel[k] ?? k}: ${v}`).join('\n') || '• (kosong)';
  return ctx.reply(
    `📊 *Status Picsart*\n\nAkun siap pakai: ${st.available}\nUser terdaftar: ${st.totalUsers}\n\n${counts}\n\n🗂️ *Pool (akun siap pakai)*\n${pools}`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('picsartcredits', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);
  try {
    const pool = await picsart.getPool();
    if (pool.length === 0) return ctx.reply('❌ Belum ada akun. Tambah dengan /addpicsartkey rt:...');
    const lines = await Promise.all(pool.map(async (acc) => {
      const name = mdEscape(acc.label ? acc.label : `#${acc.id}`);
      if (acc.status !== 'available' && acc.status !== 'exhausted') {
        return `• ${name}: ${acc.status}`;
      }
      try {
        const c = await picsart.getCredits(acc.id);
        return `• ${name}: 💳 ${c.credits} (${acc.status})`;
      } catch {
        return `• ${name}: ⚠️ gagal cek (${acc.status})`;
      }
    }));
    return replyLong(ctx, `💳 *Kredit per akun*\n`, lines);
  } catch (e: any) {
    return ctx.reply(`❌ Gagal cek kredit: ${String(e.message).slice(0, 150)}`);
  }
});

bot.command('picsartpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);
  try {
    const pool = await picsart.getPool();
    if (pool.length === 0) return ctx.reply('📭 Pool akun kosong. Tambah dengan /addpicsartkey rt:...');
    const icon: Record<string, string> = { available: '✅', exhausted: '🪫', dead: '💀', replaced: '🔁' };
    const poolTag: Record<string, string> = { p500: '🏅500', p100: '🎫5-100' };
    const lines = pool.map((acc) => {
      const name = mdEscape(acc.label ? acc.label : `#${acc.id}`);
      const badge = icon[acc.status] ?? '•';
      const tag = acc.pool ? ` · ${poolTag[acc.pool] ?? acc.pool}` : '';
      return `${badge} ${name} — ${acc.status}${tag} · 👤 ${acc.users} user`;
    });
    const totalUsers = pool.reduce((s, a) => s + a.users, 0);
    return replyLong(ctx, `🗂️ *Pool Akun Picsart* (${pool.length} akun · ${totalUsers} user)\n`, lines);
  } catch (e: any) {
    return ctx.reply(`❌ Gagal ambil pool: ${String(e.message).slice(0, 150)}`);
  }
});

bot.command('restorefreepikkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/restorefreepikkey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE freepik_key_pool SET status = 'available', dead_at = NULL WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool Freepik.');
  return ctx.reply('✅ Key Freepik berhasil dipulihkan ke status *available*.', { parse_mode: 'Markdown' });
});

bot.command('clearfreepikpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(`DELETE FROM freepik_key_pool RETURNING api_key`);
  if (res.rows.length === 0) return ctx.reply('ℹ️ Pool Freepik sudah kosong.');
  return ctx.reply(`🗑️ Pool Freepik dikosongkan — *${res.rows.length} key* dihapus.`, { parse_mode: 'Markdown' });
});

bot.command('addi2vkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const raw = ctx.message.text.replace(/^\/addi2vkey\s*/i, '').trim();
  if (!raw) {
    return ctx.reply(
      '📝 Format (pisah dengan koma):\n' +
      '/addi2vkey aiv_abc123\n\n' +
      'Atau banyak sekaligus:\n' +
      '/addi2vkey aiv_abc123,aiv_def456,aiv_ghi789'
    );
  }

  const keys = raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
  let added = 0, skipped = 0;

  for (const key of keys) {
    const ok = await addI2vKeyToPool(key);
    if (ok) added++; else skipped++;
  }

  const stats = await getI2vPoolStats();
  let msg = `✅ Selesai menambahkan key i2v!\n\n`;
  msg += `• Berhasil ditambah: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Status pool i2v sekarang:\n`;
  msg += `• Available: ${stats.available}\n`;
  msg += `• Dead: ${stats.dead}`;
  return ctx.reply(msg);
});

bot.command('i2vpoolstatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const stats = await getI2vPoolStats();
  const total = stats.available + stats.dead;
  return ctx.reply(
    `📊 *Status aivideoapi Key Pool (i2v)*\n\n` +
    `• ✅ Available: *${stats.available}*\n` +
    `• ❌ Dead: *${stats.dead}*\n` +
    `• 📦 Total: *${total}*`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removei2vkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/removei2vkey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE aivideoapi_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool i2v.');
  return ctx.reply('✅ Key i2v berhasil dinonaktifkan (dead).');
});

bot.command('restorei2vkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/restorei2vkey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE aivideoapi_key_pool SET status = 'available', dead_at = NULL WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool i2v.');
  return ctx.reply('✅ Key i2v berhasil dipulihkan ke status *available*.', { parse_mode: 'Markdown' });
});

bot.command('cleari2vpool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(`DELETE FROM aivideoapi_key_pool RETURNING api_key`);
  if (res.rows.length === 0) return ctx.reply('ℹ️ Pool i2v sudah kosong.');
  return ctx.reply(`🗑️ Pool i2v dikosongkan — *${res.rows.length} key* dihapus.`, { parse_mode: 'Markdown' });
});

// ─── Admin: Leonardo AI Key Pool ─────────────────────────────────────────────

bot.command('addleonardokey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const raw = ctx.message.text.replace(/^\/addleonardokey\s*/i, '').trim();
  if (!raw) {
    return ctx.reply(
      '📝 Format (pisah dengan koma):\n' +
      '/addleonardokey abc123key\n\n' +
      'Atau banyak sekaligus:\n' +
      '/addleonardokey key1,key2,key3'
    );
  }

  const keys = raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
  let added = 0, skipped = 0;
  for (const key of keys) {
    const ok = await addLeonardoKeyToPool(key);
    if (ok) added++; else skipped++;
  }

  const stats = await getLeonardoPoolStats();
  let msg = `✅ Selesai menambahkan key Leonardo AI!\n\n`;
  msg += `• Berhasil ditambah: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Status pool Leonardo AI sekarang:\n`;
  msg += `• Available: ${stats.available}\n`;
  msg += `• Dead: ${stats.dead}`;
  return ctx.reply(msg);
});

bot.command('leonardopoolstatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const stats = await getLeonardoPoolStats();
  const total = stats.available + stats.dead;
  return ctx.reply(
    `📊 *Status Leonardo AI Key Pool*\n\n` +
    `• ✅ Available: *${stats.available}*\n` +
    `• ❌ Dead: *${stats.dead}*\n` +
    `• 📦 Total: *${total}*`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removeleonardokey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/removeleonardokey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE leonardo_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool Leonardo AI.');
  return ctx.reply('✅ Key Leonardo AI berhasil dinonaktifkan (dead).');
});

bot.command('restoreleonardokey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 *Format:* `/restoreleonardokey <api_key>`', { parse_mode: 'Markdown' });

  const apiKey = parts[1].trim();
  const res = await db.query(
    `UPDATE leonardo_key_pool SET status = 'available', dead_at = NULL WHERE api_key = $1 RETURNING id`,
    [apiKey]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan di pool Leonardo AI.');
  return ctx.reply('✅ Key Leonardo AI berhasil dipulihkan ke status *available*.', { parse_mode: 'Markdown' });
});

// ─── Admin: Chat AI Key Pool (autoapp.biz.id) ────────────────────────────────

bot.command('addchatkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const raw = ctx.message.text.replace(/^\/addchatkey\s*/i, '').trim();
  if (!raw) return ctx.reply('📝 Format:\n/addchatkey sk-qwen-xxx\n\nAtau banyak sekaligus:\n/addchatkey key1,key2');
  const keys = raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
  let added = 0, skipped = 0;
  for (const key of keys) {
    const ok = await addAutoappKeyToPool(key);
    if (ok) added++; else skipped++;
  }
  const stats = await getAutoappPoolStats();
  let msg = `✅ Selesai tambah key Chat AI!\n\n• Berhasil: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Pool sekarang: Available ${stats.available} · Dead ${stats.dead}`;
  return ctx.reply(msg);
});

bot.command('chatkeystatus', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const stats = await getAutoappPoolStats();
  return ctx.reply(
    `📊 *Status Chat AI Key Pool*\n\n• ✅ Available: *${stats.available}*\n• ❌ Dead: *${stats.dead}*\n• 📦 Total: *${stats.available + stats.dead}*`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removechatkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 Format: `/removechatkey <api_key>`', { parse_mode: 'Markdown' });
  const res = await db.query(
    `UPDATE autoapp_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1 RETURNING id`,
    [parts[1].trim()]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan.');
  return ctx.reply('✅ Key Chat AI dinonaktifkan (dead).');
});

bot.command('restorechatkey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 Format: `/restorechatkey <api_key>`', { parse_mode: 'Markdown' });
  const res = await db.query(
    `UPDATE autoapp_key_pool SET status = 'available', dead_at = NULL WHERE api_key = $1 RETURNING id`,
    [parts[1].trim()]
  );
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan.');
  return ctx.reply('✅ Key Chat AI dipulihkan ke *available*.', { parse_mode: 'Markdown' });
});

bot.command('clearleonardopool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const session = getSession(ctx.from.id);

  const res = await db.query(`DELETE FROM leonardo_key_pool RETURNING api_key`);
  if (res.rows.length === 0) return ctx.reply('ℹ️ Pool Leonardo AI sudah kosong.');
  return ctx.reply(`🗑️ Pool Leonardo AI dikosongkan — *${res.rows.length} key* dihapus.`, { parse_mode: 'Markdown' });
});

// ─── Admin: Flora AI Key Pool ──────────────────────────────────────────────

for (const command of ['nonaktifchinakey', 'restorechinakey'] as const) {
  bot.command(command, async (ctx) => {
    if (!(await requireAdmin(ctx))) return;
    if (ctx.chat.type !== 'private') return ctx.reply('Kelola pool melalui chat pribadi bot.');
    const value = ctx.message.text.trim().split(/\s+/)[1];
    const id = Number(value);
    if (!/^\d+$/.test(value || '') || !Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      return ctx.reply(`Format: /${command} ID`);
    }
    const updated = command === 'restorechinakey' ? await chinaKeyPool.restore(id) : await chinaKeyPool.disable(id);
    return ctx.reply(updated
      ? `ID ${id} ${command === 'restorechinakey' ? 'diaktifkan kembali' : 'dinonaktifkan'}.`
      : 'ID tidak ditemukan, masih dicadangkan, atau sudah terpakai sekali. Key terpakai tidak bisa diaktifkan kembali.');
  });
}

bot.command('addflorakey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const raw = ctx.message.text.replace(/^\/addflorakey\s*/i, '').trim();
  if (!raw) return ctx.reply('📝 Format:\n/addflorakey ak_xxx\n\nAtau banyak sekaligus:\n/addflorakey key1,key2');

  const keys = raw.split(',').map(k => k.trim()).filter(k => k.length > 0);
  let added = 0, skipped = 0;
  for (const key of keys) {
    const ok = await addFloraKeyToPool(key);
    if (ok) added++; else skipped++;
  }
  const stats = await getFloraPoolStats();
  let msg = `✅ Selesai tambah key layanan gambar!\n\n• Berhasil: ${added}\n`;
  if (skipped > 0) msg += `• Sudah ada / gagal: ${skipped}\n`;
  msg += `\n📊 Pool sekarang:\n• ✅ Available: ${stats.available}\n• ❌ Dead: ${stats.dead}`;
  return ctx.reply(msg);
});

bot.command('florapool', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const stats = await getFloraPoolStats();
  return ctx.reply(
    `📊 *Image Service Key Pool*\n\n• ✅ Available: *${stats.available}*\n• ❌ Dead: *${stats.dead}*\n• 📦 Total: *${stats.available + stats.dead}*`,
    { parse_mode: 'Markdown' }
  );
});

bot.command('removeflorakey', async (ctx) => {
  if (!(await requireAdmin(ctx))) return;
  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) return ctx.reply('📝 Format: `/removeflorakey <api_key>`', { parse_mode: 'Markdown' });
  const res = await dbq(`UPDATE flora_key_pool SET status = 'dead', dead_at = NOW() WHERE api_key = $1 RETURNING id`, [parts[1].trim()]);
  if (res.rows.length === 0) return ctx.reply('❌ Key tidak ditemukan.');
  return ctx.reply('✅ Service key dinonaktifkan (dead).');
});

// Intentionally omitted from /help and Telegram's public command list.
// Non-admin callers receive no response, so the control surface stays private.
const MODEL_CONTROL_GROUPS = ['Video', 'Gambar', 'Audio', 'Chat', 'Tools'] as const;
type ModelControlGroup = typeof MODEL_CONTROL_GROUPS[number];
const MODEL_CONTROL_PAGE_SIZE = 10;

function modelControlHomeView() {
  const items = modelAvailability.list();
  const rows = MODEL_CONTROL_GROUPS.map(group => {
    const groupItems = items.filter(item => item.group === group);
    const enabled = groupItems.filter(item => item.enabled).length;
    return [Markup.button.callback(
      `${group} · ${enabled}/${groupItems.length} aktif`,
      `modelctl:group:${group.toLowerCase()}:0`,
    )];
  });
  return {
    text: '⚙️ Kontrol model\nPilih kategori, lalu ketuk model untuk mengubah statusnya.',
    keyboard: Markup.inlineKeyboard(rows),
  };
}

function modelControlGroupForSlug(slug: string): ModelControlGroup | undefined {
  return MODEL_CONTROL_GROUPS.find(group => group.toLowerCase() === slug);
}

function modelControlGroupView(group: ModelControlGroup, requestedPage = 0) {
  const items = modelAvailability.list().filter(item => item.group === group);
  const pageCount = Math.max(1, Math.ceil(items.length / MODEL_CONTROL_PAGE_SIZE));
  const page = Math.min(Math.max(requestedPage, 0), pageCount - 1);
  const start = page * MODEL_CONTROL_PAGE_SIZE;
  const rows = items.slice(start, start + MODEL_CONTROL_PAGE_SIZE).map(item => [
    Markup.button.callback(
      `${item.enabled ? '✅' : '⛔'} ${item.label}`,
      `modelctl:toggle:${item.key}:${page}`,
    ),
  ]);
  const navigation = [];
  if (page > 0) navigation.push(Markup.button.callback('‹ Sebelumnya', `modelctl:group:${group.toLowerCase()}:${page - 1}`));
  if (page < pageCount - 1) navigation.push(Markup.button.callback('Berikutnya ›', `modelctl:group:${group.toLowerCase()}:${page + 1}`));
  if (navigation.length) rows.push(navigation);
  rows.push([Markup.button.callback('‹ Kategori', 'modelctl:home')]);
  return {
    text: `⚙️ ${group} · ${page + 1}/${pageCount}\nKetuk model untuk mengubah statusnya.`,
    keyboard: Markup.inlineKeyboard(rows),
  };
}

async function openModelControlPanel(ctx: any) {
  if (ctx.chat?.type !== 'private') return;
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  if (!session.dbUserId || !(await isAdmin(session.dbUserId))) return;
  try {
    await modelAvailability.reload();
    const view = modelControlHomeView();
    return ctx.reply(view.text, view.keyboard);
  } catch {
    return ctx.reply('Panel model sedang tidak tersedia. Coba lagi nanti.');
  }
}

bot.command('model', openModelControlPanel);
// Keep the previous hidden command as a shortcut to the same easy button panel.
bot.command('modelctl', openModelControlPanel);

bot.command('cancel', (ctx) => {
  setSession(ctx.from.id, {
    mode: 'idle', generationDraft: false, generationDraftKind: undefined, activeModelControlId: undefined,
  });
  return ctx.reply('✅ Dibatalkan.', mainMenuKeyboard());
});

bot.help((ctx) => {
  return ctx.reply(
    '*Perintah:*\n' +
    '/start — Menu utama\n' +
    '/menu — Tampilkan menu\n' +
    '/referral — Ajak teman, dapat bonus 10% dari top-up pertama\n' +
    '/cancel — Batalkan proses\n\n' +
    '*🕹️ Kling Motion Control:*\n' +
    '• Transfer gerakan dari video referensi ke karakter dengan kualitas sinematik\n' +
    '• Langkah: pilih versi model → foto karakter → video referensi → tunggu hasil\n' +
    '• Syarat foto: tampak depan penuh, min. 300px, maks 10MB\n' +
    '• Syarat video: orang terlihat jelas, durasi 2–30 detik, maks ukuran 19MB',
    { parse_mode: 'Markdown' }
  );
});

// ─── Callback queries ─────────────────────────────────────────────────────────

bot.on('callback_query', async (ctx) => {
  const data = (ctx.callbackQuery as any).data as string;
  const userId = ctx.from.id;
  if (data.startsWith('modelctl:')) {
    if (ctx.chat?.type !== 'private') {
      await ctx.answerCbQuery().catch(() => {});
      return;
    }
    if (!await requireLogin(ctx)) {
      await ctx.answerCbQuery().catch(() => {});
      return;
    }
    const adminSession = getSession(userId);
    if (!adminSession.dbUserId || !(await isAdmin(adminSession.dbUserId))) {
      await ctx.answerCbQuery().catch(() => {});
      return;
    }
    try {
      await modelAvailability.reload();
      if (data === 'modelctl:home') {
        const view = modelControlHomeView();
        await ctx.answerCbQuery().catch(() => {});
        return ctx.editMessageText(view.text, view.keyboard);
      }
      const [, action, value, pageText] = data.split(':');
      if (action === 'group') {
        const group = modelControlGroupForSlug(value);
        const page = Number(pageText ?? 0);
        if (!group || !Number.isSafeInteger(page) || page < 0) {
          await ctx.answerCbQuery('Pilihan tidak tersedia.').catch(() => {});
          return;
        }
        const view = modelControlGroupView(group, page);
        await ctx.answerCbQuery().catch(() => {});
        return ctx.editMessageText(view.text, view.keyboard);
      }
      if (action === 'toggle' && isModelControlKey(value)) {
        const page = Number(pageText ?? 0);
        const enabled = modelAvailability.isEnabled(value);
        await modelAvailability.setEnabled(value, !enabled, userId);
        await modelAvailability.reload();
        const item = MODEL_CONTROL_ITEMS.find(entry => entry.key === value)!;
        const group = item.group as ModelControlGroup;
        const view = modelControlGroupView(group, Number.isSafeInteger(page) && page >= 0 ? page : 0);
        await ctx.answerCbQuery(`${item.label}: ${enabled ? 'dinonaktifkan' : 'diaktifkan'}.`).catch(() => {});
        return ctx.editMessageText(view.text, view.keyboard);
      }
      await ctx.answerCbQuery('Pilihan tidak tersedia.').catch(() => {});
      return;
    } catch {
      await ctx.answerCbQuery('Status model gagal disimpan.').catch(() => {});
      return;
    }
  }
  // answerCbQuery can time out on a flaky network (ETIMEDOUT). It's only a UI
  // loading-spinner ack, so a failure here must never abort the handler.
  await ctx.answerCbQuery().catch(() => {});

  if (data !== 'back_main') {
    if (!await requireLogin(ctx)) return;
  }

  const startKind = generationDraftKindForStart(data);
  if (startKind) {
    const blocked = reserveGenerationDraft(userId, startKind);
    if (blocked) {
      await replyGenerationDraftBlock(ctx, blocked);
      return;
    }
  } else if (isGenerationEntryCallback(data)) {
    const blocked = generationDraftBlockReason(userId);
    if (blocked) {
      await replyGenerationDraftBlock(ctx, blocked);
      return;
    }
  }

  const continuationKind = generationDraftKindForContinuation(data);
  if (continuationKind) {
    const session = getSession(userId);
    if (session.generationDraft !== true || session.generationDraftKind !== continuationKind) {
      await ctx.reply('⚠️ Tombol ini berasal dari proses yang sudah tidak aktif. Gunakan menu atau draft yang sedang berjalan.').catch(() => {});
      return;
    }
  }

  if (data === 'mode_genjutsu' || data.startsWith('genjutsu_')) {
    return genjutsuFlow.callback(ctx, data);
  }

  if (data.startsWith('mode_bvideo_') || data.startsWith('bvideo_')) {
    return budgetVideoBot.callback(ctx, data);
  }
  if (data === 'mode_seedance12' || data.startsWith('s12_')) {
    return seedance12Bot.callback(ctx, data);
  }
  if (data === 'mode_vgenv_h3' || data.startsWith('vgenv_')) {
    return vgenvBot.callback(ctx, data);
  }
  if (data === 'mode_ntvideo' || data === 'mode_ntvideo_magi' || data === 'mode_ntvideo_standard' || data.startsWith('ntvideo_')) {
    return newtakeVideoBot.callback(ctx, data);
  }

  if (data === 'mode_seedance25_p2'
    || data === 'mode_seedance25_flash_p2_15'
    || data === 'mode_seedance25_flash_p2_30'
    || data.startsWith('s25p2_')) {
    return seedance25P2Bot.callback(ctx, data);
  }
  if (data === 'mode_seedance25_p4' || data.startsWith('s25p4_')) {
    return smlP4Bot.callback(ctx, data);
  }
  if (data === 'mode_seedance25_edan_480') {
    return seedance25Edan480Bot.callback(ctx, data);
  }
  if (data === 'mode_happywan_45s' || data.startsWith('happywan_45s_ratio_')) {
    return happyWan45Bot.callback(ctx, data);
  }
  if (data === 'mode_mage_happywan_45s' || data.startsWith('mage_hw45_ratio_')) {
    return mageHappyWanBot.callback(ctx, data);
  }
  if (data === 'mode_flora_happywan45' || data.startsWith('flora_happywan45_ratio_')) {
    return floraHappyWan45Bot.callback(ctx, data);
  }
  if (data === 'mode_mage_pixverse7' || data.startsWith('mage_pixverse7_ratio_')) {
    return magePixverse7Bot.callback(ctx, data);
  }
  if (data === 'mode_mage_seedance26_flash' || data.startsWith('mage_s26f_ratio_')) {
    return mageSeedance26FlashBot.callback(ctx, data);
  }

  if ((data.startsWith('mode_posbot_s25_') && data !== 'mode_posbot_s25_i2v') || data.startsWith('pb25_')) {
    return posbotSeedance25Bot.callback(ctx, data);
  }

  if (data === 'menu_topup') {
    if (!klikqris.klikqrisConfigured()) {
      return ctx.reply('⚠️ Top-up sedang tidak tersedia. Hubungi admin.');
    }
    setSession(userId, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
    return ctx.reply(
      '💳 *Isi Saldo (QRIS)*\n\nPilih nominal top-up:' +
        octoberPromoText(await octoberPromoStatus(db, getSession(userId).dbUserId!)) +
        seedance25P2WeekendPromoText(await seedance25P2WeekendPromoStatus(db, getSession(userId).dbUserId!)),
      { parse_mode: 'Markdown', ...topupNominalKeyboard() }
    );
  }

  if (data === 'menu_saldo') {
    const s = getSession(userId);
    const saldo = await getSaldo(s.dbUserId!);
    return ctx.reply(
      `💰 *Saldo kamu:* ${formatRupiah(saldo)}\n\n` +
      (saldo <= 0 ? 'Saldo kosong. Tekan 💳 Isi Saldo untuk top-up.\n' : 'Tekan 💳 Isi Saldo untuk top-up.\n') +
      'Tekan 📋 Lihat Tarif untuk cek harga tiap model.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'menu_harga') {
    if (!await requireLogin(ctx)) return;
    const dbUserId = getSession(userId).dbUserId!;
    const [promo, weekendPromo] = await Promise.all([
      octoberPromoStatus(db, dbUserId),
      seedance25P2WeekendPromoStatus(db, dbUserId),
    ]);
    return ctx.reply(hargaText(promo, weekendPromo), { parse_mode: 'Markdown' });
  }

  if (data === 'menu_referral') {
    const view = await buildReferralView(ctx);
    // Tanpa parse_mode: link referral mengandung underscore.
    return ctx.editMessageText(view.text, view.keyboard);
  }

  if (data === 'menu_riwayat') {
    const s = getSession(userId);
    const rows = await getRecentTopups(s.dbUserId!, 10);
    if (rows.length === 0) {
      return ctx.reply('📭 Belum ada riwayat top-up.\n\nTekan 💳 Isi Saldo untuk top-up.');
    }
    const lines = rows.map((r) => {
      const icon = r.status === 'PAID' ? '✅' : r.status === 'PENDING' ? '⏳' : '❌';
      const when = new Date(r.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      return `${icon} ${formatRupiah(Number(r.amount))} · ${r.status} · ${when}`;
    });
    return ctx.reply(`🧾 *Riwayat top-up terakhir:*\n\n${lines.join('\n')}`, { parse_mode: 'Markdown' });
  }

  if (data === 'menu_cekbayar') {
    const s = getSession(userId);
    const pending = await db.query(
      `SELECT order_id FROM topup_orders
       WHERE db_user_id = $1 AND status <> 'PAID' AND created_at > NOW() - INTERVAL '1 hour'
       ORDER BY created_at DESC LIMIT 1`,
      [s.dbUserId!]
    );
    if (pending.rowCount === 0) {
      return ctx.reply('ℹ️ Tidak ada top-up yang menunggu pembayaran.\n\nTekan 💳 Isi Saldo untuk top-up.');
    }
    const orderId = pending.rows[0].order_id as string;
    await ctx.reply('🔄 Mengecek status pembayaran...');
    await reconcileTopupOrder(orderId).catch((e) => console.error('menu_cekbayar reconcile error:', e?.message ?? e));
    const saldo = await getSaldo(s.dbUserId!);
    const still = await db.query(`SELECT status FROM topup_orders WHERE order_id = $1`, [orderId]);
    const st = still.rows[0]?.status;
    if (st === 'PAID') {
      return ctx.reply(`✅ Pembayaran diterima!\n\n💰 Saldo kamu sekarang: *${formatRupiah(saldo)}*`, { parse_mode: 'Markdown' });
    }
    if (st === 'EXPIRED') {
      return ctx.reply('❌ QRIS sudah kadaluarsa. Tekan 💳 Isi Saldo untuk buat baru.');
    }
    return ctx.reply('⏳ Belum terbayar. Selesaikan pembayaran QRIS-nya, lalu tekan 🔍 Cek Status Pembayaran lagi.');
  }

  if (data === 'noop') {
    return ctx.answerCbQuery();
  }

  if (data === 'topup_custom') {
    setSession(userId, { mode: 'topup_wait_custom' });
    return ctx.reply(`✏️ Ketik nominal top-up (angka saja), minimal ${formatRupiah(TOPUP_MIN)}.\n\nContoh: 30000`);
  }

  if (data.startsWith('topup_')) {
    const amount = parseInt(data.slice('topup_'.length), 10);
    if (!Number.isFinite(amount)) return;
    const session = getSession(userId);
    await ctx.editMessageText(`⏳ Membuat QRIS untuk ${formatRupiah(amount)}...`).catch(() => {});
    await startTopupFlow(ctx, session.dbUserId!, userId, amount);
    return;
  }

  if (data === 'menu_video' || data.startsWith('menu_video_family_')) {
    const dbUserId = getSession(userId).dbUserId;
    if (!dbUserId) return ctx.reply('Akun belum siap. Kirim /start lalu buka menu video lagi.');
    const weekendPromo = await seedance25P2WeekendPromoStatus(db, dbUserId);
    const seedanceP2Price = seedance25P2WeekendPromoPrice(
      'seedance25_p2', MODEL_PRICES.seedance25_p2, weekendPromo,
    );
    const screen = buildVideoMenuScreen(data, videoModelRows(seedanceP2Price));
    if (!screen) return ctx.reply('Menu model tidak ditemukan. Gunakan /menu untuk membuka daftar terbaru.');
    return ctx.editMessageText(screen.text, Markup.inlineKeyboard(screen.rows));
  }

  if (data === 'menu_kling_list') {
    if (!await requireLogin(ctx)) return;
    if (!isKlingMotionControlAvailable()) return ctx.reply('Model tidak tersedia. Pilih model lain dari /menu.');
    return ctx.editMessageText(
      '🕹️ *Kling Motion Control*\n\nPilih model:',
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard(filterModelRows([
          [Markup.button.callback('🕹️ Kling MC3.0 PRO 🔥PROMO', 'mode_kling')],
          [Markup.button.callback('🎭 Kling MC V3 PRO P2 🔥PROMO', 'mode_klingp2')],
          [Markup.button.callback('🎭 Kling MC V3.0 PRO P3 🔥PROMO', 'mode_klingp3')],
          [Markup.button.callback(`🎭 Kling MC V3 STD · ${formatRupiah(MODEL_PRICES.kling_mc_std)}`, 'mode_klingmcstd')],
          [Markup.button.callback(`🎭 ${KLING_P4.label} · native · ${formatRupiah(MODEL_PRICES.kling_p4)}`, 'mode_klingp4')],
          [Markup.button.callback(`🕺 Xclip Motion · 1080p · ${formatRupiah(MODEL_PRICES.xclip_motion)}`, 'mode_har_xclip_motion')],
          [Markup.button.callback(`🎭 ${ALRIZ_KLING_P5.label} · 1K · ${formatRupiah(MODEL_PRICES.kling_v3_standard)}`, 'mode_klingv3std')],
          [Markup.button.callback(`🎭 Kling Motion Control P6 Slow · 3–30 detik · ${formatRupiah(MODEL_PRICES.kling_mc_p6)}`, 'mode_kgg_mc')],
          [Markup.button.callback('Kembali ke Kling', 'menu_video_family_kling')],
          [Markup.button.callback('Daftar Model Video', 'menu_video')],
          [Markup.button.callback('Menu Utama', 'back_main')],
        ], key => modelAvailability.isEnabled(key))),
      }
    );
  }

  if (data === 'mode_kling21') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, { mode: 'kling21_wait_image', kling21ImageUrl: undefined });
    return ctx.editMessageText(
      `🎬 *Kling 2.1 Pro (10 detik)*\n\n` +
      `Harga: *${formatRupiah(await userModelPrice(getSession(userId).dbUserId!, 'kling_v21_pro', MODEL_PRICES.kling_21_pro))}* per video\n\n` +
      '*Langkah 1:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_kgg_k45' || data === 'mode_kgg_mc') {
    return startKlinggiare(ctx, data === 'mode_kgg_mc' ? 'mc' : 'k45');
  }

  if (data === 'mode_kling21p2') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, { mode: 'kling21p2_wait_image', kling21P2ImageUrl: undefined });
    return ctx.editMessageText(
      `🎬 *Kling 2.1 P2 (10 detik)*\n\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.kling_21_p2)}* per video\n\n` +
      '*Langkah 1:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_gomni11_flora') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, {
      mode: 'gomni11_flora_wait_ratio',
      gomni11FloraRatio: undefined,
      gomni11FloraImageUrl: undefined,
    });
    return ctx.editMessageText(
      `✨ *Gemini Omni Flash 1.1*\n\n` +
      `Image to Video · *10 detik* · *1080p*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.gemini_omni_11_flora)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio video:',
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('📱 9:16', 'go11f_ratio_916'),
            Markup.button.callback('🖥️ 16:9', 'go11f_ratio_169'),
          ],
          [Markup.button.callback('« Kembali', 'back_main')],
        ]),
      }
    );
  }

  if (data === 'go11f_ratio_916' || data === 'go11f_ratio_169') {
    const ratio: '9:16' | '16:9' = data === 'go11f_ratio_916' ? '9:16' : '16:9';
    setSession(userId, {
      mode: 'gomni11_flora_wait_image',
      gomni11FloraRatio: ratio,
      gomni11FloraImageUrl: undefined,
    });
    return ctx.editMessageText(
      `✨ *Gemini Omni Flash 1.1*\n\nRasio: *${ratio}* · 10 detik · 1080p\n\n` +
      '*Langkah 2:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data.startsWith('mode_china_')) {
    const modelKey = data.slice('mode_china_'.length);
    if (!isChinaVideoModel(modelKey)) {
      return ctx.editMessageText('Pilihan ini sudah tidak tersedia. Buka /menu untuk pilihan terbaru.');
    }
    if (!await chinaKeyPool.hasAvailable().catch(() => false)) {
      setSession(userId, { mode: 'idle' });
      return ctx.editMessageText('Layanan model ini sedang tidak tersedia. Saldo tidak dipotong.\n\n/menu untuk kembali.');
    }
    const config = CHINA_VIDEO_MODELS[modelKey];
    setSession(userId, {
      mode: 'china_video_wait_ratio', chinaVideoModel: modelKey,
      chinaVideoRatio: undefined, chinaVideoImageUrl: undefined,
    });
    return ctx.editMessageText(
      `${config.label} • ${config.duration} detik • ${config.resolution}\n` +
      `Harga: ${formatRupiah(config.price)} per video\n\nPilih rasio, lalu kirim foto acuan dan prompt.`,
      Markup.inlineKeyboard([
        [Markup.button.callback('9:16', 'china_ratio_916'), Markup.button.callback('16:9', 'china_ratio_169')],
        [Markup.button.callback('« Kembali', 'back_main')],
      ])
    );
  }
  if (data === 'china_ratio_916' || data === 'china_ratio_169') {
    const draft = getSession(userId);
    if (draft.mode !== 'china_video_wait_ratio' || !draft.chinaVideoModel) {
      return ctx.reply('Pilihan sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: ChinaVideoRatio = data === 'china_ratio_916' ? '9:16' : '16:9';
    const config = CHINA_VIDEO_MODELS[draft.chinaVideoModel];
    setSession(userId, { mode: 'china_video_wait_image', chinaVideoRatio: ratio });
    return ctx.editMessageText(
      `${config.label} • ${config.duration} detik • ${config.resolution} (${ratio})\n\nKirim foto acuan. Foto disesuaikan ke rasio yang dipilih.`
    );
  }

  if (data === 'mode_flora_seedance_2_480') {
    setSession(userId, {
      mode: 'flora_seedance_2_480_wait_ratio',
      seedanceAudioDraft: undefined,
      floraSeedance2480Ratio: undefined,
      floraSeedance2480ImageUrl: undefined,
      floraSeedance2480ImageFileIds: [],
      floraSeedance2480DraftId: crypto.randomUUID(),
      floraSeedance2480VideoFileId: undefined,
      floraSeedance2480VideoMime: undefined,
      floraSeedance2480VideoPending: false,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2 Uncensored • 15 detik • 1080p*\n\n` +
      `Multi-foto @1, @2, dst. / Video, dengan audio referensi opsional · *15 detik* · *1080p*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.flora_seedance_2_480)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio video:',
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [
          Markup.button.callback('📱 Portrait (9:16)', 'flora480_seedance_ratio_916'),
          Markup.button.callback('🖥️ Landscape (16:9)', 'flora480_seedance_ratio_169'),
        ],
        [Markup.button.callback('« Kembali', 'back_main')],
      ]) }
    );
  }

  if (data === 'flora480_seedance_ratio_916' || data === 'flora480_seedance_ratio_169') {
    if (getSession(userId).mode !== 'flora_seedance_2_480_wait_ratio') {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: Flora480AspectRatio = data.endsWith('_169') ? '16:9' : '9:16';
    setSession(userId, {
      mode: 'flora_seedance_2_480_wait_image',
      seedanceAudioDraft: undefined,
      floraSeedance2480Ratio: ratio,
      floraSeedance2480ImageUrl: undefined,
      floraSeedance2480ImageFileIds: [],
      floraSeedance2480DraftId: crypto.randomUUID(),
      floraSeedance2480VideoFileId: undefined,
      floraSeedance2480VideoMime: undefined,
      floraSeedance2480VideoPending: false,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2 Uncensored • 15 detik • 1080p*\n\nRasio: *${ratio}* · 15 detik · 1080p\n\n` +
      `*Langkah 2:* Kirim *foto acuan atau 1 video MP4* (maksimal 19MB per file). Maksimal ${FLORA_SEEDANCE2_MAX_IMAGES} foto, berurutan sebagai *@1, @2, @3*, dan seterusnya. Bisa digabung dengan video.\n\n` +
      'Opsional: kirim audio MP3/M4A/WAV/OGG atau voice note (maksimal 3 audio, total 15 detik; 19MB per file). Setelah referensi siap, kirim prompt.',
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
      ]) }
    );
  }

  if (data.startsWith('flora480_seedance_addvideo_') || data.startsWith('flora480_seedance_skipvideo_')) {
    const draft = getSession(userId);
    const add = data.startsWith('flora480_seedance_addvideo_');
    const expected = `${add ? 'flora480_seedance_addvideo_' : 'flora480_seedance_skipvideo_'}${draft.floraSeedance2480DraftId}`;
    if (!draft.floraSeedance2480DraftId || data !== expected
      || !(draft.floraSeedance2480ImageFileIds?.length || draft.floraSeedance2480ImageUrl)
      || (add && Boolean(draft.floraSeedance2480VideoFileId))
      || draft.mode !== (add ? 'flora_seedance_2_480_wait_prompt' : 'flora_seedance_2_480_wait_image')) {
      return ctx.reply('⚠️ Pilihan referensi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    if (draft.floraSeedance2480VideoPending) return ctx.reply('Video masih diperiksa. Tunggu sebentar.');
    if (add) {
      setSession(userId, { mode: 'flora_seedance_2_480_wait_image' });
      return ctx.editMessageText('📹 Foto acuan tersimpan. Kirim 1 video MP4 maksimal 19MB untuk digabung dengan foto, atau lanjut tanpa video.', {
        ...Markup.inlineKeyboard([[Markup.button.callback('Lanjut tanpa video', `flora480_seedance_skipvideo_${draft.floraSeedance2480DraftId}`)]]),
      });
    }
    setSession(userId, {
      mode: 'flora_seedance_2_480_wait_prompt',
      floraSeedance2480VideoFileId: undefined, floraSeedance2480VideoMime: undefined,
    });
    return ctx.editMessageText('✅ Lanjut dengan foto acuan. Kirim prompt teks untuk video kamu.');
  }

  if (data === 'mode_flora_seedance_2_5_480') {
    setSession(userId, {
      mode: 'flora_seedance_2_5_480_wait_ratio',
      floraSeedance25480Ratio: undefined,
      floraSeedance25480ImageUrl: undefined,
      floraSeedance25480Duration: undefined,
      floraSeedance25480DraftId: crypto.randomUUID(),
      floraSeedance25480VideoFileId: undefined,
      floraSeedance25480VideoMime: undefined,
      floraSeedance25480VideoDuration: undefined,
      floraSeedance25480VideoPending: false,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2.5 Uncensored • 1K*\n\n` +
      `Image to Video · *hasil 1K*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.flora_seedance_2_5_480_per_second)} per detik* ` +
      `(10 detik ${formatRupiah(10 * MODEL_PRICES.flora_seedance_2_5_480_per_second)}, ` +
      `15 detik ${formatRupiah(15 * MODEL_PRICES.flora_seedance_2_5_480_per_second)}, ` +
      `30 detik ${formatRupiah(30 * MODEL_PRICES.flora_seedance_2_5_480_per_second)})\n\n` +
      '*Langkah 1:* Pilih rasio video:',
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [
          Markup.button.callback('📱 Portrait (9:16)', 'flora480_seedance25_ratio_916'),
          Markup.button.callback('🖥️ Landscape (16:9)', 'flora480_seedance25_ratio_169'),
        ],
        [Markup.button.callback('« Kembali', 'back_main')],
      ]) }
    );
  }

  if (data === 'flora480_seedance25_ratio_916' || data === 'flora480_seedance25_ratio_169') {
    if (getSession(userId).mode !== 'flora_seedance_2_5_480_wait_ratio') {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: Flora480AspectRatio = data.endsWith('_169') ? '16:9' : '9:16';
    setSession(userId, {
      mode: 'flora_seedance_2_5_480_wait_image',
      floraSeedance25480Ratio: ratio,
      floraSeedance25480ImageUrl: undefined,
      floraSeedance25480Duration: undefined,
      floraSeedance25480VideoFileId: undefined,
      floraSeedance25480VideoMime: undefined,
      floraSeedance25480VideoDuration: undefined,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2.5 Uncensored • 1K*\n\nRasio: *${ratio}* · hasil 1K\n\n` +
      '*Langkah 2:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'flora480_seedance25_video_add') {
    const draft = getSession(userId);
    if (draft.mode !== 'flora_seedance_2_5_480_wait_video_choice') {
      return ctx.reply('⚠️ Pilihan video referensi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'flora_seedance_2_5_480_wait_video' });
    return ctx.editMessageText(
      '📹 Kirim *1 video referensi MP4* (maksimal 19MB, durasi minimal 1,8 detik), atau /menu untuk batal.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'flora480_seedance25_video_skip') {
    const draft = getSession(userId);
    if (draft.mode !== 'flora_seedance_2_5_480_wait_video_choice') {
      return ctx.reply('⚠️ Pilihan sudah tidak aktif. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'flora_seedance_2_5_480_wait_duration' });
    return ctx.editMessageText(
      `✅ Video referensi dilewati. Rasio: *${draft.floraSeedance25480Ratio ?? '9:16'}*.\n\n` +
      '*Langkah 4:* Pilih durasi dan harga video:',
      {
        parse_mode: 'Markdown',
        ...floraSeedance25DurationKeyboard(),
      }
    );
  }

  if (data.startsWith('flora480_seedance25_duration_')) {
    const session = getSession(userId);
    if (session.mode !== 'flora_seedance_2_5_480_wait_duration') {
      return ctx.reply('⚠️ Pilihan durasi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const requestedDuration = Number(data.slice('flora480_seedance25_duration_'.length));
    if (![10, 15, 30].includes(requestedDuration)) {
      return ctx.reply('⚠️ Pilihan durasi tidak valid. Mulai lagi dari /menu.');
    }
    const duration = requestedDuration as 10 | 15 | 30;
    const totalPrice = duration * MODEL_PRICES.flora_seedance_2_5_480_per_second;
    setSession(userId, {
      mode: 'flora_seedance_2_5_480_wait_prompt',
      floraSeedance25480Duration: duration,
    });
    return ctx.editMessageText(
      `✅ Foto acuan diterima. Rasio: *${session.floraSeedance25480Ratio ?? '9:16'}* · ` +
      `Durasi: *${duration} detik* · Total: *${formatRupiah(totalPrice)}*.\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_flora_minimax_h3_480' || data === 'mode_flora_wan_v3_480') {
    const minimax = data === 'mode_flora_minimax_h3_480';
    const modelKey: Flora480VideoModelKey = minimax ? 'minimax_h3_480' : 'wan_v3_480';
    const config = FLORA_480_VIDEO_MODELS[modelKey];
    const displayLabel = config.label;
    setSession(userId, minimax
      ? {
          mode: 'flora_minimax_h3_480_wait_ratio',
          floraMinimaxH3480Ratio: undefined,
          floraMinimaxH3480ImageUrl: undefined,
        }
      : {
          mode: 'flora_wan_v3_480_wait_ratio',
          floraWanV3480Ratio: undefined,
          floraWanV3480ImageUrl: undefined,
        });
    return ctx.editMessageText(
      `🎬 *${displayLabel} • ${config.durationSeconds} detik • hingga 1K*\n\n` +
      `Image to Video · *${config.durationSeconds} detik* · *hasil hingga 1K*\n` +
      `Harga: *${formatRupiah(minimax ? MODEL_PRICES.flora_minimax_h3_480 : MODEL_PRICES.flora_wan_v3_480)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio video:',
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback('📱 9:16', minimax ? 'flora480_minimax_ratio_916' : 'flora480_wan_ratio_916'),
            Markup.button.callback('🖥️ 16:9', minimax ? 'flora480_minimax_ratio_169' : 'flora480_wan_ratio_169'),
          ],
          [Markup.button.callback('« Kembali', 'back_main')],
        ]),
      }
    );
  }

  if (
    data === 'flora480_minimax_ratio_916' || data === 'flora480_minimax_ratio_169'
    || data === 'flora480_wan_ratio_916' || data === 'flora480_wan_ratio_169'
  ) {
    const minimax = data.startsWith('flora480_minimax_');
    const expectedMode: Mode = minimax
      ? 'flora_minimax_h3_480_wait_ratio'
      : 'flora_wan_v3_480_wait_ratio';
    if (getSession(userId).mode !== expectedMode) {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: Flora480AspectRatio = data.endsWith('_169') ? '16:9' : '9:16';
    const config = FLORA_480_VIDEO_MODELS[minimax ? 'minimax_h3_480' : 'wan_v3_480'];
    const displayLabel = config.label;
    setSession(userId, minimax
      ? { mode: 'flora_minimax_h3_480_wait_image', floraMinimaxH3480Ratio: ratio, floraMinimaxH3480ImageUrl: undefined }
      : { mode: 'flora_wan_v3_480_wait_image', floraWanV3480Ratio: ratio, floraWanV3480ImageUrl: undefined });
    return ctx.editMessageText(
      `🎬 *${displayLabel} • ${config.durationSeconds} detik • hingga 1K*\n\n` +
      `Rasio: *${ratio}* · ${config.durationSeconds} detik · hasil hingga 1K\n\n` +
      '*Langkah 2:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_seedance_mini_edit') {
    setSession(userId, {
      mode: 'seedance_mini_edit_wait_ratio',
      seedanceAudioDraft: undefined,
      seedanceMiniEditRatio: undefined,
      seedanceMiniEditVideoFileId: undefined,
      seedanceMiniEditVideoMime: undefined,
      seedanceMiniEditImageFileId: undefined,
      seedanceMiniEditImageFileIds: undefined,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2 Mini Video Edit 480p*\n\n` +
      `Durasi hasil: *15 detik* • Audio: *aktif*\n` +
      `Kualitas video: *480p native*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.picsart_seedance_2_mini_edit)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio hasil:',
      { parse_mode: 'Markdown', ...seedanceMiniEditRatioKeyboard() }
    );
  }

  if (data === 'mode_seedance_fast_edit') {
    setSession(userId, {
      mode: 'seedance_fast_edit_wait_ratio',
      seedanceAudioDraft: undefined,
      seedanceFastEditRatio: undefined,
      seedanceFastEditVideoFileId: undefined,
      seedanceFastEditVideoMime: undefined,
      seedanceFastEditImageFileId: undefined,
      seedanceFastEditImageFileIds: undefined,
    });
    return ctx.editMessageText(
      `⚡ *Seedance 2 Fast Video Edit 480p*\n\n` +
      `Durasi hasil: *15 detik* • Audio: *aktif*\n` +
      `Kualitas video: *480p native*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.picsart_seedance_2_fast_edit)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio hasil:',
      { parse_mode: 'Markdown', ...seedanceFastEditRatioKeyboard() }
    );
  }

  if (data === 'mode_seedance_2_edit') {
    setSession(userId, {
      mode: 'seedance_2_edit_wait_ratio',
      seedanceAudioDraft: undefined,
      seedance2EditRatio: undefined,
      seedance2EditVideoFileId: undefined,
      seedance2EditVideoMime: undefined,
      seedance2EditImageFileId: undefined,
      seedance2EditImageFileIds: undefined,
    });
    return ctx.editMessageText(
      `🌊 *Seedance 2 Video Edit 480p*\n\n` +
      `Durasi hasil: *15 detik* • Audio: *aktif*\n` +
      `Kualitas video: *480p native*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.picsart_seedance_2_video_edit)}* per video\n\n` +
      '*Langkah 1:* Pilih rasio hasil:',
      { parse_mode: 'Markdown', ...seedance2EditRatioKeyboard() }
    );
  }

  if (data === 'seedance_edit_ratio_916' || data === 'seedance_edit_ratio_169') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_mini_edit_wait_ratio') {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: picsart.WanV3AspectRatio = data === 'seedance_edit_ratio_169' ? '16:9' : '9:16';
    setSession(userId, {
      mode: 'seedance_mini_edit_wait_video',
      seedanceMiniEditRatio: ratio,
      seedanceMiniEditVideoFileId: undefined,
      seedanceMiniEditVideoMime: undefined,
      seedanceMiniEditImageFileId: undefined,
    });
    return ctx.editMessageText(
      `🎬 *Seedance 2 Mini Video Edit 480p*\n\n` +
      `Parameter: *${ratio} · 15 detik · audio · 480p native*\n\n` +
      '*Langkah 2:* Kirim *video referensi* yang ingin diedit.\n\n' +
      'Maksimal ukuran file: *19MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_edit_skip_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_mini_edit_wait_image' || !session.seedanceMiniEditVideoFileId) {
      return ctx.reply('⚠️ Sesi video edit sudah berubah. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'seedance_mini_edit_wait_prompt', seedanceMiniEditImageFileId: undefined, seedanceMiniEditImageFileIds: undefined });
    return ctx.editMessageText(
      '✅ Dilanjutkan tanpa foto acuan.\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_edit_add_image') {
    const session = getSession(userId);
    const count = session.seedanceMiniEditImageFileIds?.length ?? 0;
    if (session.mode !== 'seedance_mini_edit_wait_image' || count >= picsart.SEEDANCE_2_MINI_EDIT_MAX_IMAGES) {
      return ctx.reply('⚠️ Sesi foto sudah berubah atau batas 5 foto sudah tercapai.');
    }
    return ctx.editMessageText(`📸 Kirim foto acuan ke-${count + 1} (maksimal 5).`);
  }
  if (data === 'seedance_edit_done_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_mini_edit_wait_image' || !(session.seedanceMiniEditImageFileIds?.length)) {
      return ctx.reply('⚠️ Kirim minimal 1 foto atau pilih Lewati Foto Acuan.');
    }
    setSession(userId, { mode: 'seedance_mini_edit_wait_prompt' });
    return ctx.editMessageText('*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.', { parse_mode: 'Markdown' });
  }

  if (data === 'seedance_fast_edit_ratio_916' || data === 'seedance_fast_edit_ratio_169') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_fast_edit_wait_ratio') {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: picsart.WanV3AspectRatio = data === 'seedance_fast_edit_ratio_169' ? '16:9' : '9:16';
    setSession(userId, {
      mode: 'seedance_fast_edit_wait_video',
      seedanceFastEditRatio: ratio,
      seedanceFastEditVideoFileId: undefined,
      seedanceFastEditVideoMime: undefined,
      seedanceFastEditImageFileId: undefined,
    });
    return ctx.editMessageText(
      `⚡ *Seedance 2 Fast Video Edit 480p*\n\n` +
      `Parameter: *${ratio} · 15 detik · audio · 480p native*\n\n` +
      '*Langkah 2:* Kirim *video referensi* yang ingin diedit.\n\n' +
      'Maksimal ukuran file: *19MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_fast_edit_skip_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_fast_edit_wait_image' || !session.seedanceFastEditVideoFileId) {
      return ctx.reply('⚠️ Sesi video edit sudah berubah. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'seedance_fast_edit_wait_prompt', seedanceFastEditImageFileId: undefined, seedanceFastEditImageFileIds: undefined });
    return ctx.editMessageText(
      '✅ Dilanjutkan tanpa foto acuan.\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_fast_edit_add_image') {
    const session = getSession(userId);
    const count = session.seedanceFastEditImageFileIds?.length ?? 0;
    if (session.mode !== 'seedance_fast_edit_wait_image' || count >= picsart.SEEDANCE_2_FAST_EDIT_MAX_IMAGES) {
      return ctx.reply('⚠️ Sesi foto sudah berubah atau batas 5 foto sudah tercapai.');
    }
    return ctx.editMessageText(`📸 Kirim foto acuan ke-${count + 1} (maksimal 5).`);
  }
  if (data === 'seedance_fast_edit_done_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_fast_edit_wait_image' || !(session.seedanceFastEditImageFileIds?.length)) {
      return ctx.reply('⚠️ Kirim minimal 1 foto atau pilih Lewati Foto Acuan.');
    }
    setSession(userId, { mode: 'seedance_fast_edit_wait_prompt' });
    return ctx.editMessageText('*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.', { parse_mode: 'Markdown' });
  }

  if (data === 'seedance_2_edit_ratio_916' || data === 'seedance_2_edit_ratio_169') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_2_edit_wait_ratio') {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const ratio: picsart.WanV3AspectRatio = data === 'seedance_2_edit_ratio_169' ? '16:9' : '9:16';
    setSession(userId, {
      mode: 'seedance_2_edit_wait_video',
      seedance2EditRatio: ratio,
      seedance2EditVideoFileId: undefined,
      seedance2EditVideoMime: undefined,
      seedance2EditImageFileId: undefined,
    });
    return ctx.editMessageText(
      `🌊 *Seedance 2 Video Edit 480p*\n\n` +
      `Parameter: *${ratio} · 15 detik · audio · 480p native*\n\n` +
      '*Langkah 2:* Kirim *video referensi* yang ingin diedit.\n\n' +
      'Maksimal ukuran file: *19MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_2_edit_skip_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_2_edit_wait_image' || !session.seedance2EditVideoFileId) {
      return ctx.reply('⚠️ Sesi video edit sudah berubah. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'seedance_2_edit_wait_prompt', seedance2EditImageFileId: undefined, seedance2EditImageFileIds: undefined });
    return ctx.editMessageText(
      '✅ Dilanjutkan tanpa foto acuan.\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'seedance_2_edit_add_image') {
    const session = getSession(userId);
    const count = session.seedance2EditImageFileIds?.length ?? 0;
    if (session.mode !== 'seedance_2_edit_wait_image' || count >= picsart.SEEDANCE_2_EDIT_MAX_IMAGES) {
      return ctx.reply('⚠️ Sesi foto sudah berubah atau batas 5 foto sudah tercapai.');
    }
    return ctx.editMessageText(`📸 Kirim foto acuan ke-${count + 1} (maksimal 5).`);
  }
  if (data === 'seedance_2_edit_done_image') {
    const session = getSession(userId);
    if (session.mode !== 'seedance_2_edit_wait_image' || !(session.seedance2EditImageFileIds?.length)) {
      return ctx.reply('⚠️ Kirim minimal 1 foto atau pilih Lewati Foto Acuan.');
    }
    setSession(userId, { mode: 'seedance_2_edit_wait_prompt' });
    return ctx.editMessageText('*Langkah terakhir:* Kirim *prompt teks* yang menjelaskan perubahan pada video.', { parse_mode: 'Markdown' });
  }

  if (data === 'mode_oneover_seedance25') {
    setSession(userId, {
      mode: 'idle',
      oneoverImageUrl: undefined,
      seedance25ImageFileIds: [],
      seedance25ImageFileSizes: [],
      seedance25Videos: [],
      seedance25Audios: [],
      seedance25PendingUploads: 0,
      seedance25VideoFileId: undefined,
      seedance25VideoMime: undefined,
      seedance25Ratio: undefined,
      seedance25Settings: { provider: 'oneover', mode: 'reference', resolution: 1080, audio: true, ratio: '9:16' },
      seedance25Step: 'mode',
    });
    return ctx.editMessageText(
      `🌊 *Seedance 2.5 · Teks / hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} Foto Referensi*\n\n` +
      `Durasi tetap: *30 detik* • Hasil *1080p setelah proses 480p* • Audio bisa dipilih\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.oneover_seedance25_primary)}* per video.\n\n` +
      `Pilih text-to-video atau unggah 1–${ONEOVER_SEEDANCE25_MAX_IMAGES} foto karakter/gaya (maksimal 19MB per foto). Video/audio referensi tidak didukung. Prompt maksimal 15.000 karakter:`,
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [Markup.button.callback('Teks → Video', 'seedance25_mode_t2v')],
        [Markup.button.callback(`Foto Referensi (maks. ${ONEOVER_SEEDANCE25_MAX_IMAGES})`, 'seedance25_mode_reference')],
      ]) }
    );
  }

  if (data === 'mode_seedance26_flash') {
    if (!await apiFinderPoolAvailable() || !hasPublicMediaHost()) {
      setSession(userId, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
      return ctx.answerCbQuery('Seedance 2.6 sementara tidak tersedia. Saldo belum dipotong.', { show_alert: true });
    }
    setSession(userId, {
      mode: 'seedance25_flash_wait_media',
      seedance25FlashProvider: 'api_finder_26_flash',
      seedance25FlashRatio: undefined,
      seedance26Ratio: '9:16',
      kling45Ratio: undefined,
      seedance25FlashDraftId: crypto.randomUUID(),
      seedance25FlashImageFileIds: [],
      seedance25FlashVideos: [],
      seedance25FlashAudios: [],
      seedance25FlashPendingUploads: 0,
    });
    return ctx.editMessageText(
      seedance26IntroText('9:16'),
      { parse_mode: 'Markdown', ...seedance26InputKeyboard('9:16') },
    );
  }

  if (data === 'mode_api_finder_kling45') {
    if (!await floraKeyPoolAvailable()) {
      return ctx.answerCbQuery('Kling 4.5 sementara tidak tersedia. Saldo belum dipotong.', { show_alert: true });
    }
    setSession(userId, {
      mode: 'seedance25_flash_wait_media',
      seedance25FlashProvider: 'flora_kling45',
      seedance25FlashRatio: undefined,
      kling45Ratio: '9:16',
      seedance25FlashDraftId: crypto.randomUUID(),
      seedance25FlashImageFileIds: [],
      seedance25FlashVideos: [],
      seedance25FlashAudios: [],
      seedance25FlashPendingUploads: 0,
    });
    return ctx.editMessageText(
      `🎬 *Kling 4.5*\n\n45 detik · 480p · ${formatRupiah(MODEL_PRICES.kling45_flora)} per video.\n\n` +
      'Pilih rasio untuk text-to-video. Jika memakai frame awal dan opsional frame akhir, hasil mengikuti rasio gambar. ' +
      'Tanpa gambar, lanjut langsung ke prompt. ' +
      'Video dan audio referensi tidak didukung. Batas gambar 19MB per file.\n\nJika proses gagal, saldo dikembalikan.',
      {
        parse_mode: 'Markdown',
        ...kling45InputKeyboard('9:16'),
      },
    );
  }

  if (data === 'mode_seedance25_flash' || data === 'mode_seedance25_flash_edanbot'
    || data === 'mode_posbot_s25_i2v') {
    const p3I2v = data !== 'mode_seedance25_flash';
    setSession(userId, {
      mode: 'seedance25_flash_wait_media',
      seedance25FlashProvider: p3I2v ? 'p3_i2v' : 'picsart',
      seedance25FlashRatio: p3I2v ? undefined : picsart.SEEDANCE25_FLASH_RATIO,
      kling45Ratio: undefined,
      seedance25P3Duration: p3I2v ? 30 : undefined,
      oneoverImageUrl: undefined,
      seedance25ImageFileIds: undefined,
      seedance25ImageFileSizes: undefined,
      seedance25Videos: undefined,
      seedance25Audios: undefined,
      seedance25PendingUploads: 0,
      seedance25VideoFileId: undefined,
      seedance25VideoMime: undefined,
      seedance25Ratio: undefined,
      seedance25Settings: undefined,
      seedance25Step: undefined,
      seedance25FlashDraftId: crypto.randomUUID(),
      seedance25FlashImageFileIds: [],
      seedance25FlashVideos: [],
      seedance25FlashAudios: [],
      seedance25FlashPendingUploads: 0,
    });
    return ctx.editMessageText(
      p3I2v
        ? `⚡ *${SEEDANCE25_P3_I2V_LABEL}*\n\n` +
          `Paket tetap 30 detik · ${formatRupiah(MODEL_PRICES.seedance25_p3_i2v)}.\n` +
          '*Hasil native 720p* • rasio 16:9.\n' +
          'Kirim 1–10 foto 16:9. Referensi audio dan video tidak didukung. Batas 19MB per foto, total 100MB. ' +
          'Setelah selesai, lanjutkan ke prompt teks atau file TXT UTF-8.\n\n' +
          'Jika proses gagal, saldo dikembalikan.'
        : seedance25FlashIntroText(picsart.SEEDANCE25_FLASH_RATIO),
      { parse_mode: 'Markdown', ...(p3I2v ? seedance25P3I2vInputKeyboard() : seedance25FlashInputKeyboard(picsart.SEEDANCE25_FLASH_RATIO)) }
    );
  }

  if (data.startsWith('seedance25_p3_i2v_duration_')) {
    const draft = getSession(userId);
    const duration = Number(data.slice('seedance25_p3_i2v_duration_'.length));
    if (draft.mode !== 'seedance25_flash_wait_media' || draft.seedance25FlashProvider !== 'p3_i2v'
      || !draft.seedance25FlashDraftId) {
      return ctx.reply('Pilihan durasi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    if (duration !== 30) return ctx.reply(`${SEEDANCE25_P3_I2V_LABEL} hanya tersedia untuk durasi 30 detik.`);
    setSession(userId, { seedance25P3Duration: 30 });
    return ctx.editMessageText(
      `${SEEDANCE25_P3_I2V_LABEL} · 30 detik · ${formatRupiah(MODEL_PRICES.seedance25_p3_i2v)} · hasil native 720p\n\n` +
      `Rasio 16:9 · unggah 1–${SEEDANCE25_P3_I2V_MAX_IMAGES} foto referensi.`,
      seedance25P3I2vInputKeyboard(draft.seedance25Ratio),
    );
  }

  if (data.startsWith('seedance25_p3_i2v_ratio_')) {
    const draft = getSession(userId);
    const key = data.slice('seedance25_p3_i2v_ratio_'.length);
    const ratio = SEEDANCE25_P3_I2V_RATIOS.find(value => value.replace(':', '') === key);
    if (draft.mode !== 'seedance25_flash_wait_media' || draft.seedance25FlashProvider !== 'p3_i2v'
      || !draft.seedance25FlashDraftId || !ratio) {
      return ctx.reply('Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    setSession(userId, { seedance25Ratio: ratio });
    return ctx.editMessageText(
      `${SEEDANCE25_P3_I2V_LABEL} · ${ratio} · 30 detik · ${formatRupiah(MODEL_PRICES.seedance25_p3_i2v)} · hasil native 720p\n\n` +
      `Kirim 1–${SEEDANCE25_P3_I2V_MAX_IMAGES} foto referensi 16:9. Audio dan video referensi tidak didukung.`,
      seedance25P3I2vInputKeyboard(ratio),
    );
  }

  if (data.startsWith('kling45_ratio_')) {
    const draft = getSession(userId);
    if (draft.mode !== 'seedance25_flash_wait_media'
      || draft.seedance25FlashProvider !== 'flora_kling45'
      || !draft.seedance25FlashDraftId) {
      return ctx.reply('Pilihan rasio Kling 4.5 sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const key = data.slice('kling45_ratio_'.length);
    const ratio = FLORA_KLING45_RATIOS.find(value => value.replace(':', '') === key);
    if (!ratio) return ctx.answerCbQuery('Rasio tidak dikenali.', { show_alert: true });
    setSession(userId, { kling45Ratio: ratio });
    await ctx.answerCbQuery(`Rasio ${ratio} dipilih.`).catch(() => {});
    return ctx.editMessageText(kling45IntroText(ratio), {
      parse_mode: 'Markdown',
      ...kling45InputKeyboard(ratio),
    }).catch(() => {});
  }

  if (data.startsWith('seedance26_flash_ratio_')) {
    const draft = getSession(userId);
    const key = data.slice('seedance26_flash_ratio_'.length);
    const ratio = API_FINDER_SEEDANCE26_FLASH_RATIOS.find(value => value.replace(':', '') === key);
    if (draft.mode !== 'seedance25_flash_wait_media'
      || draft.seedance25FlashProvider !== 'api_finder_26_flash'
      || !draft.seedance25FlashDraftId) {
      return ctx.reply('Pilihan rasio Seedance 2.6 sudah tidak aktif. Mulai lagi dari /menu.');
    }
    if (!ratio) return ctx.answerCbQuery('Rasio tidak dikenali.', { show_alert: true });
    setSession(userId, { seedance26Ratio: ratio });
    await ctx.answerCbQuery(`Rasio ${ratio} dipilih.`).catch(() => {});
    return ctx.editMessageText(seedance26IntroText(ratio), {
      parse_mode: 'Markdown',
      ...seedance26InputKeyboard(ratio),
    }).catch(() => {});
  }

  if (data.startsWith('seedance25_flash_ratio_')) {
    const draft = getSession(userId);
    if (draft.mode !== 'seedance25_flash_wait_media'
      || draft.seedance25FlashProvider !== 'picsart'
      || !draft.seedance25FlashDraftId) {
      return ctx.reply('Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const key = data.slice('seedance25_flash_ratio_'.length);
    const ratio = SEEDANCE25_RATIOS.find(value => value.replace(':', '') === key);
    if (!ratio) return ctx.answerCbQuery('Rasio tidak dikenali.', { show_alert: true });
    setSession(userId, { seedance25FlashRatio: ratio });
    await ctx.answerCbQuery(`Rasio ${ratio} dipilih.`).catch(() => {});
    return ctx.editMessageText(seedance25FlashIntroText(ratio), {
      parse_mode: 'Markdown',
      ...seedance25FlashInputKeyboard(ratio),
    }).catch(() => {});
  }

  if (data === 'seedance25_flash_refs_done' || data === 'seedance26_flash_refs_done'
    || data === 'kling45_refs_done') {
    const draft = getSession(userId);
    if (draft.mode !== 'seedance25_flash_wait_media' || !draft.seedance25FlashDraftId) {
      return ctx.reply('Pilihan referensi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const isKling45Action = data === 'kling45_refs_done';
    const isSeedance26Action = data === 'seedance26_flash_refs_done';
    if (isKling45Action !== (draft.seedance25FlashProvider === 'flora_kling45')
      || isSeedance26Action !== (draft.seedance25FlashProvider === 'api_finder_26_flash')) {
      return ctx.reply('Pilihan referensi sudah tidak aktif. Mulai lagi dari /menu.');
    }
    if (draft.seedance25FlashPendingUploads) {
      return ctx.answerCbQuery('Tunggu referensi selesai diperiksa.').catch(() => {});
    }
    const images = draft.seedance25FlashImageFileIds?.length ?? 0;
    const videos = draft.seedance25FlashVideos?.length ?? 0;
    const audios = draft.seedance25FlashAudios?.length ?? 0;
    if (draft.seedance25FlashProvider === 'p3_i2v' && !draft.seedance25Ratio) {
      return ctx.reply(
        'Pilih tombol 16:9 sebelum lanjut ke prompt.',
        seedance25P3I2vInputKeyboard(),
      );
    }
    if (draft.seedance25FlashProvider === 'p3_i2v'
      && (images < 1 || images > SEEDANCE25_P3_I2V_MAX_IMAGES || videos > 0 || audios > 0
        || !SEEDANCE25_P3_I2V_RATIOS.includes(draft.seedance25Ratio as any))) {
      return ctx.reply(
        `${SEEDANCE25_P3_I2V_LABEL} memerlukan 1–${SEEDANCE25_P3_I2V_MAX_IMAGES} foto dengan rasio 16:9. Audio dan video referensi tidak didukung.`,
        seedance25P3I2vInputKeyboard(draft.seedance25Ratio),
      );
    }
    if (draft.seedance25FlashProvider === 'flora_kling45'
      && (images > 2 || videos > 0 || audios > 0)) {
      return ctx.reply(
        'Kling 4.5 menerima text-to-video, 1 frame awal, atau frame awal + frame akhir. Video dan audio referensi tidak didukung.',
        kling45InputKeyboard(draft.kling45Ratio),
      );
    }
    if (draft.seedance25FlashProvider !== 'api_finder_26_flash' && images > 0 && videos > 0 && !draft.seedance25FlashVideos?.some(video =>
      Number.isFinite(video.duration) && video.duration >= 4 && video.duration <= (
        picsart.SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS))) {
      return ctx.reply(
        `Mode edit gambar + video memerlukan setidaknya satu video sumber berdurasi 4–${picsart.SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS} detik. ` +
        'Tambahkan video yang sesuai sebelum lanjut. Saldo belum dipotong.',
        seedance25FlashInputKeyboard(draft.seedance25FlashRatio, draft.seedance25FlashProvider === 'picsart'),
      );
    }
    const apiFinder26 = draft.seedance25FlashProvider === 'api_finder_26_flash';
    const floraKling45 = draft.seedance25FlashProvider === 'flora_kling45';
    const maxPromptChars = draft.seedance25FlashProvider === 'p3_i2v'
      ? SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS
      : apiFinder26 || floraKling45 ? FLORA_KLING45_MAX_PROMPT_CHARS : 20_000;
    setSession(userId, { mode: 'seedance25_flash_wait_prompt' });
    return ctx.editMessageText(
      (draft.seedance25FlashProvider === 'p3_i2v'
        ? `✅ ${images} foto referensi siap.\n`
        : `✅ Referensi siap: ${images} gambar, ${videos} video, ${audios} audio.\n`) +
      (images ? 'Urutan gambar dipertahankan sebagai urutan upload.\n' : '') +
      `\nKirim prompt teks${draft.seedance25FlashProvider === 'p3_i2v' || apiFinder26 ? ' atau file .txt UTF-8' : ''} maksimal ${maxPromptChars.toLocaleString('id-ID')} karakter.\n\n` +
      (apiFinder26
        ? `Paket: Seedance 2.6 · 30 detik · 720p · rasio ${draft.seedance26Ratio ?? '9:16'}.`
        : floraKling45
        ? `Paket: Kling 4.5 · 45 detik · 480p · ${images ? 'rasio mengikuti gambar.' : `rasio ${draft.kling45Ratio ?? '9:16'}.`}`
        : draft.seedance25FlashProvider === 'p3_i2v'
        ? `Mode: foto + prompt, video 30 detik, hasil native 720p, ${draft.seedance25Ratio}.`
        : images > 0 && videos > 0
        ? 'Mode edit karakter: hasil 1080p mengikuti durasi dan rasio video sumber.'
        : images + videos + audios
          ? `Mode: video dengan referensi, 15 detik, 1080p, rasio ${draft.seedance25FlashRatio ?? picsart.SEEDANCE25_FLASH_RATIO}.`
          : `Mode: text-to-video tanpa referensi, 15 detik, 1080p, rasio ${draft.seedance25FlashRatio ?? picsart.SEEDANCE25_FLASH_RATIO}.`),
    );
  }

  if (data.startsWith('seedance25_mode_')) {
    const s = getSession(userId);
    const mode = data.slice('seedance25_mode_'.length) as Seedance25Settings['mode'];
    if (s.seedance25Step !== 'mode' || !s.seedance25Settings || !['picsart', 'venice', 'oneover'].includes(s.seedance25Settings.provider)
      || !['t2v', 'reference'].includes(mode)) return ctx.reply('Pilihan sudah tidak aktif. Mulai lagi dari /menu.');
    setSession(userId, { seedance25Settings: { ...s.seedance25Settings, mode, resolution: 1080 }, seedance25Step: 'audio' });
    return ctx.editMessageText('Seedance 2.5 · 30 detik · 1080p melalui upscale\nAktifkan audio untuk video?', Markup.inlineKeyboard([[
      Markup.button.callback('Audio aktif', 'seedance25_audio_on'), Markup.button.callback('Tanpa audio', 'seedance25_audio_off'),
    ]]));
  }
  if (data.startsWith('seedance25_res_')) {
    return ctx.reply('Pilihan resolusi lama tidak berlaku. Seedance 2.5 dikirim 1080p melalui upscale. Mulai lagi dari /menu.');
  }
  if (data === 'seedance25_audio_on' || data === 'seedance25_audio_off') {
    const s = getSession(userId);
    if (s.seedance25Step !== 'audio' || !s.seedance25Settings || !['picsart', 'venice', 'oneover'].includes(s.seedance25Settings.provider)) return ctx.reply('Pilihan sudah tidak aktif. Mulai lagi dari /menu.');
    setSession(userId, { seedance25Settings: { ...s.seedance25Settings, audio: data.endsWith('_on') }, seedance25Step: 'ratio' });
    return ctx.editMessageText('Pilih rasio video:', seedance25RatioKeyboard());
  }
  if (data.startsWith('seedance25_ratio_')) {
    const s = getSession(userId);
    const key = data.slice('seedance25_ratio_'.length);
    const ratio = SEEDANCE25_RATIOS.find(r => r.replace(':', '') === key);
    if (s.seedance25Step !== 'ratio' || !s.seedance25Settings || !['picsart', 'venice', 'oneover'].includes(s.seedance25Settings.provider) || !ratio) return ctx.reply('Pilihan rasio tidak valid. Mulai lagi dari /menu.');
    const settings = { ...s.seedance25Settings, resolution: 1080 as const, ratio };
    const textOnly = settings.mode === 't2v';
    setSession(userId, {
      mode: textOnly ? 'oneover_wait_prompt' : 'oneover_wait_image',
      seedance25Settings: settings,
      seedance25Step: textOnly ? 'prompt' : 'media',
      oneoverImageUrl: undefined,
      seedance25ImageFileIds: [],
      seedance25ImageFileSizes: [],
      seedance25Videos: [],
      seedance25Audios: [],
      seedance25PendingUploads: 0,
      seedance25VideoFileId: undefined,
      seedance25VideoMime: undefined,
    });
    const instructions = settings.provider === 'oneover'
      ? `Kirim 1–${ONEOVER_SEEDANCE25_MAX_IMAGES} foto JPG, PNG, atau WebP sebagai referensi karakter/gaya. Maksimal 19MB per foto dan 100MB total. Video dan audio referensi tidak didukung.`
      : settings.provider === 'venice'
      ? 'Kirim hingga 30 gambar, 10 video, dan 10 audio. Audio wajib disertai gambar/video. Video/audio 2–30 detik per file, total masing-masing 30 detik. Maksimal 19MB per file (audio 15MB), 100MB gabungan. Gambar minimal sisi pendek 300px, rasio >0,4 dan <2,5; bukan pengunci frame awal/akhir. Referensi yang menampilkan orang tidak didukung.'
      : 'Kirim hingga 30 gambar, 10 video, dan 10 audio (boleh dicampur atau audio saja). Total video maksimal 30 detik, total audio maksimal 30 detik; 19MB per file dan 100MB gabungan. Gambar menjadi referensi, bukan pengunci frame awal/akhir.';
    return ctx.editMessageText(
      `🌊 Seedance 2.5 · ${ratio} · 30 detik · ${settings.resolution}p melalui upscale · audio ${settings.audio ? 'aktif' : 'nonaktif'}\n\n` +
      (textOnly ? 'Kirim prompt sebagai pesan teks atau file .txt UTF-8 (maksimal 15.000 karakter).' : settings.provider === 'oneover'
        ? `${instructions}\n${SEEDANCE_IMAGE_LABEL_HELP}\nSetelah semua foto diterima, tekan lanjut ke prompt.`
        : `${instructions}\n${SEEDANCE_IMAGE_LABEL_HELP}\nVideo/audio dapat disebut sebagai <Video 1> / <Audio 1>.\nSetelah semua referensi diterima, tekan lanjut.`),
      textOnly ? {} : seedance25InputKeyboard(settings.provider)
    );
  }

  if (data === 'seedance25_inputs_done') {
    const session = getSession(userId);
    const imageCount = session.seedance25ImageFileIds?.length ?? 0;
    const videoCount = session.seedance25Videos?.length ?? 0;
    const audioCount = session.seedance25Audios?.length ?? 0;
    if (session.seedance25PendingUploads) return ctx.reply('Referensi masih diperiksa. Tunggu pesan diterima sebelum lanjut.');
    const mode = session.seedance25Settings?.mode;
    if (session.seedance25Settings?.provider === 'venice' && imageCount + videoCount === 0) {
      return ctx.reply('Tambahkan minimal satu gambar atau video. Audio saja tidak didukung; saldo belum dipotong.');
    }
    if (session.seedance25Settings?.provider === 'oneover'
      && (imageCount < 1 || imageCount > ONEOVER_SEEDANCE25_MAX_IMAGES || videoCount > 0 || audioCount > 0)) {
      return ctx.reply(
        `Seedance 2.5 membutuhkan 1–${ONEOVER_SEEDANCE25_MAX_IMAGES} foto referensi, tanpa video/audio. Saldo belum dipotong.`,
      );
    }
    if (session.mode !== 'oneover_wait_image' || !['picsart', 'venice', 'oneover'].includes(session.seedance25Settings?.provider ?? '')
      || mode !== 'reference' || imageCount + videoCount + audioCount < 1
      || imageCount > SEEDANCE25_MAX_IMAGES || videoCount > SEEDANCE25_MAX_VIDEOS || audioCount > SEEDANCE25_MAX_AUDIOS) {
      return ctx.reply('⚠️ Kirim setidaknya satu gambar, video, atau audio referensi. /menu untuk mulai ulang.');
    }
    setSession(userId, { mode: 'oneover_wait_prompt', seedance25Step: 'prompt' });
    return ctx.editMessageText(
      (session.seedance25Settings?.provider === 'oneover'
        ? `✅ ${imageCount} foto referensi diterima.\n${seedanceImageLabels(imageCount)}\n\n`
        : `✅ Referensi diterima: *${imageCount} gambar, ${videoCount} video, ${audioCount} audio*.\n\n${seedanceImageLabels(imageCount)}\n${SEEDANCE_IMAGE_LABEL_HELP}\n\n`) +
      '*Langkah terakhir:* Kirim *prompt teks atau file .txt UTF-8* untuk video kamu (maksimal 15.000 karakter).',
      { parse_mode: 'Markdown' }
    );
  }

  if (data.startsWith('picsart_duration_')) {
    const session = getSession(userId);
    const duration = Number(data.slice('picsart_duration_'.length)) as Kling4Duration;
    if (session.mode !== 'picsart_i2v_wait_duration'
      || !['kling_v4', 'kling_v4_t2v', 'kling_v4_regular', 'kling_v4_frames'].includes(session.picsartI2vModel ?? '')
      || !picsart.kling4DurationsForModel(session.picsartI2vModel ?? '').includes(duration)) {
      return ctx.reply('⚠️ Pilihan durasi sudah tidak aktif atau tidak valid. Mulai lagi dari /menu.');
    }
    setSession(userId, { mode: 'picsart_i2v_wait_ratio', picsartI2vDuration: duration });
    return ctx.editMessageText(
      `${picsart.PICSART_I2V_MODELS[session.picsartI2vModel!].label} · ${duration} detik\nHarga: ${formatRupiah(getPicsartI2vPrice(session.picsartI2vModel!, duration))} per video\n\nPilih rasio video:`,
      picsartI2vRatioKeyboard()
    );
  }

  if (data.startsWith('picsart_ratio_') || data.startsWith('happywan_ratio_')) {
    const ratioMap: Record<string, picsart.WanV3AspectRatio> = {
      picsart_ratio_916: '9:16',
      picsart_ratio_169: '16:9',
    };
    const happyWanRatioMap: Record<string, picsart.HappyWanAspectRatio> = {
      happywan_ratio_adaptive: 'adaptive',
      happywan_ratio_21_9: '21:9',
      happywan_ratio_16_9: '16:9',
      happywan_ratio_4_3: '4:3',
      happywan_ratio_1_1: '1:1',
      happywan_ratio_3_4: '3:4',
      happywan_ratio_9_16: '9:16',
    };
    const ratio = ratioMap[data];
    const session = getSession(userId);
    const ratioModels: picsart.PicsartI2vModelKey[] = [
      'ltx_pro',
      'ltx_fast',
      'creatify_boreal',
      'seedance_2_mini',
      'seedance_2_fast',
      'seedance_2',
      'kling_omni',
      'kling_v4',
      'kling_v4_t2v',
      'kling_v4_regular',
      'kling_v4_frames',
      'kling_v4_omni',
      'kling_v45_i2v',
      'kling_v45_t2v',
      'wan_v3',
      'happywan',
      'pixverse_v6',
      'pixverse_v7_fusion',
    ];
    const happyWanAspectRatio = session.picsartI2vModel === 'happywan'
      ? happyWanRatioMap[data] ?? ratio
      : undefined;
    const selectedRatio = session.picsartI2vModel === 'happywan' ? happyWanAspectRatio : ratio;
    if (!selectedRatio || session.mode !== 'picsart_i2v_wait_ratio' || !ratioModels.includes(session.picsartI2vModel ?? 'grok_imagine')) {
      return ctx.reply('⚠️ Pilihan rasio sudah tidak aktif. Mulai lagi dari /menu.');
    }
    const model = session.picsartI2vModel as picsart.PicsartI2vModelKey;
    const cfg = picsart.PICSART_I2V_MODELS[model];
    const displayLabel = session.picsartI2vDisplayLabel ?? cfg.label;
    setSession(userId, {
      mode: model === 'kling_v4_t2v' || model === 'kling_v45_t2v' || model === 'wan_v3' ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image',
      picsartI2vRatio: model === 'happywan'
        ? (happyWanAspectRatio === '9:16' || happyWanAspectRatio === '16:9' ? happyWanAspectRatio : undefined)
        : ratio,
      picsartI2vHappyWanAspectRatio: model === 'happywan' ? happyWanAspectRatio : undefined,
      picsartI2vImageUrl: undefined,
      picsartI2vFrameMessageIds: undefined,
      picsartI2vVideoFileId: undefined, picsartI2vVideoMode: 'feature',
      picsartI2vDraftId: `${userId}:${Date.now()}:${Math.random()}`, picsartI2vPendingImages: 0,
      picsartI2vImageUrls: supportsMultiplePicsartI2vImages(model) ? [] : undefined,
      picsartI2vPriceKey: model === 'wan_v3' ? 'picsart_wan_v3' : undefined,
    });
    return ctx.editMessageText(
      `🌀 *${displayLabel}*\n\n` +
      `Parameter: *${selectedRatio} · ${picsartI2vPublicSettings(model, cfg.settingsLabel, session.picsartI2vDuration)}*\n` +
      `Harga: *${formatRupiah(await userModelPrice(session.dbUserId!, model, getPicsartI2vPrice(model, session.picsartI2vDuration)))}* per video\n\n` +
      (model === 'kling_v4_frames'
        ? '*Langkah 1:* Kirim *gambar awal (start frame)*, lalu *gambar akhir (end frame)*. Keduanya wajib. Kirim satu per satu, bukan album.'
        : model === 'kling_v4_regular'
        ? '*Langkah 1:* Kirim *satu gambar awal (start frame)* untuk dianimasikan.'
        : model === 'kling_v4_t2v' || model === 'kling_v45_t2v'
        ? '*Langkah terakhir:* Kirim *prompt teks* (deskripsi adegan). Tidak perlu foto.'
        : model === 'kling_v4' || model === 'kling_v4_omni'
        ? '*Langkah 1:* Kirim hingga *8 gambar referensi* dan/atau *1 video MP4*. Batas video bot: *19MB*. Lalu tekan *Lanjut ke Prompt*. Video dapat menjadi referensi gerakan atau bahan edit.'
        : model === 'wan_v3'
        ? `*Langkah terakhir:* Kirim *prompt teks atau file .txt UTF-8* (maksimal ${ONEOVER_WAN3_PROMPT_LIMIT.toLocaleString('id-ID')} karakter) untuk video 30 detik. Wan 3.0 hanya mendukung text-to-video, tanpa foto/video referensi. Hasil 480p akan di-upscale ke 1080p.`
        : model === 'happywan'
        ? `*Langkah 1:* Kirim 1–${picsart.HAPPYWAN_MAX_IMAGES} gambar referensi, lalu tekan *Lanjut ke Prompt*. Kamu juga bisa lanjut tanpa gambar untuk T2V.`
        : supportsMultiplePicsartI2vImages(model)
        ? `*Langkah 1:* Kirim *1–${picsart.PICSART_I2V_MAX_IMAGES} foto acuan* untuk video kamu.`
        : '*Langkah 1:* Kirim *foto acuan* untuk video kamu.'),
      { parse_mode: 'Markdown', ...((model === 'kling_v4' || model === 'kling_v4_omni' || model === 'happywan') ? picsartI2vAddPhotoKeyboard(0, model) : {}) }
    );
  }

    if (data === 'picsart_i2v_add_photo') {
    const session = getSession(userId);
    const imageCount = session.picsartSeedanceImageFileIds?.length || session.picsartI2vImageUrls?.length || 0;
      if (
        session.mode !== 'picsart_i2v_wait_image'
        || !session.picsartI2vModel
        || !supportsMultiplePicsartI2vImages(session.picsartI2vModel)
        || (imageCount < 1 && session.picsartI2vModel !== 'happywan')
        || imageCount >= maxPicsartI2vImages(session.picsartI2vModel)
      ) {
      return ctx.answerCbQuery('Sesi sudah berubah, ulangi dari /menu.').catch(() => {});
    }
      const model = session.picsartI2vModel;
      const label = session.picsartI2vDisplayLabel ?? picsart.PICSART_I2V_MODELS[model].label;
    return ctx.editMessageText(
      model === 'kling_v3'
        ? `🎞️ *${label}*\n\nKirim *foto frame akhir* untuk tujuan transisi video.`
        : `🌀 *${label}*\n\n📸 Kirim *foto acuan ke-${imageCount + 1}* (maksimal ${maxPicsartI2vImages(model)} foto).`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'picsart_kling4_video_feature' || data === 'picsart_kling4_video_base') {
    const draft = getSession(userId);
    if (draft.mode !== 'picsart_i2v_wait_image'
      || !['kling_v4', 'kling_v4_omni'].includes(draft.picsartI2vModel ?? '')) return;
    const videoMode = data.endsWith('_base') ? 'base' : 'feature';
    setSession(userId, { picsartI2vVideoMode: videoMode });
    return ctx.reply(videoMode === 'base' ? 'Mode video: bahan edit (base).' : 'Mode video: referensi gerakan (feature).');
  }

  if (data === 'seedance_reference_audio') {
    if (!supportsSeedance2Audio(getSession(userId))) return ctx.reply('Pilihan audio sudah tidak aktif. Mulai lagi dari /menu.');
    return ctx.reply(SEEDANCE2_AUDIO_HELP);
  }
  if (data === 'seedance25_add_audio') {
    const draft = getSession(userId);
    if (draft.mode !== 'oneover_wait_image' || draft.seedance25Settings?.mode !== 'reference') return ctx.reply('Mulai lagi dari /menu untuk menambahkan referensi.');
    if (draft.seedance25Settings.provider === 'oneover') {
      return ctx.reply(
        `Seedance 2.5 menerima hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} foto referensi. Audio hanya tersedia sebagai audio hasil, bukan audio referensi.`,
      );
    }
    return ctx.reply(draft.seedance25Settings.provider === 'venice'
      ? 'Kirim MP3/M4A/WAV/OGG atau voice note. Maksimal 10 audio, 2–30 detik per file, total 30 detik dan 15MB per file. Harus disertai gambar/video, bukan audio saja. Tunggu semua diterima lalu tekan selesai upload.'
      : 'Kirim file audio MP3/M4A/WAV/OGG atau voice note. Maksimal 10 audio, total 30 detik dan 19MB per file. Boleh audio saja atau dicampur gambar/video. Tunggu semua diterima lalu tekan selesai upload.', seedance25InputKeyboard());
  }
  if (data === 'picsart_i2v_photos_done') {
    const session = getSession(userId);
    if (session.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima.');
    if (session.picsartI2vPendingImages) return ctx.reply('Tunggu semua gambar selesai diterima.');
    const imageCount = session.picsartI2vModel && isSeedance2I2vModel(session.picsartI2vModel)
      ? (session.picsartSeedanceImageFileIds?.length ?? 0)
      : (session.picsartI2vImageUrls?.length ?? 0);
      if (
        !['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(session.mode)
        || !session.picsartI2vModel
        || !supportsMultiplePicsartI2vImages(session.picsartI2vModel)
        || (imageCount < 1
          && session.picsartI2vModel !== 'happywan'
          && !(['kling_v4', 'kling_v4_omni'].includes(session.picsartI2vModel) && session.picsartI2vVideoFileId))
      ) {
      return ctx.reply('Kirim minimal 1 foto atau video referensi yang didukung pada sesi yang aktif.');
    }
      const model = session.picsartI2vModel;
      const label = session.picsartI2vDisplayLabel ?? picsart.PICSART_I2V_MODELS[model].label;
    setSession(userId, { mode: 'picsart_i2v_wait_prompt' });
    const promptMessage = `🌀 *${label}*\n\n${imageCount > 0
      ? `✅ ${imageCount} foto acuan diterima.\n`
      : model === 'happywan' ? '✅ Mode text-to-video tanpa gambar dipilih.\n' : ''}` +
      (isSeedance2I2vModel(model) ? `${seedanceImageLabels(imageCount)}\n${SEEDANCE_IMAGE_LABEL_HELP}\n` : '') +
      `\n*Langkah terakhir:* Kirim *prompt teks${model === 'happywan' ? ' atau file .txt UTF-8' : ''}* untuk video kamu (deskripsi adegan).`;
    return ctx.editMessageText(promptMessage, { parse_mode: 'Markdown' })
      .catch(() => ctx.reply(promptMessage, { parse_mode: 'Markdown' }));
  }

  if (data.startsWith('mode_pi2v_')) {
    if (!await requireLogin(ctx)) return;
    const model = data.slice('mode_pi2v_'.length);
    if (!isPicsartI2vModelKey(model)) {
      setSession(userId, { generationDraft: false, generationDraftKind: undefined });
      return ctx.answerCbQuery('Model tidak dikenali. Buka menu lagi.').catch(() => {});
    }
    const cfg = picsart.PICSART_I2V_MODELS[model];
    if (
      model === 'ltx_pro'
      || model === 'ltx_fast'
      || model === 'creatify_boreal'
      || model === 'seedance_2_mini'
      || model === 'seedance_2_fast'
      || model === 'seedance_2'
      || model === 'kling_omni'
      || model === 'kling_v4'
      || model === 'kling_v4_t2v'
      || model === 'kling_v4_regular'
      || model === 'kling_v4_frames'
      || model === 'kling_v4_omni'
      || model === 'kling_v45_i2v'
      || model === 'kling_v45_t2v'
      || model === 'wan_v3'
      || model === 'happywan'
      || model === 'pixverse_v6'
      || model === 'pixverse_v7_fusion'
    ) {
      if (model === 'pixverse_v7_fusion' && !picsart.isPixverseV7FusionReady()) {
        return ctx.answerCbQuery('PixVerse V7 Fusion belum aktif. API key Picsart belum dikonfigurasi.', { show_alert: true });
      }
      if (model === 'wan_v3') {
        try {
          if (!newtakeVideoReady || !newtakeVideoStore || !newtakeVideoWorker
            || !await newtakeAccountPool.hasPower(newtakeModel('wan3').maxPower)) {
            return ctx.answerCbQuery('Wan 3.0 sementara tidak tersedia. Saldo belum dipotong.', { show_alert: true });
          }
        } catch {
          return ctx.answerCbQuery('Wan 3.0 sementara tidak tersedia. Saldo belum dipotong.', { show_alert: true });
        }
      }
      setSession(userId, {
        mode: model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_regular' || model === 'kling_v4_frames' ? 'picsart_i2v_wait_duration' : 'picsart_i2v_wait_ratio',
        picsartI2vModel: model,
        seedanceAudioDraft: undefined,
        picsartSeedanceImageFileIds: [],
        picsartI2vDuration: undefined,
        picsartI2vRatio: undefined,
        picsartI2vHappyWanAspectRatio: undefined,
        picsartI2vDisplayLabel: model === 'wan_v3' ? 'Wan 3.0' : undefined,
        picsartI2vImageUrl: undefined,
        picsartI2vImageUrls: undefined,
        picsartI2vPriceKey: undefined,
        picsartI2vVideoFileId: undefined,
      });
      return ctx.editMessageText(
        `🌀 *${model === 'wan_v3' ? 'Wan 3.0' : cfg.label}*\n\n` +
        `${picsartI2vPublicSettings(model, cfg.settingsLabel)}\n\n` +
        (isSeedance2I2vModel(model) ? `${SEEDANCE2_AUDIO_HELP}\n${SEEDANCE_IMAGE_LABEL_HELP}\n\n` : '') +
        (model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_regular' || model === 'kling_v4_frames'
          ? '*Langkah 1:* Pilih durasi video:'
          : model === 'happywan'
            ? '*Langkah 1:* Rasio opsional — pilih otomatis atau rasio tetap:'
            : '*Langkah 1:* Pilih rasio video:'),
        { parse_mode: 'Markdown', ...(model === 'kling_v4' || model === 'kling_v4_t2v' || model === 'kling_v4_regular' || model === 'kling_v4_frames'
          ? Markup.inlineKeyboard([
            picsart.kling4DurationsForModel(model).map(duration => Markup.button.callback(`${duration} detik · ${formatRupiah(getPicsartI2vPrice(model, duration))}`, `picsart_duration_${duration}`)),
            [Markup.button.callback('« Kembali', 'back_main')],
          ])
          : picsartI2vRatioKeyboard(model)) }
      );
    }
    setSession(userId, {
      mode: 'picsart_i2v_wait_image',
      picsartI2vModel: model,
      picsartI2vRatio: undefined,
      seedanceAudioDraft: undefined,
      picsartI2vDisplayLabel: undefined,
      picsartI2vImageUrl: undefined,
      picsartI2vImageUrls: undefined,
      picsartI2vPriceKey: undefined,
    });
    return ctx.editMessageText(
      `🧩 *${cfg.label}*\n\n` +
      `Parameter: *${cfg.settingsLabel}*\n` +
      `Harga: *${formatRupiah(await userModelPrice(getSession(userId).dbUserId!, model, getPicsartI2vPrice(model)))}* per video\n\n` +
      (model === 'kling_v3'
        ? '*Langkah 1:* Kirim *foto frame awal*. Setelah itu kamu bisa menambahkan *frame akhir* atau langsung lanjut ke prompt.'
        : '*Langkah 1:* Kirim *foto acuan* untuk video kamu.'),
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_kling') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, { mode: 'kling_wait_image', characterUrl: undefined, klingCharacterFileId: undefined, klingVideoFileId: undefined });
    return ctx.editMessageText(
      `🕹️ *Kling MC3.0 PRO*\n\n` +
      '*Langkah 1:* Kirim *foto karakter* yang ingin dianimasikan.\n\n' +
      '⚠️ *Syarat foto:*\n' +
      '• Tampilkan seluruh tubuh dari depan\n' +
      '• Bukan close-up wajah\n' +
      '• Resolusi min. 300px, maks 10MB\n' +
      '• Format: JPG, PNG, WEBP\n\n' +
      `ℹ️ Nanti di langkah 2, video referensi gerakan *maksimal ${KLING_MAX_REF_SECONDS} detik*.`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'menu_banana21') {
    return ctx.editMessageText(
      `🍌 *Nano Banana 2.1*\nHarga: *${formatRupiah(MODEL_PRICES.banana21)}* per gambar.\n\nPilih mode:`,
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [Markup.button.callback('✍️ Text to Image', 'mode_har_banana21_t2i')],
        [Markup.button.callback('🖼️ Image to Image', 'mode_har_banana21_i2i')],
        [Markup.button.callback('⬅️ Kembali', 'back_main')],
      ]) }
    );
  }
  if (data.startsWith('mode_har_') && Object.hasOwn(HAR_MODELS, data.slice(9))) {
    if (!await requireLogin(ctx)) return;
    const model = data.slice(9) as HarModelKey;
    const cfg = HAR_MODELS[model];
    setSession(userId, { mode: model === 'xclip_motion' ? 'har_wait_image' : 'har_wait_ratio', harModel: model, harRatio: undefined, harImageFileId: undefined, harVideoFileId: undefined, harVideoMime: undefined, harVideoDuration: undefined });
    if (model === 'xclip_motion') {
      return ctx.editMessageText(
        `🕺 *${cfg.label}*\nHarga: *${formatRupiah(MODEL_PRICES.xclip_motion)}* per video.\n` +
        'Hasil: *1080p setelah upscale*. Durasi mengikuti video referensi (dibulatkan ke detik terdekat).\n\n' +
        '*Langkah 1:* Kirim foto karakter JPG/PNG, maksimal 10MB, min. 300px. Tampilkan seluruh tubuh dari depan.\n\n' +
        'Video referensi di langkah berikutnya: *3–15 detik*, maksimal *15MB*.',
        { parse_mode: 'Markdown', ...Markup.inlineKeyboard([[Markup.button.callback('⬅️ Batal', 'back_main')]]) }
      );
    }
    return ctx.editMessageText(
      `*${cfg.label}*\nHarga: *${formatRupiah(await userModelPrice(getSession(userId).dbUserId!, model, MODEL_PRICES[cfg.priceKey]))}* per ${cfg.video ? 'video' : 'gambar'}.\n` +
      `${cfg.video ? 'Output: 15 detik · 1080p.' : 'Output: 1 gambar.'}\n\nPilih rasio:`,
      { parse_mode: 'Markdown', ...Markup.inlineKeyboard([
        [Markup.button.callback('📱 9:16', 'har_ratio_916'), Markup.button.callback('🖥️ 16:9', 'har_ratio_169')],
        ...(!cfg.video ? [[Markup.button.callback('⬜ 1:1', 'har_ratio_11')]] : []),
        [Markup.button.callback('⬅️ Batal', 'back_main')],
      ]) }
    );
  }
  if (data.startsWith('har_ratio_')) {
    const draft = getSession(userId);
    const ratio = ({ '916': '9:16', '169': '16:9', '11': '1:1' } as const)[data.slice(10) as '916' | '169' | '11'];
    if (draft.mode !== 'har_wait_ratio' || !draft.harModel || !ratio) return ctx.answerCbQuery('Mulai ulang dari /menu.').catch(() => {});
    const cfg = HAR_MODELS[draft.harModel];
    if (draft.harModel === 'xclip_motion') return ctx.answerCbQuery('Mulai ulang Xclip Motion dari /menu.').catch(() => {});
    if (cfg.video && ratio === '1:1') return ctx.answerCbQuery('Pilih 9:16 atau 16:9.').catch(() => {});
    setSession(userId, { harRatio: ratio, mode: cfg.needsImage ? 'har_wait_image' : 'har_wait_prompt' });
    return ctx.editMessageText(cfg.needsImage
      ? `🖼️ ${cfg.label} (${ratio})\n\nKirim satu foto acuan JPG/PNG, maksimal 10MB.`
      : `✍️ ${cfg.label} (${ratio})\n\nKirim prompt untuk gambar yang ingin dibuat.`);
  }

  if (data === 'mode_klingv3std') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, {
      mode: 'klingv3std_wait_image', klingV3StdImageFileId: undefined,
      klingV3StdVideoFileId: undefined, klingV3StdVideoDuration: undefined,
    });
    return ctx.editMessageText(
      `🎭 *${ALRIZ_KLING_P5.label}*\n\nHarga: *${formatRupiah(MODEL_PRICES.kling_v3_standard)}* per video\n\n` +
      'Hasil native model, kelas *1K/1080p*, langsung dikirim tanpa upscale tambahan.\n\n' +
      '*Langkah 1:* Kirim *foto karakter* JPG/PNG, maksimal 10MB, min. 300px.\n' +
      'Tampilkan seluruh tubuh dari depan.\n\nVideo referensi: *3–30 detik*, maksimal *15MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_klingp4') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, {
      mode: 'klingp4_wait_image',
      klingP4ImageFileId: undefined,
      klingP4VideoFileId: undefined,
      klingP4VideoDuration: undefined,
    });
    return ctx.editMessageText(
      `🎭 *${KLING_P4.label}*\n\nHarga: *${formatRupiah(MODEL_PRICES.kling_p4)}* per video\n\n` +
      'Resolusi mengikuti hasil asli model.\n\n' +
      '*Langkah 1:* Kirim *foto karakter* (JPG/PNG, maksimal 10MB, min. 300px).\n' +
      'Tampilkan seluruh tubuh dari depan, bukan close-up wajah.\n\n' +
      `Video referensi di langkah berikutnya: *${KLING_P4.minSeconds}–${KLING_P4.maxSeconds} detik*, maksimal *15MB*.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Kling MC V3 PRO P2 wizard ──
  if (data === 'mode_klingp2') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, {
      mode: 'klingp2_wait_image',
      characterUrlP2: undefined,
      klingP2ImageFileId: undefined,
      klingP2VideoFileId: undefined,
      klingP2VideoDuration: undefined,
    });
    return ctx.editMessageText(
      `🎭 *Kling MC V3 PRO P2*\n\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.kling_p2)}* per video\n\n` +
      'Resolusi mengikuti hasil asli model.\n\n' +
      '*Langkah 1:* Kirim *foto karakter* yang ingin dianimasikan.\n\n' +
      '⚠️ *Syarat foto:*\n' +
      '• Tampilkan seluruh tubuh dari depan\n' +
      '• Bukan close-up wajah\n' +
      '• Resolusi min. 300px, maks 10MB\n' +
      '• Format: JPG, PNG\n\n' +
      'ℹ️ Video referensi gerakan: *3–30 detik*, maksimal *15MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  // ── Kling MC V3.0 PRO P3 wizard ──
  if (data === 'mode_klingp3') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, { mode: 'klingp3_wait_image', characterUrlP3: undefined, klingP3ImageFileId: undefined, klingP3VideoFileId: undefined, klingP3VideoDuration: undefined, klingP3Standard: false });
    return ctx.editMessageText(
      `🎭 *Kling MC V3.0 PRO P3*\n\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.kling_p3)}* per video\n\n` +
      'Resolusi mengikuti hasil asli model.\n\n' +
      '*Langkah 1:* Kirim *foto karakter* yang ingin dianimasikan.\n\n' +
      '⚠️ *Syarat foto:*\n' +
      '• Tampilkan seluruh tubuh dari depan\n' +
      '• Bukan close-up wajah\n' +
      '• Resolusi min. 300px, maks 10MB\n' +
      '• Format: JPG, PNG\n\n' +
      'ℹ️ Video referensi gerakan: *3–30 detik*, maksimal *15MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_klingmcstd') {
    if (!await requireLogin(ctx)) return;
    setSession(userId, {
      mode: 'klingp3_wait_image',
      characterUrlP3: undefined,
      klingP3ImageFileId: undefined,
      klingP3VideoFileId: undefined,
      klingP3VideoDuration: undefined,
      klingP3Standard: true,
    });
    return ctx.editMessageText(
      `🎭 *Kling MC V3 STD*\n\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.kling_mc_std)}* per video\n\n` +
      'Resolusi mengikuti hasil asli model.\n\n' +
      '*Langkah 1:* Kirim *foto karakter* yang ingin dianimasikan.\n\n' +
      '⚠️ *Syarat foto:*\n' +
      '• Tampilkan seluruh tubuh dari depan\n' +
      '• Bukan close-up wajah\n' +
      '• Resolusi min. 300px, maks 10MB\n' +
      '• Format: JPG, PNG\n\n' +
      'ℹ️ Video referensi gerakan: *3–30 detik*, maksimal *15MB*.',
      { parse_mode: 'Markdown' }
    );
  }

  // ── Runway Gen-4.5 wizard (image-to-video only) ──
  if (data === 'mode_rw') {
    setSession(userId, {
      mode: 'idle',
      rwDuration: undefined,
      rwRatio: undefined,
      rwImageUrl: undefined,
    });
    return ctx.editMessageText(
      '🚀 *Runway Gen-4.5*\n\nVideo dibuat dari *foto + prompt*.\n\n*Langkah 1:* Pilih durasi video:',
      { parse_mode: 'Markdown', ...rwDurationKeyboard() }
    );
  }

  if (data.startsWith('rw_dur_')) {
    const dur = parseInt(data.replace('rw_dur_', ''), 10);
    setSession(userId, { rwDuration: dur });
    return ctx.editMessageText(
      `🚀 *Runway Gen-4.5*\n\nDurasi: *${dur} detik*\n\n*Langkah 2:* Pilih rasio layar:`,
      { parse_mode: 'Markdown', ...rwRatioKeyboard() }
    );
  }

  if (data.startsWith('rw_ratio_')) {
    const entry = RW_RATIO_MAP[data.replace('rw_ratio_', '')] ?? RW_RATIO_MAP['916'];
    setSession(userId, { rwRatio: entry.api, mode: 'rw_wait_image' });
    return ctx.editMessageText(
      `🚀 *Runway Gen-4.5*\n\nRasio: *${entry.label}*\n\n` +
      '*Langkah 3:* Kirim *foto acuan* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  // ── Sora 2 wizard (text-to-video or image-to-video) ──
  if (data === 'mode_sora') {
    setSession(userId, {
      mode: 'idle',
      soraInputMode: undefined,
      soraDuration: undefined,
      soraRatio: undefined,
      soraImageUrl: undefined,
    });
    return ctx.editMessageText(
      '🎥 *Sora 2 (OpenAI)*\n\nPilih cara membuat video:',
      { parse_mode: 'Markdown', ...soraInputKeyboard() }
    );
  }

  if (data === 'so_in_i2v' || data === 'so_in_t2v') {
    setSession(userId, { soraInputMode: data === 'so_in_i2v' ? 'i2v' : 't2v' });
    return ctx.editMessageText(
      '🎥 *Sora 2*\n\n*Langkah 1:* Pilih durasi video:',
      { parse_mode: 'Markdown', ...soraDurationKeyboard() }
    );
  }

  if (data.startsWith('so_dur_')) {
    const dur = parseInt(data.replace('so_dur_', ''), 10);
    setSession(userId, { soraDuration: dur });
    return ctx.editMessageText(
      `🎥 *Sora 2*\n\nDurasi: *${dur} detik*\n\n*Langkah 2:* Pilih rasio layar:`,
      { parse_mode: 'Markdown', ...soraRatioKeyboard() }
    );
  }

  if (data.startsWith('so_ratio_')) {
    const ratio = SD_RATIO_MAP[data.replace('so_ratio_', '')] ?? '9:16';
    const session = getSession(userId);
    if (session.soraInputMode === 'i2v') {
      setSession(userId, { soraRatio: ratio, mode: 'sora_wait_image' });
      return ctx.editMessageText(
        `🎥 *Sora 2*\n\nRasio: *${ratio}*\n\n*Langkah 3:* Kirim *foto acuan* untuk video kamu.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { soraRatio: ratio, mode: 'sora_wait_prompt' });
    return ctx.editMessageText(
      `🎥 *Sora 2*\n\nRasio: *${ratio}*\n\n*Langkah 3:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Veo 3.1 Fast wizard (SnapGen, text-to-video or image-to-video) ──
  if (data === 'mode_veofast') {
    setSession(userId, {
      mode: 'idle',
      veofastInputMode: undefined,
      veofastImageUrl: undefined,
      veofastRatio: undefined,
    });
    return ctx.editMessageText(
      '⚡ *Veo 3.1 Fast (Full HD)*\n\nVideo 8 detik · 1080p.\n\nPilih rasio video:',
      { parse_mode: 'Markdown', ...veofastRatioKeyboard() }
    );
  }

  if (data === 'vf_ratio_169' || data === 'vf_ratio_916') {
    const ratio = data === 'vf_ratio_169' ? '16:9' : '9:16';
    setSession(userId, { veofastRatio: ratio });
    return ctx.editMessageText(
      `⚡ *Veo 3.1 Fast (Full HD)*\n\nVideo 8 detik · ${ratio} · 1080p.\n\nPilih cara membuat video:`,
      { parse_mode: 'Markdown', ...veofastInputKeyboard() }
    );
  }

  if (data === 'vf_in_i2v' || data === 'vf_in_t2v') {
    const inputMode = data === 'vf_in_i2v' ? 'i2v' : 't2v';
    const ratio = getSession(userId).veofastRatio ?? '16:9';
    if (inputMode === 'i2v') {
      setSession(userId, { veofastInputMode: 'i2v', mode: 'veofast_wait_image' });
      return ctx.editMessageText(
        `⚡ *Veo 3.1 Fast (Full HD)*\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *foto acuan* untuk video kamu.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { veofastInputMode: 't2v', mode: 'veofast_wait_prompt' });
    return ctx.editMessageText(
      `⚡ *Veo 3.1 Fast (Full HD)*\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Veo 3.1 Lite wizard (SnapGen, text-to-video or image-to-video) ──
  if (data === 'mode_veolite') {
    setSession(userId, {
      mode: 'idle',
      veoliteInputMode: undefined,
      veoliteImageUrl: undefined,
      veoliteRatio: undefined,
    });
    return ctx.editMessageText(
      '🎞️ *Veo 3.1 Lite (Full HD)*\n\nVideo 8 detik · 1080p · 🔊 dengan audio tersinkron.\n\nPilih rasio video:',
      { parse_mode: 'Markdown', ...veoliteRatioKeyboard() }
    );
  }

  if (data === 'vl_ratio_169' || data === 'vl_ratio_916') {
    const ratio = data === 'vl_ratio_169' ? '16:9' : '9:16';
    setSession(userId, { veoliteRatio: ratio });
    return ctx.editMessageText(
      `🎞️ *Veo 3.1 Lite (Full HD)*\n\nVideo 8 detik · ${ratio} · 1080p · 🔊 dengan audio tersinkron.\n\nPilih cara membuat video:`,
      { parse_mode: 'Markdown', ...veoliteInputKeyboard() }
    );
  }

  if (data === 'vl_in_i2v' || data === 'vl_in_t2v') {
    const inputMode = data === 'vl_in_i2v' ? 'i2v' : 't2v';
    const ratio = getSession(userId).veoliteRatio ?? '16:9';
    if (inputMode === 'i2v') {
      setSession(userId, { veoliteInputMode: 'i2v', mode: 'veolite_wait_image' });
      return ctx.editMessageText(
        `🎞️ *Veo 3.1 Lite (Full HD)*\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *foto acuan* untuk video kamu.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { veoliteInputMode: 't2v', mode: 'veolite_wait_prompt' });
    return ctx.editMessageText(
      `🎞️ *Veo 3.1 Lite (Full HD)*\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Veo 3.1 Lite 720p wizard (native Picsart output) ──
  if (data === 'mode_veo31') {
    setSession(userId, {
      mode: 'idle',
      veo31InputMode: undefined,
      veo31ImageUrl: undefined,
      veo31Ratio: undefined,
    });
    return ctx.editMessageText(
      `🎞️ *Veo 3.1 Lite 720p*\n\nDurasi: *8 detik*\nHarga: *${formatRupiah(MODEL_PRICES.picsart_veo31_4k)}* per video\n\nPilih rasio video:`,
      { parse_mode: 'Markdown', ...veo31RatioKeyboard() }
    );
  }

  if (data === 'v31_ratio_169' || data === 'v31_ratio_916') {
    const ratio: picsart.Veo31LiteAspectRatio = data === 'v31_ratio_169' ? '16:9' : '9:16';
    setSession(userId, { veo31Ratio: ratio });
    return ctx.editMessageText(
      `🎞️ *Veo 3.1 Lite 720p*\n\nDurasi: *8 detik* · Rasio: *${ratio}* · Output: *720p native*\n\nPilih cara membuat video:`,
      { parse_mode: 'Markdown', ...veo31InputKeyboard() }
    );
  }

  if (data === 'v31_in_i2v' || data === 'v31_in_t2v') {
    const inputMode = data === 'v31_in_i2v' ? 'i2v' : 't2v';
    const ratio = getSession(userId).veo31Ratio ?? '16:9';
    if (inputMode === 'i2v') {
      setSession(userId, { veo31InputMode: 'i2v', mode: 'veo31_wait_image' });
      return ctx.editMessageText(
        `🎞️ *Veo 3.1 Lite 720p*\n\nRasio: *${ratio}*\n\n*Langkah 1:* Kirim *foto acuan* untuk video kamu.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { veo31InputMode: 't2v', mode: 'veo31_wait_prompt' });
    return ctx.editMessageText(
      `🎞️ *Veo 3.1 Lite 720p*\n\nRasio: *${ratio}*\n\n*Langkah 1:* Kirim *prompt teks* untuk video kamu.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── MiniMax H3 Max wizard ──
  if (data === 'mode_minimax_h3') {
    setSession(userId, {
      mode: 'idle',
      generationDraft: true,
      generationDraftKind: 'minimax_h3',
      minimaxH3InputMode: undefined,
      minimaxH3Ratio: undefined,
      minimaxH3Resolution: undefined,
      minimaxH3StartFrameUrl: undefined,
      minimaxH3EndFrameUrl: undefined,
      minimaxH3ReferenceVideoUrl: undefined,
    });
    return ctx.editMessageText(
      `🎬 *MiniMax H3*\n\nDurasi: *15 detik*\nHarga: *${formatRupiah(await userModelPrice(getSession(userId).dbUserId!, 'minimax_h3', MODEL_PRICES.picsart_minimax_h3))}*\n\nPilih mode:`,
      { parse_mode: 'Markdown', ...minimaxH3InputKeyboard() }
    );
  }

  if (data === 'mh3_mode_i2v' || data === 'mh3_mode_start_end' || data === 'mh3_mode_reference_video') {
    const inputMode =
      data === 'mh3_mode_start_end'
        ? 'start_end'
        : data === 'mh3_mode_reference_video'
          ? 'reference_video'
          : 'i2v';
    const modeLabel =
      inputMode === 'start_end'
        ? 'Start + End Frame'
        : inputMode === 'reference_video'
          ? 'Gambar + Video Referensi'
          : 'Image to Video';
    setSession(userId, {
      minimaxH3InputMode: inputMode,
      minimaxH3StartFrameUrl: undefined,
      minimaxH3EndFrameUrl: undefined,
      minimaxH3ReferenceVideoUrl: undefined,
    });
    return ctx.editMessageText(
      `🎬 *MiniMax H3*\n\nMode: *${modeLabel}*\n\nPilih rasio:`,
      { parse_mode: 'Markdown', ...minimaxH3RatioKeyboard() }
    );
  }

  if (data === 'mh3_ratio_916' || data === 'mh3_ratio_169') {
    const ratio: picsart.MinimaxH3AspectRatio = data === 'mh3_ratio_169' ? '16:9' : '9:16';
    setSession(userId, {
      minimaxH3Ratio: ratio,
      minimaxH3Resolution: '1K',
      mode: 'minimax_h3_wait_start_frame',
    });
    return ctx.editMessageText(
      `🎬 *MiniMax H3*\n\nRasio: *${ratio}* · Hasil: *hingga 1K*\n\n` +
      '*Langkah berikutnya:* Kirim *foto frame awal*.',
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mh3_res_1k') {
    const resolution: picsart.MinimaxH3OutputResolution = '1K';
    const session = getSession(userId);
    const modeLabel =
      session.minimaxH3InputMode === 'start_end'
        ? 'Start + End Frame'
        : session.minimaxH3InputMode === 'reference_video'
          ? 'Gambar + Video Referensi'
          : 'Image to Video';
    setSession(userId, {
      minimaxH3Resolution: resolution,
      mode: 'minimax_h3_wait_start_frame',
    });
    return ctx.editMessageText(
      `🎬 *MiniMax H3*\n\n` +
      `Mode: *${modeLabel}*\n` +
      `Rasio: *${session.minimaxH3Ratio ?? '9:16'}* · Hasil: *hingga 1K*\n\n` +
      '*Langkah berikutnya:* Kirim *foto frame awal*.',
      { parse_mode: 'Markdown' }
    );
  }

  // ── Gemini Omni wizard (text-to-video or image-to-video) ──
  if (data === 'mode_gomni') {
    setSession(userId, {
      mode: 'idle',
      gomniModel: 'legacy',
      gomniInputMode: undefined,
      gomniDuration: undefined,
      gomniRatio: undefined,
      gomniResolution: undefined,
      gomniImageUrl: undefined,
      gomniVideoUrl: undefined,
    });
    return ctx.editMessageText(
      '✨ *Gemini Omni (Google)*\n\nPilih cara membuat video:',
      { parse_mode: 'Markdown', ...gomniInputKeyboard() }
    );
  }

  if (data === 'mode_gomni12') {
    setSession(userId, {
      mode: 'idle',
      gomniModel: '1.2',
      gomniInputMode: undefined,
      gomniDuration: picsart.GEMINI_OMNI_12_DURATION_SECONDS,
      gomniRatio: undefined,
      gomniResolution: '1080p',
      gomniImageUrl: undefined,
      gomniImageUrls: [],
      gomniVideoUrl: undefined,
    });
    return ctx.editMessageText(
      `✨ *Gemini Omni 1.2*\n\nDurasi: *10 detik* · Output: *360p native*\n` +
      `Harga: *${formatRupiah(MODEL_PRICES.gemini_omni_12)}* per video\n\nPilih cara membuat video:`,
      { parse_mode: 'Markdown', ...gomniInputKeyboard(true) }
    );
  }

  if (data === 'go12_res_1080' || data === 'go12_res_4k') {
    const resolution: picsart.PicsartExportResolution = data === 'go12_res_4k' ? '4K' : '1080p';
    const price = MODEL_PRICES.gemini_omni_12;
    setSession(userId, { gomniModel: '1.2', gomniResolution: resolution });
    return ctx.editMessageText(
      `✨ *Gemini Omni 1.2*\n\nOutput: *360p native · 10 detik*\nHarga: *${formatRupiah(price)}* per video\n\nPilih cara membuat video:`,
      { parse_mode: 'Markdown', ...gomniInputKeyboard(true) }
    );
  }

  if (data === 'go_in_i2v' || data === 'go_in_t2v' || data === 'go_in_v2v') {
    const inputMode = data === 'go_in_i2v' ? 'i2v' : data === 'go_in_v2v' ? 'v2v' : 't2v';
    const is12 = getSession(userId).gomniModel === '1.2';
    setSession(userId, {
      gomniInputMode: inputMode,
      gomniDuration: is12 ? picsart.GEMINI_OMNI_12_DURATION_SECONDS : undefined,
      gomniImageUrl: undefined,
      gomniImageUrls: is12 ? [] : undefined,
      gomniVideoUrl: undefined,
    });
    if (is12) {
      return ctx.editMessageText(
        `✨ *Gemini Omni 1.2*\n\nDurasi: *10 detik* · Output: *360p native*\n\n*Langkah 1:* Pilih rasio layar:`,
        { parse_mode: 'Markdown', ...gomniRatioKeyboard() }
      );
    }
    return ctx.editMessageText(
      '✨ *Gemini Omni*\n\n*Langkah 1:* Pilih durasi video:',
      { parse_mode: 'Markdown', ...gomniDurationKeyboard() }
    );
  }

  if (data.startsWith('go_dur_')) {
    const dur = parseInt(data.replace('go_dur_', ''), 10);
    setSession(userId, { gomniDuration: dur });
    return ctx.editMessageText(
      `✨ *Gemini Omni*\n\nDurasi: *${dur} detik*\n\n*Langkah 2:* Pilih rasio layar:`,
      { parse_mode: 'Markdown', ...gomniRatioKeyboard() }
    );
  }

  if (data.startsWith('go_ratio_')) {
    const ratio = SD_RATIO_MAP[data.replace('go_ratio_', '')] ?? '9:16';
    const session = getSession(userId);
    if (session.gomniInputMode === 'i2v' || session.gomniInputMode === 'v2v') {
      setSession(userId, {
        gomniRatio: ratio,
        mode: 'gomni_wait_image',
        gomniImageUrl: undefined,
        gomniImageUrls: session.gomniModel === '1.2' ? [] : undefined,
      });
      return ctx.editMessageText(
        session.gomniModel === '1.2'
          ? `✨ *Gemini Omni 1.2*\n\nRasio: *${ratio}* · 360p native · 10 detik\n\n*Langkah 2:* Kirim *1–${picsart.GEMINI_OMNI_12_MAX_IMAGES} foto acuan* untuk video kamu.`
          : `✨ *Gemini Omni*\n\nRasio: *${ratio}*\n\n*Langkah 3:* Kirim *foto acuan* untuk video kamu.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { gomniRatio: ratio, mode: 'gomni_wait_prompt' });
    return ctx.editMessageText(
      session.gomniModel === '1.2'
        ? `✨ *Gemini Omni 1.2*\n\nRasio: *${ratio}* · 360p native · 10 detik\n\n*Langkah 2:* Kirim *prompt teks* untuk video kamu.`
        : `✨ *Gemini Omni*\n\nRasio: *${ratio}*\n\n*Langkah 3:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'go_add_photo') {
    const session = getSession(userId);
    const count = session.gomniImageUrls?.length ?? 0;
    if (session.gomniModel !== '1.2' || session.mode !== 'gomni_wait_image' || count < 1 || count >= picsart.GEMINI_OMNI_12_MAX_IMAGES) {
      return ctx.answerCbQuery('Sesi sudah berubah, ulangi dari /menu.').catch(() => {});
    }
    return ctx.editMessageText(
      `✨ *Gemini Omni 1.2*\n\n📸 Kirim *foto acuan ke-${count + 1}* (maksimal ${picsart.GEMINI_OMNI_12_MAX_IMAGES} foto).`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'go_photos_done') {
    const session = getSession(userId);
    const count = session.gomniImageUrls?.length ?? 0;
    if (session.gomniModel !== '1.2' || session.mode !== 'gomni_wait_image' || count < 1) {
      return ctx.answerCbQuery('Kirim minimal 1 foto dulu ya.').catch(() => {});
    }
    if (session.gomniInputMode === 'v2v') {
      setSession(userId, { mode: 'gomni_wait_video' });
      return ctx.editMessageText(
        `✨ *Gemini Omni 1.2*\n\n✅ ${count} foto acuan diterima.\n\n*Langkah berikutnya:* Kirim *video referensi*.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { mode: 'gomni_wait_prompt' });
    return ctx.editMessageText(
      `✨ *Gemini Omni 1.2*\n\n✅ ${count} foto acuan diterima.\n\n*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Chat AI wizard (model picker) ──
  if (data === 'mode_chat') {
    const hasKey = (await getAutoappPoolStats()).available > 0;
    if (!hasKey) {
      return ctx.editMessageText('❌ Fitur Chat AI belum dikonfigurasi. Hubungi admin.').catch(() => {});
    }
    setSession(userId, { mode: 'idle', chatModel: undefined, chatHistory: undefined });
    return ctx.editMessageText(
      `💬 *Chat AI*\n\nHarga: *${formatRupiah(MODEL_PRICES.chat)} per pesan*\nBot ingat konteks percakapan selama sesi berlangsung.\n\nPilih model:`,
      { parse_mode: 'Markdown', ...chatModelKeyboard() }
    );
  }

  if (data.startsWith('cm_')) {
    const idx = parseInt(data.replace('cm_', ''), 10);
    const model = CHAT_MODELS[idx];
    if (!model) return ctx.answerCbQuery('Model tidak valid.').catch(() => {});
    setSession(userId, { chatModel: model.id, chatHistory: [], mode: 'chat_session' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `💬 *Chat AI — ${model.label}*\n\nSesi dimulai! Ketik pesanmu dan bot akan membalas.\nSaldo dipotong *${formatRupiah(MODEL_PRICES.chat)}* per pesan.\n\nKetik /endchat atau tekan tombol di bawah untuk mengakhiri.`,
      { parse_mode: 'Markdown', ...chatEndKeyboard() }
    );
  }

  if (data === 'chat_end') {
    const session = getSession(userId);
    const turns = Math.floor((session.chatHistory?.length ?? 0) / 2);
    setSession(userId, { mode: 'idle', chatHistory: undefined, chatModel: undefined });
    await ctx.answerCbQuery('Sesi diakhiri.').catch(() => {});
    return ctx.editMessageText(
      `✅ Sesi Chat AI diakhiri.\n\nTotal pesan: ${session.chatHistory?.length ?? 0} (${turns} bolak-balik).\n\n/menu untuk mulai lagi.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── AI image generation catalog ──
  if (data === 'menu_flora_image') {
    const apiKey = await getNextFloraKey();
    if (!apiKey) {
      return ctx.editMessageText('❌ Layanan AI Image sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali');
    }
    try {
      const models = await floraListImageGenerationModels(apiKey);
      if (models.length === 0) {
        return ctx.editMessageText('❌ Tidak ada model AI Image yang aktif untuk akun ini.\n\n/menu untuk kembali');
      }
      floraImageMenuCache.set(userId, models);
      setSession(userId, {
        mode: 'idle',
        floraImageModelId: undefined,
        floraImageModelLabel: undefined,
      });
      return ctx.editMessageText(
        `🌿 *AI Image Generation*\n\nPilih model gambar. Harga semua model: *${formatRupiah(MODEL_PRICES.flora_image)}* per gambar.\n\n` +
        `Tersedia ${models.length} model image generation:`,
        { parse_mode: 'Markdown', ...floraImageMenuKeyboard(models) }
      );
    } catch (err: any) {
      const desc = describeError(err);
      if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
      console.error(`[${userId}] Flora image catalog failed: ${desc}`);
      return ctx.editMessageText('❌ Gagal memuat katalog gambar. Coba lagi nanti.\n\n/menu untuk kembali');
    }
  }

  if (data.startsWith('floraimg_page_')) {
    const page = Number.parseInt(data.replace('floraimg_page_', ''), 10);
    const models = floraImageMenuCache.get(userId);
    if (!models?.length || !Number.isFinite(page)) {
      return ctx.editMessageText('Sesi katalog sudah berakhir. Tekan /menu lalu pilih AI Image lagi.');
    }
    return ctx.editMessageText(
      `🌿 *AI Image Generation*\n\nPilih model gambar. Harga semua model: *${formatRupiah(MODEL_PRICES.flora_image)}* per gambar.\n\n` +
      `Tersedia ${models.length} model image generation:`,
      { parse_mode: 'Markdown', ...floraImageMenuKeyboard(models, page) }
    );
  }

  if (data.startsWith('floraimg_select_')) {
    const parts = data.split('_');
    const page = Number.parseInt(parts[2] ?? '', 10);
    const index = Number.parseInt(parts[3] ?? '', 10);
    const models = floraImageMenuCache.get(userId);
    const model = models?.[page * FLORA_IMAGE_PAGE_SIZE + index];
    if (!model || !Number.isFinite(page) || !Number.isFinite(index)) {
      setSession(userId, { generationDraft: false, generationDraftKind: undefined });
      return ctx.editMessageText('Sesi model sudah berakhir. Tekan /menu lalu pilih AI Image lagi.');
    }
    setSession(userId, {
      mode: 'floraimg_wait_prompt',
      floraImageModelId: model.id,
      floraImageModelLabel: model.label,
    });
    return ctx.editMessageText(
      `${model.label}\n\nHarga: *${formatRupiah(MODEL_PRICES.flora_image)}* per gambar.\n\n` +
      'Kirim *prompt teks* untuk gambar yang ingin dibuat.\n\n' +
      'Contoh: _foto produk parfum mewah di atas marmer hitam, pencahayaan studio, detail tinggi_',
      { parse_mode: 'Markdown' }
    );
  }

  // ── AI lipsync catalog ──
  if (data === 'menu_lipsync') {
    const apiKey = await getNextFloraKey();
    if (!apiKey) {
      return ctx.editMessageText('❌ Layanan AI Lipsync sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali');
    }
    try {
      const models = await floraListLipsyncModels(apiKey);
      if (models.length === 0) {
        return ctx.editMessageText('❌ Tidak ada model lipsync yang aktif untuk akun ini.\n\n/menu untuk kembali');
      }
      floraLipsyncMenuCache.set(userId, models);
      setSession(userId, {
        mode: 'idle',
        lipsyncModelId: undefined,
        lipsyncModelLabel: undefined,
        lipsyncMediaType: undefined,
        lipsyncMediaFileId: undefined,
        lipsyncAudioFileId: undefined,
        lipsyncAudioMime: undefined,
      });
      return ctx.editMessageText(
        `🎙️ *AI Lipsync*\n\nPilih model lipsync. Harga semua model: *${formatRupiah(MODEL_PRICES.lipsync)}* per video.\n\n` +
        'Setelah itu bot akan meminta video/foto dan file audio.',
        { parse_mode: 'Markdown', ...lipsyncMenuKeyboard(models) }
      );
    } catch (err: any) {
      const desc = describeError(err);
      if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
      console.error(`[${userId}] Lipsync catalog failed: ${desc}`);
      return ctx.editMessageText('❌ Gagal memuat katalog lipsync. Coba lagi nanti.\n\n/menu untuk kembali');
    }
  }

  if (data.startsWith('lipsync_select_')) {
    const index = Number.parseInt(data.replace('lipsync_select_', ''), 10);
    const model = floraLipsyncMenuCache.get(userId)?.[index];
    if (!model || !Number.isFinite(index)) {
      setSession(userId, { generationDraft: false, generationDraftKind: undefined });
      return ctx.editMessageText('Sesi model sudah berakhir. Tekan /menu lalu pilih AI Lipsync lagi.');
    }
    setSession(userId, {
      mode: 'lipsync_wait_media',
      lipsyncModelId: model.id,
      lipsyncModelLabel: model.label,
      lipsyncMediaType: model.mediaType,
      lipsyncMediaFileId: undefined,
      lipsyncAudioFileId: undefined,
      lipsyncAudioMime: undefined,
    });
    const mediaInstruction = model.mediaType === 'image'
      ? 'Kirim *foto wajah/karakter* yang ingin dibuat berbicara.'
      : 'Kirim *video* yang ingin disinkronkan bibirnya.';
    return ctx.editMessageText(
      `${model.label}\n\nHarga: *${formatRupiah(MODEL_PRICES.lipsync)}* per video.\n\n${mediaInstruction}\n\n` +
      'Setelah media diterima, bot akan meminta file audio.',
      { parse_mode: 'Markdown' }
    );
  }

  // ── AI audio catalog ──
  if (data === 'menu_audio') {
    const apiKey = await getNextFloraKey();
    if (!apiKey) {
      return ctx.editMessageText('❌ Layanan AI Audio sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali');
    }
    try {
      const models = await floraListAudioModels(apiKey);
      if (models.length === 0) {
        return ctx.editMessageText('❌ Tidak ada model audio yang aktif untuk akun ini.\n\n/menu untuk kembali');
      }
      floraAudioMenuCache.set(userId, models);
      setSession(userId, {
        mode: 'idle',
        audioModelId: undefined,
        audioModelLabel: undefined,
        audioModelMode: undefined,
        audioModelIndex: undefined,
        audioVoiceId: undefined,
        audioVoiceLabel: undefined,
      });
      return ctx.editMessageText(
        `🎧 *AI Audio*\n\nPilih model audio. Harga semua model: *${formatRupiah(MODEL_PRICES.audio)}* per proses.\n\n` +
        'Tersedia voice, musik, sound effect, dan transkripsi.',
        { parse_mode: 'Markdown', ...audioMenuKeyboard(models) }
      );
    } catch (err: any) {
      const desc = describeError(err);
      if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
      console.error(`[${userId}] Audio catalog failed: ${desc}`);
      return ctx.editMessageText('❌ Gagal memuat katalog audio. Coba lagi nanti.\n\n/menu untuk kembali');
    }
  }

  if (data.startsWith('audio_select_')) {
    const index = Number.parseInt(data.replace('audio_select_', ''), 10);
    const model = floraAudioMenuCache.get(userId)?.[index];
    if (!model || !Number.isFinite(index)) {
      setSession(userId, { generationDraft: false, generationDraftKind: undefined });
      return ctx.editMessageText('Sesi model sudah berakhir. Tekan /menu lalu pilih AI Audio lagi.');
    }
    const needsVoice = model.mode === 'generate' &&
      (model.voiceOptions.length > 0 || model.label.includes('Multilingual v2') || model.label.includes('Flash TTS'));
    setSession(userId, {
      mode: model.mode === 'transcribe' ? 'audio_wait_file' : (needsVoice ? 'audio_wait_voice' : 'audio_wait_prompt'),
      audioModelId: model.id,
      audioModelLabel: model.label,
      audioModelMode: model.mode,
      audioModelIndex: index,
      audioVoiceId: undefined,
      audioVoiceLabel: undefined,
    });
    if (needsVoice) {
      return ctx.editMessageText(
        `${model.label}\n\nHarga: *${formatRupiah(MODEL_PRICES.audio)}* per proses.\n\nPilih karakter suara:`,
        { parse_mode: 'Markdown', ...audioVoiceKeyboard(index, model) }
      );
    }
    const instruction = model.mode === 'transcribe'
      ? 'Kirim *file audio* (MP3, M4A, WAV, atau voice note) yang ingin ditranskripsikan.'
      : 'Kirim *prompt teks* untuk audio yang ingin dibuat.';
    return ctx.editMessageText(
      `${model.label}\n\nHarga: *${formatRupiah(MODEL_PRICES.audio)}* per proses.\n\n${instruction}`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data.startsWith('audio_voice_')) {
    const parts = data.split('_');
    const modelIndex = Number.parseInt(parts[2] ?? '', 10);
    const voiceIndex = Number.parseInt(parts[3] ?? '', 10);
    const session = getSession(userId);
    const model = floraAudioMenuCache.get(userId)?.[modelIndex];
    const options = model ? [{ id: '', label: 'Default voice' }, ...model.voiceOptions] : [];
    const voice = options[voiceIndex];
    if (
      !model ||
      model.mode !== 'generate' ||
      session.mode !== 'audio_wait_voice' ||
      session.audioModelId !== model.id ||
      !voice ||
      !Number.isFinite(modelIndex) ||
      !Number.isFinite(voiceIndex)
    ) {
      return ctx.editMessageText('Sesi suara sudah berakhir. Tekan /menu lalu pilih AI Audio lagi.');
    }
    setSession(userId, {
      mode: 'audio_wait_prompt',
      audioModelIndex: modelIndex,
      audioVoiceId: voice.id || undefined,
      audioVoiceLabel: voice.label,
    });
    return ctx.editMessageText(
      `${model.label}\n\nSuara: *${voice.label}*\n\nKirim *prompt teks* untuk voice over yang ingin dibuat.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Nano Banana image wizard (text-to-image or image-to-image) ──
  if (data === 'mode_nbpro' || data === 'mode_nb2' || data === 'mode_nb2lite'
    || data === 'mode_mage_banana3' || data === 'mode_mage_seedream55') {
    const cfg = IMG_MODELS[data];
    if (cfg.backend === 'mage') {
      try {
        if (!mageImageReady || await mageKeyPool.availableImageCount() < 1) {
          return ctx.answerCbQuery('Mage Image sedang tidak tersedia. Saldo belum dipotong.', { show_alert: true });
        }
      } catch {
        return ctx.answerCbQuery('Mage Image sedang tidak tersedia. Saldo belum dipotong.', { show_alert: true });
      }
    }
    if (cfg.backend === 'snapgen' && !SNAPGEN_API_KEY) {
      return ctx.answerCbQuery('Nano Banana 3 sedang tidak tersedia. Saldo belum dipotong.', { show_alert: true });
    }
    setSession(userId, {
      mode: 'idle',
      imgModel: cfg.model,
      imgPriceKey: cfg.priceKey,
      imgRatio: undefined,
      imgInputMode: undefined,
      imgImageUrls: undefined,
    });
    return ctx.editMessageText(
      `${cfg.label}\n\nGenerate gambar (${formatRupiah(MODEL_PRICES[cfg.priceKey])}).\n` +
      `${cfg.resolution ? `Resolusi ${cfg.resolution} · maksimal ${cfg.maxImages} foto acuan.\n` : ''}` +
      `Teks atau foto acuan menjadi gambar.\n\nPilih rasio gambar:`,
      { parse_mode: 'Markdown', ...imgRatioKeyboard(!!cfg.resolution) }
    );
  }

  if (data.startsWith('img_ratio_')) {
    const ratio = IMG_RATIO_MAP[data.replace('img_ratio_', '')] ?? '1:1';
    const label = imgLabelFor(userId);
    setSession(userId, { imgRatio: ratio });
    return ctx.editMessageText(
      `${label}\n\nRasio: ${ratio}\n\nPilih cara membuat gambar:`,
      { parse_mode: 'Markdown', ...imgInputKeyboard() }
    );
  }

  if (data === 'img_in_i2i' || data === 'img_in_t2i') {
    const inputMode = data === 'img_in_i2i' ? 'i2i' : 't2i';
    const label = imgLabelFor(userId);
    const ratio = getSession(userId).imgRatio ?? '1:1';
    if (inputMode === 'i2i') {
      setSession(userId, { imgInputMode: 'i2i', mode: 'img_wait_image', imgImageUrls: [] });
      return ctx.editMessageText(
        `${label}\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *foto acuan* untuk gambar kamu (maksimal ${Object.values(IMG_MODELS).find(item => item.model === getSession(userId).imgModel)?.maxImages ?? 2} foto).`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { imgInputMode: 't2i', mode: 'img_wait_prompt' });
    return ctx.editMessageText(
      `${label}\n\nRasio: ${ratio}\n\n*Langkah 1:* Kirim *prompt teks* untuk gambar kamu (deskripsi gambar).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Tambah foto ke-2: tetap di img_wait_image, tunggu foto berikutnya ──
  if (data === 'img_add_photo') {
    const session = getSession(userId);
    if (session.mode !== 'img_wait_image') {
      return ctx.answerCbQuery('Sesi sudah berubah, ulangi dari /menu.').catch(() => {});
    }
    const modelConfig = Object.values(IMG_MODELS).find(model => model.model === session.imgModel);
    const maxImages = modelConfig?.maxImages ?? 2;
    const nextImage = (session.imgImageUrls?.length ?? 0) + 1;
    if (nextImage > maxImages) return ctx.answerCbQuery(`Maksimal ${maxImages} foto acuan.`).catch(() => {});
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `${imgLabelFor(userId)}\n\n📸 Kirim *foto acuan ke-${nextImage}* kamu (maksimal ${maxImages}).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Lanjut ke prompt setelah 1 foto (opsi tambah foto ke-2) ──
  if (data === 'img_photos_done') {
    const session = getSession(userId);
    if (session.mode !== 'img_wait_image' || !(session.imgImageUrls && session.imgImageUrls.length > 0)) {
      return ctx.answerCbQuery('Kirim minimal 1 foto dulu ya.').catch(() => {});
    }
    setSession(userId, { mode: 'img_wait_prompt' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `${imgLabelFor(userId)}\n\n✅ ${session.imgImageUrls.length} foto acuan diterima.\n\n*Langkah terakhir:* Kirim *prompt teks* untuk gambar kamu (deskripsi gambar).`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Seedream 2.7 4K wizard ──
  if (data === 'mode_seedream') {
    setSession(userId, { mode: 'idle', seedreamRatio: undefined, seedreamImageUrls: undefined });
    return ctx.editMessageText(
      `🌸 *Seedream 2.7 4K*\n\nHarga: *${formatRupiah(MODEL_PRICES.seedream)}* per gambar\nUpload 1–2 foto acuan + prompt.\n\nPilih rasio:`,
      { parse_mode: 'Markdown', ...seedreamRatioKeyboard() }
    );
  }
  if (data === 'sdm_ratio_169' || data === 'sdm_ratio_916') {
    const ratio = data === 'sdm_ratio_169' ? '16:9' : '9:16';
    setSession(userId, { seedreamRatio: ratio, seedreamImageUrls: [], mode: 'seedream_wait_image' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `🌸 *Seedream 2.7 4K* · Rasio ${ratio}\n\n*Langkah 1:* Kirim *foto acuan* (1–2 foto). Foto digunakan sebagai referensi gaya/konten.`,
      { parse_mode: 'Markdown' }
    );
  }
  if (data === 'sdm_add_photo') {
    const session = getSession(userId);
    if (session.mode !== 'seedream_wait_image') return ctx.answerCbQuery('Sesi berubah, ulangi dari /menu.').catch(() => {});
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(`🌸 *Seedream 2.7 4K*\n\n📸 Kirim *foto acuan ke-2* kamu.`, { parse_mode: 'Markdown' });
  }
  if (data === 'sdm_done') {
    const session = getSession(userId);
    if (session.mode !== 'seedream_wait_image' || !session.seedreamImageUrls?.length)
      return ctx.answerCbQuery('Kirim minimal 1 foto dulu ya.').catch(() => {});
    setSession(userId, { mode: 'seedream_wait_prompt' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `🌸 *Seedream 2.7 4K* · ${session.seedreamImageUrls.length} foto diterima\n\n*Langkah terakhir:* Kirim *prompt teks* — deskripsikan perubahan/gaya yang kamu inginkan.`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── GPT Image 2 wizard ──
  if (data === 'mode_gptimg') {
    setSession(userId, { mode: 'idle', gptimgRatio: undefined, gptimgImageUrls: undefined, gptimgModel: undefined });
    return ctx.editMessageText(
      `🤖 *GPT Image 2*\n\nHarga: *${formatRupiah(MODEL_PRICES.gpt_image)}* per gambar\nUpload 1–2 foto acuan + prompt.\n\nPilih rasio:`,
      { parse_mode: 'Markdown', ...gptimgRatioKeyboard() }
    );
  }
  if (data === 'mode_gpt25_sunburst' || data === 'mode_gpt25_flare') {
    const model: picsart.GptImage25Model = data === 'mode_gpt25_sunburst'
      ? 'gpt-image-2.5-sunburst' : 'gpt-image-2.5-flare';
    setSession(userId, { mode: 'idle', gptimgModel: model, gptimgRatio: undefined, gptimgImageUrls: undefined });
    return ctx.editMessageText(
      `🤖 *${gptimg25Label(model)}*\n\nHarga: *${formatRupiah(MODEL_PRICES.gpt_image_25)}* per gambar\n` +
      `Tanpa foto untuk membuat gambar baru, atau unggah hingga *${picsart.GPT_IMAGE_25_MAX_REFS} foto acuan* untuk mengedit gambar.\n\nPilih rasio:`,
      { parse_mode: 'Markdown', ...gptimg25RatioKeyboard() }
    );
  }
  if (data === 'gi_ratio_169' || data === 'gi_ratio_916' || data === 'gi_ratio_11') {
    const session = getSession(userId);
    if (data === 'gi_ratio_11' && !session.gptimgModel)
      return ctx.answerCbQuery('Rasio ini hanya tersedia untuk GPT Image 2.5.').catch(() => {});
    const ratio = data === 'gi_ratio_169' ? '16:9' : data === 'gi_ratio_916' ? '9:16' : '1:1';
    setSession(userId, { gptimgRatio: ratio, gptimgImageUrls: [], mode: 'gptimg_wait_image' });
    await ctx.answerCbQuery().catch(() => {});
    if (session.gptimgModel) {
      return ctx.editMessageText(
        `🤖 *${gptimg25Label(session.gptimgModel)}* · Rasio ${ratio}\n\n` +
        `Kirim *1–${picsart.GPT_IMAGE_25_MAX_REFS} foto acuan*, atau pilih *Tanpa Foto* untuk membuat gambar dari prompt saja.`,
        { parse_mode: 'Markdown', ...Markup.inlineKeyboard([[Markup.button.callback('✍️ Tanpa Foto, Tulis Prompt', 'gi_no_photo')]]) }
      );
    }
    return ctx.editMessageText(
      `🤖 *GPT Image 2* · Rasio ${ratio}\n\n*Langkah 1:* Kirim *foto acuan* (1–2 foto). Foto digunakan sebagai referensi.`,
      { parse_mode: 'Markdown' }
    );
  }
  if (data === 'gi_add_photo') {
    const session = getSession(userId);
    if (session.mode !== 'gptimg_wait_image') return ctx.answerCbQuery('Sesi berubah, ulangi dari /menu.').catch(() => {});
    const count = session.gptimgImageUrls?.length ?? 0;
    const max = session.gptimgModel ? picsart.GPT_IMAGE_25_MAX_REFS : 2;
    if (count >= max) return ctx.answerCbQuery('Batas foto acuan sudah tercapai.').catch(() => {});
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(`🤖 *${session.gptimgModel ? gptimg25Label(session.gptimgModel) : 'GPT Image 2'}*\n\n📸 Kirim *foto acuan ke-${count + 1}* kamu.`, { parse_mode: 'Markdown' });
  }
  if (data === 'gi_no_photo') {
    const session = getSession(userId);
    if (session.mode !== 'gptimg_wait_image' || !session.gptimgModel || !session.gptimgRatio || session.gptimgImageUrls?.length)
      return ctx.answerCbQuery('Pilihan tidak berlaku. Mulai lagi dari /menu.').catch(() => {});
    setSession(userId, { mode: 'gptimg_wait_prompt' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `🤖 *${gptimg25Label(session.gptimgModel)}* · Tanpa foto\n\nKirim *prompt teks* untuk gambar baru.`,
      { parse_mode: 'Markdown' }
    );
  }
  if (data === 'gi_done') {
    const session = getSession(userId);
    if (session.mode !== 'gptimg_wait_image' || !session.gptimgImageUrls?.length)
      return ctx.answerCbQuery('Kirim minimal 1 foto dulu ya.').catch(() => {});
    setSession(userId, { mode: 'gptimg_wait_prompt' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `🤖 *${session.gptimgModel ? gptimg25Label(session.gptimgModel) : 'GPT Image 2'}* · ${session.gptimgImageUrls.length} foto diterima\n\n*Langkah terakhir:* Kirim *prompt teks* — deskripsikan perubahan/gaya yang kamu inginkan.`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'mode_topaz') {
    setSession(userId, { mode: 'idle' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      'Fitur ini sudah dihapus. Pilih fitur lain melalui /menu.'
    );
  }

  if (data === 'mode_bytedance_upscale') {
    setSession(userId, { mode: 'bytedance_upscale_wait_video' });
    await ctx.answerCbQuery().catch(() => {});
    return ctx.editMessageText(
      `⬆️ *ByteDance Upscaler 1K*\n\nHarga: *${formatRupiah(MODEL_PRICES.bytedance_upscale)}* per video\n\n` +
      `Video akan ditingkatkan langsung ke resolusi *1K*.\n\n` +
      `📹 *Kirim videonya sekarang.*\n\n` +
      `⚠️ Syarat:\n• Maksimal 19MB\n• Format MP4/video Telegram`,
      { parse_mode: 'Markdown' }
    );
  }

  if (data === 'back_main') {
    setSession(userId, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
    return ctx.editMessageText('Pilih mode generasi:', mainMenuKeyboard());
  }
});

// Keyboard setelah foto pertama: tambah 1 foto lagi atau lanjut ke prompt.
function imgAddPhotoKeyboard(count = 1, max = 2) {
  return Markup.inlineKeyboard([
    ...(count < max ? [[Markup.button.callback(`➕ Tambah Foto (${count}/${max})`, 'img_add_photo')]] : []),
    [Markup.button.callback('✅ Lanjut ke Prompt', 'img_photos_done')],
  ]);
}

function picsartI2vAddPhotoKeyboard(count: number, model?: picsart.PicsartI2vModelKey) {
  if (model === 'kling_v4' || model === 'kling_v4_omni') {
    return Markup.inlineKeyboard([
      [Markup.button.callback('Video: Referensi Gerakan', 'picsart_kling4_video_feature')],
      [Markup.button.callback('Video: Bahan Edit', 'picsart_kling4_video_base')],
      [Markup.button.callback('✅ Lanjut ke Prompt', 'picsart_i2v_photos_done')],
    ]);
  }
  return Markup.inlineKeyboard([
    ...(model && isSeedance2I2vModel(model) ? [[Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')]] : []),
    [Markup.button.callback(model === 'kling_v3' ? '➕ Tambah Frame Akhir' : `➕ Tambah Foto (${count}/${maxPicsartI2vImages(model)})`, 'picsart_i2v_add_photo')],
    [Markup.button.callback('✅ Lanjut ke Prompt', 'picsart_i2v_photos_done')],
  ]);
}

async function handleKling4ReferenceVideo(ctx: any, file: { file_id: string; file_size?: number; mime_type?: string; file_name?: string }) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'picsart_i2v_wait_image'
    || !['kling_v4', 'kling_v4_omni'].includes(draft.picsartI2vModel ?? '')) return;
  if (draft.picsartI2vVideoFileId) return ctx.reply('Maksimal 1 video referensi. Video sebelumnya sudah diterima.');
  if (file.mime_type && file.mime_type !== 'video/mp4'
    && !(file.mime_type === 'application/octet-stream' && /\.mp4$/i.test(file.file_name ?? ''))) return ctx.reply('Gunakan video MP4 untuk referensi Kling 4.');
  if (file.file_size && file.file_size > KLING4_REFERENCE_VIDEO_MAX_BYTES) return ctx.reply('Batas download video bot: 19MB. Kompres video terlebih dahulu.');
  setSession(userId, { picsartI2vVideoFileId: file.file_id });
  return ctx.reply(`✅ 1 video referensi diterima. Mode: ${draft.picsartI2vVideoMode ?? 'feature'}.\nKamu juga dapat menambah gambar (maksimal 8), lalu tekan Lanjut ke Prompt.`,
    picsartI2vAddPhotoKeyboard(draft.picsartI2vImageUrls?.length ?? 0, draft.picsartI2vModel));
}

async function handleKling4ReferencePhoto(ctx: any, fileId: string) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  const draftId = draft.picsartI2vDraftId;
  if (draft.mode !== 'picsart_i2v_wait_image'
    || !['kling_v4', 'kling_v4_omni'].includes(draft.picsartI2vModel ?? '')) return;
  const maxImages = maxPicsartI2vImages(draft.picsartI2vModel);
  if ((draft.picsartI2vImageUrls?.length ?? 0) + (draft.picsartI2vPendingImages ?? 0) >= maxImages) {
    return ctx.reply(`Maksimal ${maxImages} gambar referensi. Tunggu upload selesai atau lanjut ke prompt.`);
  }
  setSession(userId, { picsartI2vPendingImages: (draft.picsartI2vPendingImages ?? 0) + 1 });
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(fileId)).catch(() => null);
    const current = getSession(userId);
    if (current.mode !== 'picsart_i2v_wait_image' || current.picsartI2vDraftId !== draftId) return;
    if (!link) return retryTelegramRateLimit(() => ctx.reply('Gambar referensi tidak bisa dibaca. Kirim ulang gambar atau /menu untuk batal.'));
    return await handleImageInput(ctx, link.href, fileId);
  } finally {
    const current = getSession(userId);
    if (current.picsartI2vDraftId === draftId) {
      setSession(userId, { picsartI2vPendingImages: Math.max(0, (current.picsartI2vPendingImages ?? 0) - 1) });
    }
  }
}

function seedance25InputKeyboard(provider?: Seedance25Settings['provider']) {
  return Markup.inlineKeyboard([
    ...(provider === 'oneover' ? [] : [[Markup.button.callback('Tambah audio / voice note', 'seedance25_add_audio')]]),
    [Markup.button.callback('✅ Selesai Upload • Lanjut ke Prompt', 'seedance25_inputs_done')],
  ]);
}

function seedance25FlashIntroText(ratio: picsart.Seedance25FlashAspectRatio) {
  return `⚡ *Seedance 2.5 Flash*\n\n` +
    `Output text-to-video: *15 detik* • *1080p* • rasio *${ratio}*\n` +
    `Pilih rasio melalui tombol di bawah. Mode edit gambar + video tetap mengikuti rasio video sumber (4–15 detik).\n` +
    `Harga: *${formatRupiah(MODEL_PRICES.picsart_seedance_25_flash)}* per video\n\n` +
    'Hasil video 1080p. Jika proses gagal, saldo dikembalikan.\n\n' +
    `Kirim referensi opsional sebelum prompt: maksimal ${picsart.SEEDANCE25_FLASH_MAX_IMAGES} gambar, ` +
    `${picsart.SEEDANCE25_FLASH_MAX_VIDEOS} video, dan ${picsart.SEEDANCE25_FLASH_MAX_AUDIOS} audio. ` +
    'Boleh dicampur; tanpa referensi akan menjadi text-to-video.\n' +
    'Batas per file 19MB, total referensi 100MB, dan total video/audio 15 detik per jenis.\n\n' +
    'Setelah referensi selesai, tekan tombol lanjut ke prompt.';
}

function seedance25FlashInputKeyboard(
  selectedRatio: picsart.Seedance25FlashAspectRatio = picsart.SEEDANCE25_FLASH_RATIO,
  includeRatioOptions = true,
) {
  return Markup.inlineKeyboard([
    ...(includeRatioOptions ? [SEEDANCE25_RATIOS.map(ratio => Markup.button.callback(
      `${selectedRatio === ratio ? '✓ ' : ''}Rasio ${ratio}`,
      `seedance25_flash_ratio_${ratio.replace(':', '')}`,
    ))] : []),
    [Markup.button.callback('✅ Selesai Referensi • Lanjut ke Prompt', 'seedance25_flash_refs_done')],
    [Markup.button.callback('Menu Utama', 'back_main')],
  ]);
}

function seedance26IntroText(ratio: ApiFinderSeedance26FlashRatio) {
  return `⚡ *Seedance 2.6*\n\n` +
    `30 detik · 720p · rasio *${ratio}* · ${formatRupiah(MODEL_PRICES.seedance26_flash)} per video.\n\n` +
    'Pilih rasio sebelum lanjut. Kirim prompt setelah referensi siap. Referensi opsional: hingga 10 gambar, 5 video, dan 5 audio; ukuran maksimal 19MB per file. ' +
    'Video/audio referensi ikut menambah biaya provider. Tanpa referensi, mode teks saja.\n' +
    'Jika memakai referensi, sebutkan berurutan `图片1`, `视频1`, atau `音频1` di prompt.';
}

function seedance26InputKeyboard(selectedRatio: ApiFinderSeedance26FlashRatio = '9:16') {
  const ratioButtons = API_FINDER_SEEDANCE26_FLASH_RATIOS.map(ratio => Markup.button.callback(
    `${selectedRatio === ratio ? '✓ ' : ''}Rasio ${ratio}`,
    `seedance26_flash_ratio_${ratio.replace(':', '')}`,
  ));
  return Markup.inlineKeyboard([
    ratioButtons.slice(0, 3),
    ratioButtons.slice(3),
    [Markup.button.callback('✅ Selesai Referensi • Lanjut ke Prompt', 'seedance26_flash_refs_done')],
    [Markup.button.callback('Menu Utama', 'back_main')],
  ]);
}

function kling45IntroText(ratio: FloraKling45Ratio) {
  return `🎬 *Kling 4.5*\n\n` +
    `Output: *45 detik* • *480p*\n` +
    `Untuk text-to-video, pilih rasio di bawah dan lanjut tanpa gambar. Untuk image-to-video, kirim frame awal dan opsional frame akhir; hasil mengikuti rasio gambar.\n` +
    `Harga: *${formatRupiah(MODEL_PRICES.kling45_flora)}* per video\n\n` +
    'Video dan audio referensi tidak didukung. Batas gambar 19MB per file. Jika proses gagal, saldo dikembalikan.';
}

function kling45InputKeyboard(selectedRatio: FloraKling45Ratio = '9:16') {
  const ratioButtons = FLORA_KLING45_RATIOS.map(ratio => Markup.button.callback(
    `${selectedRatio === ratio ? '✓ ' : ''}Rasio ${ratio}`,
    `kling45_ratio_${ratio.replace(':', '')}`,
  ));
  return Markup.inlineKeyboard([
    ratioButtons.slice(0, 3),
    ratioButtons.slice(3),
    [Markup.button.callback('✅ Selesai Referensi • Lanjut ke Prompt', 'kling45_refs_done')],
    [Markup.button.callback('Menu Utama', 'back_main')],
  ]);
}

function seedance25P3I2vInputKeyboard(selectedRatio?: string) {
  return Markup.inlineKeyboard([
    SEEDANCE25_P3_I2V_RATIOS.map(ratio => Markup.button.callback(
      `${selectedRatio === ratio ? '✓ ' : ''}${ratio}`,
      `seedance25_p3_i2v_ratio_${ratio.replace(':', '')}`,
    )),
    [Markup.button.callback('✅ Selesai Referensi • Lanjut ke Prompt', 'seedance25_flash_refs_done')],
    [Markup.button.callback('Menu Utama', 'back_main')],
  ]);
}

function floraSeedance25VideoChoiceKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📹 Tambah video referensi', 'flora480_seedance25_video_add')],
    [Markup.button.callback('⏭ Lanjut tanpa video', 'flora480_seedance25_video_skip')],
  ]);
}

function floraSeedance25DurationKeyboard() {
  return Markup.inlineKeyboard(
    [10, 15, 30].map((duration) => [Markup.button.callback(
      `${duration} detik · ${formatRupiah(duration * MODEL_PRICES.flora_seedance_2_5_480_per_second)}`,
      `flora480_seedance25_duration_${duration}`,
    )]),
  );
}

function seedance25RatioKeyboard() {
  const ratios = SEEDANCE25_RATIOS;
  return Markup.inlineKeyboard(ratios.map(r => [
    Markup.button.callback(r, `seedance25_ratio_${r.replace(':', '')}`),
  ]));
}

async function submitSeedance25FlashPrompt(
  ctx: any, rawPrompt: string, displayLabel = 'Seedance 2.5 Flash', preserveSourceAudio = false,
  genjutsuMaxSeconds: 15 | 30 = 30,
) {
  const userId = ctx.from.id;
  const activeProvider = getSession(userId).seedance25FlashProvider;
  const isFloraKling45 = activeProvider === 'flora_kling45';
  const promptLimit = activeProvider === 'p3_i2v'
    ? SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS
    : activeProvider === 'api_finder_26_flash' || isFloraKling45
      ? FLORA_KLING45_MAX_PROMPT_CHARS : undefined;
  let prompt: string;
  try {
    prompt = validateSeedance25Prompt(rawPrompt, promptLimit, promptLimit !== undefined);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  if (getSession(userId).mode !== 'seedance25_flash_wait_prompt') return;
  if (!getSession(userId).dbUserId && !await requireLogin(ctx)) return;
  const activeDraft = getSession(userId);
  if (activeDraft.mode !== 'seedance25_flash_wait_prompt' || !activeDraft.seedance25FlashDraftId) return;
  if (!activeDraft.dbUserId) return ctx.reply('Mulai lagi dari /menu.');
  if (activeDraft.seedance25FlashPendingUploads) return ctx.reply('Referensi masih diperiksa. Tunggu sebentar.');

  const cooldownMs = getCooldownRemainingMs(userId);
  if (cooldownMs > 0) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply(
      `⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
      { parse_mode: 'Markdown' }
    );
  }
  const dbUserId = activeDraft.dbUserId;
  const draftId = activeDraft.seedance25FlashDraftId;
  const p3I2v = activeDraft.seedance25FlashProvider === 'p3_i2v';
  const apiFinder26 = activeDraft.seedance25FlashProvider === 'api_finder_26_flash';
  const floraKling45 = activeDraft.seedance25FlashProvider === 'flora_kling45';
  const imageFileIds = [...(activeDraft.seedance25FlashImageFileIds ?? [])];
  const videoFiles = [...(activeDraft.seedance25FlashVideos ?? [])];
  const audioFiles = [...(activeDraft.seedance25FlashAudios ?? [])];
  if (p3I2v && (imageFileIds.length < 1 || imageFileIds.length > SEEDANCE25_P3_I2V_MAX_IMAGES
    || videoFiles.length > 0 || audioFiles.length > 0 || !SEEDANCE25_P3_I2V_RATIOS.includes(activeDraft.seedance25Ratio as any))) {
    return ctx.reply(
      `${SEEDANCE25_P3_I2V_LABEL} memerlukan 1–${SEEDANCE25_P3_I2V_MAX_IMAGES} foto dengan rasio 16:9. Audio dan video referensi tidak didukung. Saldo belum dipotong.`,
      seedance25P3I2vInputKeyboard(activeDraft.seedance25Ratio),
    );
  }
  if (apiFinder26 && (imageFileIds.length > 10 || videoFiles.length > 5 || audioFiles.length > 5)) {
    return ctx.reply('Seedance 2.6 menerima maksimal 10 gambar, 5 video, dan 5 audio referensi. Saldo belum dipotong.');
  }
  if (floraKling45 && (imageFileIds.length > 2 || videoFiles.length > 0 || audioFiles.length > 0)) {
    return ctx.reply('Kling 4.5 hanya menerima teks, satu frame awal, atau frame awal dan akhir. Saldo belum dipotong.');
  }
  // Genjutsu has 1–10 character references and exactly one performance source.
  // Never silently fall back to ordinary Flash or mix in a stale draft's media.
  if (preserveSourceAudio && (imageFileIds.length < 1 || imageFileIds.length > 10
    || new Set(imageFileIds).size !== imageFileIds.length || videoFiles.length !== 1 || audioFiles.length !== 0)) {
    return ctx.reply('Referensi Genjutsu tidak lengkap atau tercampur. Mulai lagi dari menu Genjutsu dengan 1 video dan 1–10 gambar referensi. Saldo belum dipotong.');
  }
  if (!p3I2v && !apiFinder26 && imageFileIds.length > 0 && videoFiles.length > 0 && !videoFiles.some(video =>
    Number.isFinite(video.duration) && video.duration >= (preserveSourceAudio ? 3 : 4)
      && video.duration <= (preserveSourceAudio ? genjutsuMaxSeconds : picsart.SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS))) {
    if (preserveSourceAudio) {
      setSession(userId, {
        mode: 'idle', seedance25FlashDraftId: undefined, seedance25FlashImageFileIds: undefined,
        seedance25FlashVideos: undefined, seedance25FlashAudios: undefined, seedance25FlashPendingUploads: 0,
      });
      return ctx.reply(
        `Paket Genjutsu ${genjutsuMaxSeconds} detik menerima video 3–${genjutsuMaxSeconds} detik. ` +
        'Mulai lagi dari menu Genjutsu. Saldo belum dipotong.',
      );
    }
    setSession(userId, { mode: 'seedance25_flash_wait_media' });
    return ctx.reply(
      'Mode edit memerlukan setidaknya satu video sumber berdurasi 4–15 detik. ' +
      'Tambahkan video yang sesuai, lalu lanjut ke prompt. Saldo belum dipotong.',
      seedance25FlashInputKeyboard(activeDraft.seedance25FlashRatio, activeDraft.seedance25FlashProvider === 'picsart'),
    );
  }
  setSession(userId, {
    mode: 'idle',
    seedance25FlashDraftId: undefined,
    seedance25FlashProvider: undefined,
    seedance25FlashRatio: undefined,
    seedance25P3Duration: undefined,
    seedance25FlashImageFileIds: undefined,
    seedance25FlashVideos: undefined,
    seedance25FlashAudios: undefined,
    seedance25FlashPendingUploads: 0,
  });
  if (p3I2v) {
    const statusMsg = await retryTelegramRateLimit<{ message_id: number }>(() => ctx.reply(
      `⏳ ${SEEDANCE25_P3_I2V_LABEL} · 30 detik sedang memproses video. Hasil native 720p akan dikirim otomatis...`
    ));
    runSeedance25P3I2v(
      ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt,
      imageFileIds,
      activeDraft.seedance25Ratio as typeof SEEDANCE25_RATIOS[number],
    ).catch((error: any) => console.error(`[${userId}] Seedance 2.5 P3 I2V error: ${describeError(error)}`));
    return;
  }
  if (apiFinder26) {
    const statusMsg = await retryTelegramRateLimit<{ message_id: number }>(() => ctx.reply(
      '⏳ Seedance 2.6 · 30 detik · 720p sedang diproses. Hasil dikirim otomatis...'
    ));
    runApiFinderSeedance26Flash(
      ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt,
      activeDraft.seedance26Ratio ?? '9:16', imageFileIds, videoFiles, audioFiles,
    ).catch((error: any) => console.error(`[${userId}] Seedance 2.6 error: ${describeError(error)}`));
    return;
  }
  if (floraKling45) {
    const statusMsg = await retryTelegramRateLimit<{ message_id: number }>(() => ctx.reply(
      `⏳ Kling 4.5 · 45 detik · 480p · ${imageFileIds.length ? 'rasio mengikuti gambar' : `rasio ${activeDraft.kling45Ratio ?? '9:16'}`} sedang diproses. Hasil dikirim otomatis...`,
    ));
    runFloraKling45(
      ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt,
      activeDraft.kling45Ratio ?? '9:16', imageFileIds,
    ).catch((error: any) => console.error(`[${userId}] Kling 4.5 generation error: ${describeError(error)}`));
    return;
  }
  const references: Required<Pick<Parameters<typeof picsart.generateSeedance25Flash>[0], 'images' | 'videos' | 'audios'>>
    & {
      taskType: picsart.Seedance25FlashTaskType;
      aspectRatio: picsart.Seedance25FlashAspectRatio;
      maxReferenceSeconds?: 15 | 30;
    } = {
    images: [],
    videos: [],
    audios: [],
    aspectRatio: activeDraft.seedance25FlashRatio ?? picsart.SEEDANCE25_FLASH_RATIO,
    ...(preserveSourceAudio ? { maxReferenceSeconds: genjutsuMaxSeconds } : {}),
    taskType: imageFileIds.length > 0 && videoFiles.length > 0
      ? 'edit' : imageFileIds.length + videoFiles.length + audioFiles.length > 0 ? 'reference' : 'auto',
  };
  let totalBytes = 0;
  const download = async (fileId: string) => {
    const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 60_000,
      maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
    });
    const buffer = Buffer.from(response.data);
    totalBytes += buffer.length;
    if (!buffer.length || buffer.length > SEEDANCE25_MAX_MEDIA_BYTES
      || totalBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
      throw Error('SEEDANCE25_FLASH_MEDIA_SIZE_LIMIT');
    }
    return buffer;
  };
  try {
    for (const [index, fileId] of imageFileIds.entries()) {
      const buffer = await download(fileId);
      const detected = detectMime(buffer);
      if (!detected.mime.startsWith('image/')) throw Error('SEEDANCE25_FLASH_INVALID_IMAGE');
      references.images!.push({
        buffer,
        name: `reference-image-${index + 1}.${detected.ext}`,
        mime: detected.mime,
      });
    }
    const downloadMedia = async (files: Seedance25Media[], kind: 'video' | 'audio') => {
      const items = [];
      let totalDuration = 0;
      for (const file of files) {
        const buffer = await download(file.fileId);
        const duration = await inspectSeedance25Media(buffer, kind);
        totalDuration += duration;
        if (totalDuration > (preserveSourceAudio ? genjutsuMaxSeconds : picsart.SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS)) {
          throw Error('SEEDANCE25_FLASH_REFERENCE_DURATION_LIMIT');
        }
        items.push({
          buffer,
          name: seedance25ReferenceName(kind, file.mime),
          mime: file.mime,
          duration,
        });
      }
      return items;
    };
    references.videos = await downloadMedia(videoFiles, 'video');
    references.audios = await downloadMedia(audioFiles, 'audio');
    if (preserveSourceAudio && (!references.videos[0] || references.videos[0].duration < 3
      || references.videos[0].duration > genjutsuMaxSeconds)) {
      throw Error('GENJUTSU_REFERENCE_EXCEEDS_SELECTED_PACKAGE');
    }
  } catch {
    return retryTelegramRateLimit(() => ctx.reply(
      '❌ Referensi tidak bisa dibaca atau melewati batas ukuran/durasi. Mulai lagi dari /menu.'
    ));
  }
  if (getSession(userId).mode !== 'idle' && getSession(userId).seedance25FlashDraftId !== draftId) return;
  const selectedLabel = displayLabel;
  const statusMsg = await retryTelegramRateLimit<{ message_id: number }>(() => ctx.reply(
    references.taskType === 'edit'
      ? `⏳ ${selectedLabel} sedang menyiapkan edit video 1080p. Hasil akan dikirim otomatis...`
      : `⏳ ${selectedLabel} sedang menyiapkan video 1080p. Hasil akan dikirim otomatis...`
  ));
  runPicsartSeedance25Flash(
    ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt, references, selectedLabel,
    preserveSourceAudio ? references.videos[0]?.buffer : undefined,
  )
    .catch((error: any) => console.error(`[${userId}] Seedance 2.5 Flash error:`, describeError(error)));
}

async function submitSeedance25Prompt(ctx: any, rawPrompt: string, expectedSettings?: Seedance25Settings) {
  const userId = ctx.from.id;
  let prompt: string;
  try {
    prompt = validateSeedance25Prompt(
      rawPrompt,
      ['venice', 'oneover'].includes(getSession(userId).seedance25Settings?.provider ?? '') ? 15_000 : undefined,
    );
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  const session = getSession(userId);
  if (session.mode !== 'oneover_wait_prompt') return;
  if (!session.dbUserId && !await requireLogin(ctx)) return;
  const activeDraft = getSession(userId);
  if (activeDraft.mode !== 'oneover_wait_prompt') return;
  if (expectedSettings && activeDraft.seedance25Settings !== expectedSettings) return;
  if (activeDraft.seedance25PendingUploads) return ctx.reply('Referensi masih diperiksa. Tunggu sebelum mengirim prompt.');
  const imageFileIds = activeDraft.seedance25ImageFileIds?.length
    ? activeDraft.seedance25ImageFileIds
    : activeDraft.oneoverImageUrl ? [activeDraft.oneoverImageUrl] : [];
  try { validateSeedanceImageMentions(prompt, imageFileIds.length); }
  catch (error: any) { return ctx.reply(error.message); }
  const settings = activeDraft.seedance25Settings;
  if (settings?.provider === 'venice') {
    try { prompt = validateVenicePrompt(prompt); }
    catch (error: any) { return ctx.reply(error.message); }
  }
  const videoFiles = activeDraft.seedance25Videos ?? [];
  const audioFiles = activeDraft.seedance25Audios ?? [];
  try {
    validateSeedance25Request(settings!, prompt, imageFileIds.length, videoFiles.length, audioFiles.length);
  } catch {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Sesi atau referensi tidak valid. Mulai lagi dari /menu.');
  }
  if (!activeDraft.dbUserId || !settings) return ctx.reply('Mulai lagi dari /menu.');
  if (settings.provider === 'oneover') {
    try {
      if (!oneOverWan3Ready || !oneOverSeedance25OrdersReady
        || await oneOverWan3KeyPool.availableCount() < 1) {
        return ctx.reply('Seedance 2.5 sementara tidak tersedia karena belum ada key OneOver aktif. Saldo belum dipotong.');
      }
    } catch {
      return ctx.reply('Pool key OneOver belum dapat diakses. Saldo belum dipotong; coba lagi nanti.');
    }
  }
  const cooldownMs = getCooldownRemainingMs(userId);
  if (cooldownMs > 0) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
  }
  const dbUserId = activeDraft.dbUserId;
  // Claim synchronously before resolving links. TXT and text share one claim,
  // so concurrent documents/messages cannot create duplicate paid jobs.
  setSession(userId, {
    mode: 'idle', seedance25Step: undefined, oneoverImageUrl: undefined,
    seedance25ImageFileIds: undefined, seedance25ImageFileSizes: undefined,
    seedance25Videos: undefined, seedance25Audios: undefined,
    seedance25PendingUploads: 0, seedance25VideoFileId: undefined,
    seedance25VideoMime: undefined, seedance25Ratio: undefined, seedance25Settings: undefined,
  });
  let imageUrls: string[];
  let videos: Seedance25ResolvedMedia[];
  let audios: Seedance25ResolvedMedia[];
  try {
    imageUrls = await Promise.all(
      imageFileIds.map(async (fileId) => (await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId))).href)
    );
    const resolve = async (file: Seedance25Media): Promise<Seedance25ResolvedMedia> => ({
      url: (await retryTelegramFileRead(() => bot.telegram.getFileLink(file.fileId))).href, mime: file.mime, duration: file.duration,
    });
    videos = await Promise.all(videoFiles.map(resolve));
    audios = await Promise.all(audioFiles.map(resolve));
  } catch (error: any) {
    // Telegram file URLs can contain the bot token: do not log raw read errors.
    const code = Number(error?.response?.error_code);
    console.warn(`[seedance25:reference] link resolution failed code=${Number.isFinite(code) ? code : 'network-or-file'}`);
    return retryTelegramRateLimit(() => ctx.reply('❌ Referensi tidak bisa dibaca. Mulai ulang dari /menu.'));
  }
  const statusMsg = await retryTelegramRateLimit<{ message_id: number }>(() => ctx.reply(
    `⏳ Memproses Seedance 2.5 (${settings.ratio}, ${settings.resolution}p melalui upscale)...\nHasil dikirim otomatis setelah selesai.`,
    { parse_mode: 'Markdown' }
  ));
  runPicsartSeedance25(ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt, imageUrls, settings, videos, audios)
    .catch((e: any) => console.error(`[${userId}] Seedance 2.5 error:`, e.message));
}

async function handleSeedance25Txt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'oneover_wait_prompt' || !['picsart', 'venice', 'oneover'].includes(draft.seedance25Settings?.provider ?? '')) return;
  const maxChars = ['venice', 'oneover'].includes(draft.seedance25Settings?.provider ?? '') ? 15_000 : undefined;
  const doc = ctx.message.document;
  try {
    validateSeedance25TxtDocument(doc, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  let buffer: Buffer;
  try {
    const link = await ctx.telegram.getFileLink(doc.file_id);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 30000, maxContentLength: maxChars ? maxChars * 4 + 3 : SEEDANCE25_MAX_TXT_BYTES,
    });
    buffer = Buffer.from(response.data);
  } catch {
    const current = getSession(userId);
    if (current.mode === 'oneover_wait_prompt' && current.seedance25Settings === draft.seedance25Settings) {
      return ctx.reply(`File .txt tidak bisa diunduh atau terlalu besar. Kirim ulang file UTF-8 berisi maksimal ${maxChars?.toLocaleString('id-ID') ?? 20_000} karakter.`);
    }
    return;
  }
  const current = getSession(userId);
  if (current.mode !== 'oneover_wait_prompt' || current.seedance25Settings !== draft.seedance25Settings) return;
  let prompt: string;
  try {
    prompt = decodeSeedance25Txt(buffer, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  return submitSeedance25Prompt(ctx, prompt, draft.seedance25Settings);
}

async function handleSeedance25P3I2vTxt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'seedance25_flash_wait_prompt' || draft.seedance25FlashProvider !== 'p3_i2v'
    || !draft.seedance25FlashDraftId) return;
  const maxChars = SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS;
  const doc = ctx.message.document;
  try {
    validateSeedance25TxtDocument(doc, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  const draftId = draft.seedance25FlashDraftId;
  let buffer: Buffer;
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(doc.file_id));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 30_000, maxContentLength: maxChars * 4 + 3,
    });
    buffer = Buffer.from(response.data);
  } catch {
    const current = getSession(userId);
    if (current.mode === 'seedance25_flash_wait_prompt' && current.seedance25FlashDraftId === draftId) {
      return ctx.reply(`File TXT tidak bisa diunduh atau terlalu besar. Kirim ulang UTF-8, maksimal ${maxChars.toLocaleString('id-ID')} karakter.`);
    }
    return;
  }
  const current = getSession(userId);
  if (current.mode !== 'seedance25_flash_wait_prompt' || current.seedance25FlashDraftId !== draftId
    || current.seedance25FlashProvider !== 'p3_i2v') return;
  let prompt: string;
  try {
    prompt = decodeSeedance25Txt(buffer, maxChars, true);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  return submitSeedance25FlashPrompt(ctx, prompt);
}

async function handleSeedance26FlashTxt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  const apiFinder26 = draft.seedance25FlashProvider === 'api_finder_26_flash';
  const floraKling45 = draft.seedance25FlashProvider === 'flora_kling45';
  if (draft.mode !== 'seedance25_flash_wait_prompt'
    || (!apiFinder26 && !floraKling45)
    || !draft.seedance25FlashDraftId) return;
  const provider = draft.seedance25FlashProvider;
  const maxChars = apiFinder26
    ? API_FINDER_SEEDANCE26_FLASH_MAX_PROMPT_CHARS
    : FLORA_KLING45_MAX_PROMPT_CHARS;
  const doc = ctx.message.document;
  try {
    validateSeedance25TxtDocument(doc, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  const draftId = draft.seedance25FlashDraftId;
  let buffer: Buffer;
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(doc.file_id));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 30_000,
      maxContentLength: maxChars * 4 + 3,
    });
    buffer = Buffer.from(response.data);
  } catch {
    const current = getSession(userId);
    if (current.mode === 'seedance25_flash_wait_prompt'
      && current.seedance25FlashDraftId === draftId
      && current.seedance25FlashProvider === 'api_finder_26_flash') {
      return ctx.reply(`File .txt tidak bisa diunduh atau terlalu besar. Kirim ulang UTF-8, maksimal ${maxChars.toLocaleString('id-ID')} karakter.`);
    }
    return;
  }
  const current = getSession(userId);
  if (current.mode !== 'seedance25_flash_wait_prompt'
    || current.seedance25FlashDraftId !== draftId
    || current.seedance25FlashProvider !== provider) return;
  let prompt: string;
  try {
    prompt = decodeSeedance25Txt(buffer, maxChars, true);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  return submitSeedance25FlashPrompt(ctx, prompt, floraKling45 ? 'Kling 4.5' : 'Seedance 2.6');
}

async function handleSeedance25FlashImage(ctx: any, fileId: string, fileSize?: number) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'seedance25_flash_wait_media' || !draft.seedance25FlashDraftId) return;
  const images = draft.seedance25FlashImageFileIds ?? [];
  const maxImages = draft.seedance25FlashProvider === 'p3_i2v'
    ? SEEDANCE25_P3_I2V_MAX_IMAGES
    : draft.seedance25FlashProvider === 'flora_kling45'
      ? 2
    : draft.seedance25FlashProvider === 'api_finder_26_flash'
      ? 10 : picsart.SEEDANCE25_FLASH_MAX_IMAGES;
  if (fileSize && fileSize > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per gambar referensi.');
  if (images.includes(fileId)) return ctx.reply('Gambar referensi ini sudah diterima.');
  if (images.length >= maxImages) {
    return ctx.reply(
      `Maksimal ${maxImages} gambar referensi.`,
      draft.seedance25FlashProvider === 'p3_i2v'
        ? seedance25P3I2vInputKeyboard(draft.seedance25Ratio)
        : draft.seedance25FlashProvider === 'flora_kling45'
          ? kling45InputKeyboard(draft.kling45Ratio)
          : draft.seedance25FlashProvider === 'api_finder_26_flash'
            ? seedance26InputKeyboard(draft.seedance26Ratio)
            : seedance25FlashInputKeyboard(draft.seedance25FlashRatio, draft.seedance25FlashProvider === 'picsart'),
    );
  }
  setSession(userId, { seedance25FlashImageFileIds: [...images, fileId] });
  const keyboard = draft.seedance25FlashProvider === 'p3_i2v'
    ? seedance25P3I2vInputKeyboard(draft.seedance25Ratio)
    : draft.seedance25FlashProvider === 'flora_kling45'
      ? kling45InputKeyboard(draft.kling45Ratio)
      : draft.seedance25FlashProvider === 'api_finder_26_flash'
        ? seedance26InputKeyboard(draft.seedance26Ratio)
        : seedance25FlashInputKeyboard(draft.seedance25FlashRatio, draft.seedance25FlashProvider === 'picsart');
  return ctx.reply(
    `✅ Gambar referensi ${images.length + 1}/${maxImages} diterima.\n` +
    (draft.seedance25FlashProvider === 'p3_i2v'
      ? 'Kirim gambar lain atau lanjut ke prompt.'
      : 'Kirim gambar, video, atau audio lain; atau lanjut ke prompt.'),
    keyboard,
  );
}

async function handleSeedance25FlashMedia(
  ctx: any,
  kind: 'video' | 'audio',
  file: { file_id: string; file_size?: number; mime_type?: string; duration?: number; file_name?: string },
) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  const draftId = draft.seedance25FlashDraftId;
  if (draft.mode !== 'seedance25_flash_wait_media' || !draftId) {
    return ctx.reply('Pilih Seedance 2.5 Flash atau P3 dari /menu untuk menambahkan referensi.');
  }
  if (draft.seedance25FlashProvider === 'p3_i2v' && kind === 'audio') {
    return ctx.reply(`${SEEDANCE25_P3_I2V_LABEL} hanya menerima foto; referensi audio tidak didukung.`,
      seedance25P3I2vInputKeyboard(draft.seedance25Ratio));
  }
  if (draft.seedance25FlashProvider === 'p3_i2v' && kind === 'video') {
    return ctx.reply(
      `${SEEDANCE25_P3_I2V_LABEL} tidak menerima video referensi. Kirim foto acuan.`,
      seedance25P3I2vInputKeyboard(draft.seedance25Ratio),
    );
  }
  if (draft.seedance25FlashProvider === 'flora_kling45') {
    return ctx.reply(
      'Kling 4.5 tidak menerima video atau audio referensi. Kirim maksimal 2 gambar (frame awal lalu frame akhir), atau lanjut tanpa gambar.',
      seedance25FlashInputKeyboard(draft.seedance25FlashRatio, true),
    );
  }
  const key = kind === 'video' ? 'seedance25FlashVideos' : 'seedance25FlashAudios';
  const apiFinder26 = draft.seedance25FlashProvider === 'api_finder_26_flash';
  const max = apiFinder26 ? 5
    : kind === 'video' ? picsart.SEEDANCE25_FLASH_MAX_VIDEOS : picsart.SEEDANCE25_FLASH_MAX_AUDIOS;
  const keyboard = draft.seedance25FlashProvider === 'p3_i2v'
    ? seedance25P3I2vInputKeyboard(draft.seedance25Ratio)
    : draft.seedance25FlashProvider === 'api_finder_26_flash'
      ? seedance26InputKeyboard(draft.seedance26Ratio)
      : seedance25FlashInputKeyboard(draft.seedance25FlashRatio, draft.seedance25FlashProvider === 'picsart');
  const existing = draft[key] ?? [];
  const maxReferenceSeconds = picsart.SEEDANCE25_FLASH_MAX_REFERENCE_SECONDS;
  if (existing.some(item => item.fileId === file.file_id)) return ctx.reply('Referensi ini sudah diterima.');
  if (existing.length >= max) return ctx.reply(`Maksimal ${max} referensi ${kind}.`, keyboard);
  if (file.file_size && file.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per file referensi.');
  if (file.duration && file.duration > maxReferenceSeconds) return ctx.reply(`Durasi referensi maksimal ${maxReferenceSeconds} detik.`);
  setSession(userId, { seedance25FlashPendingUploads: (draft.seedance25FlashPendingUploads ?? 0) + 1 });
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(file.file_id));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 60_000,
      maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
    });
    const duration = await inspectSeedance25Media(Buffer.from(response.data), kind);
    const current = getSession(userId);
    if (current.mode !== 'seedance25_flash_wait_media' || current.seedance25FlashDraftId !== draftId) return;
    const items = current[key] ?? [];
    if (items.some(item => item.fileId === file.file_id)) return ctx.reply('Referensi ini sudah diterima.');
    if (items.length >= max) return ctx.reply(`Maksimal ${max} referensi ${kind}.`, keyboard);
    if (items.reduce((sum, item) => sum + item.duration, 0) + duration > maxReferenceSeconds) {
      return ctx.reply(`Total durasi referensi ${kind} maksimal ${maxReferenceSeconds} detik.`);
    }
    const media = {
      fileId: file.file_id,
      mime: kind === 'audio' ? seedanceAudioMime(file) : file.mime_type ?? 'video/mp4',
      duration,
    };
    setSession(userId, { [key]: [...items, media] });
    return ctx.reply(
      `✅ Referensi ${kind} ke-${items.length + 1} diterima (${duration.toFixed(1)} detik).\n` +
      'Kirim referensi lain atau lanjut ke prompt.',
      keyboard,
    );
  } catch {
    const current = getSession(userId);
    if (current.mode === 'seedance25_flash_wait_media' && current.seedance25FlashDraftId === draftId) {
      return ctx.reply(
        `❌ Referensi tidak bisa dibaca. Gunakan video/audio valid, maksimal 19MB dan ${maxReferenceSeconds} detik.`,
        keyboard,
      );
    }
  } finally {
    const current = getSession(userId);
    if (current.seedance25FlashDraftId === draftId) {
      setSession(userId, {
        seedance25FlashPendingUploads: Math.max(0, (current.seedance25FlashPendingUploads ?? 1) - 1),
      });
    }
  }
}

async function handleSeedance25Reference(
  ctx: any, kind: 'video' | 'audio',
  file: { file_id: string; file_size?: number; mime_type?: string; duration?: number; file_name?: string },
) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode === 'oneover_wait_image' && draft.seedance25Settings?.provider === 'oneover') {
    return ctx.reply(
      `Seedance 2.5 menerima hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} foto referensi; video/audio referensi tidak didukung.`,
    );
  }
  if (draft.mode !== 'oneover_wait_image' || draft.seedance25Step !== 'media'
    || !['picsart', 'venice'].includes(draft.seedance25Settings?.provider ?? '') || draft.seedance25Settings?.mode !== 'reference') {
    return ctx.reply('Mulai ulang Seedance 2.5 dari /menu untuk menambahkan referensi.');
  }
  const key = kind === 'video' ? 'seedance25Videos' : 'seedance25Audios';
  const max = kind === 'video' ? SEEDANCE25_MAX_VIDEOS : SEEDANCE25_MAX_AUDIOS;
  const existing = draft[key] ?? [];
  if (existing.some(item => item.fileId === file.file_id)) return ctx.reply('Referensi ini sudah diterima.');
  if (existing.length >= max) return ctx.reply(`Maksimal ${max} referensi ${kind}.`, seedance25InputKeyboard(draft.seedance25Settings.provider));
  if (draft.seedance25Settings.provider === 'venice' && kind === 'audio' && file.file_size && file.file_size > 15 * 1024 * 1024) {
    return ctx.reply('Audio referensi maksimal 15MB per file.');
  }
  if (file.file_size && file.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per file referensi.');
  if (file.duration && file.duration > SEEDANCE25_MAX_REFERENCE_SECONDS) return ctx.reply('Durasi referensi maksimal 30 detik.');
  // Preserve the immutable wizard settings identity across async file reads.
  // Pending reads block "done"; /menu or a new draft invalidates their results.
  const identity = draft.seedance25Settings;
  setSession(userId, { seedance25PendingUploads: (draft.seedance25PendingUploads ?? 0) + 1 });
  try {
    const link = await ctx.telegram.getFileLink(file.file_id);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60000, maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
    });
    const duration = await inspectSeedance25Media(Buffer.from(response.data), kind);
    if (identity.provider === 'venice' && duration < 2) return ctx.reply('Durasi referensi minimal 2 detik. File tidak ditambahkan.');
    const current = getSession(userId);
    if (current.mode !== 'oneover_wait_image' || current.seedance25Settings !== identity) return;
    const items = current[key] ?? [];
    if (items.some(item => item.fileId === file.file_id)) return ctx.reply('Referensi ini sudah diterima.');
    if (items.length >= max) return ctx.reply(`Maksimal ${max} referensi ${kind}.`);
    if (items.reduce((sum, item) => sum + item.duration, 0) + duration > SEEDANCE25_MAX_REFERENCE_SECONDS) {
      return ctx.reply(`Total durasi referensi ${kind} maksimal 30 detik. File terakhir tidak ditambahkan.`);
    }
    const media = { fileId: file.file_id, mime: kind === 'audio' ? seedanceAudioMime(file) : file.mime_type ?? 'video/mp4', duration };
    setSession(userId, { [key]: [...items, media] });
    return ctx.reply(`✅ ${kind === 'video' ? 'Video' : 'Audio'} referensi ke-${items.length + 1} diterima.\nKirim referensi berikutnya atau tekan lanjut.`, seedance25InputKeyboard(identity.provider));
  } catch {
    const current = getSession(userId);
    if (current.seedance25Settings === identity && current.mode === 'oneover_wait_image') {
      return ctx.reply('❌ Referensi tidak bisa dibaca. Maksimal 19MB dan 30 detik. Gunakan MP4 untuk video atau MP3/M4A/WAV/OGG untuk audio.', seedance25InputKeyboard(identity.provider));
    }
  } finally {
    const current = getSession(userId);
    if (current.seedance25Settings === identity) {
      setSession(userId, { seedance25PendingUploads: Math.max(0, (current.seedance25PendingUploads ?? 1) - 1) });
    }
  }
}

async function handleFloraSeedance2VideoInput(
  ctx: any,
  file: { file_id: string; file_size?: number; mime_type?: string; file_name?: string },
) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (!['flora_seedance_2_480_wait_image', 'flora_seedance_2_480_wait_prompt'].includes(draft.mode)
    || !draft.floraSeedance2480DraftId) return;
  if (draft.floraSeedance2480VideoPending) return ctx.reply('Video sebelumnya masih diperiksa. Tunggu sebentar.');
  if (file.file_size && file.file_size > SEEDANCE25_MAX_MEDIA_BYTES) {
    return ctx.reply('Video input maksimal 19MB. Kompres video atau kirim file lebih kecil.');
  }
  if (file.mime_type !== 'video/mp4'
    && !((!file.mime_type || file.mime_type === 'application/octet-stream') && /\.mp4$/i.test(file.file_name ?? ''))) {
    return ctx.reply('Kirim video MP4 atau foto acuan.');
  }
  const draftId = draft.floraSeedance2480DraftId;
  setSession(userId, { floraSeedance2480VideoPending: true });
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(file.file_id));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 60_000, maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
    });
    const bytes = Buffer.from(response.data);
    if (!bytes.length || bytes.length > SEEDANCE25_MAX_MEDIA_BYTES) throw Error('INVALID_VIDEO');
    const facts = await inspectFloraUpscaleVideo(bytes);
    const current = getSession(userId);
    if (!['flora_seedance_2_480_wait_image', 'flora_seedance_2_480_wait_prompt'].includes(current.mode)
      || current.floraSeedance2480DraftId !== draftId) return;
    setSession(userId, {
      mode: 'flora_seedance_2_480_wait_prompt',
      floraSeedance2480VideoFileId: file.file_id,
      floraSeedance2480VideoMime: 'video/mp4',
      floraSeedance2480VideoPending: false,
    });
    return ctx.reply(
      `✅ Video input diterima (${facts.duration.toFixed(1)} detik). ` +
      (current.floraSeedance2480ImageFileIds?.length || current.floraSeedance2480ImageUrl
        ? 'Foto + video siap digabung. Kirim prompt untuk mengarahkan hasil.\n\n'
        : 'Kirim foto karakter jika ingin foto + video, atau kirim prompt untuk video saja.\n\n') +
      `Hasil 15 detik; harga tetap ${formatRupiah(MODEL_PRICES.flora_seedance_2_480)}. Ketersediaan mode video diperiksa sebelum generate.`,
    );
  } catch {
    const current = getSession(userId);
    if (['flora_seedance_2_480_wait_image', 'flora_seedance_2_480_wait_prompt'].includes(current.mode)
      && current.floraSeedance2480DraftId === draftId) {
      return ctx.reply('Video tidak bisa dibaca. Kirim MP4 yang valid, maksimal 19MB, atau kirim foto acuan.');
    }
  } finally {
    if (getSession(userId).floraSeedance2480DraftId === draftId) {
      setSession(userId, { floraSeedance2480VideoPending: false });
    }
  }
}

async function handleFloraSeedance25VideoReference(
  ctx: any,
  file: { file_id: string; file_size?: number; mime_type?: string; file_name?: string },
) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'flora_seedance_2_5_480_wait_video') {
    return ctx.reply('Mulai ulang Seedance 2.5 Uncensored dari /menu untuk menambahkan video referensi.');
  }
  if (draft.floraSeedance25480VideoPending) return ctx.reply('Video referensi sebelumnya masih diperiksa.');
  if (file.file_size && file.file_size > SEEDANCE25_MAX_MEDIA_BYTES) {
    return ctx.reply('Video referensi maksimal 19MB. Kompres videonya atau kirim file lebih kecil.');
  }
  const isMp4 = file.mime_type === 'video/mp4'
    || (file.mime_type === 'application/octet-stream' && /\.mp4$/i.test(file.file_name ?? ''))
    || (!file.mime_type && /\.mp4$/i.test(file.file_name ?? ''));
  if (!isMp4) return ctx.reply('Gunakan file video MP4 sebagai referensi.');
  const draftId = draft.floraSeedance25480DraftId;
  if (!draftId) return ctx.reply('Sesi referensi sudah tidak aktif. Mulai lagi dari /menu.');

  setSession(userId, { floraSeedance25480VideoPending: true });
  try {
    const link = await retryTelegramFileRead<{ href: string }>(() => ctx.telegram.getFileLink(file.file_id));
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 60_000,
      maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
    });
    const duration = await inspectFloraSeedance25Video(Buffer.from(response.data));
    const current = getSession(userId);
    if (
      current.mode !== 'flora_seedance_2_5_480_wait_video'
      || current.floraSeedance25480DraftId !== draftId
    ) return;
    setSession(userId, {
      mode: 'flora_seedance_2_5_480_wait_duration',
      floraSeedance25480VideoFileId: file.file_id,
      floraSeedance25480VideoMime: 'video/mp4',
      floraSeedance25480VideoDuration: duration,
      floraSeedance25480VideoPending: false,
    });
    return ctx.reply(
      `✅ Video referensi diterima (${duration.toFixed(1)} detik).\n\n` +
      '*Langkah 4:* Pilih durasi dan harga video:',
      { parse_mode: 'Markdown', ...floraSeedance25DurationKeyboard() }
    );
  } catch {
    const current = getSession(userId);
    if (
      current.mode === 'flora_seedance_2_5_480_wait_video'
      && current.floraSeedance25480DraftId === draftId
    ) {
      return ctx.reply('Video referensi harus MP4 yang valid dan berdurasi minimal 1,8 detik. Batas file 19MB; kirim ulang video yang sesuai.');
    }
  } finally {
    const current = getSession(userId);
    if (current.floraSeedance25480DraftId === draftId) {
      setSession(userId, { floraSeedance25480VideoPending: false });
    }
  }
}

// Label model gambar berdasarkan session aktif (dipakai di beberapa langkah wizard).
function imgLabelFor(userId: number): string {
  const model = getSession(userId).imgModel;
  const entry = Object.values(IMG_MODELS).find((m) => m.model === model);
  return entry ? `*${entry.label}*` : '*Nano Banana*';
}

// ─── Shared photo/image handler ───────────────────────────────────────────────

async function submitPicsartI2vPrompt(ctx: any, rawPrompt: string, expectedDraft?: Session) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'picsart_i2v_wait_prompt' || (expectedDraft && draft !== expectedDraft)) return;
  if (!draft.dbUserId && !await requireLogin(ctx)) return;
  const activeDraft = getSession(userId);
  if (activeDraft.mode !== 'picsart_i2v_wait_prompt' || (expectedDraft && activeDraft !== expectedDraft)) return;
  if (activeDraft.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima.');
  const audioRefs = isSeedance2I2vModel(activeDraft.picsartI2vModel!) ? activeDraft.seedanceAudioDraft?.refs ?? [] : [];
  if (activeDraft.picsartI2vModel === 'wan_v3' && activeDraft.picsartI2vPendingImages) {
    return ctx.reply('Tunggu semua referensi selesai diperiksa.');
  }
  const model = activeDraft.picsartI2vModel;
  let prompt = rawPrompt.trim();
  try {
    if (model === 'kling_v4_regular' || model === 'kling_v4_frames') prompt = validateKling4ProPrompt(rawPrompt);
    else if (model === 'wan_v3') prompt = validateOneOverWan3Prompt(rawPrompt);
    else if (model === 'happywan' && prompt.length > picsart.HAPPYWAN_MAX_PROMPT_CHARS) {
      throw Error(`Prompt HappyWAN maksimal ${picsart.HAPPYWAN_MAX_PROMPT_CHARS.toLocaleString('id-ID')} karakter.`);
    }
    else if (!prompt) throw Error('Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
  } catch (error: any) { return ctx.reply(error.message); }
  const imageUrls = model === 'wan_v3' ? [] : activeDraft.picsartI2vImageUrls?.length
    ? activeDraft.picsartI2vImageUrls
    : activeDraft.picsartI2vImageUrl ? [activeDraft.picsartI2vImageUrl] : [];
  const imageFileIds = model && isSeedance2I2vModel(model) ? [...(activeDraft.picsartSeedanceImageFileIds ?? [])] : [];
  if (model && isSeedance2I2vModel(model)) {
    try { validateSeedanceImageMentions(prompt, imageFileIds.length || imageUrls.length); }
    catch (error: any) { return ctx.reply(error.message); }
  }
  const referenceModel = model === 'kling_v4' || model === 'kling_v4_omni';
  const videoFileId = referenceModel ? activeDraft.picsartI2vVideoFileId : undefined;
  const referType = referenceModel ? activeDraft.picsartI2vVideoMode ?? 'feature' : undefined;
  if (!activeDraft.dbUserId || !model || !isPicsartI2vModelKey(model)
    || (model !== 'kling_v4_t2v' && model !== 'kling_v45_t2v' && model !== 'wan_v3' && model !== 'happywan'
      && imageUrls.length === 0 && imageFileIds.length === 0 && !videoFileId)
    || (model === 'happywan' && imageUrls.length > picsart.HAPPYWAN_MAX_IMAGES)
    || ((model === 'kling_v4_t2v' || model === 'kling_v45_t2v') && imageUrls.length > 0)
    || (model === 'kling_v45_i2v' && imageUrls.length !== 1)
    || (model === 'kling_v4_regular' && imageUrls.length !== 1)
    || (model === 'kling_v4_frames' && imageUrls.length !== 2)) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Sesi tidak lengkap. Mulai lagi dari /menu.');
  }
  const cooldownMs = getCooldownRemainingMs(userId);
  if (cooldownMs > 0) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
  }
  const cfg = picsart.PICSART_I2V_MODELS[model];
  const ratio = activeDraft.picsartI2vRatio;
  const happyWanAspectRatio = activeDraft.picsartI2vHappyWanAspectRatio;
  const duration = activeDraft.picsartI2vDuration;
  const kling4 = ['kling_v4', 'kling_v4_t2v', 'kling_v4_omni', 'kling_v4_regular', 'kling_v4_frames'].includes(model);
  const kling45 = model === 'kling_v45_i2v' || model === 'kling_v45_t2v';
  if (kling4 && model !== 'kling_v4_omni' && !picsart.kling4DurationsForModel(model).includes(duration as Kling4Duration)) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Durasi video belum dipilih. Mulai lagi dari /menu.');
  }
  if ((kling4 || kling45 || ['wan_v3', 'ltx_pro', 'ltx_fast', 'creatify_boreal'].includes(model)) && !ratio) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Rasio video belum dipilih. Mulai lagi dari /menu.');
  }
  if (model === 'happywan' && !happyWanAspectRatio) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Pilihan rasio HappyWAN belum dipilih. Mulai lagi dari /menu.');
  }
  if (model === 'wan_v3') {
    try {
      if (!newtakeVideoReady || !newtakeVideoStore || !newtakeVideoWorker
        || !await newtakeAccountPool.hasPower(newtakeModel('wan3').maxPower)) {
        return ctx.reply('Wan 3.0 sementara tidak tersedia. Prompt belum dikirim; saldo belum dipotong.');
      }
    } catch {
      return ctx.reply('Wan 3.0 sementara tidak tersedia. Prompt belum dikirim; saldo belum dipotong.');
    }
  }
  const displayLabel = activeDraft.picsartI2vDisplayLabel;
  const priceKey = activeDraft.picsartI2vPriceKey;
  const publicLabel = displayLabel ?? cfg.label;
  const dbUserId = activeDraft.dbUserId;
  // Text and TXT claim the same draft synchronously before any status awaits.
  setSession(userId, {
    mode: 'idle', picsartI2vImageUrl: undefined, picsartI2vImageUrls: undefined,
    seedanceAudioDraft: undefined,
    picsartSeedanceImageFileIds: undefined,
    picsartI2vFrameMessageIds: undefined, picsartI2vRatio: undefined, picsartI2vHappyWanAspectRatio: undefined,
    picsartI2vVideoFileId: undefined, picsartI2vVideoMode: undefined,
    picsartI2vDraftId: undefined, picsartI2vPendingImages: 0,
    picsartI2vDuration: undefined, picsartI2vDisplayLabel: undefined, picsartI2vPriceKey: undefined,
  });
  const statusMsg = await ctx.reply(
    `⏳ Memproses ${publicLabel}${model === 'wan_v3' ? ' (30 detik · 1080p)' : ''}...\nHasil dikirim otomatis (${kling4 || kling45 ? 'biasanya 5–30' : 'biasanya 3–10'} menit).`,
    { parse_mode: 'Markdown' }
  );
  if (model === 'wan_v3') {
    runNewtakeWan3(ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt, ratio ?? '9:16')
      .catch(() => console.error(`[${userId}] Wan 3.0 queue failed; details withheld`));
  } else {
    runPicsartI2v(ctx.chat.id, userId, dbUserId, statusMsg.message_id, prompt, {
      model, imageUrls, ratio, happyWanAspectRatio, duration, displayLabel, priceKey, videoFileId, referType, audioRefs,
      ...(imageFileIds.length ? { imageFileIds } : {}),
    }).catch(e => console.error(`[${userId}] ${publicLabel} error:`, e.message));
  }
}

async function handleKling4ProTxt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'picsart_i2v_wait_prompt'
    || !['kling_v4_regular', 'kling_v4_frames'].includes(draft.picsartI2vModel ?? '')) return;
  try {
    validateKling4ProTxtDocument(ctx.message.document);
  } catch (error: any) { return ctx.reply(error.message); }
  let bytes: Buffer;
  try {
    const link = await ctx.telegram.getFileLink(ctx.message.document.file_id);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer', timeout: 30000, maxContentLength: KLING4_PRO_MAX_TXT_BYTES,
    });
    bytes = Buffer.from(response.data);
  } catch {
    // Telegram URLs contain bot credentials; never log their errors/configs.
    if (getSession(userId) === draft) return ctx.reply('File .txt tidak bisa dibaca atau terlalu besar. Kirim ulang file UTF-8.');
    return;
  }
  if (getSession(userId) !== draft) return;
  let prompt: string;
  try { prompt = decodeKling4ProTxt(bytes); }
  catch (error: any) { return ctx.reply(error.message); }
  return submitPicsartI2vPrompt(ctx, prompt, draft);
}

async function handleOneOverWan3Txt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'picsart_i2v_wait_prompt' || draft.picsartI2vModel !== 'wan_v3') return;
  const maxChars = ONEOVER_WAN3_PROMPT_LIMIT;
  try {
    validateSeedance25TxtDocument(ctx.message.document, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  let bytes: Buffer;
  try {
    const link = await ctx.telegram.getFileLink(ctx.message.document.file_id);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 30_000,
      maxContentLength: maxChars * 4 + 3,
    });
    bytes = Buffer.from(response.data);
  } catch {
    if (getSession(userId) === draft) return ctx.reply('File .txt tidak bisa dibaca atau terlalu besar. Maksimal 15.000 karakter UTF-8.');
    return;
  }
  if (getSession(userId) !== draft) return;
  let prompt: string;
  try {
    prompt = decodeSeedance25Txt(bytes, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  return submitPicsartI2vPrompt(ctx, prompt, draft);
}

async function handleHappyWanTxt(ctx: any) {
  const userId = ctx.from.id;
  const draft = getSession(userId);
  if (draft.mode !== 'picsart_i2v_wait_prompt' || draft.picsartI2vModel !== 'happywan') return;
  const maxChars = picsart.HAPPYWAN_MAX_PROMPT_CHARS;
  try {
    validateSeedance25TxtDocument(ctx.message.document, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  let bytes: Buffer;
  try {
    const link = await ctx.telegram.getFileLink(ctx.message.document.file_id);
    const response = await telegramHttp.get(link.href, {
      responseType: 'arraybuffer',
      timeout: 30_000,
      maxContentLength: maxChars * 4 + 3,
    });
    bytes = Buffer.from(response.data);
  } catch {
    if (getSession(userId) === draft) return ctx.reply('File .txt HappyWAN tidak bisa dibaca atau terlalu besar. Maksimal 20.000 karakter UTF-8.');
    return;
  }
  if (getSession(userId) !== draft) return;
  let prompt: string;
  try {
    prompt = decodeSeedance25Txt(bytes, maxChars);
  } catch (error: any) {
    return ctx.reply(error.message);
  }
  return submitPicsartI2vPrompt(ctx, prompt, draft);
}

async function handleImageInput(ctx: any, fileUrl: string, fileId?: string, fileSize?: number) {
  const userId = ctx.from.id;
  const session = getSession(userId);

  if (session.mode === 'picsart_i2v_wait_prompt' && session.picsartI2vModel === 'happywan') {
    return ctx.reply('Langkah gambar HappyWAN sudah selesai. Kirim prompt teks atau file .txt; mulai lagi dari /menu jika ingin mengganti gambar.');
  }

  if (session.mode === 'lipsync_wait_media') {
    if (session.lipsyncMediaType !== 'image' || !fileId) {
      return ctx.reply('⚠️ Model ini membutuhkan *video*. Kirim video, atau /menu untuk batal.', { parse_mode: 'Markdown' });
    }
    setSession(userId, { lipsyncMediaFileId: fileId, mode: 'lipsync_wait_audio' });
    return ctx.reply(
      '✅ Foto diterima!\n\n*Langkah terakhir:* Kirim *file audio* (MP3, M4A, WAV, atau voice note) untuk sinkronisasi bibir.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'seedance_mini_edit_wait_image') {
    if (!fileId || !session.seedanceMiniEditVideoFileId) {
      return ctx.reply('⚠️ Foto tidak bisa dibaca. Kirim ulang foto JPG atau PNG.');
    }
    const ids = [...(session.seedanceMiniEditImageFileIds ?? []), fileId].slice(0, picsart.SEEDANCE_2_MINI_EDIT_MAX_IMAGES);
    const reachedLimit = ids.length >= picsart.SEEDANCE_2_MINI_EDIT_MAX_IMAGES;
    setSession(userId, { seedanceMiniEditImageFileIds: ids, mode: reachedLimit ? 'seedance_mini_edit_wait_prompt' : 'seedance_mini_edit_wait_image' });
    return ctx.reply(
      reachedLimit
        ? `✅ ${ids.length} foto acuan diterima (maksimal 5).\n\n*Langkah terakhir:* Kirim *prompt teks*.`
        : `✅ Foto acuan ke-${ids.length} diterima. Tambah foto lagi atau lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...(reachedLimit ? {} : seedanceMiniEditImageKeyboard(ids.length)) }
    );
  }

  if (session.mode === 'seedance_fast_edit_wait_image') {
    if (!fileId || !session.seedanceFastEditVideoFileId) {
      return ctx.reply('⚠️ Foto tidak bisa dibaca. Kirim ulang foto JPG atau PNG.');
    }
    const ids = [...(session.seedanceFastEditImageFileIds ?? []), fileId].slice(0, picsart.SEEDANCE_2_FAST_EDIT_MAX_IMAGES);
    const reachedLimit = ids.length >= picsart.SEEDANCE_2_FAST_EDIT_MAX_IMAGES;
    setSession(userId, { seedanceFastEditImageFileIds: ids, mode: reachedLimit ? 'seedance_fast_edit_wait_prompt' : 'seedance_fast_edit_wait_image' });
    return ctx.reply(
      reachedLimit
        ? `✅ ${ids.length} foto acuan diterima (maksimal 5).\n\n*Langkah terakhir:* Kirim *prompt teks*.`
        : `✅ Foto acuan ke-${ids.length} diterima. Tambah foto lagi atau lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...(reachedLimit ? {} : seedanceFastEditImageKeyboard(ids.length)) }
    );
  }

  if (session.mode === 'seedance_2_edit_wait_image') {
    if (!fileId || !session.seedance2EditVideoFileId) {
      return ctx.reply('⚠️ Foto tidak bisa dibaca. Kirim ulang foto JPG atau PNG.');
    }
    const ids = [...(session.seedance2EditImageFileIds ?? []), fileId].slice(0, picsart.SEEDANCE_2_EDIT_MAX_IMAGES);
    const reachedLimit = ids.length >= picsart.SEEDANCE_2_EDIT_MAX_IMAGES;
    setSession(userId, { seedance2EditImageFileIds: ids, mode: reachedLimit ? 'seedance_2_edit_wait_prompt' : 'seedance_2_edit_wait_image' });
    return ctx.reply(
      reachedLimit
        ? `✅ ${ids.length} foto acuan diterima (maksimal 5).\n\n*Langkah terakhir:* Kirim *prompt teks*.`
        : `✅ Foto acuan ke-${ids.length} diterima. Tambah foto lagi atau lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...(reachedLimit ? {} : seedance2EditImageKeyboard(ids.length)) }
    );
  }

  if (session.mode === 'kling_wait_prompt') {
    return ctx.reply(
      '⚠️ Sekarang giliran *prompt teks*. Kirim deskripsi gerakan/adegan, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'kling_wait_image') {
    setSession(userId, { characterUrl: fileUrl, klingCharacterFileId: fileId, mode: 'kling_wait_video' });
    return ctx.reply(
      '✅ Foto karakter diterima!\n\n' +
      '*Langkah 2:* Kirim *video referensi gerakan*.\n\n' +
      '⚠️ *Syarat video:*\n' +
      '• Orang terlihat jelas dalam video\n' +
      '• Durasi *maksimal 16 detik* (lebih dari itu ditolak)\n' +
      '• Maks ukuran file: 19MB',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode.startsWith('har_wait_')) {
    const draft = getSession(userId);
    if (draft.mode !== 'har_wait_image' || !draft.harModel) return ctx.reply('Foto tidak diperlukan di langkah ini. Selesaikan langkah yang diminta, atau /menu untuk batal.');
    const photo = ctx.message.photo.at(-1)!;
    if (photo.file_size && photo.file_size > 10 * 1024 * 1024) return ctx.reply('❌ Foto maksimal 10MB.');
    const cfg = HAR_MODELS[draft.harModel];
    if (cfg.needsVideo && (photo.width < 300 || photo.height < 300)) return ctx.reply('❌ Foto harus min. 300px.');
    setSession(userId, { harImageFileId: photo.file_id, mode: cfg.needsVideo ? 'har_wait_video' : 'har_wait_prompt' });
    return ctx.reply(cfg.needsVideo
      ? '✅ Foto diterima. Sekarang kirim video referensi gerakan (3–15 detik, maksimal 15MB).'
      : '✅ Foto diterima. Sekarang kirim prompt untuk mengarahkan hasil.');
  }

  if (session.mode === 'klingv3std_wait_prompt' || session.mode === 'klingv3std_wait_video') {
    return ctx.reply(session.mode === 'klingv3std_wait_prompt'
      ? 'Video sudah diterima. Kirim prompt teks atau ketik - untuk lewati.'
      : 'Foto sudah diterima. Kirim video referensi gerakan.');
  }
  if (session.mode === 'klingv3std_wait_image') {
    const photo = ctx.message.photo.at(-1)!;
    if ((photo.file_size && photo.file_size > KLING_V3_STANDARD.maxImageBytes) || photo.width < 300 || photo.height < 300) {
      return ctx.reply('❌ Foto harus min. 300px dan maksimal 10MB.');
    }
    setSession(userId, { klingV3StdImageFileId: photo.file_id, mode: 'klingv3std_wait_video' });
    return ctx.reply('✅ Foto diterima. Langkah 2: Kirim video referensi gerakan 3–30 detik (maksimal 15MB).');
  }

  if (session.mode === 'klingp4_wait_prompt' || session.mode === 'klingp4_wait_video') {
    return ctx.reply(session.mode === 'klingp4_wait_prompt'
      ? 'Video referensi sudah diterima. Kirim prompt teks atau ketik - untuk lewati.'
      : 'Foto karakter sudah diterima. Sekarang kirim video referensi gerakan.');
  }
  if (session.mode === 'klingp4_wait_image') {
    const photo = ctx.message.photo.at(-1)!;
    if ((photo.file_size && photo.file_size > KLING_P4.maxImageBytes) || photo.width < 300 || photo.height < 300) {
      return ctx.reply('❌ Foto harus min. 300px dan maksimal 10MB. Kirim foto lain.');
    }
    setSession(userId, { klingP4ImageFileId: photo.file_id, mode: 'klingp4_wait_video' });
    return ctx.reply(`✅ Foto karakter diterima!\n\nLangkah 2: Kirim video referensi gerakan ${KLING_P4.minSeconds}–${KLING_P4.maxSeconds} detik (maksimal 15MB).`);
  }

  if (session.mode === 'klingp2_wait_prompt') {
    return ctx.reply(
      '⚠️ Sekarang giliran *prompt teks*. Kirim deskripsi gerakan/adegan, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp2_wait_image') {
    const photo = ctx.message?.photo?.at(-1);
    if ((photo?.file_size ?? ctx.message?.document?.file_size ?? 0) > 10 * 1024 * 1024) return ctx.reply('❌ Foto maksimal 10MB.');
    if (photo && (photo.width < 300 || photo.height < 300)) return ctx.reply('❌ Foto harus min. 300px.');
    setSession(userId, { characterUrlP2: fileUrl, klingP2ImageFileId: fileId, mode: 'klingp2_wait_video' });
    return ctx.reply(
      '✅ Foto karakter diterima!\n\n' +
      '*Langkah 2:* Kirim *video referensi gerakan*.\n\n' +
      '⚠️ *Syarat video:*\n' +
      '• Orang terlihat jelas dalam video\n' +
      '• Durasi *3–30 detik*\n' +
      '• Maks ukuran file: 15MB',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp3_wait_prompt') {
    return ctx.reply(
      '⚠️ Sekarang giliran *prompt teks*. Kirim deskripsi gerakan/adegan, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp3_wait_image') {
    const photo = ctx.message?.photo?.at(-1);
    if ((photo?.file_size ?? ctx.message?.document?.file_size ?? 0) > 10 * 1024 * 1024) return ctx.reply('❌ Foto maksimal 10MB.');
    if (photo && (photo.width < 300 || photo.height < 300)) return ctx.reply('❌ Foto harus min. 300px.');
    setSession(userId, { characterUrlP3: fileUrl, klingP3ImageFileId: fileId, mode: 'klingp3_wait_video' });
    return ctx.reply(
      '✅ Foto karakter diterima!\n\n' +
      '*Langkah 2:* Kirim *video referensi gerakan*.\n\n' +
      '⚠️ *Syarat video:*\n' +
      '• Orang terlihat jelas dalam video\n' +
      '• Durasi *3–30 detik*\n' +
      '• Maks ukuran file: 15MB',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'rw_wait_image') {
    setSession(userId, { rwImageUrl: fileUrl, mode: 'rw_wait_prompt' });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'minimax_h3_wait_start_frame') {
    if (session.minimaxH3InputMode === 'start_end') {
      setSession(userId, {
        minimaxH3StartFrameUrl: fileUrl,
        mode: 'minimax_h3_wait_end_frame',
      });
      return ctx.reply(
        '✅ Frame awal diterima!\n\n*Langkah berikutnya:* Kirim *foto frame akhir*.',
        { parse_mode: 'Markdown' }
      );
    }
    if (session.minimaxH3InputMode === 'reference_video') {
      setSession(userId, {
        minimaxH3StartFrameUrl: fileUrl,
        mode: 'minimax_h3_wait_reference_video',
      });
      return ctx.reply(
        '✅ Gambar acuan diterima!\n\n*Langkah berikutnya:* Kirim *video referensi* yang ingin diikuti.',
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, {
      minimaxH3StartFrameUrl: fileUrl,
      mode: 'minimax_h3_wait_prompt',
    });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'minimax_h3_wait_end_frame') {
    setSession(userId, {
      minimaxH3EndFrameUrl: fileUrl,
      mode: 'minimax_h3_wait_prompt',
    });
    return ctx.reply(
      '✅ Frame akhir diterima!\n\n*Langkah terakhir:* Kirim *prompt teks* untuk mengarahkan transisi dari frame awal ke frame akhir.',
      { parse_mode: 'Markdown' }
    );
  }

  if (['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(session.mode)
    && isSeedance2I2vModel(session.picsartI2vModel!) && fileId) {
    if (fileUrl) return ctx.reply('Proses foto sebelumnya sudah tidak aktif. Kirim ulang gambar untuk pilihan yang sekarang.');
    const ids = session.picsartSeedanceImageFileIds ?? [];
    const max = maxPicsartI2vImages(session.picsartI2vModel!);
    if (ids.includes(fileId)) return ctx.reply(`Gambar ini sudah diterima sebagai @${ids.indexOf(fileId) + 1}.`);
    if (ids.length >= max) return ctx.reply(`Maksimal ${max} gambar. ${seedanceImageLabels(ids.length)} Kirim prompt atau /menu untuk mulai ulang.`);
    const next = [...ids, fileId];
    setSession(userId, {
      picsartSeedanceImageFileIds: next, picsartI2vImageUrl: undefined, picsartI2vImageUrls: [],
      mode: next.length >= max ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image',
    });
    return ctx.reply(`Gambar @${next.length} diterima.\n${seedanceImageLabels(next.length)}\n` +
      `${SEEDANCE_IMAGE_LABEL_HELP}\nKirim gambar berikutnya (maksimal ${max}), audio opsional, atau lanjut ke prompt.`,
      picsartI2vAddPhotoKeyboard(next.length, session.picsartI2vModel));
  }

  if (session.mode === 'picsart_i2v_wait_image') {
    const model = session.picsartI2vModel;
    if (!model || !isPicsartI2vModelKey(model)) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Model tidak ditemukan. Mulai lagi dari /menu.');
    }
    const cfg = picsart.PICSART_I2V_MODELS[model];
    if (model === 'kling_v4_regular' || model === 'kling_v4_frames') {
      if (ctx.message?.media_group_id) return ctx.reply('Kirim gambar satu per satu, bukan album, agar urutan start dan end frame tidak tertukar.');
      const messageId = ctx.message?.message_id;
      const received = session.picsartI2vFrameMessageIds ?? [];
      if (messageId && received.includes(messageId)) return;
      const imageUrls = [...(session.picsartI2vImageUrls ?? []), fileUrl];
      const required = model === 'kling_v4_frames' ? 2 : 1;
      if (imageUrls.length > required) return;
      const complete = imageUrls.length === required;
      setSession(userId, {
        picsartI2vImageUrl: imageUrls[0], picsartI2vImageUrls: imageUrls,
        picsartI2vFrameMessageIds: messageId ? [...received, messageId] : received,
        mode: complete ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image',
      });
      return ctx.reply(complete
        ? `✅ ${required === 2 ? 'Start dan end frame' : 'Start frame'} diterima untuk ${cfg.label}.\n\nLangkah terakhir: ${KLING4_PRO_PROMPT_HELP}`
        : '✅ Start frame diterima.\nSekarang kirim gambar akhir (end frame). Wajib sebelum lanjut ke prompt.');
    }
    const displayLabel = session.picsartI2vDisplayLabel ?? cfg.label;
    const settingsLabel = (
      model === 'ltx_pro'
      || model === 'ltx_fast'
      || model === 'creatify_boreal'
      || model === 'seedance_2_mini'
      || model === 'seedance_2_fast'
      || model === 'seedance_2'
      || model === 'wan_v3'
      || model === 'happywan'
      || model === 'pixverse_v6'
      || model === 'pixverse_v7_fusion'
      || model === 'kling_v4'
      || model === 'kling_v4_omni'
      || model === 'kling_v45_i2v'
      || model === 'kling_v45_t2v'
    ) && session.picsartI2vRatio
      ? `${session.picsartI2vRatio} · ${cfg.settingsLabel}`
      : cfg.settingsLabel;
    const publicSettingsLabel = picsartI2vPublicSettings(model, settingsLabel, session.picsartI2vDuration);
    if (supportsMultiplePicsartI2vImages(model)) {
      const maxImages = maxPicsartI2vImages(model);
      const referenceModel = model === 'kling_v4' || model === 'kling_v4_omni';
      const received = session.picsartI2vFrameMessageIds ?? [];
      const messageId = ctx.message?.message_id;
      if (referenceModel && messageId && received.includes(messageId)) return;
      if (referenceModel && (session.picsartI2vImageUrls?.length ?? 0) >= maxImages) {
          return ctx.reply(`Maksimal ${maxImages} gambar referensi. Lanjut ke prompt untuk meneruskan.`, picsartI2vAddPhotoKeyboard(maxImages, model));
      }
      const imageUrls = [...(session.picsartI2vImageUrls ?? []), fileUrl]
        .slice(0, maxImages);
      const reachedLimit = !referenceModel && imageUrls.length >= maxImages;
      setSession(userId, {
        picsartI2vImageUrl: imageUrls[0],
        picsartI2vImageUrls: imageUrls,
        mode: reachedLimit ? 'picsart_i2v_wait_prompt' : 'picsart_i2v_wait_image',
        ...(referenceModel && messageId ? { picsartI2vFrameMessageIds: [...received, messageId] } : {}),
      });
      if (reachedLimit) {
        return ctx.reply(
          (model === 'kling_v3'
            ? `✅ Frame awal dan frame akhir untuk *${displayLabel}* diterima.\n\n`
            : `✅ ${maxImages} foto acuan untuk *${displayLabel}* diterima (maksimal ${maxImages}).\n\n`) +
          `Parameter: *${publicSettingsLabel}*\n\n` +
          '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
          { parse_mode: 'Markdown' }
        );
      }
      return ctx.reply(
        (model === 'kling_v3'
          ? `✅ Frame awal untuk *${displayLabel}* diterima!\n\nKirim frame akhir (opsional) atau lanjut ke prompt.`
          : `✅ Foto acuan ke-${imageUrls.length} untuk *${displayLabel}* diterima!\n\nKirim foto berikutnya (maksimal ${maxImages}) atau lanjut ke prompt.`),
        { parse_mode: 'Markdown', ...picsartI2vAddPhotoKeyboard(imageUrls.length, model) }
      );
    }
    setSession(userId, { picsartI2vImageUrl: fileUrl, mode: 'picsart_i2v_wait_prompt' });
    return ctx.reply(
      `✅ Foto acuan untuk *${displayLabel}* diterima!\n\n` +
      `Parameter: *${publicSettingsLabel}*\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'oneover_wait_image') {
    if (fileUrl) return ctx.reply('Proses foto sebelumnya sudah tidak aktif. Kirim ulang gambar untuk pilihan yang sekarang.');
    if (!fileId) return ctx.reply('⚠️ Foto tidak bisa dibaca. Kirim ulang foto JPG atau PNG.');
    if (!['picsart', 'venice', 'oneover'].includes(session.seedance25Settings?.provider ?? '') || session.seedance25Settings?.mode !== 'reference') {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('Sesi lama sudah tidak berlaku. Mulai lagi dari /menu.');
    }
    const max = session.seedance25Settings.provider === 'oneover'
      ? ONEOVER_SEEDANCE25_MAX_IMAGES : SEEDANCE25_MAX_IMAGES;
    const keyboard = seedance25InputKeyboard(session.seedance25Settings.provider);
    if (session.seedance25ImageFileIds?.includes(fileId)) return ctx.reply('Gambar ini sudah diterima.', keyboard);
    if ((session.seedance25ImageFileIds?.length ?? 0) >= max) {
      return ctx.reply(`Maksimal ${max} foto untuk mode ini. Tekan lanjut atau /menu untuk mengganti.`, keyboard);
    }
    const imageFileIds = [...(session.seedance25ImageFileIds ?? []), fileId]
      .slice(0, max);
    const imageFileSizes = session.seedance25ImageFileSizes ?? [];
    const totalImageBytes = imageFileSizes.reduce((sum, size) => sum + size, 0) + (fileSize ?? 0);
    if (session.seedance25Settings.provider === 'oneover' && totalImageBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
      return ctx.reply('Total ukuran foto referensi Seedance 2.5 maksimal 100MB.', keyboard);
    }
    const reachedLimit = imageFileIds.length >= max;
    setSession(userId, {
      oneoverImageUrl: imageFileIds[0],
      seedance25ImageFileIds: imageFileIds,
      seedance25ImageFileSizes: session.seedance25Settings.provider === 'oneover'
        ? [...imageFileSizes, fileSize ?? 0]
        : undefined,
      mode: 'oneover_wait_image',
    });
    if (reachedLimit) {
      return ctx.reply(
        `✅ ${imageFileIds.length} foto referensi diterima (maksimal ${max}).\n${seedanceImageLabels(imageFileIds.length)}\n\nTekan lanjut untuk mengisi prompt.`,
        { parse_mode: 'Markdown', ...keyboard }
      );
    }
    if (session.seedance25Settings.provider === 'oneover') {
      return ctx.reply(
        `✅ Foto @${imageFileIds.length} diterima.\n${seedanceImageLabels(imageFileIds.length)}\n` +
        `${SEEDANCE_IMAGE_LABEL_HELP}\n\nKirim foto berikutnya (maksimal ${max}) atau tekan lanjut.`,
        { parse_mode: 'Markdown', ...keyboard }
      );
    }
    return ctx.reply(
      `✅ Gambar @${imageFileIds.length} diterima.\n${seedanceImageLabels(imageFileIds.length)}\n${SEEDANCE_IMAGE_LABEL_HELP}\n\n` +
      `Kirim gambar berikutnya (maksimal ${max}), video/audio referensi, atau tekan tombol lanjut.`,
      { parse_mode: 'Markdown', ...keyboard }
    );
  }

  if (session.mode === 'kling21_wait_image') {
    setSession(userId, { kling21ImageUrl: fileUrl, mode: 'kling21_wait_prompt' });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'kling21p2_wait_image') {
    setSession(userId, { kling21P2ImageUrl: fileUrl, mode: 'kling21p2_wait_prompt' });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'gomni11_flora_wait_image') {
    setSession(userId, { gomni11FloraImageUrl: fileUrl, mode: 'gomni11_flora_wait_prompt' });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.gomni11FloraRatio ?? '16:9'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'china_video_wait_image') {
    setSession(userId, { chinaVideoImageUrl: fileUrl, mode: 'china_video_wait_prompt' });
    return ctx.reply('Foto acuan diterima. Kirim prompt teks untuk video kamu.');
  }

  if (session.mode === 'flora_seedance_2_480_wait_image' || session.mode === 'flora_seedance_2_480_wait_prompt') {
    if (session.floraSeedance2480VideoPending) return ctx.reply('Video masih diperiksa. Tunggu sebentar.');
    if (!fileId || !session.floraSeedance2480DraftId) return ctx.reply('Foto tidak bisa dibaca. Kirim ulang foto JPG/PNG.');
    const currentIds = session.floraSeedance2480ImageFileIds ?? [];
    if (currentIds.includes(fileId)) return ctx.reply(`Foto ini sudah diterima sebagai @${currentIds.indexOf(fileId) + 1}.`);
    if (currentIds.length >= FLORA_SEEDANCE2_MAX_IMAGES) return ctx.reply(`Maksimal ${FLORA_SEEDANCE2_MAX_IMAGES} foto. Kirim prompt atau /menu untuk mulai ulang.`);
    // File IDs are committed synchronously, before resolving/download/upload awaits.
    const ids = [...currentIds, fileId];
    setSession(userId, {
      floraSeedance2480ImageFileIds: ids,
      floraSeedance2480ImageUrl: undefined,
      mode: 'flora_seedance_2_480_wait_prompt',
    });
    return ctx.reply(
      `✅ Gambar *@${ids.length}* diterima! (Rasio: ${session.floraSeedance2480Ratio ?? '9:16'})\n\n` +
      `Referensi: ${ids.map((_, i) => `@${i + 1}`).join(', ')}.\n` +
      (session.floraSeedance2480VideoFileId ? 'Foto + video siap digabung.\n' : '') +
      `Kirim foto berikutnya (maksimal ${FLORA_SEEDANCE2_MAX_IMAGES}), video/audio opsional, atau prompt setelah semua foto diterima.\n\n` +
      (ids.length > 1 ? 'Contoh: Karakter di @1 memakai baju dari @2.' : 'Contoh: Karakter di @1 berjalan ke arah kamera.'),
      {
        parse_mode: 'Markdown',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('Tambah audio (opsional)', 'seedance_reference_audio')],
          ...(!session.floraSeedance2480VideoFileId ? [[
          Markup.button.callback('Tambah video referensi', `flora480_seedance_addvideo_${session.floraSeedance2480DraftId}`),
          ]] : []),
        ]),
      }
    );
  }

  if (session.mode === 'flora_seedance_2_5_480_wait_image') {
    setSession(userId, {
      floraSeedance25480ImageUrl: fileUrl,
      mode: 'flora_seedance_2_5_480_wait_video_choice',
    });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.floraSeedance25480Ratio ?? '9:16'})\n\n` +
      '*Langkah 3 (opsional):* Tambahkan 1 video referensi untuk gerakan, atau lanjut tanpa video.',
      {
        parse_mode: 'Markdown',
        ...floraSeedance25VideoChoiceKeyboard(),
      }
    );
  }

  if (session.mode === 'flora_minimax_h3_480_wait_image') {
    setSession(userId, {
      floraMinimaxH3480ImageUrl: fileUrl,
      mode: 'flora_minimax_h3_480_wait_prompt',
    });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.floraMinimaxH3480Ratio ?? '9:16'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'flora_wan_v3_480_wait_image') {
    setSession(userId, {
      floraWanV3480ImageUrl: fileUrl,
      mode: 'flora_wan_v3_480_wait_prompt',
    });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.floraWanV3480Ratio ?? '9:16'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'sora_wait_image') {
    setSession(userId, { soraImageUrl: fileUrl, mode: 'sora_wait_prompt' });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'veofast_wait_image') {
    setSession(userId, { veofastImageUrl: fileUrl, mode: 'veofast_wait_prompt' });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.veofastRatio ?? '16:9'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'veolite_wait_image') {
    setSession(userId, { veoliteImageUrl: fileUrl, mode: 'veolite_wait_prompt' });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.veoliteRatio ?? '16:9'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'veo31_wait_image') {
    setSession(userId, { veo31ImageUrl: fileUrl, mode: 'veo31_wait_prompt' });
    return ctx.reply(
      `✅ Foto acuan diterima! (Rasio: ${session.veo31Ratio ?? '16:9'})\n\n` +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'img_wait_image') {
    const modelConfig = Object.values(IMG_MODELS).find(model => model.model === session.imgModel);
    const maxImages = modelConfig?.maxImages ?? 2;
    const existing = session.imgImageUrls ?? [];
    if (existing.length >= maxImages) return ctx.reply(`⚠️ Maksimal ${maxImages} foto acuan.`);
    const urls = [...existing, fileUrl];
    if (urls.length >= maxImages) {
      setSession(userId, { imgImageUrls: urls, mode: 'img_wait_prompt' });
      return ctx.reply(
        `✅ ${urls.length} foto acuan diterima (maksimal ${maxImages}). (Rasio: ${session.imgRatio ?? '1:1'})\n\n` +
        '*Langkah terakhir:* Kirim *prompt teks* untuk gambar kamu (deskripsi gambar).',
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { imgImageUrls: urls });
    return ctx.reply(
      `✅ Foto acuan ke-${urls.length} diterima! (Rasio: ${session.imgRatio ?? '1:1'})\n\n` +
      `Kirim foto lagi (maksimal ${maxImages} foto) atau lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...imgAddPhotoKeyboard(urls.length, maxImages) }
    );
  }

  if (session.mode === 'gomni_wait_image') {
    if (session.gomniModel === '1.2') {
      const urls = [...(session.gomniImageUrls ?? []), fileUrl].slice(0, picsart.GEMINI_OMNI_12_MAX_IMAGES);
      const count = urls.length;
      setSession(userId, { gomniImageUrl: urls[0], gomniImageUrls: urls });
      if (count >= picsart.GEMINI_OMNI_12_MAX_IMAGES) {
        if (session.gomniInputMode === 'v2v') {
          setSession(userId, { mode: 'gomni_wait_video' });
          return ctx.reply(
            `✅ ${count} foto acuan diterima (maksimal ${picsart.GEMINI_OMNI_12_MAX_IMAGES}).\n\n*Langkah berikutnya:* Kirim *video referensi*.`,
            { parse_mode: 'Markdown' }
          );
        }
        setSession(userId, { mode: 'gomni_wait_prompt' });
        return ctx.reply(
          `✅ ${count} foto acuan diterima (maksimal ${picsart.GEMINI_OMNI_12_MAX_IMAGES}).\n\n*Langkah terakhir:* Kirim *prompt teks* untuk video kamu.`,
          { parse_mode: 'Markdown' }
        );
      }
      return ctx.reply(
        `✅ Foto acuan ke-${count} diterima.\n\nKamu bisa tambah foto (maksimal ${picsart.GEMINI_OMNI_12_MAX_IMAGES}) atau lanjut.`,
        { parse_mode: 'Markdown', ...gomniAddPhotoKeyboard(count, session.gomniInputMode === 'v2v') }
      );
    }
    if (session.gomniInputMode === 'v2v') {
      setSession(userId, { gomniImageUrl: fileUrl, mode: 'gomni_wait_video' });
      return ctx.reply(
        '✅ Foto acuan diterima!\n\n' +
        '*Langkah berikutnya:* Kirim *video referensi* (untuk acuan gerakan/gaya).',
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { gomniImageUrl: fileUrl, mode: 'gomni_wait_prompt' });
    return ctx.reply(
      '✅ Foto acuan diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'seedream_wait_image') {
    const urls = [...(session.seedreamImageUrls ?? []), fileUrl].slice(0, 2);
    if (urls.length >= 2) {
      setSession(userId, { seedreamImageUrls: urls, mode: 'seedream_wait_prompt' });
      return ctx.reply(
        `✅ 2 foto acuan diterima (maksimal 2).\n\n*Langkah terakhir:* Kirim *prompt teks* — deskripsikan perubahan/gaya yang kamu inginkan.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { seedreamImageUrls: urls });
    return ctx.reply(
      `✅ Foto acuan ke-1 diterima! (Rasio: ${session.seedreamRatio ?? '16:9'})\n\nKirim *1 foto lagi* atau langsung lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...seedreamAddPhotoKeyboard(urls.length) }
    );
  }

  if (session.mode === 'gptimg_wait_image') {
    const max = session.gptimgModel ? picsart.GPT_IMAGE_25_MAX_REFS : 2;
    if ((session.gptimgImageUrls?.length ?? 0) >= max)
      return ctx.reply(`⚠️ Maksimal ${max} foto acuan. Tekan Lanjut ke Prompt.`);
    const urls = [...(session.gptimgImageUrls ?? []), fileUrl];
    const label = session.gptimgModel ? gptimg25Label(session.gptimgModel) : 'GPT Image 2';
    if (urls.length >= max) {
      setSession(userId, { gptimgImageUrls: urls, mode: 'gptimg_wait_prompt' });
      return ctx.reply(
        `✅ ${max} foto acuan diterima (maksimal ${max}).\n\n*Langkah terakhir:* Kirim *prompt teks* — deskripsikan perubahan/gaya yang kamu inginkan.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { gptimgImageUrls: urls });
    return ctx.reply(
      `✅ ${label}: ${urls.length} foto acuan diterima (rasio ${session.gptimgRatio ?? '16:9'}).\n\nKirim foto berikutnya (maksimal ${max}) atau lanjut ke prompt.`,
      { parse_mode: 'Markdown', ...gptimgAddPhotoKeyboard(urls.length, max) }
    );
  }

  return ctx.reply('Pilih mode terlebih dahulu:', mainMenuKeyboard());
}

// ─── Photo handler ────────────────────────────────────────────────────────────

bot.on('photo', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const draft = getSession(ctx.from.id);
  const photo = ctx.message.photo[ctx.message.photo.length - 1];
  if (draft.mode === 'genjutsu') return genjutsuFlow.image(ctx, photo);
  if (['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(draft.mode) && draft.picsartI2vModel === 'wan_v3') {
    return ctx.reply('Wan 3.0 T2V tidak menerima foto referensi. Kirim prompt teks atau file .txt, atau /menu untuk batal.');
  }
  if (draft.mode === 'seedance25_flash_wait_media') {
    return handleSeedance25FlashImage(ctx, photo.file_id, photo.file_size);
  }
  if (['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(draft.mode) && isSeedance2I2vModel(draft.picsartI2vModel!)) {
    if (photo.file_size && photo.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per gambar referensi.');
    return handleImageInput(ctx, '', photo.file_id);
  }
  if (draft.mode === 'flora_seedance_2_480_wait_image' || draft.mode === 'flora_seedance_2_480_wait_prompt') {
    if (photo.file_size && photo.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per foto referensi.');
    return handleImageInput(ctx, '', photo.file_id);
  }
  if (draft.mode === 'oneover_wait_image') {
    if (photo.file_size && photo.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per file referensi.');
    return handleImageInput(ctx, '', photo.file_id, photo.file_size);
  }
  if (draft.mode === 'picsart_i2v_wait_image' && ['kling_v4', 'kling_v4_omni'].includes(draft.picsartI2vModel ?? '')) {
    return handleKling4ReferencePhoto(ctx, photo.file_id);
  }
  const fileLink = await ctx.telegram.getFileLink(photo.file_id);
  if (getSession(ctx.from.id).floraSeedance2480DraftId !== draft.floraSeedance2480DraftId
    && getSession(ctx.from.id).mode.startsWith('flora_seedance_2_480_')) return;
  const orderedKling4Frame = draft.mode === 'picsart_i2v_wait_image'
    && (draft.picsartI2vModel === 'kling_v4_regular' || draft.picsartI2vModel === 'kling_v4_frames');
  if ((draft.mode === 'china_video_wait_image' || orderedKling4Frame) && getSession(ctx.from.id) !== draft) {
    return ctx.reply('Proses foto sebelumnya sudah dibatalkan. Kirim foto untuk pilihan yang sedang aktif.');
  }
  await handleImageInput(ctx, fileLink.href, photo.file_id);
});

// ─── Video handler ────────────────────────────────────────────────────────────

bot.on('video', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const userId = ctx.from.id;
  const session = getSession(userId);
  const vid = ctx.message.video;
  if (session.mode === 'genjutsu') return genjutsuFlow.video(ctx, vid);
  const MAX_VIDEO_BYTES = 19 * 1024 * 1024; // 19MB — Telegram bot API limit is 20MB
  if (session.mode === 'seedance25_flash_wait_media') return handleSeedance25FlashMedia(ctx, 'video', vid);
  if (['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(session.mode) && session.picsartI2vModel === 'wan_v3') {
    return ctx.reply('Wan 3.0 T2V tidak menerima video referensi. Kirim prompt teks atau file .txt, atau /menu untuk batal.');
  }

  if (session.mode === 'flora_seedance_2_480_wait_image' || session.mode === 'flora_seedance_2_480_wait_prompt') {
    return handleFloraSeedance2VideoInput(ctx, { ...vid, mime_type: vid.mime_type ?? 'video/mp4' });
  }

  if (
    session.mode === 'flora_seedance_2_5_480_wait_video_choice'
    || session.mode === 'flora_seedance_2_5_480_wait_video'
  ) {
    if (session.mode === 'flora_seedance_2_5_480_wait_video_choice') {
      setSession(userId, { mode: 'flora_seedance_2_5_480_wait_video' });
    }
    return handleFloraSeedance25VideoReference(ctx, {
      ...vid,
      mime_type: vid.mime_type ?? 'video/mp4',
    });
  }

  if (session.mode === 'picsart_i2v_wait_image' && ['kling_v4', 'kling_v4_omni'].includes(session.picsartI2vModel ?? '')) {
    return handleKling4ReferenceVideo(ctx, vid);
  }

  if (session.mode === 'lipsync_wait_media') {
    if (session.lipsyncMediaType !== 'video') {
      return ctx.reply('⚠️ Model ini membutuhkan *foto*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
    }
    if (vid.file_size && vid.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    setSession(userId, { lipsyncMediaFileId: vid.file_id, mode: 'lipsync_wait_audio' });
    return ctx.reply(
      '✅ Video diterima!\n\n*Langkah terakhir:* Kirim *file audio* (MP3, M4A, WAV, atau voice note) untuk sinkronisasi bibir.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'oneover_wait_image') {
    if (session.seedance25Settings?.provider === 'oneover') {
      return ctx.reply(
        `Seedance 2.5 menerima hingga ${ONEOVER_SEEDANCE25_MAX_IMAGES} foto referensi. Video/audio referensi tidak didukung.`,
      );
    }
    return handleSeedance25Reference(ctx, 'video', vid);
  }

  if (session.mode === 'seedance_mini_edit_wait_video') {
    if (vid.file_size && vid.file_size > picsart.SEEDANCE_2_MINI_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedanceMiniEditVideoFileId: vid.file_id,
      seedanceMiniEditVideoMime: vid.mime_type ?? 'video/mp4',
      seedanceMiniEditImageFileId: undefined,
      seedanceMiniEditImageFileIds: undefined,
      mode: 'seedance_mini_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedanceMiniEditOptionalImageKeyboard() }
    );
  }

  if (session.mode === 'seedance_fast_edit_wait_video') {
    if (vid.file_size && vid.file_size > picsart.SEEDANCE_2_FAST_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedanceFastEditVideoFileId: vid.file_id,
      seedanceFastEditVideoMime: vid.mime_type ?? 'video/mp4',
      seedanceFastEditImageFileId: undefined,
      seedanceFastEditImageFileIds: undefined,
      mode: 'seedance_fast_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedanceFastEditOptionalImageKeyboard() }
    );
  }

  if (session.mode === 'seedance_2_edit_wait_video') {
    if (vid.file_size && vid.file_size > picsart.SEEDANCE_2_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedance2EditVideoFileId: vid.file_id,
      seedance2EditVideoMime: vid.mime_type ?? 'video/mp4',
      seedance2EditImageFileId: undefined,
      seedance2EditImageFileIds: undefined,
      mode: 'seedance_2_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedance2EditOptionalImageKeyboard() }
    );
  }

  if (session.mode === 'minimax_h3_wait_reference_video' && session.minimaxH3StartFrameUrl) {
    if (vid.file_size && vid.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    const fileLink = await ctx.telegram.getFileLink(vid.file_id);
    setSession(userId, {
      minimaxH3ReferenceVideoUrl: fileLink.href,
      mode: 'minimax_h3_wait_prompt',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n*Langkah terakhir:* Kirim *prompt teks* untuk mengarahkan hasil video.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'kling_wait_video' && session.characterUrl) {
    if (vid.file_size && vid.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    if (vid.duration && vid.duration > KLING_MAX_REF_SECONDS) {
      return ctx.reply(
        `❌ Video referensi terlalu panjang (${vid.duration} detik).\n` +
        `Maksimal *${KLING_MAX_REF_SECONDS} detik*. Potong videonya dulu lalu kirim ulang.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { klingVideoFileId: vid.file_id, mode: 'kling_wait_prompt' });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'kling_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode.startsWith('har_wait_')) {
    const draft = getSession(userId);
    if (draft.mode !== 'har_wait_video' || draft.harModel !== 'xclip_motion' || !draft.harImageFileId) {
      return ctx.reply('Video tidak diperlukan di langkah ini. Ikuti langkah yang diminta atau /menu untuk batal.');
    }
    const invalid = xclipMotionVideoError(vid.file_size, vid.duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    setSession(userId, { harVideoFileId: vid.file_id, harVideoMime: vid.mime_type ?? 'video/mp4', harVideoDuration: vid.duration, mode: 'har_wait_prompt' });
    return ctx.reply('✅ Video referensi diterima. Sekarang kirim prompt untuk mengarahkan hasil Xclip Motion.');
  }

  if (session.mode === 'klingv3std_wait_video' && session.klingV3StdImageFileId) {
    const invalid = klingV3StandardVideoError(vid.file_size, vid.duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    setSession(userId, { klingV3StdVideoFileId: vid.file_id, klingV3StdVideoDuration: vid.duration, mode: 'klingv3std_wait_prompt' });
    return ctx.reply('✅ Video diterima. Langkah 3: Kirim prompt teks atau ketik - untuk lewati.');
  }
  if (session.mode === 'klingv3std_wait_prompt') return ctx.reply('Kirim prompt teks atau ketik - untuk lewati.');
  if (session.mode === 'klingv3std_wait_image') return ctx.reply('📸 Kirim foto karakter dulu.');

  if (session.mode === 'klingp4_wait_video' && session.klingP4ImageFileId) {
    const invalid = klingP4VideoError(vid.file_size, vid.duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    setSession(userId, { klingP4VideoFileId: vid.file_id, klingP4VideoDuration: vid.duration, mode: 'klingp4_wait_prompt' });
    return ctx.reply('✅ Video referensi diterima!\n\nLangkah 3: Kirim prompt teks untuk mengarahkan hasil, atau ketik - untuk lewati.');
  }
  if (session.mode === 'klingp4_wait_prompt') {
    return ctx.reply('Video referensi sudah diterima. Sekarang kirim prompt teks atau ketik - untuk lewati.');
  }
  if (session.mode === 'klingp4_wait_image') return ctx.reply('📸 Kirim foto karakter dulu.');

  if (session.mode === 'klingp2_wait_video' && session.characterUrlP2) {
    const invalid = klingV3StandardVideoError(vid.file_size, vid.duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    const P2_MAX_BYTES = 15 * 1024 * 1024;
    if (vid.file_size && vid.file_size > P2_MAX_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nUntuk P2 maksimal *15MB*. Potong/kompres videonya dulu ya.`, { parse_mode: 'Markdown' });
    }
    if (vid.duration && vid.duration > KLING_P2_P3_MAX_REF_SECONDS) {
      return ctx.reply(
        `❌ Video referensi terlalu panjang (${vid.duration} detik).\n` +
        `Maksimal *${KLING_P2_P3_MAX_REF_SECONDS} detik*. Potong videonya dulu lalu kirim ulang.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { klingP2VideoFileId: vid.file_id, klingP2VideoDuration: vid.duration ?? undefined, mode: 'klingp2_wait_prompt' });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp2_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp3_wait_video' && session.characterUrlP3) {
    const invalid = klingV3StandardVideoError(vid.file_size, vid.duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    const P3_MAX_BYTES = 15 * 1024 * 1024;
    if (vid.file_size && vid.file_size > P3_MAX_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nUntuk P3 maksimal *15MB*. Potong/kompres videonya dulu ya.`, { parse_mode: 'Markdown' });
    }
    if (vid.duration && vid.duration > KLING_P2_P3_MAX_REF_SECONDS) {
      return ctx.reply(
        `❌ Video referensi terlalu panjang (${vid.duration} detik).\n` +
        `Maksimal *${KLING_P2_P3_MAX_REF_SECONDS} detik*. Potong videonya dulu lalu kirim ulang.`,
        { parse_mode: 'Markdown' }
      );
    }
    setSession(userId, { klingP3VideoFileId: vid.file_id, klingP3VideoDuration: vid.duration ?? undefined, mode: 'klingp3_wait_prompt' });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'klingp3_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'gomni_wait_video' && session.gomniImageUrl) {
    if (vid.file_size && vid.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    const fileLink = await ctx.telegram.getFileLink(vid.file_id);
    setSession(userId, { gomniVideoUrl: fileLink.href, mode: 'gomni_wait_prompt' });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode === 'bytedance_upscale_wait_video') {
    if (!await requireLogin(ctx)) return;
    if (vid.file_size && vid.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(vid.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ *ByteDance Upscaler 1K* — memulai...', { parse_mode: 'Markdown' });
    runByteDanceUpscale(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, vid.file_id);
    return;
  }

  return ctx.reply('⚠️ Kirim foto karakter terlebih dahulu.', mainMenuKeyboard());
});

async function handleLipsyncAudio(ctx: any, fileId: string, mimeType?: string) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  if (session.mode !== 'lipsync_wait_audio') {
    return ctx.reply('⚠️ Pilih mode terlebih dahulu:', mainMenuKeyboard());
  }
  if (!session.lipsyncModelId || !session.lipsyncModelLabel || !session.lipsyncMediaType || !session.lipsyncMediaFileId) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Sesi lipsync tidak lengkap. Mulai lagi dari /menu ya.');
  }

  const cooldownMs = getCooldownRemainingMs(userId);
  if (cooldownMs > 0) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
  }

  const { lipsyncModelId, lipsyncModelLabel, lipsyncMediaType, lipsyncMediaFileId } = session;
  setSession(userId, {
    mode: 'idle',
    lipsyncModelId: undefined,
    lipsyncModelLabel: undefined,
    lipsyncMediaType: undefined,
    lipsyncMediaFileId: undefined,
    lipsyncAudioFileId: undefined,
    lipsyncAudioMime: undefined,
  });
  const statusMsg = await ctx.reply(`⏳ *${lipsyncModelLabel}* — memulai lipsync...`, { parse_mode: 'Markdown' });
  runFloraLipsync(
    ctx.chat.id,
    userId,
    session.dbUserId!,
    statusMsg.message_id,
    lipsyncModelId,
    lipsyncModelLabel,
    lipsyncMediaType,
    lipsyncMediaFileId,
    fileId,
    mimeType ?? 'audio/mpeg'
  ).catch((err: any) => console.error(`[${userId}] Lipsync error:`, err.message));
}

async function handleAudioTranscriptionFile(ctx: any, fileId: string, mimeType?: string) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  if (session.mode !== 'audio_wait_file') {
    return ctx.reply('⚠️ Pilih mode terlebih dahulu:', mainMenuKeyboard());
  }
  if (!session.audioModelId || !session.audioModelLabel || session.audioModelMode !== 'transcribe') {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Sesi transkripsi tidak lengkap. Mulai lagi dari /menu ya.');
  }

  const cooldownMs = getCooldownRemainingMs(userId);
  if (cooldownMs > 0) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* sebelum proses berikutnya.`, { parse_mode: 'Markdown' });
  }

  const { audioModelId, audioModelLabel } = session;
  setSession(userId, {
    mode: 'idle',
    audioModelId: undefined,
    audioModelLabel: undefined,
    audioModelMode: undefined,
    audioModelIndex: undefined,
    audioVoiceId: undefined,
    audioVoiceLabel: undefined,
  });
  const statusMsg = await ctx.reply(`⏳ *${audioModelLabel}* — memulai transkripsi...`, { parse_mode: 'Markdown' });
  runFloraAudio(
    ctx.chat.id,
    userId,
    session.dbUserId!,
    statusMsg.message_id,
    audioModelId,
    audioModelLabel,
    'transcribe',
    '',
    fileId,
    mimeType ?? 'audio/mpeg'
  ).catch((err: any) => console.error(`[${userId}] Audio transcription error:`, err.message));
}

bot.on('audio', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  if (session.mode === 'genjutsu') return genjutsuFlow.message(ctx);
  if (session.mode === 'seedance25_flash_wait_media') {
    return handleSeedance25FlashMedia(ctx, 'audio', ctx.message.audio);
  }
  if (supportsSeedance2Audio(session)) return handleSeedance2Audio(ctx, ctx.message.audio);
  if (session.mode === 'oneover_wait_image') return handleSeedance25Reference(ctx, 'audio', ctx.message.audio);
  if (session.mode === 'lipsync_wait_audio') {
    return handleLipsyncAudio(ctx, ctx.message.audio.file_id, ctx.message.audio.mime_type);
  }
  return handleAudioTranscriptionFile(ctx, ctx.message.audio.file_id, ctx.message.audio.mime_type);
});

bot.on('voice', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const session = getSession(ctx.from.id);
  if (session.mode === 'genjutsu') return genjutsuFlow.message(ctx);
  if (session.mode === 'seedance25_flash_wait_media') {
    return handleSeedance25FlashMedia(ctx, 'audio', {
      ...ctx.message.voice,
      mime_type: ctx.message.voice.mime_type ?? 'audio/ogg',
    });
  }
  if (supportsSeedance2Audio(session)) return handleSeedance2Audio(ctx, { ...ctx.message.voice, mime_type: 'audio/ogg' });
  if (session.mode === 'oneover_wait_image') return handleSeedance25Reference(ctx, 'audio', {
    ...ctx.message.voice, mime_type: ctx.message.voice.mime_type ?? 'audio/ogg',
  });
  if (session.mode === 'lipsync_wait_audio') {
    return handleLipsyncAudio(ctx, ctx.message.voice.file_id, ctx.message.voice.mime_type ?? 'audio/ogg');
  }
  return handleAudioTranscriptionFile(ctx, ctx.message.voice.file_id, ctx.message.voice.mime_type ?? 'audio/ogg');
});

// ─── Text handler ─────────────────────────────────────────────────────────────

bot.on('text', async (ctx) => {
  const userId = ctx.from.id;
  const session = getSession(userId);
  if (session.mode === 'genjutsu') return genjutsuFlow.text(ctx, ctx.message.text);

  if (session.mode === 'seedance25_flash_wait_media') {
    if (session.seedance25FlashProvider === 'flora_kling45') {
      return ctx.reply('Kirim maksimal 2 gambar (frame awal lalu opsional frame akhir), atau tekan tombol lanjut untuk text-to-video.');
    }
    return ctx.reply('Kirim referensi gambar/video/audio atau tekan tombol lanjut ke prompt. Tanpa referensi, Flash membuat text-to-video.');
  }

  // ── Top-up nominal custom ──
  if (session.mode === 'topup_wait_custom') {
    if (!await requireLogin(ctx)) return;
    const raw = ctx.message.text.replace(/[^0-9]/g, '');
    const amount = parseInt(raw, 10);
    setSession(userId, { mode: 'idle' });
    if (!Number.isFinite(amount) || amount <= 0) {
      return ctx.reply('⚠️ Nominal tidak valid. Ketik angka saja, misal 30000. Ulangi dengan /topup.');
    }
    await startTopupFlow(ctx, getSession(userId).dbUserId!, userId, amount);
    return;
  }

  // ── Kling MC3.0 PRO (Picsart) prompt ──
  if (session.mode === 'kling_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    if (!session.characterUrl || !session.klingVideoFileId) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi tidak lengkap. Ulangi dari /menu ya.');
    }
    const raw = ctx.message.text.trim();
    const prompt = raw === '-' ? '' : raw;
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const videoFileId = session.klingVideoFileId;
    // Prefer file_id (fresh link resolved at generation time) over the possibly-expired URL.
    const characterRef = session.klingCharacterFileId ?? session.characterUrl;
    setSession(userId, { mode: 'idle', klingVideoFileId: undefined });
    const statusMsg = await ctx.reply(`⏳ Memproses Kling Motion Control...\nHasil dikirim otomatis (~2-5 menit).`);
    runKlingMotionControl(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, videoFileId, characterRef, prompt)
      .catch(e => console.error(`[${userId}] Kling gen error:`, e.message));
    return;
  }

  if (session.mode === 'har_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'har_wait_prompt') return;
    if (!draft.dbUserId || !draft.harModel || (draft.harModel !== 'xclip_motion' && !draft.harRatio)) return ctx.reply('⚠️ Sesi tidak lengkap. Mulai ulang dari /menu.');
    const cfg = HAR_MODELS[draft.harModel];
    if (cfg.needsImage !== Boolean(draft.harImageFileId) || cfg.needsVideo !== Boolean(draft.harVideoFileId)) {
      return ctx.reply('⚠️ Media belum lengkap. Mulai ulang dari /menu.');
    }
    const prompt = ctx.message.text.trim();
    if (!prompt || prompt === '-') return ctx.reply('⚠️ Kirim prompt yang menjelaskan hasil yang diinginkan.');
    const cooldown = getCooldownRemainingMs(userId);
    if (cooldown > 0) return ctx.reply(`⏳ Tunggu ${formatCooldown(cooldown)} sebelum generate berikutnya.`);
    const job = { model: draft.harModel, ratio: draft.harRatio, imageFileId: draft.harImageFileId, videoFileId: draft.harVideoFileId, seconds: draft.harVideoDuration };
    const dbUserId = draft.dbUserId;
    setSession(userId, { mode: 'idle', harImageFileId: undefined, harVideoFileId: undefined, harVideoMime: undefined, harVideoDuration: undefined });
    const status = await ctx.reply(`⏳ Memproses ${cfg.label}...\nHasil akan dikirim otomatis.`);
    runHarModel(ctx.chat.id, userId, dbUserId, status.message_id, prompt, job)
      .catch(error => console.error(`[${userId}] HAR model runner error:`, describeError(error)));
    return;
  }

  if (session.mode === 'klingv3std_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'klingv3std_wait_prompt') return;
    if (!draft.dbUserId || !draft.klingV3StdImageFileId || !draft.klingV3StdVideoFileId) {
      return ctx.reply('⚠️ Sesi belum lengkap. Mulai ulang dari /menu.');
    }
    const remaining = getCooldownRemainingMs(userId);
    if (remaining > 0) return ctx.reply(`⏳ Tunggu ${formatCooldown(remaining)} sebelum generate berikutnya.`);
    const { dbUserId, klingV3StdImageFileId: imageFileId, klingV3StdVideoFileId: videoFileId, klingV3StdVideoDuration: seconds } = draft;
    const raw = ctx.message.text.trim();
    const prompt = raw === '-' ? '' : raw;
    setSession(userId, { mode: 'idle', klingV3StdImageFileId: undefined, klingV3StdVideoFileId: undefined, klingV3StdVideoDuration: undefined });
    const statusMsg = await ctx.reply(`⏳ Memproses ${ALRIZ_KLING_P5.label}...\nHasil dikirim otomatis (~5–20 menit).`);
    runKlingV3Standard(ctx.chat.id, userId, dbUserId, statusMsg.message_id, imageFileId, videoFileId, seconds, prompt)
      .catch(e => console.error(`[${userId}] KlingV3Standard error:`, describeError(e)));
    return;
  }

  if (session.mode === 'klingp4_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'klingp4_wait_prompt') return;
    if (!draft.klingP4ImageFileId || !draft.klingP4VideoFileId) {
      return ctx.reply('⚠️ Foto atau video belum lengkap. Buka /menu untuk mulai ulang.');
    }
    const raw = ctx.message.text.trim();
    const prompt = raw === '-' ? '' : raw;
    const imageFileId = draft.klingP4ImageFileId;
    const videoFileId = draft.klingP4VideoFileId;
    const seconds = draft.klingP4VideoDuration;
    const dbUserId = draft.dbUserId!;
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Tunggu ${formatCooldown(cooldownMs)} sebelum generate berikutnya.`);
    }
    setSession(userId, { mode: 'idle', klingP4ImageFileId: undefined, klingP4VideoFileId: undefined, klingP4VideoDuration: undefined });
    const statusMsg = await ctx.reply(`⏳ Memproses ${KLING_P4.label}...\nHasil dikirim otomatis (~5–20 menit).`);
    runKlingP4(ctx.chat.id, userId, dbUserId, statusMsg.message_id, imageFileId, videoFileId, seconds, prompt)
      .catch(e => console.error(`[${userId}] KlingP4 error:`, e.message));
    return;
  }

  // ── Kling MC V3 PRO P2 prompt ──
  if (session.mode === 'klingp2_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'klingp2_wait_prompt') return;
    if (!draft.dbUserId || !draft.characterUrlP2 || !draft.klingP2VideoFileId) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi tidak lengkap. Ulangi dari /menu ya.');
    }
    const raw = ctx.message.text.trim();
    const prompt = raw === '-' ? '' : raw;
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const characterUrlP2 = draft.klingP2ImageFileId ?? draft.characterUrlP2;
    const videoFileIdP2 = draft.klingP2VideoFileId;
    const videoDurationP2 = draft.klingP2VideoDuration;
    const dbUserId = draft.dbUserId;
    setSession(userId, { mode: 'idle', characterUrlP2: undefined, klingP2ImageFileId: undefined, klingP2VideoFileId: undefined, klingP2VideoDuration: undefined });
    const statusMsg = await ctx.reply(`⏳ Memproses Kling MC V3 PRO P2...\nHasil dikirim otomatis (~5-20 menit).`);
    runKlingP2(ctx.chat.id, userId, dbUserId, statusMsg.message_id, characterUrlP2, videoFileIdP2, videoDurationP2, prompt)
      .catch(e => console.error(`[${userId}] KlingP2 gen error:`, e.message));
    return;
  }

  // ── Kling MC V3.0 PRO P3 prompt ──
  if (session.mode === 'klingp3_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'klingp3_wait_prompt') return;
    if (!draft.dbUserId || !draft.characterUrlP3 || !draft.klingP3VideoFileId) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi tidak lengkap. Ulangi dari /menu ya.');
    }
    const raw = ctx.message.text.trim();
    const prompt = raw === '-' ? '' : raw;
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const characterUrlP3 = draft.klingP3ImageFileId ?? draft.characterUrlP3;
    const videoFileIdP3 = draft.klingP3VideoFileId;
    const videoDurationP3 = draft.klingP3VideoDuration;
    const isStandard = draft.klingP3Standard === true;
    const dbUserId = draft.dbUserId;
    setSession(userId, { mode: 'idle', characterUrlP3: undefined, klingP3ImageFileId: undefined, klingP3VideoFileId: undefined, klingP3VideoDuration: undefined, klingP3Standard: undefined });
    const label = isStandard ? 'Kling MC V3 STD' : 'Kling MC V3.0 PRO P3';
    const statusMsg = await ctx.reply(`⏳ Memproses ${label}...\nHasil dikirim otomatis (~5-20 menit).`);
    (isStandard ? runKlingMcV3Std : runKlingP3)(ctx.chat.id, userId, dbUserId, statusMsg.message_id, characterUrlP3, videoFileIdP3, videoDurationP3, prompt)
      .catch(e => console.error(`[${userId}] KlingP3 gen error:`, e.message));
    return;
  }

  // ── Seedance 2 Mini Video Edit prompt ──
  if (session.mode === 'seedance_mini_edit_wait_prompt') {
    if (session.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima.');
    const audioRefs = session.seedanceAudioDraft?.refs ?? [];
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Jelaskan perubahan yang diinginkan pada video.');
    }
    if (!session.dbUserId && !await requireLogin(ctx)) return;
    const activeDraft = getSession(userId);
    if (activeDraft.mode !== 'seedance_mini_edit_wait_prompt') return;
    if (!activeDraft.dbUserId || !activeDraft.seedanceMiniEditVideoFileId || !activeDraft.seedanceMiniEditRatio) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi video edit tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(
        `⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
        { parse_mode: 'Markdown' }
      );
    }

    const dbUserId = activeDraft.dbUserId;
    const ratio = activeDraft.seedanceMiniEditRatio;
    const videoFileId = activeDraft.seedanceMiniEditVideoFileId;
    const videoMime = activeDraft.seedanceMiniEditVideoMime ?? 'video/mp4';
    const imageFileIds = activeDraft.seedanceMiniEditImageFileIds ?? [];
    // Claim this prompt synchronously so duplicate Telegram updates cannot create
    // two paid provider jobs while file links are being resolved.
    setSession(userId, {
      mode: 'idle',
      seedanceMiniEditRatio: undefined,
      seedanceMiniEditVideoFileId: undefined,
      seedanceMiniEditVideoMime: undefined,
      seedanceMiniEditImageFileId: undefined,
      seedanceMiniEditImageFileIds: undefined,
      seedanceAudioDraft: undefined,
    });

    let videoUrl: string;
    let imageUrls: string[] = [];
    try {
      videoUrl = (await bot.telegram.getFileLink(videoFileId)).href;
      imageUrls = await Promise.all(imageFileIds.map(async (fileId) => (await bot.telegram.getFileLink(fileId)).href));
    } catch (err: any) {
      console.error(`[${userId}] Seedance 2 Mini Video Edit file-link error:`, err?.message ?? err);
      return ctx.reply('❌ Media referensi tidak bisa dibaca. Mulai ulang dari /menu.');
    }

    const statusMsg = await ctx.reply(
      '⏳ Memproses Seedance 2 Mini Video Edit 480p...\n' +
      'Hasil dikirim otomatis setelah video selesai disiapkan.',
      { parse_mode: 'Markdown' }
    );
    runSeedanceMiniVideoEdit(
      ctx.chat.id,
      userId,
      dbUserId,
      statusMsg.message_id,
      prompt,
      { videoUrl, videoMime, imageUrls, ratio, audioRefs }
    ).catch((e) => console.error(`[${userId}] Seedance 2 Mini Video Edit error:`, e.message));
    return;
  }

  // ── Seedance 2 Fast Video Edit prompt ──
  if (session.mode === 'seedance_fast_edit_wait_prompt') {
    if (session.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima.');
    const audioRefs = session.seedanceAudioDraft?.refs ?? [];
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Jelaskan perubahan yang diinginkan pada video.');
    }
    if (!session.dbUserId && !await requireLogin(ctx)) return;
    const activeDraft = getSession(userId);
    if (activeDraft.mode !== 'seedance_fast_edit_wait_prompt') return;
    if (!activeDraft.dbUserId || !activeDraft.seedanceFastEditVideoFileId || !activeDraft.seedanceFastEditRatio) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi Fast Video Edit tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(
        `⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
        { parse_mode: 'Markdown' }
      );
    }

    const dbUserId = activeDraft.dbUserId;
    const ratio = activeDraft.seedanceFastEditRatio;
    const videoFileId = activeDraft.seedanceFastEditVideoFileId;
    const videoMime = activeDraft.seedanceFastEditVideoMime ?? 'video/mp4';
    const imageFileIds = activeDraft.seedanceFastEditImageFileIds ?? [];
    setSession(userId, {
      mode: 'idle',
      seedanceFastEditRatio: undefined,
      seedanceFastEditVideoFileId: undefined,
      seedanceFastEditVideoMime: undefined,
      seedanceFastEditImageFileId: undefined,
      seedanceFastEditImageFileIds: undefined,
      seedanceAudioDraft: undefined,
    });

    let videoUrl: string;
    let imageUrls: string[] = [];
    try {
      videoUrl = (await bot.telegram.getFileLink(videoFileId)).href;
      imageUrls = await Promise.all(imageFileIds.map(async (fileId) => (await bot.telegram.getFileLink(fileId)).href));
    } catch (err: any) {
      console.error(`[${userId}] Seedance 2 Fast Video Edit file-link error:`, err?.message ?? err);
      return ctx.reply('❌ Media referensi tidak bisa dibaca. Mulai ulang dari /menu.');
    }

    const statusMsg = await ctx.reply(
      '⏳ Memproses Seedance 2 Fast Video Edit 480p...\n' +
      'Hasil dikirim otomatis setelah video selesai disiapkan.',
      { parse_mode: 'Markdown' }
    );
    runSeedanceFastVideoEdit(
      ctx.chat.id,
      userId,
      dbUserId,
      statusMsg.message_id,
      prompt,
      { videoUrl, videoMime, imageUrls, ratio, audioRefs }
    ).catch((e) => console.error(`[${userId}] Seedance 2 Fast Video Edit error:`, e.message));
    return;
  }

  // ── Seedance 2 Video Edit prompt ──
  if (session.mode === 'seedance_2_edit_wait_prompt') {
    if (session.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima.');
    const audioRefs = session.seedanceAudioDraft?.refs ?? [];
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Jelaskan perubahan yang diinginkan pada video.');
    }
    if (!session.dbUserId && !await requireLogin(ctx)) return;
    const activeDraft = getSession(userId);
    if (activeDraft.mode !== 'seedance_2_edit_wait_prompt') return;
    if (!activeDraft.dbUserId || !activeDraft.seedance2EditVideoFileId || !activeDraft.seedance2EditRatio) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi Seedance 2 Video Edit tidak lengkap. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(
        `⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
        { parse_mode: 'Markdown' }
      );
    }

    const dbUserId = activeDraft.dbUserId;
    const ratio = activeDraft.seedance2EditRatio;
    const videoFileId = activeDraft.seedance2EditVideoFileId;
    const videoMime = activeDraft.seedance2EditVideoMime ?? 'video/mp4';
    const imageFileIds = activeDraft.seedance2EditImageFileIds ?? [];
    setSession(userId, {
      mode: 'idle',
      seedance2EditRatio: undefined,
      seedance2EditVideoFileId: undefined,
      seedance2EditVideoMime: undefined,
      seedance2EditImageFileId: undefined,
      seedance2EditImageFileIds: undefined,
      seedanceAudioDraft: undefined,
    });

    let videoUrl: string;
    let imageUrls: string[] = [];
    try {
      videoUrl = (await bot.telegram.getFileLink(videoFileId)).href;
      imageUrls = await Promise.all(imageFileIds.map(async (fileId) => (await bot.telegram.getFileLink(fileId)).href));
    } catch (err: any) {
      console.error(`[${userId}] Seedance 2 Video Edit file-link error:`, err?.message ?? err);
      return ctx.reply('❌ Media referensi tidak bisa dibaca. Mulai ulang dari /menu.');
    }

    const statusMsg = await ctx.reply(
      '⏳ Memproses Seedance 2 Video Edit 480p...\n' +
      'Hasil dikirim otomatis setelah video selesai disiapkan.',
      { parse_mode: 'Markdown' }
    );
    runSeedance2VideoEdit(
      ctx.chat.id,
      userId,
      dbUserId,
      statusMsg.message_id,
      prompt,
      { videoUrl, videoMime, imageUrls, ratio, audioRefs }
    ).catch((e) => console.error(`[${userId}] Seedance 2 Video Edit error:`, e.message));
    return;
  }

  // ── Picsart image-to-video prompt ──
  if (session.mode === 'picsart_i2v_wait_prompt') {
    return submitPicsartI2vPrompt(ctx, ctx.message.text);
  }

  if (session.mode === 'seedance25_flash_wait_prompt') {
    return submitSeedance25FlashPrompt(
      ctx,
      ctx.message.text,
      session.seedance25FlashProvider === 'api_finder_26_flash' ? 'Seedance 2.6'
        : session.seedance25FlashProvider === 'flora_kling45' ? 'Kling 4.5'
          : 'Seedance 2.5 Flash',
    );
  }

  // ── Picsart Seedance 2.5 prompt (legacy callback/session IDs retained) ──
  if (session.mode === 'oneover_wait_prompt') {
    return submitSeedance25Prompt(ctx, ctx.message.text);
  }

  // ── Kling 2.1 Pro (10-second image-to-video) prompt ──
  if (session.mode === 'kling21_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    if (!session.kling21ImageUrl) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Foto acuan tidak ditemukan. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const imageUrl = session.kling21ImageUrl;
    setSession(userId, { mode: 'idle', kling21ImageUrl: undefined });
    const statusMsg = await ctx.reply(
      '⏳ Memproses Kling 2.1 Pro (10 detik)...\nHasil dikirim otomatis (biasanya 5–15 menit).'
    );
    runKling21Pro(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, imageUrl, prompt)
      .catch(e => console.error(`[${userId}] Kling 2.1 Pro error:`, e.message));
    return;
  }

  // ── Kling 2.1 P2 (Flora Kling 2.5, 10-second image-to-video) prompt ──
  if (session.mode === 'kling21p2_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    if (!session.kling21P2ImageUrl) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Foto acuan tidak ditemukan. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle', kling21P2ImageUrl: undefined });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const imageUrl = session.kling21P2ImageUrl;
    const dbUserId = session.dbUserId!;
    setSession(userId, { mode: 'idle', kling21P2ImageUrl: undefined });
    const statusMsg = await ctx.reply(
      '⏳ Memproses Kling 2.1 P2 (10 detik)...\nHasil dikirim otomatis (biasanya 5–15 menit).'
    );
    runKling21P2(ctx.chat.id, userId, dbUserId, statusMsg.message_id, imageUrl, prompt)
      .catch(e => console.error(`[${userId}] Kling 2.1 P2 error:`, e.message));
    return;
  }

  // ── Gemini Omni Flash 1.1 (Flora, 10-second 1080p image-to-video) prompt ──
  if (session.mode === 'gomni11_flora_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    if (!session.gomni11FloraImageUrl) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Foto acuan tidak ditemukan. Mulai lagi dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle', gomni11FloraImageUrl: undefined });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const imageUrl = session.gomni11FloraImageUrl;
    const ratio = session.gomni11FloraRatio ?? '16:9';
    const dbUserId = session.dbUserId!;
    setSession(userId, {
      mode: 'idle',
      gomni11FloraImageUrl: undefined,
      gomni11FloraRatio: undefined,
    });
    const statusMsg = await ctx.reply(
      `⏳ Memproses Gemini Omni Flash 1.1 (${ratio} · 10 detik · 1080p)...\nHasil dikirim otomatis.`
    );
    runGeminiOmni11Flora(ctx.chat.id, userId, dbUserId, statusMsg.message_id, imageUrl, prompt, ratio)
      .catch(e => console.error(`[${userId}] Gemini Omni Flash 1.1 error:`, e.message));
    return;
  }

  if (session.mode === 'china_video_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) return ctx.reply('Prompt tidak boleh kosong. Kirim deskripsi adegan.');
    // Consume the draft before awaiting delivery to prevent duplicate jobs.
    const draft = getSession(userId);
    if (draft.mode !== 'china_video_wait_prompt' || draft !== session) return;
    const modelKey = draft.chinaVideoModel;
    const imageUrl = draft.chinaVideoImageUrl;
    const ratio = draft.chinaVideoRatio;
    const dbUserId = draft.dbUserId;
    setSession(userId, {
      mode: 'idle', chinaVideoModel: undefined, chinaVideoImageUrl: undefined, chinaVideoRatio: undefined,
    });
    if (!modelKey || !imageUrl || !ratio || !dbUserId) {
      return ctx.reply('Data belum lengkap. Mulai lagi dari /menu.');
    }
    const cooldown = getCooldownRemainingMs(userId);
    if (cooldown > 0) return ctx.reply(`Tunggu ${formatCooldown(cooldown)} sebelum generate berikutnya.`);
    const config = CHINA_VIDEO_MODELS[modelKey];
    const message = await ctx.reply(`Memproses ${config.label} • ${config.duration} detik • ${config.resolution} (${ratio}). Hasil dikirim otomatis.`);
    runChinaVideo(ctx.chat.id, userId, dbUserId, message.message_id, modelKey, imageUrl, prompt, ratio)
      .catch(() => console.error(`[${userId}] video runner failed; details withheld`));
    return;
  }

  if (
    session.mode === 'flora_minimax_h3_480_wait_prompt'
    || session.mode === 'flora_wan_v3_480_wait_prompt'
    || session.mode === 'flora_seedance_2_480_wait_prompt'
    || session.mode === 'flora_seedance_2_5_480_wait_prompt'
  ) {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');

    const activeDraft = getSession(userId);
    const minimax = activeDraft.mode === 'flora_minimax_h3_480_wait_prompt';
    if (activeDraft.mode === 'flora_wan_v3_480_wait_prompt') {
      try { validateFloraWan3Prompt(prompt); }
      catch (error: any) { return ctx.reply(error.message); }
    }
    const seedance = activeDraft.mode === 'flora_seedance_2_480_wait_prompt';
    if (seedance && activeDraft.seedanceAudioDraft?.pending.length) return ctx.reply('Audio masih diperiksa. Tunggu semua diterima sebelum mengirim prompt.');
    const seedance25 = activeDraft.mode === 'flora_seedance_2_5_480_wait_prompt';
    if (seedance && activeDraft.floraSeedance2480VideoPending) return ctx.reply('Video masih diperiksa. Tunggu sebentar sebelum mengirim prompt.');
    if (!minimax && !seedance && !seedance25 && activeDraft.mode !== 'flora_wan_v3_480_wait_prompt') return;
    const clearedDraft: Partial<Session> = seedance25
      ? {
          mode: 'idle',
          floraSeedance25480Ratio: undefined,
          floraSeedance25480ImageUrl: undefined,
          floraSeedance25480Duration: undefined,
          floraSeedance25480DraftId: undefined,
          floraSeedance25480VideoFileId: undefined,
          floraSeedance25480VideoMime: undefined,
          floraSeedance25480VideoDuration: undefined,
          floraSeedance25480VideoPending: false,
        }
      : seedance
        ? {
            mode: 'idle', floraSeedance2480Ratio: undefined, floraSeedance2480ImageUrl: undefined,
            floraSeedance2480ImageFileIds: undefined,
            seedanceAudioDraft: undefined,
            floraSeedance2480DraftId: undefined, floraSeedance2480VideoFileId: undefined,
            floraSeedance2480VideoMime: undefined, floraSeedance2480VideoPending: false,
          }
        : minimax
          ? { mode: 'idle', floraMinimaxH3480Ratio: undefined, floraMinimaxH3480ImageUrl: undefined }
          : { mode: 'idle', floraWanV3480Ratio: undefined, floraWanV3480ImageUrl: undefined };
    const imageUrl = minimax
      ? activeDraft.floraMinimaxH3480ImageUrl
      : seedance
        ? activeDraft.floraSeedance2480ImageUrl
        : seedance25 ? activeDraft.floraSeedance25480ImageUrl : activeDraft.floraWanV3480ImageUrl;
    const referenceImageFileIds = seedance ? [...(activeDraft.floraSeedance2480ImageFileIds ?? [])] : [];
    if (seedance) {
      try { validateFloraSeedance2Mentions(prompt, referenceImageFileIds.length || (imageUrl ? 1 : 0)); }
      catch (error: any) { return ctx.reply(error.message); }
    }
    if ((!imageUrl && !referenceImageFileIds.length && !(seedance && activeDraft.floraSeedance2480VideoFileId)) || !activeDraft.dbUserId) {
      setSession(userId, clearedDraft);
      return ctx.reply('⚠️ Foto acuan tidak ditemukan. Mulai lagi dari /menu.');
    }
    const durationSeconds = seedance25
      ? activeDraft.floraSeedance25480Duration
      : FLORA_480_VIDEO_MODELS[minimax ? 'minimax_h3_480' : seedance ? 'seedance_2_480' : 'wan_v3_480'].durationSeconds;
    if (!durationSeconds) {
      setSession(userId, clearedDraft);
      return ctx.reply('⚠️ Pilihan durasi tidak ditemukan. Mulai lagi dari /menu.');
    }

    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, clearedDraft);
      return ctx.reply(
        `⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
        { parse_mode: 'Markdown' }
      );
    }

    // Snapshot every draft value before returning the session to idle. Duplicate
    // message updates then cannot submit the same paid generation twice.
    const modelKey: Flora480VideoModelKey = minimax
      ? 'minimax_h3_480'
      : seedance ? 'seedance_2_480' : seedance25 ? 'seedance_2_5_480' : 'wan_v3_480';
    const ratio = minimax
      ? activeDraft.floraMinimaxH3480Ratio ?? '9:16'
      : seedance
        ? activeDraft.floraSeedance2480Ratio ?? '9:16'
        : seedance25 ? activeDraft.floraSeedance25480Ratio ?? '9:16' : activeDraft.floraWanV3480Ratio ?? '9:16';
    const referenceVideoFileId = seedance25 ? activeDraft.floraSeedance25480VideoFileId
      : seedance ? activeDraft.floraSeedance2480VideoFileId : undefined;
    const referenceVideoMime = seedance25 ? activeDraft.floraSeedance25480VideoMime
      : seedance ? activeDraft.floraSeedance2480VideoMime : undefined;
    const referenceAudios = seedance ? activeDraft.seedanceAudioDraft?.refs ?? [] : [];
    const dbUserId = activeDraft.dbUserId;
    setSession(userId, clearedDraft);

    const config = FLORA_480_VIDEO_MODELS[modelKey];
    const displayLabel = config.label;
    const price = seedance25
      ? durationSeconds * MODEL_PRICES.flora_seedance_2_5_480_per_second
      : minimax ? MODEL_PRICES.flora_minimax_h3_480
        : seedance ? MODEL_PRICES.flora_seedance_2_480 : MODEL_PRICES.flora_wan_v3_480;
    const statusMsg = await ctx.reply(
      `⏳ Memproses ${displayLabel} • ${durationSeconds} detik${config.autoUpscale ? ` • hingga ${config.deliveryResolution}` : ' • 480p'} ` +
      `(${ratio})${referenceVideoFileId ? ' · video referensi' : ''} · ${formatRupiah(price)}...\nHasil dikirim otomatis setelah selesai.`
    );
    runFlora480Video(
      ctx.chat.id, userId, dbUserId, statusMsg.message_id, modelKey, imageUrl ?? '', prompt, ratio, durationSeconds,
      referenceVideoFileId, referenceVideoMime, referenceAudios, referenceImageFileIds,
    )
      .catch(() => console.error(`[${userId}] ${displayLabel} generation failed; provider details withheld`));
    return;
  }

  // ── Runway Gen-4.5 prompt ──
  if (session.mode === 'rw_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    if (!session.rwImageUrl) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Foto acuan tidak ditemukan. Mulai lagi dari /menu.');
    }
    const opts = {
      imageUrl: session.rwImageUrl,
      duration: session.rwDuration ?? 10,
      ratio: session.rwRatio ?? '720:1280',
    };
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses Runway Gen-4.5...\nHasil dikirim otomatis (~3-8 menit).', { parse_mode: 'Markdown' });
    runRunway(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, opts)
      .catch(e => console.error(`[${userId}] Runway gen error:`, e.message));
    return;
  }

  // ── Sora 2 prompt ──
  if (session.mode === 'sora_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const opts = {
      inputMode: session.soraInputMode ?? 't2v',
      imageUrl: session.soraImageUrl,
      duration: session.soraDuration ?? 8,
      ratio: session.soraRatio ?? '9:16',
    };
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses Sora 2...\nHasil dikirim otomatis (~3-8 menit).', { parse_mode: 'Markdown' });
    runSora(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, opts)
      .catch(e => console.error(`[${userId}] Sora gen error:`, e.message));
    return;
  }

  // ── MiniMax H3 prompt ──
  if (session.mode === 'minimax_h3_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi gerakan atau transisi video.');
    }
    if (!session.minimaxH3StartFrameUrl) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Frame awal tidak ditemukan. Mulai lagi dari /menu.');
    }
    if (session.minimaxH3InputMode === 'start_end' && !session.minimaxH3EndFrameUrl) {
      return ctx.reply('⚠️ Frame akhir belum ada. Kirim foto frame akhir terlebih dahulu.');
    }
    if (session.minimaxH3InputMode === 'reference_video' && !session.minimaxH3ReferenceVideoUrl) {
      return ctx.reply('⚠️ Video referensi belum ada. Kirim video referensi terlebih dahulu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(
        `⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`,
        { parse_mode: 'Markdown' }
      );
    }
    const opts = {
      inputMode: session.minimaxH3InputMode ?? 'i2v',
      startFrameUrl: session.minimaxH3StartFrameUrl,
      endFrameUrl: session.minimaxH3EndFrameUrl,
      referenceVideoUrl: session.minimaxH3ReferenceVideoUrl,
      ratio: session.minimaxH3Ratio ?? '9:16',
      resolution: session.minimaxH3Resolution ?? '1K',
    } as const;
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply(
      '⏳ Memproses MiniMax H3...\nHasil dikirim otomatis setelah video selesai.',
      { parse_mode: 'Markdown' }
    );
    runMinimaxH3(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, opts)
      .catch((e) => console.error(`[${userId}] MiniMax H3 gen error:`, e.message));
    return;
  }

  // ── Veo 3.1 Fast prompt (SnapGen) ──
  if (session.mode === 'veofast_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const opts = {
      inputMode: session.veofastInputMode ?? 't2v',
      imageUrl: session.veofastImageUrl,
      ratio: session.veofastRatio ?? '16:9',
    };
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses Veo 3.1 Fast...\nHasil dikirim otomatis (~3-15 menit).', { parse_mode: 'Markdown' });
    runVeo(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, { ...opts, variant: 'fast' })
      .catch(e => console.error(`[${userId}] Veo Fast gen error:`, e.message));
    return;
  }

  // ── Veo 3.1 Lite prompt (SnapGen) ──
  if (session.mode === 'veolite_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const opts = {
      inputMode: session.veoliteInputMode ?? 't2v',
      imageUrl: session.veoliteImageUrl,
      ratio: session.veoliteRatio ?? '16:9',
    };
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses Veo 3.1 Lite...\nHasil dikirim otomatis (~3-15 menit).', { parse_mode: 'Markdown' });
    runVeo(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, { ...opts, variant: 'lite' })
      .catch(e => console.error(`[${userId}] Veo Lite gen error:`, e.message));
    return;
  }

  // ── Veo 3.1 Lite 720p prompt (Picsart native output) ──
  if (session.mode === 'veo31_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const opts = {
      inputMode: session.veo31InputMode ?? 't2v',
      imageUrl: session.veo31ImageUrl,
      ratio: session.veo31Ratio ?? '16:9',
    };
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply(
      '⏳ Memproses Veo 3.1 Lite 720p...\nHasil dikirim otomatis setelah video selesai.',
      { parse_mode: 'Markdown' }
    );
    runPicsartVeo31(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, opts)
      .catch((e) => console.error(`[${userId}] Veo 3.1 Lite 720p gen error:`, e.message));
    return;
  }

  // ── Gemini Omni prompt ──
  if (session.mode === 'gomni_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi adegan untuk video kamu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const gomniImageUrls = session.gomniModel === '1.2'
      ? session.gomniImageUrls ?? []
      : session.gomniImageUrl
        ? [session.gomniImageUrl]
        : [];
    if (session.gomniInputMode === 'v2v' && (gomniImageUrls.length === 0 || !session.gomniVideoUrl)) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Mode ini butuh *foto* dan *video referensi*. Ulangi dari /menu.', { parse_mode: 'Markdown' });
    }
    const opts = {
      model: session.gomniModel ?? 'legacy',
      inputMode: session.gomniInputMode ?? 't2v',
      imageUrl: session.gomniImageUrl,
      imageUrls: gomniImageUrls,
      videoUrl: session.gomniVideoUrl,
      duration: session.gomniModel === '1.2' ? picsart.GEMINI_OMNI_12_DURATION_SECONDS : session.gomniDuration ?? 10,
      ratio: session.gomniRatio ?? '9:16',
    };
    setSession(userId, { mode: 'idle' });
    const label = session.gomniModel === '1.2' ? 'Gemini Omni 1.2' : 'Gemini Omni';
    const statusMsg = await ctx.reply(`⏳ Memproses ${label}...\nHasil dikirim otomatis (~3-8 menit).`, { parse_mode: 'Markdown' });
    runGeminiOmni(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, opts)
      .catch(e => console.error(`[${userId}] ${label} gen error:`, e.message));
    return;
  }

  // ── Chat AI (multi-turn, Rp100/pesan) ──
  if (session.mode === 'chat_session') {
    if (!await requireLogin(ctx)) return;
    const userMsg = ctx.message.text.trim();
    if (!userMsg) return;

    // Potong saldo dulu sebelum call API.
    const ok = await deductSaldo(session.dbUserId!, MODEL_PRICES.chat);
    if (!ok) {
      return ctx.reply(
        `❌ Saldo tidak cukup (butuh ${formatRupiah(MODEL_PRICES.chat)}).\n\nKetik /topup untuk isi saldo.`
      );
    }

    const modelId = session.chatModel ?? 'auto';
    const history = session.chatHistory ?? [];
    const messages = [
      ...history,
      { role: 'user', content: userMsg },
    ];

    const apiKey = await getNextAutoappKey();
    if (!apiKey) {
      return ctx.reply('❌ Fitur Chat AI belum dikonfigurasi. Hubungi admin.');
    }

    let replyText: string;
    try {
      const resp = await axios.post(
        `${AUTOAPP_BASE}/chat/completions`,
        { model: modelId, messages, stream: false },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 60_000,
          validateStatus: () => true,
        }
      );
      if (resp.status !== 200) {
        await addSaldo(session.dbUserId!, MODEL_PRICES.chat).catch(() => {});
        // Tandai key dead kalau 401/403.
        if (resp.status === 401 || resp.status === 403) await markAutoappKeyDead(apiKey).catch(() => {});
        console.error(`[${userId}] Chat AI error status ${resp.status}:`, JSON.stringify(resp.data).slice(0, 200));
        return ctx.reply(`${generationErrorMessage({ response: { status: resp.status, data: resp.data } })}\nSaldo dikembalikan.`);
      }
      replyText = resp.data?.choices?.[0]?.message?.content ?? '(Tidak ada balasan dari AI)';
    } catch (e: any) {
      await addSaldo(session.dbUserId!, MODEL_PRICES.chat).catch(() => {});
      console.error(`[${userId}] Chat AI exception:`, e.message);
      return ctx.reply(`${generationErrorMessage(e)}\nSaldo dikembalikan.`);
    }

    // Update history (cap at CHAT_MAX_HISTORY).
    const newHistory = [
      ...messages,
      { role: 'assistant', content: replyText },
    ].slice(-CHAT_MAX_HISTORY);
    setSession(userId, { chatHistory: newHistory });

    // Kirim balasan (dengan split otomatis kalau > 4000 karakter).
    const saldoLeft = await getSaldo(session.dbUserId!).catch(() => 0);
    const TG_LIMIT = 4000;
    const chunks: string[] = [];
    for (let i = 0; i < replyText.length; i += TG_LIMIT) {
      chunks.push(replyText.slice(i, i + TG_LIMIT));
    }
    for (let ci = 0; ci < chunks.length; ci++) {
      const chunk = chunks[ci];
      const isLast = ci === chunks.length - 1;
      const extra = isLast ? chatEndKeyboard() : {};
      try {
        await ctx.reply(chunk, { parse_mode: 'Markdown', ...extra });
      } catch {
        try {
          await ctx.reply(chunk, { ...extra });
        } catch (e2: any) {
          console.error(`[${userId}] Chat reply chunk ${ci} gagal:`, e2?.message ?? e2);
        }
      }
    }
    // Kirim info saldo sisa.
    await ctx.reply(`💰 Sisa saldo: *${formatRupiah(saldoLeft)}*`, { parse_mode: 'Markdown' }).catch(() => {});
    return;
  }

  // ── Seedream 2.7 4K prompt ──
  if (session.mode === 'seedream_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) return ctx.reply('⚠️ Prompt tidak boleh kosong.');
    if (!session.seedreamImageUrls?.length)
      return ctx.reply('⚠️ Belum ada foto acuan. Mulai ulang dari /menu.');
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Lagi cooldown! Tunggu *${formatCooldown(cooldownMs)}* lagi.`, { parse_mode: 'Markdown' });
    }
    const imageUrls = session.seedreamImageUrls;
    const ratio = session.seedreamRatio ?? '16:9';
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses Seedream 2.7 4K...\nHasil dikirim otomatis (~1-3 menit).', { parse_mode: 'Markdown' });
    runSeedream(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, prompt, { imageUrls, ratio })
      .catch(e => console.error(`[${userId}] Seedream error:`, e.message));
    return;
  }

  // ── GPT Image 2 prompt ──
  if (session.mode === 'gptimg_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'gptimg_wait_prompt') return;
    const prompt = ctx.message.text.trim();
    if (!prompt) return ctx.reply('⚠️ Prompt tidak boleh kosong.');
    if (!draft.gptimgModel && !draft.gptimgImageUrls?.length)
      return ctx.reply('⚠️ Belum ada foto acuan. Mulai ulang dari /menu.');
    if (!draft.dbUserId || !draft.gptimgRatio || (draft.gptimgImageUrls?.length ?? 0) > (draft.gptimgModel ? picsart.GPT_IMAGE_25_MAX_REFS : 2)) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Sesi tidak lengkap. Mulai ulang dari /menu.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Lagi cooldown! Tunggu *${formatCooldown(cooldownMs)}* lagi.`, { parse_mode: 'Markdown' });
    }
    const imageUrls = draft.gptimgImageUrls ?? [];
    const ratio = draft.gptimgRatio;
    const model = draft.gptimgModel;
    const label = model ? gptimg25Label(model) : 'GPT Image 2';
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply(`⏳ Memproses ${label}...\nHasil dikirim otomatis (~1-3 menit).`);
    runGptImage(ctx.chat.id, userId, draft.dbUserId, statusMsg.message_id, prompt, { imageUrls, ratio, model })
      .catch(e => console.error(`[${userId}] GPT Image error:`, e.message));
    return;
  }

  // ── AI image generation prompt ──
  if (session.mode === 'floraimg_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi gambar yang kamu mau.');
    }
    if (!session.floraImageModelId || !session.floraImageModelLabel) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Model AI belum dipilih. Tekan /menu lalu pilih AI Image lagi.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const modelId = session.floraImageModelId;
    const label = session.floraImageModelLabel;
    setSession(userId, { mode: 'idle', floraImageModelId: undefined, floraImageModelLabel: undefined });
    const statusMsg = await ctx.reply(`⏳ Memproses ${label}...\nHasil dikirim otomatis.`, { parse_mode: 'Markdown' });
    runFloraImage(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, modelId, label, prompt)
      .catch(e => console.error(`[${userId}] Flora image error:`, e.message));
    return;
  }

  // ── AI audio generation prompt ──
  if (session.mode === 'audio_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim teks, deskripsi musik, atau deskripsi sound effect.');
    }
    if (!session.audioModelId || !session.audioModelLabel || session.audioModelMode !== 'generate') {
      setSession(userId, { mode: 'idle' });
      return ctx.reply('⚠️ Model AI Audio belum dipilih. Tekan /menu lalu pilih AI Audio lagi.');
    }
    if (session.audioModelLabel.includes('ElevenLabs Multilingual v2') && prompt.length > 450) {
      return ctx.reply('⚠️ Teks untuk model ini maksimal *450 karakter*. Ringkas teksnya lalu kirim lagi.', { parse_mode: 'Markdown' });
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nTunggu *${formatCooldown(cooldownMs)}* sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const modelId = session.audioModelId;
    const label = session.audioModelLabel;
    const voiceId = session.audioVoiceId;
    setSession(userId, {
      mode: 'idle',
      audioModelId: undefined,
      audioModelLabel: undefined,
      audioModelMode: undefined,
      audioModelIndex: undefined,
      audioVoiceId: undefined,
      audioVoiceLabel: undefined,
    });
    const statusMsg = await ctx.reply(`⏳ Memproses ${label}...\nHasil dikirim otomatis.`, { parse_mode: 'Markdown' });
    runFloraAudio(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, modelId, label, 'generate', prompt, undefined, undefined, voiceId)
      .catch(e => console.error(`[${userId}] Audio generation error:`, e.message));
    return;
  }

  // ── Nano Banana image prompt (Picsart) ──
  if (session.mode === 'img_wait_prompt') {
    if (!await requireLogin(ctx)) return;
    const draft = getSession(userId);
    if (draft.mode !== 'img_wait_prompt') return;
    if (!draft.dbUserId || !draft.imgModel || !draft.imgPriceKey || !draft.imgInputMode || !draft.imgRatio) {
      return ctx.reply('⚠️ Sesi tidak lengkap. Mulai ulang dari /menu.');
    }
    const prompt = ctx.message.text.trim();
    if (!prompt) {
      return ctx.reply('⚠️ Prompt tidak boleh kosong. Kirim deskripsi gambar yang kamu mau.');
    }
    const cooldownMs = getCooldownRemainingMs(userId);
    if (cooldownMs > 0) {
      setSession(userId, { mode: 'idle' });
      return ctx.reply(`⏳ Sabar ya, lagi cooldown!\n\nKamu baru aja generate. Tunggu *${formatCooldown(cooldownMs)}* lagi sebelum generate berikutnya.`, { parse_mode: 'Markdown' });
    }
    const model = draft.imgModel;
    const priceKey = draft.imgPriceKey;
    const modelConfig = Object.values(IMG_MODELS).find(item => item.model === model);
    const opts = {
      model,
      priceKey,
      inputMode: draft.imgInputMode,
      imageUrls: [...(draft.imgImageUrls ?? [])],
      ratio: draft.imgRatio,
      backend: modelConfig?.backend,
    } as const;
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ Memproses gambar...\nHasil dikirim otomatis (~1-3 menit).', { parse_mode: 'Markdown' });
    runImage(ctx.chat.id, userId, draft.dbUserId, statusMsg.message_id, prompt, opts)
      .catch(e => console.error(`[${userId}] Image gen error:`, e.message));
    return;
  }

  // ── Guard: modes that expect a photo/video, not text ──
  if (session.mode === 'lipsync_wait_media') {
    const expected = session.lipsyncMediaType === 'image' ? 'foto wajah/karakter' : 'video';
    return ctx.reply(`🎙️ Kirim *${expected}* dulu untuk lipsync, atau /menu untuk batal.`, { parse_mode: 'Markdown' });
  }
  if (session.mode === 'lipsync_wait_audio') {
    return ctx.reply('🎵 Kirim *file audio* (MP3, M4A, WAV, atau voice note) untuk lipsync, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'audio_wait_file') {
    return ctx.reply('🎵 Kirim *file audio* (MP3, M4A, WAV, atau voice note) untuk ditranskripsikan, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'audio_wait_voice') {
    return ctx.reply('🎙️ Pilih suara dari tombol di atas dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'sora_wait_image') {
    return ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'minimax_h3_wait_start_frame') {
    return ctx.reply('📸 Kirim *foto frame awal* terlebih dahulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'minimax_h3_wait_end_frame') {
    return ctx.reply('📸 Kirim *foto frame akhir* terlebih dahulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'minimax_h3_wait_reference_video') {
    return ctx.reply('🎥 Kirim *video referensi* terlebih dahulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'picsart_i2v_wait_image') {
    return ctx.reply(
      session.picsartI2vModel === 'kling_v4_frames'
        ? `Kirim ${(session.picsartI2vImageUrls?.length ?? 0) === 0 ? 'gambar awal (start frame)' : 'gambar akhir (end frame)'} terlebih dahulu, atau /menu untuk batal.`
        : session.picsartI2vModel === 'wan_v3'
        ? 'Wan 3.0 hanya mendukung text-to-video. Mulai ulang dari /menu lalu kirim prompt teks atau file .txt tanpa referensi media.'
        : '📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.',
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode === 'seedance_mini_edit_wait_ratio') {
    return ctx.reply('📐 Pilih rasio video dari tombol di atas dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_mini_edit_wait_video') {
    return ctx.reply('🎥 Kirim *video referensi* dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_mini_edit_wait_image') {
    return ctx.reply(
      '📸 Kirim *1–5 foto acuan*, atau tekan *Lewati Foto Acuan* pada tombol sebelumnya.',
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode === 'seedance_fast_edit_wait_ratio') {
    return ctx.reply('📐 Pilih rasio video dari tombol di atas dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_fast_edit_wait_video') {
    return ctx.reply('🎥 Kirim *video referensi* dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_fast_edit_wait_image') {
    return ctx.reply(
      '📸 Kirim *1–5 foto acuan*, atau tekan *Lewati Foto Acuan* pada tombol sebelumnya.',
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode === 'seedance_2_edit_wait_ratio') {
    return ctx.reply('📐 Pilih rasio video dari tombol di atas dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_2_edit_wait_video') {
    return ctx.reply('🎥 Kirim *video referensi* dulu, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedance_2_edit_wait_image') {
    return ctx.reply(
      '📸 Kirim *1–5 foto acuan*, atau tekan *Lewati Foto Acuan* pada tombol sebelumnya.',
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode === 'oneover_wait_image') {
    return ctx.reply(
      session.seedance25Settings?.provider === 'oneover'
        ? `📸 Kirim 1–${ONEOVER_SEEDANCE25_MAX_IMAGES} foto referensi (maksimal 19MB per foto, 100MB total), lalu tekan lanjut. Video dan audio referensi tidak didukung.`
        : '📎 Kirim foto sesuai mode: frame awal 1, awal+akhir 2, referensi 1–3. Lalu tekan lanjut.',
      { parse_mode: 'Markdown', ...seedance25InputKeyboard(session.seedance25Settings?.provider) }
    );
  }
  if (session.mode === 'veofast_wait_image' || session.mode === 'veolite_wait_image' || session.mode === 'veo31_wait_image') {
    return ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'seedream_wait_image') {
    return ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'gptimg_wait_image') {
    return session.gptimgModel
      ? ctx.reply(`📸 Kirim hingga ${picsart.GPT_IMAGE_25_MAX_REFS} foto acuan, atau pilih Tanpa Foto pada pesan sebelumnya. /menu untuk batal.`)
      : ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'img_wait_image') {
    return ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'gomni_wait_image') {
    return ctx.reply('📸 Mode ini butuh *foto acuan*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'gomni_wait_video') {
    return ctx.reply('🎥 Mode ini butuh *video referensi*. Kirim video, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'kling_wait_image') {
    return ctx.reply('📸 Kirim *foto karakter* dulu ya, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'kling_wait_video') {
    return ctx.reply(
      `🎥 Kirim *video referensi gerakan* (durasi maksimal *${KLING_MAX_REF_SECONDS} detik*), atau /menu untuk batal.`,
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode.startsWith('har_wait_')) {
    return ctx.reply(session.mode === 'har_wait_image' ? '🖼️ Kirim foto acuan dulu.'
      : session.mode === 'har_wait_video' ? '🎥 Kirim video referensi dulu.'
      : 'Pilih rasio dari tombol yang tersedia, atau /menu untuk batal.');
  }
  if (session.mode === 'klingv3std_wait_image') return ctx.reply('📸 Kirim foto karakter dulu, atau /menu untuk batal.');
  if (session.mode === 'klingv3std_wait_video') return ctx.reply('🎥 Kirim video referensi gerakan dulu, atau /menu untuk batal.');
  if (session.mode === 'klingp4_wait_image') return ctx.reply('📸 Kirim foto karakter dulu, atau /menu untuk batal.');
  if (session.mode === 'klingp4_wait_video') {
    return ctx.reply(`🎥 Kirim video referensi ${KLING_P4.minSeconds}–${KLING_P4.maxSeconds} detik, maksimal 15MB, atau /menu untuk batal.`);
  }
  if (session.mode === 'klingp2_wait_image') {
    return ctx.reply('📸 Kirim *foto karakter* dulu ya, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'klingp2_wait_video') {
    return ctx.reply(
      `🎥 Kirim *video referensi gerakan* (3–${KLING_P2_P3_MAX_REF_SECONDS} detik, maksimal *4MB*), atau /menu untuk batal.`,
      { parse_mode: 'Markdown' }
    );
  }
  if (session.mode === 'klingp3_wait_image') {
    return ctx.reply('📸 Kirim *foto karakter* dulu ya, atau /menu untuk batal.', { parse_mode: 'Markdown' });
  }
  if (session.mode === 'klingp3_wait_video') {
    return ctx.reply(
      `🎥 Kirim *video referensi gerakan* (durasi maksimal *${KLING_P2_P3_MAX_REF_SECONDS} detik*), atau /menu untuk batal.`,
      { parse_mode: 'Markdown' }
    );
  }

});

// ─── Document handler ─────────────────────────────────────────────────────────

bot.on('document', async (ctx) => {
  if (!await requireLogin(ctx)) return;
  const userId = ctx.from.id;
  const session = getSession(userId);
  const doc = ctx.message.document;
  if (session.mode === 'picsart_i2v_wait_prompt' && session.picsartI2vModel === 'happywan') {
    if (/\.txt$/i.test(doc.file_name ?? '')) return handleHappyWanTxt(ctx);
    return ctx.reply('Langkah gambar HappyWAN sudah selesai. Kirim prompt teks atau file .txt; mulai lagi dari /menu jika ingin mengganti gambar.');
  }
  const wanPromptSession = ['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(session.mode)
    && session.picsartI2vModel === 'wan_v3';
  if (wanPromptSession && session.mode === 'picsart_i2v_wait_prompt' && /\.txt$/i.test(doc.file_name ?? '')) {
    return handleOneOverWan3Txt(ctx);
  }
  if (wanPromptSession) {
    return ctx.reply('Wan 3.0 T2V hanya menerima prompt teks atau file .txt UTF-8, tanpa foto/video referensi.');
  }
  if (session.mode === 'genjutsu') {
    if (doc.mime_type?.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(doc.file_name ?? '')) {
      return genjutsuFlow.video(ctx, doc);
    }
    if (doc.mime_type?.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(doc.file_name ?? '')) {
      return genjutsuFlow.image(ctx, doc);
    }
    return genjutsuFlow.message(ctx);
  }
  if (session.mode === 'seedance25_flash_wait_media') {
    if (doc.mime_type?.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(doc.file_name ?? '')) {
      return handleSeedance25FlashImage(ctx, doc.file_id, doc.file_size);
    }
    if (session.seedance25FlashProvider === 'flora_kling45') {
      return ctx.reply('Kling 4.5 hanya menerima gambar untuk frame awal/akhir. Kirim JPG, PNG, atau WebP.');
    }
    if (doc.mime_type?.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(doc.file_name ?? '')) {
      return handleSeedance25FlashMedia(ctx, 'video', doc);
    }
    if (doc.mime_type?.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(doc.file_name ?? '')) {
      return handleSeedance25FlashMedia(ctx, 'audio', doc);
    }
    return ctx.reply('Kirim gambar, video, atau audio referensi yang didukung.');
  }
  if ((session.mode === 'flora_seedance_2_480_wait_image' || session.mode === 'flora_seedance_2_480_wait_prompt')
    && (doc.mime_type?.startsWith('video/') || /\.mp4$/i.test(doc.file_name ?? ''))) {
    return handleFloraSeedance2VideoInput(ctx, doc);
  }

  if (
    session.mode === 'flora_seedance_2_5_480_wait_video_choice'
    || session.mode === 'flora_seedance_2_5_480_wait_video'
  ) {
    if (doc.mime_type?.startsWith('video/') || /\.mp4$/i.test(doc.file_name ?? '')) {
      if (session.mode === 'flora_seedance_2_5_480_wait_video_choice') {
        setSession(userId, { mode: 'flora_seedance_2_5_480_wait_video' });
      }
      return handleFloraSeedance25VideoReference(ctx, doc);
    }
    return ctx.reply('Kirim video MP4, pilih Lewati video, atau /menu untuk batal.');
  }

  if (session.mode === 'picsart_i2v_wait_image' && ['kling_v4', 'kling_v4_omni'].includes(session.picsartI2vModel ?? '')
    && (doc.mime_type?.startsWith('video/') || /\.mp4$/i.test(doc.file_name ?? ''))) return handleKling4ReferenceVideo(ctx, doc);
  if (session.mode === 'picsart_i2v_wait_image' && ['kling_v4', 'kling_v4_omni'].includes(session.picsartI2vModel ?? '')
    && doc.mime_type?.startsWith('image/')) return handleKling4ReferencePhoto(ctx, doc.file_id);

  if (session.mode === 'seedance25_flash_wait_prompt'
    && ['api_finder_26_flash', 'flora_kling45'].includes(session.seedance25FlashProvider ?? '')) {
    return handleSeedance26FlashTxt(ctx);
  }
  if (session.mode === 'seedance25_flash_wait_prompt' && session.seedance25FlashProvider === 'p3_i2v') {
    return handleSeedance25P3I2vTxt(ctx);
  }
  if (session.mode === 'oneover_wait_prompt') return handleSeedance25Txt(ctx);
  if (session.mode === 'picsart_i2v_wait_prompt'
    && ['kling_v4_regular', 'kling_v4_frames'].includes(session.picsartI2vModel ?? '')) return handleKling4ProTxt(ctx);
  if (supportsSeedance2Audio(session)
    && (doc.mime_type?.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(doc.file_name ?? ''))) {
    return handleSeedance2Audio(ctx, doc);
  }
  if (session.mode === 'oneover_wait_image') {
    if (doc.mime_type?.startsWith('video/')) return handleSeedance25Reference(ctx, 'video', doc);
    if (doc.mime_type?.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(doc.file_name ?? '')) return handleSeedance25Reference(ctx, 'audio', doc);
    if (!doc.mime_type?.startsWith('image/')) return ctx.reply('Kirim gambar JPG/PNG, video MP4, atau audio MP3/M4A/WAV/OGG.');
    if (doc.file_size && doc.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per file referensi.');
    return handleImageInput(ctx, '', doc.file_id, doc.file_size);
  }
  if (doc.mime_type?.startsWith('image/')) {
    if (['picsart_i2v_wait_image', 'picsart_i2v_wait_prompt'].includes(session.mode) && isSeedance2I2vModel(session.picsartI2vModel!)) {
      if (doc.file_size && doc.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per gambar referensi.');
      return handleImageInput(ctx, '', doc.file_id);
    }
    if (session.mode === 'flora_seedance_2_480_wait_image' || session.mode === 'flora_seedance_2_480_wait_prompt') {
      if (doc.file_size && doc.file_size > SEEDANCE25_MAX_MEDIA_BYTES) return ctx.reply('Maksimal 19MB per foto referensi.');
      return handleImageInput(ctx, '', doc.file_id);
    }
    const fileLink = await ctx.telegram.getFileLink(doc.file_id);
    if (getSession(userId).floraSeedance2480DraftId !== session.floraSeedance2480DraftId
      && getSession(userId).mode.startsWith('flora_seedance_2_480_')) return;
    if (session.mode === 'china_video_wait_image' && getSession(userId) !== session) {
      return ctx.reply('Proses foto sebelumnya sudah dibatalkan. Kirim foto untuk pilihan yang sedang aktif.');
    }
    await handleImageInput(ctx, fileLink.href, doc.file_id);
    return;
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'lipsync_wait_media') {
    if (session.lipsyncMediaType !== 'video') {
      return ctx.reply('⚠️ Model ini membutuhkan *foto*. Kirim foto, atau /menu untuk batal.', { parse_mode: 'Markdown' });
    }
    const MAX_VIDEO_BYTES = 19 * 1024 * 1024;
    if (doc.file_size && doc.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    setSession(userId, { lipsyncMediaFileId: doc.file_id, mode: 'lipsync_wait_audio' });
    return ctx.reply(
      '✅ Video diterima!\n\n*Langkah terakhir:* Kirim *file audio* (MP3, M4A, WAV, atau voice note) untuk sinkronisasi bibir.',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'seedance_mini_edit_wait_video') {
    if (doc.file_size && doc.file_size > picsart.SEEDANCE_2_MINI_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedanceMiniEditVideoFileId: doc.file_id,
      seedanceMiniEditVideoMime: doc.mime_type ?? 'video/mp4',
      seedanceMiniEditImageFileId: undefined,
      seedanceMiniEditImageFileIds: undefined,
      mode: 'seedance_mini_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedanceMiniEditOptionalImageKeyboard() }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'seedance_fast_edit_wait_video') {
    if (doc.file_size && doc.file_size > picsart.SEEDANCE_2_FAST_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedanceFastEditVideoFileId: doc.file_id,
      seedanceFastEditVideoMime: doc.mime_type ?? 'video/mp4',
      seedanceFastEditImageFileId: undefined,
      seedanceFastEditImageFileIds: undefined,
      mode: 'seedance_fast_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedanceFastEditOptionalImageKeyboard() }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'seedance_2_edit_wait_video') {
    if (doc.file_size && doc.file_size > picsart.SEEDANCE_2_EDIT_MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    setSession(userId, {
      seedance2EditVideoFileId: doc.file_id,
      seedance2EditVideoMime: doc.mime_type ?? 'video/mp4',
      seedance2EditImageFileId: undefined,
      seedance2EditImageFileIds: undefined,
      mode: 'seedance_2_edit_wait_image',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3 (opsional):* Kirim *1–5 foto acuan* untuk karakter/gaya yang ingin diterapkan, ' +
      'atau tekan tombol lewati.',
      { parse_mode: 'Markdown', ...seedance2EditOptionalImageKeyboard() }
    );
  }

  if (doc.mime_type?.startsWith('audio/') && session.mode === 'lipsync_wait_audio') {
    return handleLipsyncAudio(ctx, doc.file_id, doc.mime_type);
  }

  if (doc.mime_type?.startsWith('audio/') && session.mode === 'audio_wait_file') {
    return handleAudioTranscriptionFile(ctx, doc.file_id, doc.mime_type);
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'minimax_h3_wait_reference_video' && session.minimaxH3StartFrameUrl) {
    const MAX_VIDEO_BYTES = 19 * 1024 * 1024;
    if (doc.file_size && doc.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(
        `❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\n` +
        'Maksimal 19MB. Kompres dulu atau kirim file lebih kecil.'
      );
    }
    const fileLink = await ctx.telegram.getFileLink(doc.file_id);
    setSession(userId, {
      minimaxH3ReferenceVideoUrl: fileLink.href,
      mode: 'minimax_h3_wait_prompt',
    });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n*Langkah terakhir:* Kirim *prompt teks* untuk mengarahkan hasil video.',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'gomni_wait_video' && session.gomniImageUrl) {
    const MAX_VIDEO_BYTES = 19 * 1024 * 1024;
    if (doc.file_size && doc.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    const fileLink = await ctx.telegram.getFileLink(doc.file_id);
    setSession(userId, { gomniVideoUrl: fileLink.href, mode: 'gomni_wait_prompt' });
    return ctx.reply(
      '✅ Video referensi diterima!\n\n' +
      '*Langkah terakhir:* Kirim *prompt teks* untuk video kamu (deskripsi adegan).',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'kling_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (session.mode.startsWith('har_wait_')) {
    const draft = getSession(userId);
    if (!draft.harModel) return ctx.reply('Mulai ulang dari /menu.');
    const cfg = HAR_MODELS[draft.harModel];
    if (draft.mode === 'har_wait_image') {
      if (!['image/jpeg', 'image/png'].includes(doc.mime_type || '')) return ctx.reply('🖼️ Kirim foto JPG/PNG.');
      if (doc.file_size && doc.file_size > 10 * 1024 * 1024) return ctx.reply('❌ Foto maksimal 10MB.');
      setSession(userId, { harImageFileId: doc.file_id, mode: cfg.needsVideo ? 'har_wait_video' : 'har_wait_prompt' });
      return ctx.reply(cfg.needsVideo ? '✅ Foto diterima. Kirim video referensi 3–15 detik, maksimal 15MB.' : '✅ Foto diterima. Kirim prompt untuk mengarahkan hasil.');
    }
    if (draft.mode === 'har_wait_video' && cfg.needsVideo && draft.harImageFileId) {
      if (!doc.mime_type?.startsWith('video/')) return ctx.reply('🎥 Kirim video referensi.');
      const invalid = xclipMotionVideoError(doc.file_size, (doc as any).duration);
      if (invalid) return ctx.reply(`❌ ${invalid}`);
      setSession(userId, { harVideoFileId: doc.file_id, harVideoMime: doc.mime_type, harVideoDuration: (doc as any).duration, mode: 'har_wait_prompt' });
      return ctx.reply('✅ Video diterima. Kirim prompt untuk mengarahkan hasil Xclip Motion.');
    }
    return ctx.reply('Ikuti langkah yang diminta, atau /menu untuk batal.');
  }

  if (session.mode === 'klingv3std_wait_prompt') return ctx.reply('Foto dan video sudah diterima. Kirim prompt teks atau ketik - untuk lewati.');
  if (session.mode === 'klingv3std_wait_image') {
    if (!['image/jpeg', 'image/png'].includes(doc.mime_type || '')) return ctx.reply('📸 Kirim foto karakter JPG/PNG.');
    if (doc.file_size && doc.file_size > KLING_V3_STANDARD.maxImageBytes) return ctx.reply('❌ Foto maksimal 10MB.');
    setSession(userId, { klingV3StdImageFileId: doc.file_id, mode: 'klingv3std_wait_video' });
    return ctx.reply('✅ Foto diterima. Kirim video referensi 3–30 detik, maksimal 15MB.');
  }
  if (session.mode === 'klingv3std_wait_video' && session.klingV3StdImageFileId) {
    if (!doc.mime_type?.startsWith('video/')) return ctx.reply('🎥 Kirim video referensi gerakan.');
    const seconds = (doc as any).duration as number | undefined;
    const invalid = klingV3StandardVideoError(doc.file_size, seconds);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    setSession(userId, { klingV3StdVideoFileId: doc.file_id, klingV3StdVideoDuration: seconds, mode: 'klingv3std_wait_prompt' });
    return ctx.reply('✅ Video diterima. Kirim prompt teks atau ketik - untuk lewati.');
  }

  if (session.mode === 'klingp4_wait_prompt') {
    return ctx.reply('Foto dan video sudah diterima. Kirim prompt teks atau ketik - untuk lewati.');
  }
  if (session.mode === 'klingp4_wait_image') {
    if (!['image/jpeg', 'image/png'].includes(doc.mime_type || '')) return ctx.reply('📸 Kirim foto karakter JPG atau PNG dulu.');
    if (doc.file_size && doc.file_size > KLING_P4.maxImageBytes) return ctx.reply('❌ Foto karakter maksimal 10MB.');
    setSession(userId, { klingP4ImageFileId: doc.file_id, mode: 'klingp4_wait_video' });
    return ctx.reply(`✅ Foto karakter diterima!\n\nLangkah 2: Kirim video referensi ${KLING_P4.minSeconds}–${KLING_P4.maxSeconds} detik, maksimal 15MB.`);
  }
  if (session.mode === 'klingp4_wait_video' && session.klingP4ImageFileId) {
    if (!doc.mime_type?.startsWith('video/')) return ctx.reply('🎥 Sekarang kirim video referensi gerakan.');
    const seconds = (doc as any).duration as number | undefined;
    const invalid = klingP4VideoError(doc.file_size, seconds);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    setSession(userId, { klingP4VideoFileId: doc.file_id, klingP4VideoDuration: seconds, mode: 'klingp4_wait_prompt' });
    return ctx.reply(`✅ Video diterima. Pastikan durasinya ${KLING_P4.minSeconds}–${KLING_P4.maxSeconds} detik.\n\nLangkah 3: Kirim prompt teks atau ketik - untuk lewati.`);
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'klingp2_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'klingp2_wait_video' && session.characterUrlP2) {
    const invalid = klingV3StandardVideoError(doc.file_size, (doc as any).duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    const P2_MAX_BYTES = 15 * 1024 * 1024;
    if (doc.file_size && doc.file_size > P2_MAX_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nUntuk P2 maksimal *15MB*. Potong/kompres videonya dulu ya.`, { parse_mode: 'Markdown' });
    }
    setSession(userId, { klingP2VideoFileId: doc.file_id, klingP2VideoDuration: (doc as any).duration ?? undefined, mode: 'klingp2_wait_prompt' });
    return ctx.reply(
      '⚠️ Durasi video referensi harus *3–30 detik*.\n\n' +
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'kling_wait_video' && session.characterUrl) {
    const MAX_VIDEO_BYTES = 19 * 1024 * 1024;
    if (doc.file_size && doc.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    setSession(userId, { klingVideoFileId: doc.file_id, mode: 'kling_wait_prompt' });
    return ctx.reply(
      `⚠️ Ingat: durasi video referensi *maksimal ${KLING_MAX_REF_SECONDS} detik* — kalau lebih, generate akan gagal.\n\n` +
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'klingp3_wait_prompt') {
    return ctx.reply(
      '⚠️ Video referensi sudah diterima. Sekarang kirim *prompt teks*, atau ketik *-* untuk lewati.',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'klingp3_wait_video' && session.characterUrlP3) {
    const invalid = klingV3StandardVideoError(doc.file_size, (doc as any).duration);
    if (invalid) return ctx.reply(`❌ ${invalid}`);
    const P3_MAX_BYTES = 15 * 1024 * 1024;
    if (doc.file_size && doc.file_size > P3_MAX_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nUntuk P3 maksimal *15MB*. Potong/kompres videonya dulu ya.`, { parse_mode: 'Markdown' });
    }
    setSession(userId, { klingP3VideoFileId: doc.file_id, klingP3VideoDuration: (doc as any).duration ?? undefined, mode: 'klingp3_wait_prompt' });
    return ctx.reply(
      '⚠️ Durasi video referensi harus *3–30 detik*.\n\n' +
      '✅ Video referensi diterima!\n\n' +
      '*Langkah 3:* Kirim *prompt teks* (deskripsi gerakan/adegan) untuk mengarahkan hasil video.\n\n' +
      'Contoh: _buat dia mengikuti referensi tanpa kamera goyang_\n\n' +
      'Atau ketik *-* untuk lewati (tanpa prompt).',
      { parse_mode: 'Markdown' }
    );
  }

  if (doc.mime_type?.startsWith('video/') && session.mode === 'bytedance_upscale_wait_video') {
    if (!await requireLogin(ctx)) return;
    const MAX_VIDEO_BYTES = 19 * 1024 * 1024;
    if (doc.file_size && doc.file_size > MAX_VIDEO_BYTES) {
      return ctx.reply(`❌ Video terlalu besar (${(doc.file_size / 1024 / 1024).toFixed(1)} MB).\nMaksimal 19MB. Kompres dulu atau kirim file lebih kecil.`);
    }
    setSession(userId, { mode: 'idle' });
    const statusMsg = await ctx.reply('⏳ *ByteDance Upscaler 1K* — memulai...', { parse_mode: 'Markdown' });
    runByteDanceUpscale(ctx.chat.id, userId, session.dbUserId!, statusMsg.message_id, doc.file_id);
    return;
  }

  return ctx.reply('⚠️ Pilih mode terlebih dahulu:', mainMenuKeyboard());
});

// ─── Background: branded media routes ──────────────────────────────────────

async function runHarModel(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number, prompt: string,
  job: { model: HarModelKey; ratio?: HarAspectRatio; imageFileId?: string; videoFileId?: string; seconds?: number }
) {
  // Keep existing callback/session names, but never submit Motion to Picsart.
  if (job.model === 'xclip_motion') {
    if (!job.imageFileId || !job.videoFileId) {
      await bot.telegram.editMessageText(chatId, statusMsgId, undefined, '❌ Foto dan video referensi wajib diisi. Mulai ulang dari /menu.').catch(() => {});
      return;
    }
    return runXclipMotion(chatId, userId, dbUserId, statusMsgId,
      job.imageFileId, job.videoFileId, job.seconds, prompt);
  }
  const ratio = job.ratio;
  if (!ratio) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, '❌ Rasio belum dipilih. Mulai ulang dari /menu.').catch(() => {});
    return;
  }
  const cfg = HAR_MODELS[job.model];
  const PRICE = await userModelPrice(dbUserId, job.model, MODEL_PRICES[cfg.priceKey]);
  const status = async (text: string) => {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
  };
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) { await status(chargeFailMsg(charge.reason, PRICE)); return; }
  let refund = true;
  try {
    let image: { buffer: Buffer; name: string; mime: string } | undefined;
    let video: { buffer: Buffer; name: string; mime: string } | undefined;
    if (job.imageFileId) {
      const link = await bot.telegram.getFileLink(job.imageFileId);
      const data = await downloadBuffer(link.href);
      if (data.buf.length > 10 * 1024 * 1024) throw new Error('REFERENCE_IMAGE_TOO_LARGE');
      const meta = await sharp(data.buf).metadata();
      if (!['jpeg', 'png'].includes(meta.format || '')) throw new Error('INVALID_REFERENCE_IMAGE');
      image = { buffer: data.buf, name: `reference.${data.ext}`, mime: data.mime };
    }
    if (job.videoFileId) {
      const link = await bot.telegram.getFileLink(job.videoFileId);
      const data = await downloadBuffer(link.href);
      if (data.buf.length > 19 * 1024 * 1024) throw new Error('REFERENCE_VIDEO_TOO_LARGE');
      const type = detectVideoType(data.buf, link.href);
      video = { buffer: data.buf, name: `reference.${type.ext}`, mime: type.mime };
    }
    const result = await picsart.generateHarModel({
      userId: dbUserId, model: job.model, prompt, ratio, image, video,
      onStatus: stage => { void status(`⏳ ${cfg.label}: ${stage === 'upload' ? 'menyiapkan media' : stage === 'submit' ? 'mengirim perintah' : 'memproses hasil'}...`); },
    });
    let deliveryUrl = result.url;
    if (cfg.video) {
      // These routes promise 1080p. Unlike optional finishing on other models,
      // never deliver the native result or keep the charge if upscale fails.
      const finished = await upscaleGeneratedVideo(result.url, userId, chatId, statusMsgId);
      if (!finished.upscaled) throw new Error('HAR_VIDEO_1080_FINISH_FAILED');
      deliveryUrl = finished.url;
    }
    const caption = `${cfg.label} (${ratio}${cfg.video ? ' · 15 detik · 1080p' : ''})\n\n/menu untuk buat lagi`;
    const delivered = cfg.video ? await sendResult(chatId, deliveryUrl, caption, true) : await sendImageResult(chatId, deliveryUrl, caption);
    if (delivered) {
      refund = false;
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    console.error(`[${userId}] ${cfg.label} failed: ${describeError(error)}`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Xclip Motion (480p generation, mandatory 1080p finishing) ──

async function runXclipMotion(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  imageFileId: string, videoFileId: string, seconds: number | undefined, prompt: string,
) {
  const PRICE = MODEL_PRICES.xclip_motion;
  const status = async (text: string) => {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
  };
  const invalid = xclipMotionVideoError(undefined, seconds);
  if (invalid) { await status(`❌ ${invalid}\n\n/menu untuk coba lagi`); return; }
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) { await status(chargeFailMsg(charge.reason, PRICE)); return; }
  let refund = true;
  try {
    const [imageLink, videoLink] = await Promise.all([
      bot.telegram.getFileLink(imageFileId), bot.telegram.getFileLink(videoFileId),
    ]);
    const [image, video] = await Promise.all([downloadBuffer(imageLink.href), downloadBuffer(videoLink.href)]);
    const meta = await sharp(image.buf).metadata();
    if (!['jpeg', 'png'].includes(meta.format || '') || (meta.width || 0) < 300 || (meta.height || 0) < 300) {
      throw Error('INVALID_CHARACTER_IMAGE');
    }
    await status('⏳ Xclip Motion: memeriksa video dan menyiapkan gerakan...');
    const reference = await prepareXclipMotionReference(video.buf);
    const url = await generateXclipMotionFlora({
      image: { buf: image.buf, name: `character.${image.ext}`, mime: image.mime },
      reference, prompt,
    }, {
      getKey: getNextFloraKey, markDead: markFloraKeyDead, workspace: floraGetWorkspace,
      models: async key => (await floraHttp.get(`${FLORA_BASE}/models`, {
        headers: { Authorization: `Bearer ${key}` }, params: { type: 'video' },
      })).data,
      upload: floraUploadAsset, generate: floraGenerate, poll: floraPollRun,
      exhausted: error => isFloraKeyExhaustedError(describeError(error)), status,
    });
    await status('⏳ Xclip Motion: video selesai dibuat, sedang diproses ke 1080p...');
    const finished = await upscaleGeneratedVideo(url, userId, chatId, statusMsgId);
    if (!finished.upscaled) throw Error('XCLIP_1080_FINISH_FAILED');
    if (await sendResult(chatId, finished.url, `🕺 Xclip Motion · ${reference.outputSeconds} detik · 1080p\n\n/menu untuk buat lagi`, true)) {
      refund = false;
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    console.error(`[${userId}] XclipMotion failed: ${describeError(error)}`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: shared Alriz MC backend for P4/P5 ──────────────────────────

async function runKlingAlrizMc(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  imageFileId: string, videoFileId: string, seconds: number | undefined, prompt: string,
  packageInfo: { label: string; price: number; resolutionLabel?: string },
) {
  const { label: LABEL, price: PRICE, resolutionLabel } = packageInfo;
  const status = async (text: string) => {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
  };
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) { await status(chargeFailMsg(charge.reason, PRICE)); return; }
  let refund = true;
  try {
    const [imageLink, videoLink] = await Promise.all([
      /^https?:\/\//.test(imageFileId) ? { href: imageFileId }
        : retryTelegramFileRead(() => bot.telegram.getFileLink(imageFileId)),
      retryTelegramFileRead(() => bot.telegram.getFileLink(videoFileId)),
    ]);
    const [image, video] = await Promise.all([
      retryTelegramFileRead(() => downloadBuffer(imageLink.href)),
      retryTelegramFileRead(() => downloadBuffer(videoLink.href)),
    ]);
    const meta = await sharp(image.buf).metadata();
    if (!['jpeg', 'png'].includes(meta.format || '') || (meta.width || 0) < 300 || (meta.height || 0) < 300) {
      throw new Error('INVALID_CHARACTER_IMAGE');
    }
    const url = await generateKlingAlrizFromPool({
      image: image.buf, video: video.buf, seconds, prompt, publicLabel: LABEL,
    }, {
      pool: alrizKeyPool,
      publish: (bytes, isVideo) => publishMedia(bytes, isVideo, undefined, true),
      status,
    });
    const outputLabel = resolutionLabel ? ` · ${resolutionLabel}` : '';
    if (await sendResult(chatId, url, `🎭 ${LABEL}${outputLabel}\n\n/menu untuk buat lagi`, true)) {
      refund = false;
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    console.error(`[${userId}] KlingV3Standard failed: ${describeError(error)}`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function runKlingV3Standard(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  imageFileId: string, videoFileId: string, seconds: number | undefined, prompt: string
) {
  return runKlingAlrizMc(
    chatId, userId, dbUserId, statusMsgId, imageFileId, videoFileId, seconds, prompt,
    {
      label: ALRIZ_KLING_P5.label,
      price: MODEL_PRICES.kling_v3_standard,
      resolutionLabel: '1K/1080p',
    },
  );
}

// ─── Background: Kling MC V3 Pro P4 on Alriz ─────────────────────────────────

async function runKlingP4(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  imageFileId: string, videoFileId: string, seconds: number | undefined, prompt: string
) {
  return runKlingAlrizMc(
    chatId, userId, dbUserId, statusMsgId, imageFileId, videoFileId, seconds, prompt,
    {
      label: KLING_P4.label,
      price: MODEL_PRICES.kling_p4,
      resolutionLabel: 'native',
    },
  );
}

// ─── Background: Kling Motion Control ────────────────────────────────────────

async function pollFreepikKling(taskId: string, endpoint: string, apiKey: string, userId: number, maxAttempts = 60): Promise<string> {
  const pollUrl = `${FREEPIK_BASE}${endpoint}/${taskId}`;
  console.log(`[${userId}] Freepik polling: ${pollUrl}`);
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(10_000);
    const res = await freepikHttp.get(pollUrl, {
      headers: { 'x-freepik-api-key': apiKey },
    });

    // Log raw response structure for debugging
    const raw = res.data;
    const d = raw?.data ?? raw;
    const status = (d?.status ?? '').toLowerCase();
    console.log(`[${userId}] Freepik poll ${i + 1}: ${d?.status} | raw keys: ${Object.keys(raw ?? {}).join(',')} | d keys: ${Object.keys(d ?? {}).join(',')}`);

    if (status === 'completed' || status === 'succeed' || status === 'succeeded') {
      console.log(`[${userId}] Completed — raw.data: ${JSON.stringify(raw?.data)?.slice(0, 200)} | d.generated: ${JSON.stringify(d?.generated)?.slice(0, 200)} | d.output: ${JSON.stringify(d?.output)?.slice(0, 200)}`);

      // Try every possible location Freepik might put the video URL
      let url: string | undefined;
      if (typeof d?.output?.video_url === 'string' && d.output.video_url) url = d.output.video_url;
      else if (typeof d?.output?.url === 'string' && d.output.url) url = d.output.url;
      else if (Array.isArray(d?.generated) && d.generated.length > 0) {
        const first = d.generated[0];
        // generated can be array of strings OR array of objects {url: "..."}
        if (typeof first === 'string' && first) url = first;
        else if (first?.url) url = String(first.url);
      }
      if (!url && typeof d?.video_url === 'string' && d.video_url) url = d.video_url;
      if (!url && typeof d?.url === 'string' && d.url) url = d.url;
      // Also check top-level raw in case no nesting
      if (!url && Array.isArray(raw?.generated) && raw.generated.length > 0) {
        const first = raw.generated[0];
        if (typeof first === 'string' && first) url = first;
        else if (first?.url) url = String(first.url);
      }
      if (!url && typeof raw?.video_url === 'string' && raw.video_url) url = raw.video_url;
      if (!url && typeof raw?.url === 'string' && raw.url) url = raw.url;

      if (!url) throw new Error(`Completed tapi tidak ada URL video. Full response: ${JSON.stringify(raw)?.slice(0, 500)}`);
      console.log(`[${userId}] Video URL found: ${url.slice(0, 80)}...`);
      return url;
    }
    if (status === 'failed' || status === 'error') {
      throw new Error(d?.error?.message ?? d?.error ?? 'Generation gagal');
    }
  }
  throw new Error('Timeout: proses terlalu lama (>10 menit)');
}

function isFreepikKeyExhaustedError(raw: string): boolean {
  return /quota|rate.?limit|limit.?exceeded|insufficient|unauthorized|401|403|429|free.?trial|upgrade.?to.?a.?paid|reached.?the.?limit|trial.?usage|billing/i.test(raw);
}

async function runKlingMotionControl(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  videoFileIdOrUrl: string,
  imageFileIdOrUrl: string,
  prompt: string = '',
  variant: {
    label: string;
    price: number;
    icon: string;
    maxReferenceSeconds?: number;
  } = {
    label: 'Kling MC3.0 PRO',
    price: MODEL_PRICES.kling_mc,
    icon: '🕹️',
    maxReferenceSeconds: KLING_MAX_REF_SECONDS,
  },
  videoDuration?: number,
) {
  const { label, price: PRICE, icon } = variant;
  if (
    videoDuration !== undefined
    && variant.maxReferenceSeconds !== undefined
    && videoDuration > variant.maxReferenceSeconds
  ) {
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      `❌ Video referensi terlalu panjang (${videoDuration} detik). Maksimal ${variant.maxReferenceSeconds} detik.`,
    ).catch(() => {});
    return;
  }
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    // Support both Telegram file ID and direct URL (file ID preferred — links expire)
    const isDirectVideoUrl = videoFileIdOrUrl.startsWith('http://') || videoFileIdOrUrl.startsWith('https://');
    const videoUrl = isDirectVideoUrl
      ? videoFileIdOrUrl
      : (await bot.telegram.getFileLink(videoFileIdOrUrl)).href;
    const isDirectImageUrl = imageFileIdOrUrl.startsWith('http://') || imageFileIdOrUrl.startsWith('https://');
    const imageUrl = isDirectImageUrl
      ? imageFileIdOrUrl
      : (await bot.telegram.getFileLink(imageFileIdOrUrl)).href;
    console.log(`[${userId}] ${label} Motion Control (Picsart) started — img: ${imageUrl}, vid: ${videoUrl}, prompt: "${prompt}"`);

    await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
      `⏳ ${label} sedang diproses...\nBiasanya 5–8 menit.`
    ).catch(() => {});

    // Download both media via Telegram (no proxy — Telegram reachable directly)
    const [img, vid] = await Promise.all([
      downloadBuffer(imageUrl),
      downloadBuffer(videoUrl),
    ]);
    // downloadBuffer() uses detectMime() which only knows images and would mislabel the
    // video as image/jpeg — detect the real video container instead.
    const vidType = detectVideoType(vid.buf, videoUrl);
    console.log(`[${userId}] ${label} media — img: ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB, vid: ${vidType.mime} ${(vid.buf.length / 1024).toFixed(1)}KB`);

    const result = await picsart.generateKlingMotionControl({
      userId: dbUserId,
      imageBuffer: img.buf, imageName: `character.${img.ext}`, imageMime: img.mime,
      videoBuffer: vid.buf, videoName: `driver.${vidType.ext}`, videoMime: vidType.mime,
      prompt,
      model: 'v26',
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? `⏳ ${label}: mengunggah media ke server...`
          : stage === 'submit'
            ? `⏳ ${label}: mengirim job ke server...`
            : `⏳ ${label} sedang diproses...\nBiasanya 5–8 menit.`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
    });

    const delivered = await sendResult(chatId, result.url, `${icon} ${label}\n\n/menu untuk buat lagi`, true);
    if (delivered) {
      refund = false;
    const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done via Picsart (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} Picsart error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Edanbot upload/poll helpers for the separate Kling v3 Pro I2V flow ───────

async function uploadToEdanbot(cookie: string, buf: Buffer, filename: string, mimeType: string): Promise<{ url: string; name: string; size: number; type: string }> {
  const form = new FormData();
  form.append('file', buf, { filename, contentType: mimeType });
  const res = await edanbotHttp.post('https://edanbot.digital/api/uploads', form, {
    headers: {
      ...form.getHeaders(),
      cookie,
      origin: 'https://edanbot.digital',
      referer: 'https://edanbot.digital/dashboard',
    },
  });
  const { url, asset } = res.data;
  return { url, name: asset.name, size: asset.size, type: asset.type };
}

async function pollEdanbotJob(cookie: string, jobId: string, maxMs = 600_000): Promise<string> {
  const deadline = Date.now() + maxMs;
  let lastStatus = '';
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 10_000));
    const res = await edanbotHttp.get(`https://edanbot.digital/api/jobs/${jobId}`, {
      headers: {
        cookie,
        referer: 'https://edanbot.digital/dashboard',
      },
    });
    const { status, result_url, error } = res.data;
    if (status !== lastStatus) { lastStatus = status; console.log(`[Edanbot] job ${jobId}: ${status}`); }
    if (status === 'completed' && result_url) return result_url;
    if (status === 'failed') throw new Error(`EDANBOT_JOB_FAILED: ${error || 'unknown'}`);
  }
  throw new Error(`EDANBOT_JOB_TIMEOUT: melewati batas waktu ${Math.ceil(maxMs / 60_000)} menit`);
}

async function runSeedance25Edan480(
  job: Seedance25Edan480Job,
  product: { label: string; price: number; maxImages: number } = {
    label: SEEDANCE25_EDAN_480.label,
    price: MODEL_PRICES.seedance25_edan_480,
    maxImages: SEEDANCE25_EDAN_480.maxImages,
  },
) {
  const { label, price, maxImages } = product;
  const charge = await beginCharge(job.dbUserId, price);
  if (!charge.ok) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, chargeFailMsg(charge.reason, price),
    ).catch(() => {});
    return;
  }

  let refund = true;
  let stage = 'download';
  try {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined,
      `${label}: menyiapkan ${job.imageFileIds.length} gambar...`,
    ).catch(() => {});
    if (job.imageFileIds.length < 1 || job.imageFileIds.length > maxImages
      || new Set(job.imageFileIds).size !== job.imageFileIds.length) {
      throw Error('EDAN_SEEDANCE25_IMAGE_COUNT_INVALID');
    }
    const images: { buffer: Buffer; name: string; mime: string }[] = [];
    let totalBytes = 0;
    for (const [index, fileId] of job.imageFileIds.entries()) {
      const bytes = await downloadMageP2Image(fileId, SEEDANCE25_EDAN_480.maxImageBytes);
      totalBytes += bytes.length;
      if (totalBytes > SEEDANCE25_EDAN_480.maxTotalBytes) throw Error('EDAN_SEEDANCE25_TOTAL_IMAGE_SIZE');
      await inspectSmlP4Image(bytes);
      const detected = detectMime(bytes);
      if (!['image/jpeg', 'image/png'].includes(detected.mime)) throw Error('EDAN_SEEDANCE25_IMAGE_INVALID');
      images.push({
        buffer: bytes,
        name: `reference-${index + 1}.${detected.ext}`,
        mime: detected.mime,
      });
    }

    const result = await generateSeedance25Edan480(job.prompt, images, {
      cookies: getAvailableEdanbotCookies,
      markDead: markEdanbotCookieDead,
      upload: async (cookie, image) => {
        const asset = await uploadToEdanbot(cookie, image.buffer, image.name, image.mime);
        if (asset.type !== 'image') throw Error('EDAN_SEEDANCE25_UPLOAD_TYPE_INVALID');
        return asset;
      },
      submit: async (cookie, body) => {
        const response = await edanbotHttp.post('https://edanbot.digital/api/generate', body, {
          headers: { cookie, origin: 'https://edanbot.digital', referer: 'https://edanbot.digital/dashboard' },
        });
        const jobId = response.data?.job_id;
        if (response.data?.ok !== true || typeof jobId !== 'string'
          || !/^[a-zA-Z0-9_-]{1,200}$/.test(jobId)) {
          throw Error('EDAN_SEEDANCE25_SUBMIT_NO_JOB_ID');
        }
        return jobId;
      },
      poll: (cookie, jobId) => pollEdanbotJob(cookie, jobId, EDANBOT_JOB_TIMEOUT_MS),
      onStatus: current => {
        stage = current;
        const status = current === 'upload' ? `mengunggah ${job.imageFileIds.length} gambar acuan...`
          : current === 'submit' ? 'mengirim permintaan...'
          : 'video sedang dibuat. Hasil akan dikirim otomatis.';
        void bot.telegram.editMessageText(
          job.chatId, job.statusMsgId, undefined, `${label}: ${status}`,
        ).catch(() => {});
      },
    });

    stage = 'delivery';
    stage = 'upscale';
    const finished = await upscaleGeneratedVideo(
      result.url,
      job.userId,
      job.chatId,
      job.statusMsgId,
      `${label}: menyiapkan hasil 1080p...`,
    );
    if (!finished.upscaled || !finished.url) throw Error('EDAN_SEEDANCE25_1080_FINISH_FAILED');

    stage = 'delivery';
    const delivered = await sendResult(
      job.chatId,
      finished.url,
      `${label} · ${job.imageFileIds.length} gambar · 16:9 · 30 detik · 1080p · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
      true,
    );
    if (!delivered) throw Error('EDAN_SEEDANCE25_DELIVERY_FAILED');
    refund = false;
    markGenSuccess(job.userId);
    await incrementKlingUsage(job.dbUserId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
  } catch (error: any) {
    const message = describeError(error);
    console.error(`[${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}] user=${job.userId} stage=${stage} error=${message}`);
    await notifyGenerationFailure(job.chatId, job.statusMsgId, error, stage);
  } finally {
    if (refund) {
      await addSaldo(job.dbUserId, price).catch(() => {});
      await bot.telegram.sendMessage(
        job.chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (video tidak berhasil dikirim).`,
      ).catch(() => {});
    }
    releaseGenerating(job.dbUserId);
  }
}

async function runHappyWanAlriz(job: HappyWan45Job) {
  const price = MODEL_PRICES.happywan_45s;
  let available = false;
  try { available = (await alrizKeyPool.stats()).available > 0; } catch {}
  if (!available) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, 'HappyWAN sedang tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }
  const charge = await beginCharge(job.dbUserId, price);
  if (!charge.ok) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, chargeFailMsg(charge.reason, price),
    ).catch(() => {});
    return;
  }

  let refund = true;
  let stage = 'download';
  try {
    if (job.imageFileIds.length > HAPPYWAN_ALRIZ.maxImages
      || new Set(job.imageFileIds).size !== job.imageFileIds.length) {
      throw Error('ALRIZ_HAPPYWAN_IMAGE_COUNT_INVALID');
    }
    const images: { buffer: Buffer; name: string; mime: string }[] = [];
    let totalBytes = 0;
    if (job.imageFileIds.length > 0) {
      await bot.telegram.editMessageText(
        job.chatId, job.statusMsgId, undefined,
        `${HAPPYWAN_ALRIZ.label}: menyiapkan gambar...`,
      ).catch(() => {});
      for (const [index, fileId] of job.imageFileIds.entries()) {
        const bytes = await downloadMageP2Image(fileId, HAPPYWAN_ALRIZ.maxImageBytes);
        totalBytes += bytes.length;
        if (totalBytes > HAPPYWAN_ALRIZ.maxTotalBytes) throw Error('ALRIZ_HAPPYWAN_TOTAL_IMAGE_SIZE');
        await inspectSmlP4Image(bytes);
        const detected = detectMime(bytes);
        if (!['image/jpeg', 'image/png'].includes(detected.mime)) throw Error('ALRIZ_HAPPYWAN_IMAGE_INVALID');
        images.push({
          buffer: bytes,
          name: `reference-${index + 1}.${detected.ext}`,
          mime: detected.mime,
        });
      }
    }

    const result = await generateHappyWanAlriz(job.prompt, job.aspectRatio, images, {
      pool: alrizKeyPool,
      publish: bytes => publishMedia(bytes, false, undefined, true),
      status: async text => {
        stage = text.includes('mengirim') ? 'submit' : 'poll';
        await bot.telegram.editMessageText(
          job.chatId, job.statusMsgId, undefined, text,
        ).catch(() => {});
      },
    });

    stage = 'delivery';
    const refLabel = job.imageFileIds.length > 0 ? '1 gambar' : 'teks saja';
    const delivered = await sendResult(
      job.chatId,
      result.url,
      `${HAPPYWAN_ALRIZ.label} · ${refLabel} · ${job.aspectRatio} · 43 detik · 480p · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
      true,
    );
    if (!delivered) throw Error('ALRIZ_HAPPYWAN_DELIVERY_FAILED');
    refund = false;
    markGenSuccess(job.userId);
    await incrementKlingUsage(job.dbUserId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
  } catch (error: any) {
    const message = describeError(error);
    console.error(`[happywan-alriz] user=${job.userId} stage=${stage} error=${message}`);
    await notifyGenerationFailure(job.chatId, job.statusMsgId, error, stage);
  } finally {
    if (refund) {
      await addSaldo(job.dbUserId, price).catch(() => {});
      await bot.telegram.sendMessage(
        job.chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (video tidak berhasil dikirim).`,
      ).catch(() => {});
    }
    releaseGenerating(job.dbUserId);
  }
}

async function runMageHappyWan45(job: MageHappyWanJob) {
  const config = newtakeModel('happywan');
  const label = config.label;
  if (!newtakeVideoReady || !newtakeVideoStore || !newtakeVideoWorker
    || !await newtakeAccountPool.hasPower(config.maxPower).catch(() => false)) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, 'HappyWAN 45s P2 sedang tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }
  if ((generating.get(job.dbUserId) ?? 0) >= MAX_PARALLEL_GENERATIONS_PER_USER) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, chargeFailMsg('busy', config.price),
    ).catch(() => {});
    return;
  }
  generating.set(job.dbUserId, (generating.get(job.dbUserId) ?? 0) + 1);
  let tracked = false;
  const orderId = crypto.randomUUID();
  try {
    if (job.imageFileIds.length > config.maxImages
      || new Set(job.imageFileIds).size !== job.imageFileIds.length) throw Error('HAPPYWAN_IMAGE_COUNT_INVALID');
    const images: { bytes: string; width: number; height: number }[] = [];
    let totalBytes = 0;
    if (job.imageFileIds.length) {
      await bot.telegram.editMessageText(
        job.chatId, job.statusMsgId, undefined, `${label}: menyiapkan ${job.imageFileIds.length} gambar...`,
      ).catch(() => {});
      for (const fileId of job.imageFileIds) {
        const source = await downloadMageP2Image(fileId, config.maxImageBytes);
        totalBytes += source.length;
        if (totalBytes > 100 * 1024 * 1024) throw Error('HAPPYWAN_TOTAL_IMAGE_SIZE_INVALID');
        const { data, info } = await sharp(source, { limitInputPixels: 25_000_000 })
          .rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
          .flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true });
        if (!data.length || data.length > 2_800_000) throw Error('HAPPYWAN_IMAGE_SIZE_INVALID');
        images.push({ bytes: data.toString('base64'), width: info.width, height: info.height });
      }
    }
    const input: NewtakeVideoInput = {
      model: 'happywan', duration: 45, prompt: job.prompt, ratio: job.aspectRatio, images,
    };
    validateNewtakeVideo(input);
    let result: 'created' | 'existing' | 'busy' | 'insufficient' | 'error';
    try {
      result = await newtakeVideoStore.create(orderId, job.dbUserId, job.chatId, config.price, input);
    } catch {
      const saved = await newtakeVideoStore.get(orderId);
      if (!saved || saved.user_id !== job.dbUserId) throw Error('HAPPYWAN_ORDER_NOT_CONFIRMED');
      result = 'existing';
    }
    if (result !== 'created' && result !== 'existing') {
      await bot.telegram.editMessageText(
        job.chatId, job.statusMsgId, undefined,
        chargeFailMsg(result === 'error' ? 'error' : result, config.price),
      ).catch(() => {});
      return;
    }
    newtakeLocalJobs.add(orderId);
    tracked = true;
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined,
      `${label} · 45 detik · 480p · ${job.aspectRatio} masuk antrean.\n` +
      `Harga ${formatRupiah(config.price)}. Saldo dikembalikan penuh jika gagal.\nKode: ${orderId}`,
    ).catch(() => {});
    void newtakeVideoWorker.tick().catch(() => {});
  } catch (error: any) {
    console.error(`[newtake-happywan-45s] user=${job.userId} code=${describeError(error)}`);
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, `${label} belum berhasil disiapkan. Saldo belum dipotong.`,
    ).catch(() => {});
  } finally {
    if (!tracked) releaseGenerating(job.dbUserId);
  }
}

async function runFloraHappyWan45(job: FloraHappyWan45Job) {
  const price = MODEL_PRICES.flora_happywan45;
  if (!await floraKeyPoolAvailable()) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, 'HappyWAN sedang tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }
  const charge = await beginCharge(job.dbUserId, price);
  if (!charge.ok) {
    await bot.telegram.editMessageText(
      job.chatId, job.statusMsgId, undefined, chargeFailMsg(charge.reason, price),
    ).catch(() => {});
    return;
  }

  let refund = true;
  let stage = 'prepare';
  try {
    const imageCount = job.imageFileIds.length;
    if (imageCount > 0) {
      await bot.telegram.editMessageText(
        job.chatId, job.statusMsgId, undefined, `HappyWAN: menyiapkan ${imageCount} gambar...`,
      ).catch(() => {});
    }

    const result = await generateFloraHappyWan45({
      prompt: job.prompt,
      ratio: job.aspectRatio,
      images: job.imageFileIds.map((fileId, index) => async () => {
        const bytes = await downloadMageP2Image(fileId, 19 * 1024 * 1024);
        await inspectSmlP4Image(bytes);
        const detected = detectMime(bytes);
        if (!['image/jpeg', 'image/png'].includes(detected.mime)) {
          throw Error('FLORA_HAPPYWAN45_IMAGE_INVALID');
        }
        return {
          buffer: bytes,
          name: `happywan-reference-${index + 1}.${detected.ext}`,
          mime: detected.mime,
        };
      }),
    }, {
      getKey: skip => getNextFloraKey(skip),
      markDead: markFloraKeyDead,
      workspace: floraGetWorkspace,
      models: async key => (await floraHttp.get(`${FLORA_BASE}/models`, {
        headers: { Authorization: `Bearer ${key}` },
        params: { type: 'video' },
      })).data,
      upload: (key, workspaceId, reference) =>
        floraUploadImage(key, workspaceId, reference.buffer, reference.name, reference.mime),
      generate: async (key, workspace, modelId, params, prompt) => {
        stage = 'submit';
        const response = await floraHttp.post(`${FLORA_BASE}/generate`, {
          model: modelId,
          workspace_id: workspace.workspaceId,
          project_id: workspace.projectId,
          type: 'video',
          prompt,
          params,
        }, { headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } });
        const runId = response.data?.run_id || response.data?.id;
        if (typeof runId !== 'string' || !runId.trim()) throw Error('FLORA_HAPPYWAN45_SUBMIT_UNCERTAIN');
        return runId;
      },
      poll: (key, runId, maxMs) => {
        stage = 'run';
        return floraPollRun(key, runId, maxMs);
      },
      exhausted: error => isFloraKeyExhaustedError(describeError(error)),
      submitRejected: error => [400, 401, 402, 403, 422, 429]
        .includes(Number((error as any)?.response?.status)),
      status: async text => {
        if (stage !== 'submit') stage = 'prepare';
        await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined, text).catch(() => {});
      },
    });

    stage = 'delivery';
    const refLabel = imageCount === 0 ? 'teks saja' : `${imageCount} gambar`;
    const delivered = await sendResult(
      job.chatId,
      result.url,
      `HappyWAN · ${refLabel} · ${job.aspectRatio === 'auto' ? 'rasio otomatis' : job.aspectRatio} · ` +
      `45 detik · 480p · audio · ${formatRupiah(price)}\n\n/menu untuk buat lagi`,
      true,
    );
    if (!delivered) throw Error('FLORA_HAPPYWAN45_DELIVERY_FAILED');
    refund = false;
    markGenSuccess(job.userId);
    await incrementKlingUsage(job.dbUserId);
    await bot.telegram.deleteMessage(job.chatId, job.statusMsgId).catch(() => {});
  } catch (error: any) {
    console.error(`[flora-happywan-45s] user=${job.userId} stage=${stage} error=${describeError(error)}`);
    await notifyGenerationFailure(job.chatId, job.statusMsgId, error, stage);
  } finally {
    if (refund) {
      await addSaldo(job.dbUserId, price).catch(() => {});
      await bot.telegram.sendMessage(
        job.chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (video tidak berhasil dikirim).`,
      ).catch(() => {});
    }
    releaseGenerating(job.dbUserId);
  }
}

async function runNewtakeWan3(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  ratio: picsart.WanV3AspectRatio,
) {
  const config = newtakeModel('wan3');
  if (!newtakeVideoReady || !newtakeVideoStore || !newtakeVideoWorker
    || !await newtakeAccountPool.hasPower(config.maxPower).catch(() => false)) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined, 'Wan 3.0 sementara tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }
  if ((generating.get(dbUserId) ?? 0) >= MAX_PARALLEL_GENERATIONS_PER_USER) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined, chargeFailMsg('busy', config.price),
    ).catch(() => {});
    return;
  }
  generating.set(dbUserId, (generating.get(dbUserId) ?? 0) + 1);
  let tracked = false;
  const orderId = crypto.randomUUID();
  try {
    const input: NewtakeVideoInput = {
      model: 'wan3', duration: 30, prompt: validateOneOverWan3Prompt(prompt), ratio, images: [],
    };
    validateNewtakeVideo(input);
    let result: 'created' | 'existing' | 'busy' | 'insufficient' | 'error';
    try {
      result = await newtakeVideoStore.create(orderId, dbUserId, chatId, config.price, input);
    } catch {
      const saved = await newtakeVideoStore.get(orderId);
      if (!saved || saved.user_id !== dbUserId) throw Error('WAN3_ORDER_NOT_CONFIRMED');
      result = 'existing';
    }
    if (result !== 'created' && result !== 'existing') {
      await bot.telegram.editMessageText(
        chatId, statusMsgId, undefined,
        chargeFailMsg(result === 'error' ? 'error' : result, config.price),
      ).catch(() => {});
      return;
    }
    newtakeLocalJobs.add(orderId);
    tracked = true;
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `${config.label} · 30 detik · 1080p · ${ratio} masuk antrean.\n` +
      `Harga ${formatRupiah(config.price)}. Jika generate, upscale, atau pengiriman gagal, saldo dikembalikan penuh.\n` +
      `Kode: ${orderId}`,
    ).catch(() => {});
    void newtakeVideoWorker.tick().catch(() => {});
  } catch {
    console.error(`[newtake-wan3] user=${userId} queue failed; details withheld`);
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined, 'Wan 3.0 belum berhasil disiapkan. Saldo belum dipotong.',
    ).catch(() => {});
  } finally {
    if (!tracked) releaseGenerating(dbUserId);
  }
}

// ─── Background: Kling MC P2/P3 ──────────────────────────────────────────────

async function runKlingMotionEdan(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  imageFileId: string,
  videoFileId: string,
  prompt: string,
  variant: { label: string; price: number; icon: string; model?: KlingMotionEdanModel },
  videoDuration?: number,
) {
  const { label, price: PRICE, icon } = variant;
  if (videoDuration !== undefined && videoDuration > KLING_P2_P3_MAX_REF_SECONDS) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `❌ Video referensi terlalu panjang (${videoDuration} detik). Maksimal ${KLING_P2_P3_MAX_REF_SECONDS} detik.`,
    ).catch(() => {});
    return;
  }
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;
  try {
    const resolveTelegramMedia = (fileIdOrUrl: string) => /^https?:\/\//i.test(fileIdOrUrl)
      ? Promise.resolve({ href: fileIdOrUrl })
      : retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileIdOrUrl));
    const [imageLink, videoLink] = await Promise.all([
      resolveTelegramMedia(imageFileId),
      resolveTelegramMedia(videoFileId),
    ]);
    const [image, downloadedVideo] = await Promise.all([
      downloadBuffer(imageLink.href),
      downloadBuffer(videoLink.href),
    ]);
    if (image.buf.length > 10 * 1024 * 1024) throw new Error('KLING_MOTION_IMAGE_TOO_LARGE');
    const videoType = detectVideoType(downloadedVideo.buf, videoLink.href);
    const duration = await inspectSeedance25Media(downloadedVideo.buf, 'video');
    if (duration < KLING_MOTION_EDAN.minReferenceSeconds
      || duration > KLING_MOTION_EDAN.maxReferenceSeconds) {
      throw new Error(`Video referensi harus ${KLING_MOTION_EDAN.minReferenceSeconds}–${KLING_MOTION_EDAN.maxReferenceSeconds} detik.`);
    }

    await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
      `⏳ ${label}: mengunggah foto dan video referensi...`
    ).catch(() => {});
    const result = await generateKlingMotionEdan(
      prompt,
      { buffer: image.buf, name: `character.${image.ext}`, mime: image.mime },
      { buffer: downloadedVideo.buf, name: `driver.${videoType.ext}`, mime: videoType.mime },
      duration,
      {
        cookies: getAvailableEdanbotCookies,
        markDead: markEdanbotCookieDead,
        upload: async (cookie, media) => {
          const asset = await uploadToEdanbot(cookie, media.buffer, media.name, media.mime);
          if (asset.type !== (media.mime.startsWith('video/') ? 'video' : 'image')) {
            throw new Error('EDANBOT_KLING_MOTION_INVALID_UPLOAD_TYPE');
          }
          return asset as { type: 'image' | 'video'; url: string; name: string; size: number };
        },
        submit: async (cookie, body) => {
          const response = await edanbotHttp.post('https://edanbot.digital/api/generate', body, {
            headers: { cookie, origin: 'https://edanbot.digital', referer: 'https://edanbot.digital/dashboard' },
          });
          const jobId = response.data?.job_id;
          if (response.data?.ok !== true || typeof jobId !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(jobId)) {
            throw new Error('EDANBOT_KLING_MOTION_SUBMIT_NO_JOB_ID');
          }
          return jobId;
        },
        poll: (cookie, jobId) => pollEdanbotJob(cookie, jobId, EDANBOT_JOB_TIMEOUT_MS),
        onStatus: stage => {
          const text = stage === 'upload' ? 'mengunggah media...'
            : stage === 'submit' ? 'mengirim job...'
            : 'video sedang dibuat. Hasil akan dikirim otomatis.';
          bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: ${text}`).catch(() => {});
        },
      },
      variant.model,
    );

    const delivered = await sendResult(chatId, result.url, `${icon} ${label}\n\n/menu untuk buat lagi`, true);
    if (!delivered) throw new Error('KLING_MOTION_DELIVERY_FAILED');
    refund = false;
    const newCount = await incrementKlingUsage(dbUserId);
    markGenSuccess(userId);
    await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    console.log(`[${userId}] ${label} done via Edanbot (usage: ${newCount})`);
  } catch (error: unknown) {
    // Never log Axios request config: it contains the account session cookie.
    console.error(`[${userId}] ${label} failed: ${describeError(error)}`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// P2 and P3 share Edanbot's primary Motion model.
// Each tier keeps its customer-facing name and current package price.
async function runKlingP2(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  characterUrl: string,
  videoFileId: string,
  videoDuration: number | undefined,
  prompt: string = ''
) {
  return runKlingMotionEdan(
    chatId,
    userId,
    dbUserId,
    statusMsgId,
    characterUrl,
    videoFileId,
    prompt,
    {
      label: 'Kling MC V3 PRO P2',
      price: MODEL_PRICES.kling_p2,
      icon: '🎭',
      model: KLING_MOTION_EDAN.primaryModel,
    },
    videoDuration,
  );
}

async function runKlingP3(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  characterUrl: string,
  videoFileId: string,
  videoDuration: number | undefined,
  prompt: string = ''
) {
  return runKlingMotionEdan(
    chatId,
    userId,
    dbUserId,
    statusMsgId,
    characterUrl,
    videoFileId,
    prompt,
    {
      label: 'Kling MC V3.0 PRO P3',
      price: MODEL_PRICES.kling_p3,
      icon: '🎭',
      model: KLING_MOTION_EDAN.primaryModel,
    },
    videoDuration,
  );
}

async function runKlingMcV3Std(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  characterUrl: string,
  videoFileId: string,
  videoDuration: number | undefined,
  prompt: string = ''
) {
  return runKlingMotionEdan(
    chatId,
    userId,
    dbUserId,
    statusMsgId,
    characterUrl,
    videoFileId,
    prompt,
    {
      label: 'Kling MC V3 STD',
      price: MODEL_PRICES.kling_mc_std,
      icon: '🎭',
      model: KLING_MOTION_EDAN.standardModel,
    },
    videoDuration,
  );
}

// ─── Background: Picsart Image-to-Video ───────────────────────────────────────

async function runSeedance25P2(job: P2Job) {
  if (!mageP2Ready) {
    await bot.telegram.editMessageText(job.chatId, job.statusMsgId, undefined,
      'Seedance 2.5 P2 belum siap. Saldo belum dipotong. Silakan pilih paket lain.').catch(() => {});
    return;
  }
  const PRICE = job.product === 'flash'
    ? (job.duration === 15 ? MODEL_PRICES.seedance25_flash_p2_15 : MODEL_PRICES.seedance25_flash_p2_30)
    : seedance25P2WeekendPromoPrice('seedance25_p2', MODEL_PRICES.seedance25_p2,
      await seedance25P2WeekendPromoStatus(db, job.dbUserId));
  return mageP2Runner.run(job, PRICE);
}

async function runSeedance25Posbot(job: PosbotSeedance25Job) {
  const { chatId, userId, dbUserId, statusMsgId, mode, ratio, prompt, refs } = job;
  const price = MODEL_PRICES.posbot_seedance25;
  const charge = await beginCharge(dbUserId, price);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
    return;
  }

  let refund = true;
  let deliveryAttempted = false;
  const hostedInputs: string[] = [];
  try {
    if (!POSBOT_API_KEY) throw Error('POSBOT_API_KEY_MISSING');
    if (!hasPublicMediaHost()) throw Error('POSBOT_PUBLIC_MEDIA_HOST_MISSING');
    const imageUrls: string[] = [];
    let videoUrl: string | undefined;
    for (const ref of [...refs].sort((a, b) => a.order - b.order)) {
      const link = await retryTelegramFileRead(() => bot.telegram.getFileLink(ref.fileId));
      const response = await telegramHttp.get(link.href, {
        responseType: 'arraybuffer',
        timeout: 60_000,
        maxContentLength: POSBOT_SEEDANCE25_MAX_MEDIA_BYTES,
      });
      const bytes = Buffer.from(response.data);
      if (!bytes.length || bytes.length > POSBOT_SEEDANCE25_MAX_MEDIA_BYTES) {
        throw Error('POSBOT_REFERENCE_SIZE_INVALID');
      }
      const publicUrl = await publishMedia(bytes, ref.kind === 'video', undefined, true);
      hostedInputs.push(publicUrl);
      if (ref.kind === 'image') imageUrls.push(publicUrl);
      else videoUrl = publicUrl;
    }

    const result = await generatePosbotSeedance25(
      { mode, prompt, ratio, imageUrls, videoUrl },
      { apiKey: POSBOT_API_KEY, onPoll: (_status, progress) => {
        const detail = progress !== undefined && progress >= 0 && progress <= 100
          ? `${Math.round(progress)}%` : 'sedang dibuat';
        void bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `⏳ Seedance 2.5 P3 ${mode.toUpperCase()} · ${detail}. Hasil dikirim otomatis.`,
        ).catch(() => {});
      } },
    );
    console.log(`[${userId}] PosBot Seedance 2.5 P3 ${mode.toUpperCase()} accepted/completed job=${result.jobCode}`);
    deliveryAttempted = true;
    const delivered = await sendResult(
      chatId,
      result.resultUrl,
      `Seedance 2.5 P3 ${mode.toUpperCase()} · 30 detik · ${ratio}\nRp7.000/video\n\n/menu untuk buat lagi`,
      true,
    );
    if (!delivered) throw Error('POSBOT_DELIVERY_FAILED');
    refund = false;
    markGenSuccess(userId);
    await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
  } catch (error) {
    const raw = error instanceof Error ? error.message : '';
    const code = /^POSBOT_[A-Z0-9_]{1,80}$/.test(raw) ? raw : 'POSBOT_VIDEO_FAILED';
    console.error(`[${userId}] Seedance 2.5 ${mode.toUpperCase()} failed code=${code}`);
    if (!deliveryAttempted) await notifyGenerationFailure(chatId, statusMsgId, Error(code));
  } finally {
    try {
      if (refund) {
        try {
          await addSaldo(dbUserId, price);
          await bot.telegram.sendMessage(
            chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan karena video tidak berhasil dikirim.`
          ).catch(() => {});
        } catch {
          const reference = `posbot-${chatId}-${statusMsgId}`;
          console.error(`[REFUND_UNCONFIRMED] ref=${reference} dbUserId=${dbUserId} model=posbot_seedance25 amount=${price}`);
          await bot.telegram.sendMessage(
            chatId, `Pengembalian saldo ${formatRupiah(price)} belum dapat dikonfirmasi. Hubungi admin dengan kode ${reference}.`
          ).catch(() => {});
        }
      }
    } finally {
      releaseGenerating(dbUserId);
      await Promise.all(hostedInputs.map(removePublishedMedia));
    }
  }
}

async function runKlingV3Pro(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  imageUrls: string[]
) {
  const label = KLING_V3_PRO.label;
  const price = getPicsartI2vPrice('kling_v3');
  const charge = await beginCharge(dbUserId, price, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
    return;
  }
  let refund = true;
  try {
    if (imageUrls.length < 1 || imageUrls.length > KLING_V3_PRO.maxImages) {
      throw new Error('KLING_V3_PRO_INVALID_INPUT');
    }
    const images = await Promise.all(imageUrls.map(async (url, index) => {
      const image = await downloadBuffer(url);
      return { buffer: image.buf, name: `frame-${index + 1}.${image.ext}`, mime: image.mime };
    }));
    const result = await generateKlingV3Pro(prompt, images, {
      cookies: getAvailableEdanbotCookies,
      markDead: markEdanbotCookieDead,
      upload: (cookie, image) => uploadToEdanbot(cookie, image.buffer, image.name, image.mime),
      submit: async (cookie, body) => {
        const response = await edanbotHttp.post('https://edanbot.digital/api/generate', body, {
          headers: { cookie, origin: 'https://edanbot.digital', referer: 'https://edanbot.digital/dashboard' },
        });
        return response.data?.job_id;
      },
      poll: (cookie, jobId) => pollEdanbotJob(cookie, jobId, EDANBOT_JOB_TIMEOUT_MS),
      onStatus: stage => {
        const text = stage === 'upload' ? 'mengunggah frame...'
          : stage === 'submit' ? 'mengirim permintaan...'
          : 'video sedang dibuat. Hasil akan dikirim otomatis.';
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: ${text}`).catch(() => {});
      },
    });
    const delivered = await sendResult(chatId, result.url,
      `🎞️ ${label} (${KLING_V3_PRO.settingsLabel})\n\n/menu untuk buat lagi`, true);
    if (!delivered) throw new Error('KLING_V3_PRO_DELIVERY_FAILED');
    refund = false;
    await incrementKlingUsage(dbUserId);
    markGenSuccess(userId);
    await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    console.log(`[${userId}] ${label} done — job ${result.jobId}`);
  } catch (error: unknown) {
    // Do not log Axios objects: request config contains the account cookie.
    console.error(`[${userId}] Kling v3 Pro failed: ${describeError(error)}`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, price).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function runPicsartI2v(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    model: picsart.PicsartI2vModelKey;
    imageUrls: string[];
    imageFileIds?: string[];
    audioRefs?: Seedance25Media[];
    videoFileId?: string;
    referType?: 'feature' | 'base';
    ratio?: picsart.WanV3AspectRatio;
    happyWanAspectRatio?: picsart.HappyWanAspectRatio;
    duration?: Kling4Duration;
    displayLabel?: string;
    priceKey?: 'picsart_wan_v3' | 'kling_21_pro';
  }
) {
  // Keep existing callback IDs working, but never submit the retired Standard route.
  if (opts.model === 'kling_v3') {
    return runKlingV3Pro(chatId, userId, dbUserId, statusMsgId, prompt, opts.imageUrls);
  }
  if (opts.model === 'wan_v3') {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
      'Wan 3.0 harus diproses melalui antrean Newtake. Saldo belum dipotong.').catch(() => {});
    return;
  }
  const cfg = picsart.PICSART_I2V_MODELS[opts.model];
  const label = customerSafeModelLabel(opts.displayLabel ?? cfg.label, cfg.label);
  const seedance1080 = isSeedance2I2vModel(opts.model);
  const kling4Native = opts.model === 'kling_v4' || opts.model === 'kling_v4_t2v' || opts.model === 'kling_v4_omni' || opts.model === 'kling_v4_regular' || opts.model === 'kling_v4_frames'
    || opts.model === 'kling_v45_i2v' || opts.model === 'kling_v45_t2v';
  const nativeSettings = kling4Native
    ? cfg.settingsLabel.replace(/(?:10\/15|30) detik/, `${opts.duration ?? picsart.kling4DefaultDuration(opts.model)} detik`)
    : cfg.settingsLabel;
  const settingsLabel = opts.model === 'happywan' && opts.happyWanAspectRatio
    ? `${opts.happyWanAspectRatio === 'adaptive' ? 'rasio otomatis' : opts.happyWanAspectRatio} · ${nativeSettings}`
    : (seedance1080 || opts.model === 'ltx_pro' || opts.model === 'ltx_fast' || opts.model === 'creatify_boreal' || opts.model === 'pixverse_v6' || opts.model === 'pixverse_v7_fusion' || kling4Native) && opts.ratio
      ? `${opts.ratio} · ${nativeSettings}`
      : nativeSettings;
  const PRICE = await userModelPrice(dbUserId, opts.model,
    kling4Native ? getPicsartI2vPrice(opts.model, opts.duration)
      : opts.priceKey ? MODEL_PRICES[opts.priceKey] : getPicsartI2vPrice(opts.model));
  let stage = 'charge';
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    console.warn(`[picsart-i2v] user=${userId} model=${opts.model} label="${label}" stage=charge rejected reason=${charge.reason}`);
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    stage = 'download';
    const maxImages = opts.model === 'kling_v4_frames' ? 2
      : opts.model === 'kling_v4' || opts.model === 'kling_v4_omni' ? 8
      : supportsMultiplePicsartI2vImages(opts.model) ? maxPicsartI2vImages(opts.model) : 1;
    if ((opts.model === 'kling_v4' || opts.model === 'kling_v4_omni') && opts.imageUrls.length > maxImages) throw Error('PICSART_KLING4_TOO_MANY_IMAGES');
    if (opts.imageFileIds?.length && (!seedance1080 || opts.imageFileIds.length > maxImages
      || new Set(opts.imageFileIds).size !== opts.imageFileIds.length)) throw Error('SEEDANCE_INVALID_IMAGE_REFERENCES');
    const imageUrls = opts.imageFileIds?.length
      ? await Promise.all(opts.imageFileIds.map(async fileId =>
          (await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId))).href))
      : opts.imageUrls;
    const images = await Promise.all(
      imageUrls.slice(0, maxImages).map(async (imageUrl, index) => {
        const image = await downloadBuffer(imageUrl);
        return {
          buffer: image.buf,
          name: `reference-${index + 1}.${image.ext}`,
          mime: image.mime,
        };
      })
    );
    const totalKb = images.reduce((sum, image) => sum + image.buffer.length, 0) / 1024;
    console.log(`[${userId}] ${label} started — ${settingsLabel}, ${images.length} image(s) ${totalKb.toFixed(1)}KB`);

    let lastEdit = 0;
    let video: { buffer: Buffer; name: string; mime: string } | undefined;
    if (opts.videoFileId) {
      if (opts.model !== 'kling_v4' && opts.model !== 'kling_v4_omni') throw Error('PICSART_I2V_UNEXPECTED_VIDEO');
      const link = await retryTelegramFileRead(() => bot.telegram.getFileLink(opts.videoFileId!));
      const response = await retryTelegramFileRead(() => telegramHttp.get(link.href, {
        responseType: 'arraybuffer', timeout: 60000, maxContentLength: KLING4_REFERENCE_VIDEO_MAX_BYTES,
      }));
      video = { buffer: Buffer.from(response.data), name: 'reference.mp4', mime: 'video/mp4' };
    }
    const audios = opts.audioRefs?.length ? await loadSeedanceReferenceAudios(opts.audioRefs, downloadTelegramFileBuffer) : [];
    const reportProviderStage = (providerStage: 'upload' | 'submit' | 'poll' | 'export') => {
      const text = providerStage === 'upload'
        ? `⏳ ${label}: mengunggah referensi ke server... (1/3)`
        : providerStage === 'submit'
          ? `⏳ ${label}: mengirim perintah ke server... (2/3)`
          : `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Biasanya ${kling4Native ? '5–30' : '3–10'} menit. Jangan tutup chat ini.`;
      stage = providerStage;
      console.log(`[picsart-i2v] user=${userId} model=${opts.model} label="${label}" stage=${providerStage}`);
      lastEdit = Date.now();
      bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
    };
    const reportPoll = (elapsedSec: number) => {
      if (Date.now() - lastEdit < 30_000) return;
      lastEdit = Date.now();
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
      bot.telegram.editMessageText(
        chatId,
        statusMsgId,
        undefined,
        `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Sudah berjalan ${elapsed}. Video akan dikirim otomatis.`
      ).catch(() => {});
    };
    const result = await picsart.generatePicsartI2v({
      userId: dbUserId,
      model: opts.model,
      prompt,
      images,
      audios,
      video, referType: opts.referType,
      ratio: opts.ratio,
      happyWanAspectRatio: opts.happyWanAspectRatio,
      duration: opts.duration,
      onStatus: reportProviderStage,
      onPoll: reportPoll,
    });

    stage = 'finishing';
    // Every Kling 4 route delivers the provider's native video directly.
    const finalVideo = seedance1080
      ? await upscaleGeneratedVideo(result.url, userId, chatId, statusMsgId)
      : { url: result.url, upscaled: false };
    stage = 'delivery';
    const deliveredLabel = seedance1080
      ? label.replace('1080p', finalVideo.upscaled ? '1080p' : '480p')
      : label;
    const deliveredSettings = seedance1080
      ? settingsLabel.replace('480p native', finalVideo.upscaled ? '1080p' : '480p')
      : settingsLabel;
    let delivered = await sendResult(
      chatId,
      finalVideo.url,
      `🧩 ${deliveredLabel} (${deliveredSettings})\n\n/menu untuk buat lagi`,
      true
    ).catch(() => false);
    if (!delivered && finalVideo.upscaled && !kling4Native) {
      const originalCaption = seedance1080
        ? `🧩 ${label.replace('1080p', '480p')} (${settingsLabel.replace('480p native', '480p')})\n\n/menu untuk buat lagi`
        : `🧩 ${label} (${settingsLabel} · hasil asli)\n\n/menu untuk buat lagi`;
      delivered = await sendResult(chatId, result.url,
        originalCaption, true).catch(() => false);
    }
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    const pollCause = picsart.describePicsartPostSubmitCause(err);
    console.error(
      `[picsart-i2v] user=${userId} dbUser=${dbUserId} model=${opts.model} ` +
      `label="${label}" stage=${stage} images=${opts.imageUrls.length} ratio=${opts.ratio ?? 'default'} ` +
      `error=${msg}${pollCause ? ` cause=${pollCause}` : ''}`,
      err?.stack ? `\n${err.stack}` : ''
    );
    await notifyGenerationFailure(chatId, statusMsgId, err, stage);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function runVeniceSeedance25(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  prompt: string, imageUrls: string[], settings: Seedance25Settings,
  videoRefs: Seedance25ResolvedMedia[], audioRefs: Seedance25ResolvedMedia[],
) {
  let stage = 'download';
  const jobId = crypto.randomUUID();
  const publishedRefs: string[] = [];
  try {
    if (!hasPublicMediaHost()) throw Error('VENICE_MEDIA_HOST_UNCONFIGURED');
    let inputBytes = 0, preparedBytes = 0;
    const prepare = async (url: string, kind: VeniceMediaKind) => {
      const response = await telegramHttp.get(url, {
        responseType: 'arraybuffer', timeout: 60_000, maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
      });
      const bytes = Buffer.from(response.data);
      inputBytes += bytes.length;
      if (inputBytes > SEEDANCE25_MAX_TOTAL_BYTES) throw Error('VENICE_MEDIA_SIZE_LIMIT');
      const prepared = await prepareVeniceReference(bytes, kind);
      preparedBytes += prepared.buffer.length;
      if (preparedBytes > SEEDANCE25_MAX_TOTAL_BYTES) throw Error('VENICE_MEDIA_SIZE_LIMIT');
      let hosted: string;
      if (kind === 'audio') {
        // publishMedia handles images/video, so audio needs its explicit MIME.
        await fsp.mkdir(MEDIA_DIR, { recursive: true });
        const token = crypto.randomBytes(16).toString('hex');
        const filePath = path.join(MEDIA_DIR, `${token}.mp3`);
        await fsp.writeFile(filePath, prepared.buffer);
        mediaStore.set(token, {
          filePath, filename: 'output.mp3', contentType: 'audio/mpeg', expiresAt: Date.now() + MEDIA_TTL_MS,
        });
        hosted = `${publicBaseUrl()}/dl/${token}.mp3`;
      } else {
        hosted = await publishMedia(prepared.buffer, kind === 'video', undefined, true);
      }
      publishedRefs.push(hosted);
      return { url: hosted, duration: prepared.duration };
    };
    const images = [], videos = [], audios = [];
    // Sequential bounded reads preserve uploaded order and positional bindings.
    for (const url of imageUrls) images.push(await prepare(url, 'image'));
    for (const ref of videoRefs) videos.push(await prepare(ref.url, 'video'));
    for (const ref of audioRefs) audios.push(await prepare(ref.url, 'audio'));
    const persist = async (job: VeniceJob) => {
      await dbq(`
        INSERT INTO venice_seedance25_jobs (id, db_user_id, model, stage, quote_usd, queue_id, download_url)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (id) DO UPDATE SET stage=EXCLUDED.stage, queue_id=EXCLUDED.queue_id,
          download_url=EXCLUDED.download_url, updated_at=NOW()
      `, [jobId, dbUserId, job.model, job.stage, job.quoteUsd, job.queueId ?? null, job.downloadUrl ?? null]);
      // Never log signed URLs, private prompts, media URLs or credential values.
      console.log(`[seedance25-venice] order=${jobId} stage=${job.stage} queue=${job.queueId ?? 'none'}`);
    };
    const delivered = await executeVeniceSeedance25({
      prompt, ratio: settings.ratio, audio: settings.audio, duration: 30, images, videos, audios,
    }, {
      client: new VeniceSeedance25(process.env.VENICE_API_KEY),
      persist,
      charge: async price => {
        stage = 'charge';
        const result = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
        if (!result.ok) {
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(result.reason, price)).catch(() => {});
        }
        return result.ok;
      },
      refund: async price => {
        await addSaldo(dbUserId, price);
        await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`).catch(() => {});
      },
      release: () => releaseGenerating(dbUserId),
      publish: async bytes => {
        const facts = await inspectFloraUpscaleVideo(bytes);
        if (!Number.isFinite(facts.duration) || facts.duration <= 0 || facts.duration > 30.1) {
          throw Error('VENICE_OUTPUT_DURATION_LIMIT');
        }
        return publishMedia(bytes, true);
      },
      finish: url => upscaleGeneratedVideo(url, userId, chatId, statusMsgId),
      deliver: url => sendResult(chatId, url,
        `🌊 Seedance 2.5 (${settings.ratio} · 30 detik · 1080p · audio ${settings.audio ? 'aktif' : 'nonaktif'})\n\n/menu untuk buat lagi`, true),
      status: next => {
        stage = next;
        const text = next === 'quote' ? '⏳ Seedance 2.5: memeriksa permintaan...'
          : next === 'finishing' ? '⏳ Seedance 2.5: menyiapkan hasil 1080p...'
            : '⏳ Seedance 2.5 sedang membuat video. Hasil 1080p akan dikirim otomatis.';
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
    });
    if (delivered) {
      markGenSuccess(userId);
      await incrementKlingUsage(dbUserId).catch(() => {});
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      for (const url of publishedRefs) await removePublishedMedia(url);
    }
  } catch (error) {
    // No provider retry here, including after ambiguous submit or accepted job.
    const safeCode = error instanceof Error && /^VENICE_[A-Z0-9_]+$/.test(error.message) ? error.message : 'VENICE_REQUEST_FAILED';
    console.error(`[seedance25-venice] order=${jobId} stage=${stage} code=${safeCode}`);
    await notifyGenerationFailure(chatId, statusMsgId, Error(safeCode), stage);
    // On uncertain/failed reads keep hosted references until the ordinary TTL.
  }
}

async function runPrimarySeedance25ViaOneOver(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  prompt: string, imageUrls: string[], settings: Seedance25Settings,
  videoRefs: Seedance25ResolvedMedia[], audioRefs: Seedance25ResolvedMedia[],
  price: number = MODEL_PRICES.oneover_seedance25_primary,
) {
  let stage = 'charge';
  const orderId = crypto.randomUUID();
  let lastStatusEdit = 0;
  const reportProviderStage = (providerStage: 'submit' | 'poll') => {
    stage = providerStage;
    if (providerStage === 'poll') {
      void oneOverSeedance25Orders.update(orderId, 'polling').catch(() => {
        console.error(`[seedance25-oneover] order=${orderId} tracking_update_failed`);
      });
    }
    const text = providerStage === 'submit'
      ? '⏳ Seedance 2.5 sedang mengirim permintaan...'
      : '⏳ Seedance 2.5 sedang membuat video. Hasil 1080p akan dikirim otomatis.';
    lastStatusEdit = Date.now();
    void bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
  };
  const reportPoll = (elapsedSeconds: number) => {
    if (Date.now() - lastStatusEdit < 30_000) return;
    lastStatusEdit = Date.now();
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
    void bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `⏳ Seedance 2.5 sedang membuat video...\n⏱️ Sudah berjalan ${elapsed}. Hasil 1080p akan dikirim otomatis.`,
    ).catch(() => {});
  };

  try {
    const delivered = await executeOneOverSeedance25Order({
      charge: async () => {
        const result = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
        if (!result.ok) {
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(result.reason, price)).catch(() => {});
          return false;
        }
        return true;
      },
      persistCharged: () => oneOverSeedance25Orders.createCharged(orderId, dbUserId),
      persistFinal: async finalStage => {
        try {
          await oneOverSeedance25Orders.update(orderId, finalStage);
        } catch {
          console.error(`[seedance25-oneover] order=${orderId} final_tracking_update_failed`);
        }
      },
      prepare: async (): Promise<OneOverSeedance25Input> => {
        stage = 'prepare';
        validateSeedance25Request(settings, prompt, imageUrls.length, videoRefs.length, audioRefs.length);
        const referenceImages: NonNullable<OneOverSeedance25Input['referenceImages']> = [];
        let totalImageBytes = 0;
        for (const imageUrl of imageUrls) {
          const response = await telegramHttp.get(imageUrl, {
            responseType: 'arraybuffer',
            timeout: 60_000,
            maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
          });
          const buffer = Buffer.from(response.data);
          if (!buffer.length || buffer.length > SEEDANCE25_MAX_MEDIA_BYTES) {
            throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_REFERENCE_SIZE_LIMIT');
          }
          totalImageBytes += buffer.length;
          if (totalImageBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
            throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_REFERENCE_TOTAL_SIZE_LIMIT');
          }
          const metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
          const mime = metadata.format === 'jpeg' ? 'image/jpeg'
            : metadata.format === 'png' ? 'image/png'
              : metadata.format === 'webp' ? 'image/webp' : '';
          if (!mime) throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_REFERENCE_INVALID');
          referenceImages.push({ buffer, mime });
        }
        return { prompt, ratio: settings.ratio, audio: settings.audio, referenceImages };
      },
      generate: async input => {
        const result = await generateOneOverSeedance25FromPool({
          ...input,
          onStatus: reportProviderStage,
          onPoll: reportPoll,
          onAccepted: async accepted => {
            await oneOverSeedance25Orders.update(orderId, 'accepted', accepted);
          },
        }, oneOverWan3KeyPool);
        try {
          await oneOverSeedance25Orders.update(orderId, 'finishing', {
            requestId: result.requestId,
            creditsEstimate: result.creditsEstimate,
            creditsCharged: result.credits,
          });
        } catch {
          console.error(`[seedance25-oneover] order=${orderId} completion_tracking_update_failed`);
        }
        return result;
      },
      refund: async () => {
        try {
          await addSaldo(dbUserId, price);
        } catch {
          console.error(`[seedance25-oneover] order=${orderId} refund_failed`);
          await bot.telegram.sendMessage(
            chatId, 'Refund otomatis belum berhasil. Jangan kirim ulang; minta admin memeriksa saldo order ini.',
          ).catch(() => {});
          throw new OneOverSeedance25Error('ONEOVER_SEEDANCE25_REFUND_FAILED');
        }
        await bot.telegram.sendMessage(
          chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`,
        ).catch(() => {});
      },
      release: () => releaseGenerating(dbUserId),
      finish: async url => {
        stage = 'finishing';
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
          '⏳ Seedance 2.5: menyiapkan hasil 1080p...').catch(() => {});
        return upscaleGeneratedVideo(url, userId, chatId, statusMsgId);
      },
      deliver: async url => {
        await oneOverSeedance25Orders.update(orderId, 'delivery').catch(() => {
          console.error(`[seedance25-oneover] order=${orderId} delivery_tracking_update_failed`);
        });
        return sendResult(
          chatId,
          url,
          `🌊 Seedance 2.5 (${settings.ratio} · 30 detik · 1080p · audio ${settings.audio ? 'aktif' : 'nonaktif'})\n\n/menu untuk buat lagi`,
          true,
        );
      },
      status: next => {
        stage = next;
        if (next === 'prepare') {
          void bot.telegram.editMessageText(chatId, statusMsgId, undefined,
            '⏳ Seedance 2.5 sedang menyiapkan permintaan...').catch(() => {});
        }
      },
    });
    if (delivered) {
      markGenSuccess(userId);
      await incrementKlingUsage(dbUserId).catch(() => {});
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    const code = error instanceof Error && /^ONEOVER_SEEDANCE25_[A-Z0-9_]+$/.test(error.message)
      ? error.message : 'ONEOVER_SEEDANCE25_REQUEST_FAILED';
    console.error(`[seedance25-oneover] user=${userId} stage=${stage} code=${code}`);
    await notifyGenerationFailure(chatId, statusMsgId, Error(code), stage);
  }
}

async function runPicsartSeedance25(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  imageUrls: string[],
  settings: Seedance25Settings,
  videoRefs: Seedance25ResolvedMedia[] = [],
  audioRefs: Seedance25ResolvedMedia[] = [],
  priceOverride: number = settings.provider === 'oneover'
    ? MODEL_PRICES.oneover_seedance25_primary
    : MODEL_PRICES.picsart_seedance_25,
  displayLabel: string = 'Seedance 2.5',
  duration: 15 | 30 = 30,
) {
  if (settings.provider === 'oneover') {
    return runPrimarySeedance25ViaOneOver(
      chatId, userId, dbUserId, statusMsgId, prompt, imageUrls, settings,
      videoRefs, audioRefs, priceOverride,
    );
  }
  if (settings.provider === 'venice') {
    return runVeniceSeedance25(chatId, userId, dbUserId, statusMsgId, prompt, imageUrls, settings, videoRefs, audioRefs);
  }
  const label = displayLabel;
  validateSeedance25Request(settings, prompt, imageUrls.length, videoRefs.length, audioRefs.length);
  const PRICE = priceOverride;
  let stage = 'charge';
  const charge = await beginCharge(dbUserId, PRICE, MAX_PARALLEL_GENERATIONS_PER_USER);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    stage = 'download';
    let totalBytes = 0;
    const checkBytes = (buf: Buffer) => {
      totalBytes += buf.length;
      if (!buf.length || buf.length > SEEDANCE25_MAX_MEDIA_BYTES || totalBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
        throw Error('SEEDANCE25_MEDIA_SIZE_LIMIT');
      }
    };
    // Bound both concurrent downloads and total retained reference bytes.
    const images = [];
    for (const imageUrl of imageUrls) {
        const response = await telegramHttp.get(imageUrl, {
          responseType: 'arraybuffer', timeout: 60000, maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
        });
        const buf = Buffer.from(response.data);
        checkBytes(buf);
        const image = { buf, ...detectMime(buf) };
        if (!image.mime.startsWith('image/')) throw Error('INVALID_IMAGE');
        images.push({ buffer: image.buf, name: `reference.${image.ext}`, mime: image.mime });
    }
    const downloadRefs = async (refs: Seedance25ResolvedMedia[], kind: 'video' | 'audio') => {
      const items = [];
      let total = 0;
      for (const ref of refs) {
        const response = await telegramHttp.get(ref.url, {
          responseType: 'arraybuffer', timeout: 60000, maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
        });
        const buffer = Buffer.from(response.data);
        checkBytes(buffer);
        const duration = await inspectSeedance25Media(buffer, kind);
        total += duration;
        if (total > SEEDANCE25_MAX_REFERENCE_SECONDS) throw Error('INVALID_MEDIA_DURATION');
        items.push({ buffer, name: seedance25ReferenceName(kind, ref.mime), mime: ref.mime, duration });
      }
      return items;
    };
    const videos = await downloadRefs(videoRefs, 'video');
    const audios = await downloadRefs(audioRefs, 'audio');
    stage = 'submit';
    const result = await picsart.generateSeedance({
      userId: dbUserId,
      prompt,
      images,
      videos,
      audios,
      duration,
      resolution: '480p',
      ratio: settings.ratio,
      generateAudio: settings.audio,
      onStatus: providerStage => {
        stage = providerStage;
        const text = providerStage === 'upload' ? `⏳ ${label}: mengunggah media referensi...`
          : providerStage === 'submit' ? `⏳ ${label}: mengirim permintaan video...`
            : `⏳ ${label} sedang membuat video. Hasil dikirim setelah proses 1080p selesai.`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
    });
    stage = 'finishing';
    const finalVideo = await upscaleGeneratedVideo(result.url, userId, chatId, statusMsgId);
    if (!finalVideo.upscaled) throw Error('SEEDANCE25_1080_FINISH_FAILED');

    stage = 'delivery';
    const delivered = await sendResult(chatId, finalVideo.url,
      `🌊 ${label} (${settings.ratio} · ${duration} detik · ${settings.resolution}p · audio ${settings.audio ? 'aktif' : 'nonaktif'})\n\n/menu untuk buat lagi`, true);
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[seedance-2.5] user=${userId} done usage=${newCount}`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(
      `[seedance-2.5] user=${userId} dbUser=${dbUserId} stage=${stage} error=${msg}`,
      err?.stack ? `\n${err.stack}` : ''
    );
    await notifyGenerationFailure(chatId, statusMsgId, err, stage);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(
        chatId,
        `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`
      ).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Seedance 2.6 · API Finder · native 720p ───

async function runApiFinderSeedance26Flash(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  ratio: ApiFinderSeedance26FlashRatio,
  imageFileIds: string[],
  videoFiles: Seedance25Media[],
  audioFiles: Seedance25Media[],
) {
  const price = MODEL_PRICES.seedance26_flash;
  if (!await apiFinderPoolAvailable() || !hasPublicMediaHost()) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      'Seedance 2.6 sementara tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }

  let charged = false;
  let delivered = false;
  let stage = 'charge';
  let retainReferenceUrls = false;
  let submitted = false;
  let providerCompleted = false;
  let providerFailed = false;
  const referenceUrls: string[] = [];
  try {
    const charge = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
    if (!charge.ok) {
      await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
      return;
    }
    charged = true;
    let totalBytes = 0;
    const download = async (fileId: string) => {
      const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId));
      const response = await telegramHttp.get(link.href, {
        responseType: 'arraybuffer',
        timeout: 60_000,
        maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
      });
      const bytes = Buffer.from(response.data);
      totalBytes += bytes.length;
      if (!bytes.length || bytes.length > SEEDANCE25_MAX_MEDIA_BYTES || totalBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
        throw new Error('API_FINDER_REFERENCE_SIZE_LIMIT');
      }
      return bytes;
    };
    const publish = async (bytes: Buffer, kind: 'image' | 'video' | 'audio', mime?: string) => {
      const url = await publishMedia(bytes, kind === 'video', undefined, false, mime);
      referenceUrls.push(url);
      return url;
    };
    stage = 'reference_upload';
    const images: string[] = [];
    for (const fileId of imageFileIds) {
      const bytes = await download(fileId);
      const detected = detectMime(bytes);
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime)) {
        throw new Error('API_FINDER_INVALID_IMAGE');
      }
      images.push(await publish(bytes, 'image', detected.mime));
    }
    const prepareMedia = async (files: Seedance25Media[], kind: 'video' | 'audio') => {
      const urls: string[] = [];
      let totalDuration = 0;
      for (const file of files) {
        const bytes = await download(file.fileId);
        const duration = await inspectSeedance25Media(bytes, kind);
        totalDuration += duration;
        if (totalDuration > SEEDANCE25_MAX_REFERENCE_SECONDS) {
          throw new Error('API_FINDER_REFERENCE_DURATION_LIMIT');
        }
        urls.push(await publish(bytes, kind, file.mime));
      }
      return urls;
    };
    const videos = await prepareMedia(videoFiles, 'video');
    const audios = await prepareMedia(audioFiles, 'audio');
    stage = 'submit';
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      '⏳ Seedance 2.6 sedang membuat video 720p. Hasil akan dikirim otomatis...',
    ).catch(() => {});
    const result = await withApiFinderCredential(apiFinderKeyPool, async (credential, accepted) =>
      generateApiFinderSeedance26Flash({
        prompt, ratio, imageUrls: images, videoUrls: videos, audioUrls: audios,
      }, {
        apiKey: credential.key,
        onSubmitted: taskId => {
          submitted = true;
          accepted();
          console.log(`[seedance26-flash] accepted task=${taskId}`);
        },
        onPoll: (status, progress) => {
          if (status === 'completed') { stage = 'download'; providerCompleted = true; }
          if (status === 'failed') { stage = 'generation'; providerFailed = true; }
          if (status === 'queued' || status === 'in_progress') {
            const percent = Number.isFinite(progress) ? ` ${Math.max(0, Math.min(100, Math.round(progress!)))}%` : '';
            void bot.telegram.editMessageText(
              chatId, statusMsgId, undefined,
              `⏳ Seedance 2.6 sedang membuat video 720p${percent}...`,
            ).catch(() => {});
          }
        },
      }),
    );
    stage = 'validation';
    const facts = await inspectFloraUpscaleVideo(result.video);
    if (Math.min(facts.width, facts.height) < 720
      || facts.duration < 29 || facts.duration > 31) {
      throw new Error('API_FINDER_OUTPUT_SPEC_MISMATCH');
    }
    stage = 'delivery';
    delivered = await sendResult(
      chatId,
      'seedance-2.6-flash.mp4',
      `⚡ Seedance 2.6 · 720p · 30 detik · rasio ${ratio}\n\n/menu untuk buat lagi`,
      true,
      false,
      result.video,
    );
    if (delivered) {
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    retainReferenceUrls = message === 'API_FINDER_SUBMIT_UNCERTAIN'
      || message === 'API_FINDER_POLL_TIMEOUT'
      || (submitted && !providerCompleted && !providerFailed);
    const code = /^API_FINDER_[A-Z0-9_]+$/.test(message)
      ? message : 'API_FINDER_REQUEST_FAILED';
    console.error(`[seedance26-flash] user=${userId} stage=${stage} code=${code}`);
    await notifyGenerationFailure(chatId, statusMsgId, Error(code), stage);
  } finally {
    if (charged && !delivered) {
      try {
        await addSaldo(dbUserId, price);
        await bot.telegram.sendMessage(
          chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`,
        ).catch(() => {});
      } catch {
        console.error(`[seedance26-flash] user=${userId} refund_failed`);
        await bot.telegram.sendMessage(
          chatId, 'Refund otomatis belum berhasil. Jangan kirim ulang; minta admin memeriksa saldo order ini.',
        ).catch(() => {});
      }
    }
    if (!retainReferenceUrls) {
      await Promise.all(referenceUrls.map(url => removePublishedMedia(url)));
    }
    if (charged) releaseGenerating(dbUserId);
  }
}

// ─── Kling 4.5 · Flora · native 480p / 45 seconds ───

async function runFloraKling45(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  ratio: FloraKling45Ratio,
  frameFileIds: string[],
) {
  const price = MODEL_PRICES.kling45_flora;
  if (!await floraKeyPoolAvailable()) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      'Kling 4.5 sementara tidak tersedia. Saldo belum dipotong.',
    ).catch(() => {});
    return;
  }

  let charged = false;
  let delivered = false;
  let stage = 'charge';
  try {
    const charge = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
    if (!charge.ok) {
      await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
      return;
    }
    charged = true;
    if (frameFileIds.length > 2) throw new Error('FLORA_KLING45_TOO_MANY_FRAMES');
    let totalBytes = 0;
    const frames: Array<{ buffer: Buffer; name: string; mime: string }> = [];
    for (let i = 0; i < frameFileIds.length; i++) {
      const fileId = frameFileIds[i];
      const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId));
      const response = await telegramHttp.get(link.href, {
        responseType: 'arraybuffer',
        timeout: 60_000,
        maxContentLength: SEEDANCE25_MAX_MEDIA_BYTES,
      });
      const bytes = Buffer.from(response.data);
      totalBytes += bytes.length;
      if (!bytes.length || bytes.length > SEEDANCE25_MAX_MEDIA_BYTES || totalBytes > SEEDANCE25_MAX_TOTAL_BYTES) {
        throw new Error('FLORA_KLING45_FRAME_SIZE_LIMIT');
      }
      const detected = detectMime(bytes);
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime)) {
        throw new Error('FLORA_KLING45_INVALID_FRAME');
      }
      frames.push({
        buffer: bytes,
        name: `kling45-frame-${i + 1}.${detected.ext}`,
        mime: detected.mime,
      });
    }

    stage = 'flora';
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      '⏳ Kling 4.5 sedang membuat video 480p berdurasi 45 detik. Hasil akan dikirim otomatis...',
    ).catch(() => {});
    const result = await generateFloraKling45({
      prompt,
      ratio,
      frames,
    }, {
      getKey: skip => getNextFloraKey(skip),
      markDead: markFloraKeyDead,
      workspace: async key => {
        const workspace = await floraGetWorkspace(key);
        if (!workspace.projectId.startsWith('prj_')) throw new Error('FLORA_NO_PROJECT: invalid project id');
        return workspace;
      },
      models: async key => (await floraHttp.get(`${FLORA_BASE}/models`, {
        params: { type: 'video' },
        headers: { Authorization: `Bearer ${key}` },
        timeout: 30_000,
      })).data,
      upload: (key, workspaceId, frame) =>
        floraUploadImage(key, workspaceId, frame.buffer, frame.name, frame.mime),
      generate: async (key, workspace, modelId, params, cleanPrompt) => {
        const response = await floraHttp.post(`${FLORA_BASE}/generate`, {
          model: modelId,
          workspace_id: workspace.workspaceId,
          project_id: workspace.projectId,
          type: 'video',
          prompt: cleanPrompt,
          params,
        }, {
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          timeout: 180_000,
        });
        const runId = response.data?.run_id || response.data?.id;
        return typeof runId === 'string' ? runId : '';
      },
      poll: (key, runId, maxMs) => floraPollRun(key, runId, maxMs),
      exhausted: error => isFloraKeyExhaustedError(describeError(error)),
      submitRejected: error => {
        const status = (error as any)?.response?.status;
        return status === 401 || status === 402 || status === 403;
      },
      status: text => bot.telegram.editMessageText(chatId, statusMsgId, undefined, text)
        .then(() => undefined).catch(() => undefined),
    });

    stage = 'download';
    const response = await telegramHttp.get(result.url, {
      responseType: 'arraybuffer',
      timeout: 300_000,
      maxContentLength: 250 * 1024 * 1024,
    });
    const video = Buffer.from(response.data);
    if (!video.length || video.length > 250 * 1024 * 1024) throw new Error('FLORA_KLING45_OUTPUT_INVALID');

    stage = 'validation';
    const facts = await inspectFloraUpscaleVideo(video);
    if (Math.min(facts.width, facts.height) < 480 || facts.duration < 44 || facts.duration > 46) {
      throw new Error('FLORA_KLING45_OUTPUT_SPEC_MISMATCH');
    }
    stage = 'delivery';
    const ratioLabel = frames.length ? 'rasio mengikuti gambar' : `rasio ${ratio}`;
    delivered = await sendResult(
      chatId,
      'kling-4-5.mp4',
      `🎬 Kling 4.5 · 45 detik · 480p · ${ratioLabel}\n\n/menu untuk buat lagi`,
      true,
      false,
      video,
    );
    if (delivered) {
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const code = /^FLORA_KLING45_[A-Z0-9_]+$/.test(message)
      ? message : message.startsWith('FLORA_RUN_FAILED') ? 'FLORA_KLING45_RUN_FAILED'
        : 'FLORA_KLING45_REQUEST_FAILED';
    console.error(`[kling45-flora] user=${userId} stage=${stage} code=${code}`);
    await notifyGenerationFailure(chatId, statusMsgId, Error(code), stage);
  } finally {
    if (charged && !delivered) {
      try {
        await addSaldo(dbUserId, price);
        await bot.telegram.sendMessage(
          chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`,
        ).catch(() => {});
      } catch {
        console.error(`[kling45-flora] user=${userId} refund_failed`);
        await bot.telegram.sendMessage(
          chatId, 'Refund otomatis belum berhasil. Jangan kirim ulang; minta admin memeriksa saldo order ini.',
        ).catch(() => {});
      }
    }
    if (charged) releaseGenerating(dbUserId);
  }
}

// ─── Seedance 2.5 P3 on the Mage Flash route, native 720p ───

async function runSeedance25P3I2v(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  imageFileIds: string[],
  ratio: typeof SEEDANCE25_RATIOS[number],
) {
  const price = MODEL_PRICES.seedance25_p3_i2v;
  let available = false;
  try {
    available = mageSeedance26FlashReady && await mageKeyPool.availableFlashCount() > 0;
  } catch {}
  if (!available) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `${SEEDANCE25_P3_I2V_LABEL} sementara tidak tersedia. Saldo belum dipotong.`
    ).catch(() => {});
    return;
  }
  if ((generating.get(dbUserId) ?? 0) >= MAX_PARALLEL_GENERATIONS_PER_USER) {
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined, chargeFailMsg('busy', price),
    ).catch(() => {});
    return;
  }
  try {
    if (imageFileIds.length < 1 || imageFileIds.length > SEEDANCE25_P3_I2V_MAX_IMAGES
      || new Set(imageFileIds).size !== imageFileIds.length
      || !SEEDANCE25_P3_I2V_RATIOS.includes(ratio as any)) {
      throw new Error('SEEDANCE25_P3_I2V_INVALID_REFERENCES');
    }
    prompt = validateSeedance25Prompt(prompt, SEEDANCE25_P3_I2V_MAX_PROMPT_CHARS, true);
    prompt = mageP2Prompt(prompt, imageFileIds.length);
    await mageSeedance26FlashRunner.run({
      userId,
      dbUserId,
      chatId,
      statusMsgId,
      prompt,
      ratio: '16:9',
      imageFileIds,
      product: 'seedance25_p3_i2v',
    }, price);
  } catch (error: any) {
    console.error(`[seedance-2.5-p3-i2v] user=${userId} dbUser=${dbUserId} code=${describeError(error)}`);
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      error?.message === 'SEEDANCE25_P3_I2V_INVALID_REFERENCES'
        ? `${SEEDANCE25_P3_I2V_LABEL} memerlukan 1–${SEEDANCE25_P3_I2V_MAX_IMAGES} foto dengan rasio 16:9. Saldo belum dipotong.`
        : `${SEEDANCE25_P3_I2V_LABEL} gagal disiapkan. Jika saldo terpotong, tunggu pengembalian otomatis.`,
    ).catch(() => {});
  }
}

// ─── Shared delivery: ordinary Flash or standard Seedance Genjutsu, 1080p ───

async function runPicsartSeedance25Flash(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  references: Required<Pick<Parameters<typeof picsart.generateSeedance25Flash>[0], 'images' | 'videos' | 'audios'>>
    & {
      taskType: picsart.Seedance25FlashTaskType;
      aspectRatio: picsart.Seedance25FlashAspectRatio;
      maxReferenceSeconds?: 15 | 30;
    },
  displayLabel = 'Seedance 2.5 Flash',
  sourceAudioVideo?: Buffer,
) {
  const label = displayLabel;
  const price = sourceAudioVideo
    ? GENJUTSU_PRICES[references.maxReferenceSeconds ?? 30]
    : MODEL_PRICES.picsart_seedance_25_flash;
  let stage = 'charge';
  const charge = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    stage = 'quote';
    let lastEdit = 0;
    const generate = sourceAudioVideo ? picsart.generateSeedance25Genjutsu : picsart.generateSeedance25Flash;
    const result = await generate({
      userId: dbUserId,
      prompt,
      ...references,
      ...(sourceAudioVideo ? { generateAudio: false } : {}),
      onSubmitted: ({ credentialId, taskId }) => {
        console.log(
          `[seedance25-flash] user=${userId} dbUser=${dbUserId} accepted ` +
          `cred=${credentialId} job=${taskId}`
        );
      },
      onStatus: (providerStage: 'upload' | 'quote' | 'submit' | 'poll') => {
        stage = providerStage;
        const message = providerStage === 'upload'
          ? `⏳ ${label}: mengunggah media referensi...`
          : providerStage === 'quote'
            ? `⏳ ${label}: memeriksa permintaan...`
            : providerStage === 'submit'
              ? `⏳ ${label}: mengirim permintaan video...`
              : `⏳ ${label}: membuat video 1080p...`;
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, message).catch(() => {});
      },
      onPoll: (elapsedSec: number) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `⏳ ${label}: video sedang dibuat...\n⏱️ Sudah berjalan ${elapsed}. Hasil 1080p akan dikirim otomatis.`
        ).catch(() => {});
      },
    });
    stage = 'finishing';
    const finalVideo = await upscaleGeneratedVideo(
      result.url, userId, chatId, statusMsgId,
      `⏳ ${label}: menyiapkan hasil 1080p. Video akan dikirim otomatis.`,
    );
    if (!finalVideo.upscaled || !finalVideo.url) throw Error('SEEDANCE25_FLASH_1080_FINISH_FAILED');
    let deliveryUrl = finalVideo.url;
    let audioLabel = 'audio aktif';
    if (sourceAudioVideo) {
      const response = await telegramHttp.get(finalVideo.url, {
        responseType: 'arraybuffer', timeout: 300_000, maxContentLength: 250 * 1024 * 1024,
      });
      const restored = await restoreGenjutsuAudio(sourceAudioVideo, Buffer.from(response.data));
      deliveryUrl = await publishMedia(restored.buffer, true);
      audioLabel = restored.hasAudio ? 'audio asli video' : 'tanpa audio';
    }
    stage = 'delivery';
    const referenceCount = references.images.length + references.videos.length + references.audios.length;
    const inputLabel = referenceCount
      ? `${references.images.length} gambar ref · ${references.videos.length} video ref · ${references.audios.length} audio ref`
      : 'text-to-video';
    const outputLabel = references.taskType === 'edit'
      ? 'edit · durasi mengikuti video sumber'
      : `${picsart.SEEDANCE25_FLASH_DURATION_SECONDS} detik · ${references.aspectRatio ?? picsart.SEEDANCE25_FLASH_RATIO}`;
    const delivered = await sendResult(
      chatId,
      deliveryUrl,
      `⚡ ${label} (${inputLabel} · ${outputLabel} · 1080p · ${audioLabel})\n\n/menu untuk buat lagi`,
      true
    ).catch(() => false);
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[seedance25-flash] user=${userId} done usage=${newCount} providerCredits=${result.credits ?? '?'}`);
    }
  } catch (error: any) {
    const message = describeError(error);
    const pollCause = picsart.describePicsartPostSubmitCause(error);
    console.error(
      `[seedance25-flash] user=${userId} dbUser=${dbUserId} stage=${stage} ` +
      `error=${message}${pollCause ? ` cause=${pollCause}` : ''}`
    );
    await notifyGenerationFailure(chatId, statusMsgId, error, stage);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, price).catch(() => {});
      await bot.telegram.sendMessage(
        chatId, `↩️ Saldo ${formatRupiah(price)} dikembalikan (generate tidak berhasil).`
      ).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Seedance 2 Video Edit pipelines ─────────────────────────────

type SeedanceVideoEditRunOptions = {
  videoUrl: string;
  videoMime: string;
  imageUrls: string[];
  audioRefs?: Seedance25Media[];
  ratio: picsart.WanV3AspectRatio;
  variant: 'mini' | 'fast' | 'standard';
};

async function runSeedanceVideoEdit(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: SeedanceVideoEditRunOptions
) {
  const isFast = opts.variant === 'fast';
  const isStandard = opts.variant === 'standard';
  const logPrefix = isFast ? 'seedance-fast-edit' : isStandard ? 'seedance-2-edit' : 'seedance-mini-edit';
  const label = isFast
    ? 'Seedance 2 Fast Video Edit 480p'
    : isStandard
      ? 'Seedance 2 Video Edit 480p'
      : 'Seedance 2 Mini Video Edit 480p';
  const settingsLabel = `${opts.ratio} · 15 detik · audio · 480p native`;
  const PRICE = isFast
    ? MODEL_PRICES.picsart_seedance_2_fast_edit
    : isStandard
      ? MODEL_PRICES.picsart_seedance_2_video_edit
      : MODEL_PRICES.picsart_seedance_2_mini_edit;
  const maxVideoBytes = isFast
    ? picsart.SEEDANCE_2_FAST_EDIT_MAX_VIDEO_BYTES
    : isStandard
      ? picsart.SEEDANCE_2_EDIT_MAX_VIDEO_BYTES
      : picsart.SEEDANCE_2_MINI_EDIT_MAX_VIDEO_BYTES;
  let stage = 'charge';
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    console.warn(`[${logPrefix}] user=${userId} stage=charge rejected reason=${charge.reason}`);
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    stage = 'download';
    const video = await downloadBuffer(opts.videoUrl);
    if (video.buf.length > maxVideoBytes) {
      throw new Error('PICSART_REFERENCE_VIDEO_TOO_LARGE');
    }
    const images = await Promise.all(opts.imageUrls.slice(0, 5).map((url) => downloadBuffer(url)));
    const audios = opts.audioRefs?.length ? await loadSeedanceReferenceAudios(opts.audioRefs, downloadTelegramFileBuffer) : [];
    console.log(
      `[${logPrefix}] user=${userId} stage=download-complete ` +
      `videoBytes=${video.buf.length} images=${images.length} ratio=${opts.ratio}`
    );

    let lastEdit = 0;
    const generate = isFast
      ? picsart.generateSeedanceFastVideoEdit
      : isStandard
        ? picsart.generateSeedance2VideoEdit
        : picsart.generateSeedanceMiniVideoEdit;
    const result = await generate({
      userId: dbUserId,
      prompt,
      ratio: opts.ratio,
      audios,
      video: {
        buffer: video.buf,
        name: `reference-video.${video.ext || 'mp4'}`,
        mime: opts.videoMime || video.mime || 'video/mp4',
      },
      images: images.map((image, index) => ({
        buffer: image.buf,
        name: `reference-image-${index + 1}.${image.ext || 'jpg'}`,
        mime: image.mime || 'image/jpeg',
      })),
      onStatus: (providerStage) => {
        const text = providerStage === 'upload'
          ? `⏳ ${label}: mengunggah media referensi... (1/4)`
          : providerStage === 'submit'
            ? `⏳ ${label}: mengirim perintah video edit... (2/4)`
            : `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Biasanya 3–10 menit.`;
        stage = providerStage;
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        const text = `⏳ ${label}: video sedang dibuat...\n⏱️ Sudah berjalan ${elapsed}.`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
    });

    stage = 'delivery';
    const delivered = await sendResult(
      chatId,
      result.url,
      `🎬 ${label} (${settingsLabel})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${logPrefix}] user=${userId} stage=done usage=${newCount} credits=${result.credits ?? '?'}`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(
      `[${logPrefix}] user=${userId} dbUser=${dbUserId} stage=${stage} ratio=${opts.ratio} ` +
      `imageCount=${opts.imageUrls.length} error=${msg}`,
      err?.stack ? `\n${err.stack}` : ''
    );
    await notifyGenerationFailure(chatId, statusMsgId, err, stage);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(
        chatId,
        `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (video tidak berhasil dikirim).`
      ).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function runSeedanceMiniVideoEdit(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: Omit<SeedanceVideoEditRunOptions, 'variant'>
) {
  return runSeedanceVideoEdit(chatId, userId, dbUserId, statusMsgId, prompt, { ...opts, variant: 'mini' });
}

async function runSeedanceFastVideoEdit(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: Omit<SeedanceVideoEditRunOptions, 'variant'>
) {
  return runSeedanceVideoEdit(chatId, userId, dbUserId, statusMsgId, prompt, { ...opts, variant: 'fast' });
}

async function runSeedance2VideoEdit(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: Omit<SeedanceVideoEditRunOptions, 'variant'>
) {
  return runSeedanceVideoEdit(chatId, userId, dbUserId, statusMsgId, prompt, { ...opts, variant: 'standard' });
}

// ─── Freebeat Bridge: Seedance 2.5 image-to-video ──────────────────────────────
async function queueFreebeatBridgeSeedance25(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  telegramFileId: string
) {
  const price = MODEL_PRICES.oneover_seedance_25;
  const charge = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, price)).catch(() => {});
    return;
  }
  try {
    const job = await freebeatBridge.enqueue({
      dbUserId,
      telegramUserId: userId,
      chatId,
      statusMessageId: statusMsgId,
      prompt,
      telegramFileId,
      price,
    });
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      `⏳ Seedance 2.5 sedang diproses.\n\n` +
      `Hasil video akan dikirim otomatis saat selesai.`
    ).catch(() => {});
    console.log(`[${userId}] Seedance 2.5 Bridge queued: ${job.id}`);
  } catch (error: any) {
    await addSaldo(dbUserId, price).catch(() => {});
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      '❌ Gagal memproses order. Saldo kamu sudah dikembalikan.'
    ).catch(() => {});
    console.error(`[${userId}] Seedance 2.5 Bridge queue error:`, error?.message ?? error);
  } finally {
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Seedance 2.5 image-to-video (OneOver legacy fallback) ─────────
async function runOneOverSeedance25(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  imageUrl: string
) {
  const label = oneover.ONEOVER_SEEDANCE_25.label;
  const PRICE = MODEL_PRICES.oneover_seedance_25;
  let poolSession = await claimOneOverSession();
  if (!poolSession) {
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      '⚠️ Model ini sedang tidak tersedia. Coba lagi beberapa saat lagi.'
    ).catch(() => {});
    return;
  }
  const charge = await beginCharge(dbUserId, PRICE, MAX_PARALLEL_GENERATIONS_PER_USER);
  if (!charge.ok) {
    await releaseOneOverSession(poolSession).catch(() => {});
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  // Once the provider accepts the job, never call submit again. Any later
  // polling/delivery failure is refunded instead of creating a second paid video.
  let refund = true;
  let providerAccepted = false;
  try {
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      `⏳ ${label}: menyiapkan foto... (1/3)`
    ).catch(() => {});
    const referenceImage = await toDataUri(imageUrl);

    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      `⏳ ${label}: mengirim perintah ke server... (2/3)`
    ).catch(() => {});

    // Only an authentication/session failure before the upstream accepts a job
    // may move to another account. Once accepted, this exact session is pinned
    // for polling and any failure is refunded instead of resubmitting.
    let submission: oneover.OneOverSubmission | undefined;
    while (!submission) {
      const submitStartedAt = Date.now();
      const submitProgressTimer = setInterval(() => {
        const elapsed = Math.round((Date.now() - submitStartedAt) / 1000);
        void bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${label}: server masih menyiapkan permintaan... (2/3)\n` +
          `⏱️ Sudah menunggu ${elapsed} detik. Jangan kirim ulang—saldo tetap aman.`
        ).catch(() => {});
      }, 30_000);
      try {
        submission = await oneover.submitOneOverSeedanceI2v({
          prompt,
          referenceImage,
          credentials: poolSession.credentials,
        });
        providerAccepted = true;
      } catch (error) {
        if (!oneover.isOneOverAuthFailure(error)) throw error;
        await markOneOverSessionDead(poolSession).catch(() => {});
        const replacement = await claimOneOverSession();
        if (!replacement) throw new Error('ONEOVER_POOL_UNAVAILABLE');
        poolSession = replacement;
      } finally {
        clearInterval(submitProgressTimer);
      }
    }

    const pollingSession = poolSession;
    let lastEdit = 0;
    let lastLeaseRenewal = Date.now();
    const result = await oneover.pollOneOverSeedanceI2v(submission, prompt, pollingSession.credentials, (elapsedSec) => {
      if (Date.now() - lastLeaseRenewal >= 60_000) {
        lastLeaseRenewal = Date.now();
        void renewOneOverSessionLease(pollingSession).catch(() => {});
      }
      if (Date.now() - lastEdit < 30_000) return;
      lastEdit = Date.now();
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
      bot.telegram.editMessageText(
        chatId,
        statusMsgId,
        undefined,
        `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Sudah berjalan ${elapsed}. Video akan dikirim otomatis.`
      ).catch(() => {});
    });

    const delivered = await sendResult(
      chatId,
      result.url,
      `🌊 ${label} • 30 detik • 🔥PROMO\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    if (providerAccepted && oneover.isOneOverAuthFailure(err)) {
      await markOneOverSessionDead(poolSession).catch(() => {});
    }
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    await releaseOneOverSession(poolSession).catch(() => {});
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Runway Gen-4.5 (image-to-video) ──────────────────────────────

async function runRunway(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    imageUrl: string;
    duration: number;
    ratio: string;
  }
) {
  console.log(`[${userId}] Runway started — dur: ${opts.duration}s, ratio: ${opts.ratio}`);

  const PRICE = MODEL_PRICES.runway;
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const img = await downloadBuffer(opts.imageUrl);
    console.log(`[${userId}] Runway ref image — ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB`);

    let lastEdit = 0;
    const result = await picsart.generateRunway({
      userId: dbUserId,
      prompt,
      imageBuffer: img.buf,
      imageName: `reference.${img.ext}`,
      imageMime: img.mime,
      duration: opts.duration,
      ratio: opts.ratio,
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? '⏳ Runway Gen-4.5: mengunggah foto ke server... (1/3)'
          : stage === 'submit'
            ? '⏳ Runway Gen-4.5: mengirim perintah ke server... (2/3)'
            : '⏳ Runway Gen-4.5: video sedang dibuat... (3/3)\n⏱️ Mohon tunggu, biasanya 3–8 menit. Jangan tutup chat ini.';
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec: number) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `⏳ Runway Gen-4.5: video sedang dibuat... (3/3)\n⏱️ Sudah berjalan ${timer} (biasanya 3–8 menit).\nJangan tutup chat ini, video dikirim otomatis.`
        ).catch(() => {});
      },
    });

    const ratioLabel = Object.values(RW_RATIO_MAP).find(v => v.api === opts.ratio)?.label ?? opts.ratio;
    const delivered = await sendResult(
      chatId,
      result.url,
      `🚀 Runway Gen-4.5 (${opts.duration}s · ${ratioLabel})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] Runway done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] Runway error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Sora 2 (text-to-video or image-to-video) ─────────────────────

async function runSora(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    inputMode: 'i2v' | 't2v';
    imageUrl?: string;
    duration: number;
    ratio: string;
  }
) {
  console.log(`[${userId}] Sora started — mode: ${opts.inputMode}, dur: ${opts.duration}s, ratio: ${opts.ratio}`);
  const size = SORA_SIZE_MAP[opts.ratio === '16:9' ? '169' : '916'] ?? '720x1280';

  const PRICE = MODEL_PRICES.sora;
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    let imageBuffer: Buffer | undefined;
    let imageName: string | undefined;
    let imageMime: string | undefined;
    if (opts.inputMode === 'i2v' && opts.imageUrl) {
      const img = await downloadBuffer(opts.imageUrl);
      imageBuffer = img.buf;
      imageName = `reference.${img.ext}`;
      imageMime = img.mime;
      console.log(`[${userId}] Sora ref image — ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB`);
    }

    let lastEdit = 0;
    const result = await picsart.generateSora({
      userId: dbUserId,
      prompt,
      imageBuffer,
      imageName,
      imageMime,
      seconds: opts.duration,
      size,
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? '⏳ Sora 2: mengunggah foto ke server... (1/3)'
          : stage === 'submit'
            ? '⏳ Sora 2: mengirim perintah ke server... (2/3)'
            : '⏳ Sora 2: video sedang dibuat... (3/3)\n⏱️ Mohon tunggu, biasanya 3–8 menit. Jangan tutup chat ini.';
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `⏳ Sora 2: video sedang dibuat... (3/3)\n⏱️ Sudah berjalan ${timer} (biasanya 3–8 menit).\nJangan tutup chat ini, video dikirim otomatis.`
        ).catch(() => {});
      },
    });

    const delivered = await sendResult(
      chatId,
      result.url,
      `🎥 Sora 2 (${opts.duration}s · ${opts.ratio})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] Sora done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] Sora error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── SnapGen AI (Veo 3.1 Fast / Lite) ─────────────────────────────────────────
// Provider terpisah dari Picsart. Auth pakai header x-api-key.
//   Submit: POST {SNAPGEN_BASE}/video-gen/veo  (multipart/form-data)
//     fields: prompt, model, resolution '1080p', duration '8', aspect_ratio (16:9 / 9:16)
//     image-to-video: mode_image 'frame' + ref_images (file buffer)
//     → { uuid, status (1 processing, 2 completed, 3 failed), error_message, estimated_credit }
//   Poll:   GET {SNAPGEN_BASE}/history/{uuid}  tiap ~10s hingga ~15 menit
//     status 2 = selesai → generated_video[0].video_url; status 3 = gagal → error_message
const snapgenHttp = axios.create({ timeout: 120_000 });

interface SnapgenSubmitResult { uuid: string; }

async function snapgenSubmitVeo(input: {
  prompt: string;
  model: 'veo-3.1-fast' | 'veo-3.1-lite';
  imageBuffer?: Buffer;
  imageName?: string;
  imageMime?: string;
  aspectRatio?: string;
}): Promise<SnapgenSubmitResult> {
  if (!SNAPGEN_API_KEY) throw new Error('SNAPGEN_KEY_MISSING: SNAPGEN_API_KEY tidak diset');
  const fd = new FormData();
  fd.append('prompt', input.prompt);
  fd.append('model', input.model);
  fd.append('resolution', '1080p');
  fd.append('duration', '8');
  fd.append('aspect_ratio', input.aspectRatio ?? '16:9');
  if (input.imageBuffer) {
    // Foto diunduh sendiri lalu dilampirkan sebagai file — URL Telegram memuat
    // bot token jadi jangan diteruskan ke pihak ketiga.
    fd.append('mode_image', 'frame');
    fd.append('ref_images', input.imageBuffer, {
      filename: input.imageName ?? 'reference.jpg',
      contentType: input.imageMime ?? 'image/jpeg',
    });
  }
  const r = await snapgenHttp.post(`${SNAPGEN_BASE}/video-gen/veo`, fd, {
    headers: { ...fd.getHeaders(), 'x-api-key': SNAPGEN_API_KEY },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    validateStatus: () => true,
  });
  const body = r.data;
  const uuid = body?.uuid;
  const status = Number(body?.status);
  if (r.status < 200 || r.status >= 300 || !uuid) {
    throw new Error(`SNAPGEN_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(body ?? '').slice(0, 300)}`);
  }
  if (status === 3) {
    throw new Error(`SNAPGEN_SUBMIT_FAILED: ${body?.error_message ?? 'ditolak server'}`);
  }
  return { uuid };
}

async function snapgenPollVeo(
  uuid: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedSec: number) => void }
): Promise<{ url: string }> {
  if (!SNAPGEN_API_KEY) throw new Error('SNAPGEN_KEY_MISSING: SNAPGEN_API_KEY tidak diset');
  const maxAttempts = opts?.maxAttempts ?? 90; // ~15 min at 10s
  const intervalMs = opts?.intervalMs ?? 10_000;
  const start = Date.now();
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(intervalMs);
    opts?.onTick?.(Math.round((Date.now() - start) / 1000));
    const r = await snapgenHttp.get(`${SNAPGEN_BASE}/history/${uuid}`, {
      headers: { 'x-api-key': SNAPGEN_API_KEY },
      validateStatus: () => true,
    });
    if (r.status < 200 || r.status >= 300) continue;
    const body = r.data;
    const status = Number(body?.status);
    const gen = Array.isArray(body?.generated_video) ? body.generated_video[0] : undefined;
    const genStatus = gen?.status !== undefined ? Number(gen.status) : undefined;
    if (status === 2 || genStatus === 2) {
      const url = gen?.video_url;
      if (!url) throw new Error('SNAPGEN_NO_RESULT_URL');
      return { url };
    }
    if (status === 3 || genStatus === 3) {
      const errMsg = body?.error_message ?? gen?.error_message ?? 'generate gagal';
      throw new Error(`SNAPGEN_GEN_FAILED: ${String(errMsg).slice(0, 200)}`);
    }
  }
  throw new Error(`SNAPGEN_TIMEOUT: proses melebihi ${Math.round((maxAttempts * intervalMs) / 60000)} menit`);
}

// ─── Background: Veo 3.1 Fast / Lite (SnapGen, text-to-video or image-to-video) ─

async function runVeo(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    variant: 'fast' | 'lite';
    inputMode: 'i2v' | 't2v';
    imageUrl?: string;
    ratio?: string;
  }
) {
  const isFast = opts.variant === 'fast';
  const ratio = opts.ratio ?? '16:9';
  const label = isFast ? 'Veo 3.1 Fast' : 'Veo 3.1 Lite';
  const emoji = isFast ? '⚡' : '🎞️';
  const model = isFast ? 'veo-3.1-fast' : 'veo-3.1-lite';
  const PRICE = isFast ? MODEL_PRICES.veo_fast : MODEL_PRICES.veo_lite;
  console.log(`[${userId}] ${label} started — mode: ${opts.inputMode}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    let imageBuffer: Buffer | undefined;
    let imageName: string | undefined;
    let imageMime: string | undefined;
    if (opts.inputMode === 'i2v' && opts.imageUrl) {
      const img = await downloadBuffer(opts.imageUrl);
      imageBuffer = img.buf;
      imageName = `reference.${img.ext}`;
      imageMime = img.mime;
      console.log(`[${userId}] ${label} ref image — ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB`);
    }

    let lastEdit = 0;
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `${emoji} ${label}: mengirim perintah ke server... (1/2)`
    ).catch(() => {});
    const submitted = await snapgenSubmitVeo({ prompt, model, imageBuffer, imageName, imageMime, aspectRatio: ratio });

    lastEdit = Date.now();
    await bot.telegram.editMessageText(
      chatId, statusMsgId, undefined,
      `${emoji} ${label}: video sedang dibuat... (2/2)\n⏱️ Mohon tunggu, biasanya 3–15 menit. Jangan tutup chat ini.`
    ).catch(() => {});

    const result = await snapgenPollVeo(submitted.uuid, {
      onTick: (elapsedSec) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `${emoji} ${label}: video sedang dibuat... (2/2)\n⏱️ Sudah berjalan ${timer} (biasanya 3–15 menit).\nJangan tutup chat ini, video dikirim otomatis.`
        ).catch(() => {});
      },
    });

    const audioNote = isFast ? '' : ' · 🔊 audio';
    const delivered = await sendResult(
      chatId,
      result.url,
      `${emoji} ${label} (8s · ${ratio} · 1080p${audioNote})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
    // Notifikasi admin (sejalan dengan pola notify owner di backend lain).
    const owner = process.env.PICSART_OWNER_CHAT_ID;
    if (owner) bot.telegram.sendMessage(owner, `⚠️ ${label} gagal untuk user ${userId}: ${msg.slice(0, 300)}`).catch(() => {});
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: MiniMax H3 (Picsart gateway) ────────────────────────────────
async function runMinimaxH3(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    inputMode: 'i2v' | 'start_end' | 'reference_video';
    startFrameUrl: string;
    endFrameUrl?: string;
    referenceVideoUrl?: string;
    ratio: picsart.MinimaxH3AspectRatio;
    resolution: picsart.MinimaxH3OutputResolution;
  }
) {
  const PRICE = await userModelPrice(dbUserId, 'minimax_h3', MODEL_PRICES.picsart_minimax_h3);
  const label = 'MiniMax H3';
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      chargeFailMsg(charge.reason, PRICE)
    ).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const startDownload = await downloadBuffer(opts.startFrameUrl);
    const startFrame = {
      buffer: startDownload.buf,
      name: `start-frame.${startDownload.ext}`,
      mime: startDownload.mime,
    };
    let endFrame: { buffer: Buffer; name: string; mime: string } | undefined;
    if (opts.inputMode === 'start_end' && opts.endFrameUrl) {
      const endDownload = await downloadBuffer(opts.endFrameUrl);
      endFrame = {
        buffer: endDownload.buf,
        name: `end-frame.${endDownload.ext}`,
        mime: endDownload.mime,
      };
    }
    let referenceVideo: { buffer: Buffer; name: string; mime: string } | undefined;
    if (opts.inputMode === 'reference_video' && opts.referenceVideoUrl) {
      const videoDownload = await downloadBuffer(opts.referenceVideoUrl);
      const videoType = detectVideoType(videoDownload.buf, opts.referenceVideoUrl);
      referenceVideo = {
        buffer: videoDownload.buf,
        name: `reference-video.${videoType.ext}`,
        mime: videoType.mime,
      };
    }

    console.log(
      `[${userId}] ${label} started — mode=${opts.inputMode} ratio=${opts.ratio} ` +
      `resolution=${opts.resolution} refs=${referenceVideo ? 'image+video' : endFrame ? 'start+end' : 'image'}`
    );
    let lastEdit = 0;
    const onStatus = (stage: 'upload' | 'submit' | 'poll' | 'export') => {
      const text = stage === 'upload'
        ? `⏳ ${label}: mengunggah media... (1/3)`
        : stage === 'submit'
          ? `⏳ ${label}: mengirim perintah ke server... (2/3)`
          : `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Biasanya 3–15 menit.`;
      lastEdit = Date.now();
      bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
    };
    const onPoll = (elapsedSec: number) => {
      if (Date.now() - lastEdit < 30_000) return;
      lastEdit = Date.now();
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      bot.telegram.editMessageText(
        chatId,
        statusMsgId,
        undefined,
        `⏳ ${label}: video sedang disiapkan...\n⏱️ Sudah berjalan ${mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`}.`
      ).catch(() => {});
    };
    const result = referenceVideo
      ? await picsart.generateMinimaxH3ReferenceToVideo({
          userId: dbUserId,
          prompt,
          referenceImage: startFrame,
          referenceVideo,
          aspectRatio: opts.ratio,
          outputResolution: opts.resolution,
          onStatus,
          onPoll,
        })
      : await picsart.generateMinimaxH3({
          userId: dbUserId,
          prompt,
          startFrame,
          endFrame,
          aspectRatio: opts.ratio,
          outputResolution: opts.resolution,
          onStatus,
          onPoll,
        });

    const modeLabel =
      opts.inputMode === 'start_end'
        ? 'Start + End Frame'
        : opts.inputMode === 'reference_video'
          ? 'Gambar + Video Referensi'
          : 'Image to Video';
    const finalVideo = await upscaleGeneratedVideo(result.url, userId, chatId, statusMsgId);
    let delivered = await sendResult(
      chatId,
      finalVideo.url,
      `🎬 ${label} (${modeLabel} · 15s · ${opts.ratio} · ${finalVideo.upscaled ? 'hasil 1K' : '768p asli'})\n\n/menu untuk buat lagi`,
      true
    );
    if (!delivered && finalVideo.upscaled) {
      delivered = await sendResult(chatId, result.url,
        `🎬 ${label} (${modeLabel} · 15s · ${opts.ratio} · 768p asli)\n\n/menu untuk buat lagi`, true);
    }
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(
        chatId,
        `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`
      ).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Veo 3.1 Lite 720p (Picsart gateway) ─────────────────────────
async function runPicsartVeo31(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    inputMode: 'i2v' | 't2v';
    imageUrl?: string;
    ratio: picsart.Veo31LiteAspectRatio;
  }
) {
  const PRICE = MODEL_PRICES.picsart_veo31_4k;
  const label = 'Veo 3.1 Lite 720p';
  console.log(`[${userId}] ${label} started — mode: ${opts.inputMode}, ratio: ${opts.ratio}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    let image: { buffer: Buffer; name: string; mime: string } | undefined;
    if (opts.inputMode === 'i2v' && opts.imageUrl) {
      const downloaded = await downloadBuffer(opts.imageUrl);
      image = {
        buffer: downloaded.buf,
        name: `reference.${downloaded.ext}`,
        mime: downloaded.mime,
      };
      console.log(`[${userId}] ${label} ref image — ${downloaded.mime} ${(downloaded.buf.length / 1024).toFixed(1)}KB`);
    }

    let lastEdit = 0;
    const result = await picsart.generateVeo31Lite4K({
      userId: dbUserId,
      prompt,
      image,
      aspectRatio: opts.ratio,
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? `⏳ ${label}: mengunggah foto acuan... (1/3)`
          : stage === 'submit'
            ? `⏳ ${label}: mengirim perintah ke server... (2/3)`
            : `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Mohon tunggu, biasanya 3–15 menit.`;
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const elapsed = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${label}: video sedang disiapkan...\n⏱️ Sudah berjalan ${elapsed}.`
        ).catch(() => {});
      },
    });

    const delivered = await sendResult(
      chatId,
      result.url,
      `🎞️ ${label} (8s · ${opts.ratio})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(
        chatId,
        `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`
      ).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── SnapGen AI (Nano Banana image generation) ────────────────────────────────
// Submit: POST {SNAPGEN_BASE}/generate_image  (multipart/form-data), header x-api-key
//   fields: prompt, model, aspect_ratio, resolution '4K'/'8K', output 'jpeg'
//   image-to-image: files (array field) — buffer foto acuan yang kita unduh sendiri
//   → { uuid, status (1 processing, 2 completed, 3 failed), generate_result (URL), error_message }
// Poll:   GET {SNAPGEN_BASE}/history/{uuid} tiap 5s hingga 5 menit
//   status 2 = selesai → generate_result / generated_image[0].image_url / file_download_url
//   status 3 = gagal → error_message

async function snapgenSubmitImage(input: {
  prompt: string;
  model: 'nano-banana-2' | 'nano-banana-3';
  aspectRatio?: string;
  resolution?: '4K' | '8K';
  images?: Array<{ buffer: Buffer; name: string; mime: string }>;
}): Promise<{ uuid: string; url?: string }> {
  if (!SNAPGEN_API_KEY) throw new Error('SNAPGEN_KEY_MISSING: SNAPGEN_API_KEY tidak diset');
  const fd = new FormData();
  fd.append('prompt', input.prompt);
  fd.append('model', input.model);
  fd.append('aspect_ratio', input.aspectRatio ?? '1:1');
  fd.append('resolution', input.resolution ?? '4K');
  fd.append('output', 'jpeg');
  // Setiap foto diunduh sendiri lalu dilampirkan sebagai entri 'files' tersendiri
  // — URL Telegram memuat bot token jadi jangan diteruskan ke pihak ketiga.
  for (const img of input.images ?? []) {
    fd.append('files', img.buffer, {
      filename: img.name,
      contentType: img.mime,
    });
  }
  const r = await snapgenHttp.post(`${SNAPGEN_BASE}/generate_image`, fd, {
    headers: { ...fd.getHeaders(), 'x-api-key': SNAPGEN_API_KEY },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    validateStatus: () => true,
  });
  const body = r.data;
  const uuid = body?.uuid;
  const status = Number(body?.status);
  if (r.status < 200 || r.status >= 300 || !uuid) {
    throw new Error(`SNAPGEN_SUBMIT_FAILED status ${r.status}: ${JSON.stringify(body ?? '').slice(0, 300)}`);
  }
  if (status === 3) {
    throw new Error(`SNAPGEN_SUBMIT_FAILED: ${body?.error_message ?? 'ditolak server'}`);
  }
  // Kadang server langsung selesai (status 2) — ambil URL kalau ada.
  if (status === 2) {
    const url = extractSnapgenImageUrl(body);
    if (url) return { uuid, url };
  }
  return { uuid };
}

function extractSnapgenImageUrl(body: any): string | undefined {
  if (!body) return undefined;
  if (typeof body.generate_result === 'string' && body.generate_result) return body.generate_result;
  const gen = Array.isArray(body.generated_image) ? body.generated_image[0] : undefined;
  return gen?.image_url ?? gen?.file_download_url ?? undefined;
}

async function snapgenPollImage(
  uuid: string,
  opts?: { maxAttempts?: number; intervalMs?: number; onTick?: (elapsedSec: number) => void }
): Promise<{ url: string }> {
  if (!SNAPGEN_API_KEY) throw new Error('SNAPGEN_KEY_MISSING: SNAPGEN_API_KEY tidak diset');
  const maxAttempts = opts?.maxAttempts ?? 60; // ~5 min at 5s
  const intervalMs = opts?.intervalMs ?? 5_000;
  const start = Date.now();
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(intervalMs);
    opts?.onTick?.(Math.round((Date.now() - start) / 1000));
    const r = await snapgenHttp.get(`${SNAPGEN_BASE}/history/${uuid}`, {
      headers: { 'x-api-key': SNAPGEN_API_KEY },
      validateStatus: () => true,
    });
    if (r.status < 200 || r.status >= 300) continue;
    const body = r.data;
    const status = Number(body?.status);
    if (status === 2) {
      const url = extractSnapgenImageUrl(body);
      if (!url) throw new Error('SNAPGEN_NO_RESULT_URL');
      return { url };
    }
    if (status === 3) {
      const errMsg = body?.error_message ?? 'generate gagal';
      throw new Error(`SNAPGEN_GEN_FAILED: ${String(errMsg).slice(0, 200)}`);
    }
  }
  throw new Error(`SNAPGEN_TIMEOUT: proses melebihi ${Math.round((maxAttempts * intervalMs) / 60000)} menit`);
}

// ─── Background: Nano Banana packages (SnapGen, T2I/I2I) ──

async function runImage(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    model: 'nano-banana-pro' | 'nano-banana-2' | 'nano-banana-2-lite' | 'nano-banana-v3' | 'seedream-5.5';
    priceKey: 'nb_pro' | 'nb_2' | 'nb_2lite' | 'mage_banana3_8k' | 'mage_seedream55_4k';
    inputMode: 'i2i' | 't2i';
    imageUrls?: readonly string[];
    ratio: string;
    backend?: 'mage' | 'snapgen';
  }
) {
  if (opts.backend === 'mage') {
    const model: MageImageProduct = opts.model === 'nano-banana-v3' ? 'banana3_8k' : 'seedream55_4k';
    return mageImageRunner.run({
      userId, dbUserId, chatId, statusMsgId, model, prompt,
      ratio: opts.ratio as '1:1' | '16:9' | '9:16',
      referenceUrls: [...(opts.imageUrls ?? [])],
    }, MODEL_PRICES[opts.priceKey]);
  }
  if (opts.model === 'nano-banana-v3' && opts.backend !== 'snapgen') throw Error('SNAPGEN_IMAGE_BACKEND_REQUIRED');
  if (opts.model === 'seedream-5.5') throw Error('MAGE_IMAGE_BACKEND_REQUIRED');
  const entry = Object.values(IMG_MODELS).find((m) => m.model === opts.model);
  const label = entry ? entry.label : '🍌 Nano Banana';
  const ratio = opts.ratio ?? '1:1';
  const PRICE = MODEL_PRICES[opts.priceKey];
  console.log(`[${userId}] ${label} started — mode: ${opts.inputMode}, ratio: ${ratio}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const images: Array<{ buffer: Buffer; name: string; mime: string }> = [];
    if (opts.inputMode === 'i2i' && opts.imageUrls && opts.imageUrls.length > 0) {
      let idx = 0;
      const maxImages = opts.model === 'nano-banana-v3' ? 14 : 2;
      if (opts.imageUrls.length > maxImages) throw Error('BANANA_INVALID_REFERENCES');
      for (const url of opts.imageUrls) {
        idx++;
        const img = await downloadBuffer(url);
        const meta = await sharp(img.buf).metadata();
        if (!['jpeg', 'png'].includes(meta.format || '')) throw Error('BANANA_INVALID_IMAGE');
        images.push({ buffer: img.buf, name: `reference-${idx}.${img.ext}`, mime: img.mime });
        console.log(`[${userId}] ${label} ref image ${idx} — ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB`);
      }
    }

    const outputUrl = await generateBananaSnapgen({
      model: opts.model,
      mode: opts.inputMode,
      prompt,
      ratio,
      images,
    }, {
      available: !!SNAPGEN_API_KEY,
      submit: snapgenSubmitImage,
      poll: snapgenPollImage,
      status: async stage => {
        const text = stage === 'submit' ? 'mengirim perintah' : 'gambar sedang dibuat';
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
          `🎨 ${label}: ${text}...\nHasil dikirim otomatis.`).catch(() => {});
      },
    });

    const caption = `🎨 ${label} (${ratio})\n\n/menu untuk buat lagi`;
    const delivered = await sendImageResult(
      chatId, outputUrl, caption, opts.model === 'nano-banana-v3' ? '8K' : 'native',
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
    const owner = process.env.PICSART_OWNER_CHAT_ID;
    if (owner) bot.telegram.sendMessage(owner, `⚠️ ${label} gagal untuk user ${userId}: ${msg.slice(0, 300)}`).catch(() => {});
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// Kirim gambar hasil via replyWithPhoto; fallback ke document jika gagal. Kita
// unduh sendiri lalu upload bytes-nya supaya URL upstream tidak pernah terlihat.
async function sendImageResult(
  chatId: number,
  outputUrl: string,
  caption: string,
  require4k: boolean | 'native' | '4K' | '8K' = false,
  preparedBuffer?: Buffer,
): Promise<boolean> {
  let buf: Buffer | null = preparedBuffer ?? null;
  let downloadError: unknown;
  if (!buf) {
    try {
      const res = await telegramHttp.get(outputUrl, { responseType: 'arraybuffer', timeout: 120_000 });
      buf = Buffer.from(res.data);
      console.log(`Downloaded image result: ${(buf.length / 1024).toFixed(1)} KB`);
    } catch (e: any) {
      console.log(`Image download failed: ${e.message}`);
      downloadError = e;
    }
  }
  if (!buf) {
    await bot.telegram.sendMessage(chatId,
      `${generationErrorMessage(downloadError, { stage: 'delivery' })}\n\n/menu untuk coba lagi`
    );
    return false;
  }
  const opts = { caption };
  if (require4k) {
    const meta = await sharp(buf).metadata();
    const minLongEdge = require4k === '8K' ? 7680
      : require4k === '4K' || require4k === true ? 3840 : 0;
    if (minLongEdge && Math.max(meta.width ?? 0, meta.height ?? 0) < minLongEdge) {
      await bot.telegram.sendMessage(chatId, '❌ Hasil belum memenuhi kualitas yang diminta. Saldo akan dikembalikan.').catch(() => {});
      return false;
    }
    // Telegram sendPhoto compresses 4K even when the file is under 10MB.
    const ext = meta.format === 'jpeg' ? 'jpg' : meta.format ?? 'png';
    try {
      await bot.telegram.sendDocument(chatId, { source: buf, filename: `output.${ext}` }, opts);
      return true;
    } catch (error) {
      console.error('Full-resolution image delivery failed:', describeError(error));
      const link = await publishMedia(buf, false);
      await bot.telegram.sendMessage(chatId,
        `📥 Download gambar (segera simpan, link berlaku sementara):\n${link}\n\n${caption}`);
      return true;
    }
  }
  // Batas foto Telegram 10MB — hasil 4K sering lebih besar; langsung kirim
  // sebagai dokumen (kualitas penuh, tanpa kompresi) tanpa buang waktu coba foto.
  const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
  if (buf.length <= PHOTO_MAX_BYTES) {
    try {
      await bot.telegram.sendPhoto(chatId, { source: buf, filename: 'output.jpg' }, opts);
      return true;
    } catch (e: any) {
      console.log(`sendPhoto failed, fallback to document: ${e.message}`);
    }
  } else {
    console.log(`Image ${(buf.length / 1048576).toFixed(1)} MB > 10 MB, sending as document`);
  }
  try {
    await bot.telegram.sendDocument(chatId, { source: buf, filename: 'output.jpg' }, opts);
    return true;
  } catch (e: any) {
    console.log(`sendDocument failed: ${e.message}`);
    await bot.telegram.sendMessage(chatId,
      `${generationErrorMessage(e, { stage: 'delivery' })}\n\n/menu untuk coba lagi`
    );
    return false;
  }
}

// ─── Background: Gemini Omni (text-to-video or image-to-video) ────────────────

async function runGeminiOmni(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: {
    model: 'legacy' | '1.2';
    inputMode: 'i2v' | 't2v' | 'v2v';
    imageUrl?: string;
    imageUrls: string[];
    videoUrl?: string;
    duration: number;
    ratio: string;
  }
) {
  const is12 = opts.model === '1.2';
  const label = is12 ? 'Gemini Omni 1.2' : 'Gemini Omni';
  const outputResolution = is12 ? '360p-native' : 'native';
  console.log(`[${userId}] ${label} started — mode: ${opts.inputMode}, refs: ${opts.imageUrls.length}, dur: ${opts.duration}s, ratio: ${opts.ratio}, output=${outputResolution}`);

  const PRICE = is12 ? MODEL_PRICES.gemini_omni_12 : MODEL_PRICES.gemini_omni;
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const downloadedImages: Array<{ buffer: Buffer; name: string; mime: string }> = [];
    for (const [index, imageUrl] of opts.imageUrls.entries()) {
      const img = await downloadBuffer(imageUrl);
      downloadedImages.push({ buffer: img.buf, name: `reference-${index + 1}.${img.ext}`, mime: img.mime });
      console.log(`[${userId}] ${label} ref image ${index + 1}/${opts.imageUrls.length} — ${img.mime} ${(img.buf.length / 1024).toFixed(1)}KB`);
    }
    const legacyImage = downloadedImages[0];

    let videoBuffer: Buffer | undefined;
    let videoName: string | undefined;
    let videoMime: string | undefined;
    if (opts.inputMode === 'v2v' && opts.videoUrl) {
      const vid = await downloadBuffer(opts.videoUrl);
      videoBuffer = vid.buf;
      videoName = `reference.${vid.ext}`;
      videoMime = vid.mime;
      console.log(`[${userId}] ${label} ref video — ${vid.mime} ${(vid.buf.length / 1024 / 1024).toFixed(1)}MB`);
    }

    let lastEdit = 0;
    const callbacks = {
      onStatus: (stage: 'upload' | 'submit' | 'poll' | 'export') => {
        const text = stage === 'upload'
          ? `⏳ ${label}: mengunggah foto/video ke server... (1/3)`
          : stage === 'submit'
            ? `⏳ ${label}: mengirim perintah ke server... (2/3)`
            : `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Mohon tunggu, biasanya 3–8 menit. Jangan tutup chat ini.`;
        lastEdit = Date.now();
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec: number) => {
        if (Date.now() - lastEdit < 30_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60);
        const secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(
          chatId, statusMsgId, undefined,
          `⏳ ${label}: video sedang dibuat... (3/3)\n⏱️ Sudah berjalan ${timer} (biasanya 3–8 menit).\nJangan tutup chat ini, video dikirim otomatis.`
        ).catch(() => {});
      },
    };
    const result = is12
      ? await picsart.generateGeminiOmni12({
          userId: dbUserId,
          prompt,
          images: downloadedImages,
          videoBuffer,
          videoName,
          videoMime,
          aspectRatio: opts.ratio as picsart.GeminiOmni12AspectRatio,
          ...callbacks,
        })
      : await picsart.generateGeminiOmni({
          userId: dbUserId,
          prompt,
          imageBuffer: legacyImage?.buffer,
          imageName: legacyImage?.name,
          imageMime: legacyImage?.mime,
          videoBuffer,
          videoName,
          videoMime,
          durationSeconds: opts.duration,
          aspectRatio: opts.ratio,
          ...callbacks,
        });

    const delivered = await sendResult(
      chatId,
      result.url,
      `✨ ${label} (${is12 ? '360p native · 10s' : `${opts.duration}s`} · ${opts.ratio})\n\n/menu untuk buat lagi`,
      true
    );
    if (delivered) {
      refund = false;
      const newCount = await incrementKlingUsage(dbUserId);
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (usage: ${newCount}, credits used: ${result.credits ?? '?'})`);
    }

  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}


// ─── Background: Seedream 2.7 4K (Picsart, image-to-image) ──────────────────

async function runSeedream(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: { imageUrls: string[]; ratio: string }
) {
  const PRICE = MODEL_PRICES.seedream;
  console.log(`[${userId}] Seedream 4K started — ratio: ${opts.ratio}, refs: ${opts.imageUrls.length}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const images: Array<{ buffer: Buffer; name?: string; mime?: string }> = [];
    for (let i = 0; i < opts.imageUrls.slice(0, 2).length; i++) {
      const img = await downloadBuffer(opts.imageUrls[i]);
      images.push({ buffer: img.buf, name: `reference-${i + 1}.${img.ext}`, mime: img.mime });
    }

    let lastEdit = 0;
    const result = await picsart.generateSeedream({
      userId: dbUserId,
      prompt,
      images,
      ratio: opts.ratio,
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? '🌸 Seedream 4K: mengunggah foto acuan... (1/3)'
          : stage === 'submit'
            ? '🌸 Seedream 4K: mengirim perintah ke server... (2/3)'
            : '🌸 Seedream 4K: sedang membuat gambar... (3/3)';
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec) => {
        if (Date.now() - lastEdit < 15_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60), secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined,
          `🌸 Seedream 4K: sedang membuat gambar...\n⏱️ Sudah berjalan ${timer}.`
        ).catch(() => {});
      },
    });

    const caption = `🌸 Seedream 2.7 4K (${opts.ratio})\n\n/menu untuk buat lagi`;
    const delivered = await sendImageResult(chatId, result.url, caption);
    if (delivered) {
      refund = false;
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] Seedream 4K done (credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] Seedream 4K error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: GPT Image 2 (Picsart openai-image-editing) ──────────────────

async function runGptImage(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  prompt: string,
  opts: { imageUrls: string[]; ratio: string; model?: picsart.GptImage25Model }
) {
  const label = opts.model ? gptimg25Label(opts.model) : 'GPT Image 2';
  const PRICE = opts.model ? MODEL_PRICES.gpt_image_25 : MODEL_PRICES.gpt_image;
  console.log(`[${userId}] ${label} started — ratio: ${opts.ratio}, refs: ${opts.imageUrls.length}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;

  try {
    const images: Array<{ buffer: Buffer; name?: string; mime?: string }> = [];
    const maxRefs = opts.model ? picsart.GPT_IMAGE_25_MAX_REFS : 2;
    if (opts.imageUrls.length > maxRefs) throw new Error('PICSART_TOO_MANY_REFERENCE_IMAGES');
    for (let i = 0; i < opts.imageUrls.length; i++) {
      const img = await downloadBuffer(opts.imageUrls[i]);
      images.push({ buffer: img.buf, name: `reference-${i + 1}.${img.ext}`, mime: img.mime });
    }

    let lastEdit = 0;
    const generateInput = {
      userId: dbUserId,
      prompt,
      images,
      onStatus: (stage) => {
        const text = stage === 'upload'
          ? `🤖 ${label}: mengunggah foto acuan... (1/3)`
          : stage === 'submit'
            ? `🤖 ${label}: mengirim perintah ke server... (2/3)`
            : `🤖 ${label}: sedang membuat gambar... (3/3)`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
      },
      onPoll: (elapsedSec) => {
        if (Date.now() - lastEdit < 15_000) return;
        lastEdit = Date.now();
        const mins = Math.floor(elapsedSec / 60), secs = elapsedSec % 60;
        const timer = mins > 0 ? `${mins} menit ${secs} detik` : `${secs} detik`;
        bot.telegram.editMessageText(chatId, statusMsgId, undefined,
          `🤖 ${label}: sedang membuat gambar...\n⏱️ Sudah berjalan ${timer}.`
        ).catch(() => {});
      },
    } satisfies Omit<Parameters<typeof picsart.generateGptImage>[0], 'ratio'>;
    const result = opts.model
      ? await picsart.generateGptImage25({
          ...generateInput,
          model: opts.model,
          ratio: opts.ratio as picsart.GptImage25Ratio,
        })
      : await picsart.generateGptImage({ ...generateInput, ratio: opts.ratio });

    const caption = `🤖 ${label} (${opts.ratio})\n\n/menu untuk buat lagi`;
    const delivered = await sendImageResult(chatId, result.url, caption);
    if (delivered) {
      refund = false;
      markGenSuccess(userId);
      await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
      console.log(`[${userId}] ${label} done (credits used: ${result.credits ?? '?'})`);
    }
  } catch (err: any) {
    const msg = describeError(err);
    console.error(`[${userId}] ${label} error: ${msg}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Kling 2.1 Pro (Picsart backend, no audio) ───────────────────

async function runKling21Pro(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  imageUrl: string,
  prompt: string
) {
  return runPicsartI2v(chatId, userId, dbUserId, statusMsgId, prompt, {
    model: 'kling_v21_pro',
    imageUrls: [imageUrl],
    displayLabel: 'Kling 2.1 Pro (10 detik)',
    priceKey: 'kling_21_pro',
  });

}

// ─── Kling 2.1 P2, Kling 4.5 16s, Motion Control P6 (restart-safe order queue) ───
const klinggiareKeys = new KlinggiareKeyPool(db, process.env.SESSION_SECRET);
const klinggiareStore = new KlinggiareStore(db);
const klinggiareLocalOrders = new Set<string>();
let klinggiareReady = false;
registerKlinggiareAdmin(bot, klinggiareKeys, requireAdmin);

const KLINGGIARE_PRICE: Record<KlinggiareModel, number> = {
  k21: MODEL_PRICES.kling_21_p2, k45: MODEL_PRICES.kling45_16, mc: MODEL_PRICES.kling_mc_p6,
};

const klinggiareWorker = new KlinggiareWorker({
  store: klinggiareStore,
  keys: klinggiareKeys,
  loadImage: async fileId => {
    const link = /^https?:\/\//i.test(fileId) ? fileId
      : (await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId))).href;
    const source = await downloadBuffer(link);
    const { data, info } = await sharp(source.buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 92 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: data, mime: 'image/jpeg', width: info.width, height: info.height };
  },
  loadVideo: async fileId => {
    const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(fileId));
    const video = await downloadBuffer(link.href);
    return { bytes: video.buf, mime: detectVideoType(video.buf, link.href).mime };
  },
  download: async url => (await downloadBuffer(url)).buf,
  deliver: async (order, bytes) => {
    const model = KLINGGIARE_MODELS[order.model];
    const caption = `${model.label} · ${model.detail}\n\n/menu untuk buat lagi`;
    if (bytes.length <= 48 * 1024 * 1024) {
      await retryTelegramRateLimit(() => bot.telegram.sendVideo(Number(order.chat_id),
        { source: bytes, filename: 'video.mp4' }, { caption, supports_streaming: true }));
    } else {
      const link = await publishMedia(bytes, true);
      await retryTelegramRateLimit(() => bot.telegram.sendMessage(Number(order.chat_id),
        `Video selesai. Segera simpan karena tautan berlaku sementara:\n${link}\n\n${caption}`));
    }
  },
  refunded: async order => {
    await retryTelegramRateLimit(() => bot.telegram.sendMessage(Number(order.chat_id),
      `❌ ${KLINGGIARE_MODELS[order.model].label} tidak berhasil. Saldo ${formatRupiah(order.price)} dikembalikan penuh.\n/menu untuk kembali.`));
  },
  settled: (order, delivered) => {
    if (klinggiareLocalOrders.delete(order.id)) releaseGenerating(order.user_id);
    if (delivered) markGenSuccess(Number(order.chat_id));
  },
});

async function klinggiareAvailable(): Promise<boolean> {
  try { return klinggiareReady && await klinggiareKeys.availableCount() > 0; }
  catch { return false; }
}

async function queueKlinggiare(chatId: number, dbUserId: number, statusMsgId: number, input: KlinggiareInput) {
  const { label, detail } = KLINGGIARE_MODELS[input.model];
  const price = KLINGGIARE_PRICE[input.model];
  const edit = (text: string) => bot.telegram.editMessageText(chatId, statusMsgId, undefined, text).catch(() => {});
  if (!await klinggiareAvailable()) {
    await edit(`${label} sementara tidak tersedia. Saldo belum dipotong.`);
    return;
  }
  const orderId = klinggiareOrderId();
  const charge = await beginCharge(dbUserId, price, MAX_PARALLEL_GENERATIONS_PER_USER,
    () => klinggiareStore.create(orderId, dbUserId, chatId, price, input));
  if (!charge.ok) {
    await edit(chargeFailMsg(charge.reason, price));
    return;
  }
  klinggiareLocalOrders.add(orderId);
  await edit(`⏳ ${label} · ${detail} masuk antrean. Hasil dikirim otomatis.\n` +
    'Jika generate atau pengiriman gagal, saldo dikembalikan penuh.');
  void klinggiareWorker.tick().catch(() => {});
}

async function runKling21P2(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  imageUrl: string,
  prompt: string
) {
  await queueKlinggiare(chatId, dbUserId, statusMsgId, { model: 'k21', prompt, imageFileId: imageUrl });
}

async function startKlinggiare(ctx: any, model: 'k45' | 'mc') {
  const userId = ctx.from.id;
  const { label, detail } = KLINGGIARE_MODELS[model];
  if (!await klinggiareAvailable()) {
    setSession(userId, { mode: 'idle', generationDraft: false, generationDraftKind: undefined });
    return ctx.reply(`${label} sementara tidak tersedia. Saldo belum dipotong.`);
  }
  setSession(userId, { mode: 'kgg_wait_image', kggDraft: { model } });
  return ctx.editMessageText(
    `🎬 ${label} (${detail})\n\nHarga: ${formatRupiah(KLINGGIARE_PRICE[model])} per video\n\n` +
    (model === 'mc' ? 'Langkah 1: kirim foto karakter (seluruh badan terlihat).' : 'Langkah 1: kirim foto acuan.'),
  );
}

async function klinggiareMessage(ctx: any) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const draft = session.kggDraft;
  if (!draft) {
    setSession(userId, { mode: 'idle' });
    return ctx.reply('⚠️ Sesi tidak lengkap. Ulangi dari /menu.');
  }
  const message = ctx.message;
  const document = message.document;
  if (session.mode === 'kgg_wait_image') {
    const image = message.photo?.at(-1) ?? (/^image\/(jpeg|png|webp)$/.test(document?.mime_type ?? '') ? document : undefined);
    if (!image) return ctx.reply('📸 Kirim foto (JPG, PNG, atau WebP).');
    if ((image.file_size ?? 0) > 10 * 1024 * 1024) return ctx.reply('❌ Foto maksimal 10MB.');
    const next = { ...draft, imageFileId: image.file_id };
    if (draft.model === 'mc') {
      setSession(userId, { mode: 'kgg_wait_video', kggDraft: next });
      return ctx.reply('✅ Foto diterima.\n\nLangkah 2: kirim video referensi gerakan (3–30 detik, maksimal 20MB).');
    }
    setSession(userId, { mode: 'kgg_wait_prompt', kggDraft: next });
    return ctx.reply('✅ Foto diterima.\n\nLangkah terakhir: kirim prompt teks.');
  }
  if (session.mode === 'kgg_wait_video') {
    const video = message.video ?? (document?.mime_type?.startsWith('video/') ? document : undefined);
    if (!video) return ctx.reply('🎞️ Kirim video referensi gerakan.');
    if ((video.file_size ?? 0) > KLINGGIARE_MC.maxVideoBytes) return ctx.reply('❌ Video maksimal 20MB.');
    let seconds: number;
    try {
      const link = await retryTelegramFileRead<{ href: string }>(() => bot.telegram.getFileLink(video.file_id));
      seconds = await inspectSeedance25Media((await downloadBuffer(link.href)).buf, 'video');
    } catch {
      return ctx.reply('❌ Video tidak bisa dibaca. Kirim file MP4 lain.');
    }
    if (seconds < KLINGGIARE_MC.minSeconds || seconds > KLINGGIARE_MC.maxSeconds) {
      return ctx.reply('❌ Durasi video harus 3–30 detik.');
    }
    // The user may have cancelled or restarted while the video was being read.
    if (getSession(userId).mode !== 'kgg_wait_video' || getSession(userId).kggDraft !== draft) return;
    setSession(userId, { mode: 'kgg_wait_prompt',
      kggDraft: { ...draft, videoFileId: video.file_id, videoMs: Math.round(seconds * 1000) } });
    return ctx.reply('✅ Video diterima.\n\nLangkah 3: kirim prompt teks, atau ketik - untuk tanpa prompt.');
  }
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!text || (draft.model !== 'mc' && text === '-')) return ctx.reply('✍️ Kirim prompt teks.');
  const cooldownMs = getCooldownRemainingMs(userId);
  setSession(userId, { mode: 'idle', kggDraft: undefined });
  if (cooldownMs > 0) {
    return ctx.reply(`⏳ Lagi cooldown. Tunggu ${formatCooldown(cooldownMs)} lagi.`);
  }
  const status = await ctx.reply('⏳ Menyiapkan order...');
  await queueKlinggiare(ctx.chat.id, session.dbUserId!, status.message_id, {
    model: draft.model, prompt: text === '-' ? '' : text, imageFileId: draft.imageFileId!,
    videoFileId: draft.videoFileId, videoMs: draft.videoMs,
  });
}

// ─── Background: Gemini Omni Flash 1.1 (Flora, 1080p I2V) ───────────────────

async function runGeminiOmni11Flora(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  imageUrl: string,
  prompt: string,
  ratio: '9:16' | '16:9'
) {
  const LABEL = 'Gemini Omni Flash 1.1';
  const PRICE = MODEL_PRICES.gemini_omni_11_flora;
  const skippedKeys = new Set<string>();
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  let refund = true;
  try {
    const image = await downloadBuffer(imageUrl);

    for (let attempt = 0; attempt < 5; attempt++) {
      const apiKey = await getNextFloraKey(skippedKeys);
      if (!apiKey) {
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          '❌ Layanan model ini sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali'
        ).catch(() => {});
        return;
      }

      let acceptedRunId: string | undefined;
      try {
        const ws = await floraGetWorkspace(apiKey);
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${LABEL}: mengunggah foto... (1/3)`
        ).catch(() => {});
        const uploadedImageUrl = await floraUploadImage(
          apiKey,
          ws.workspaceId,
          image.buf,
          `gemini-omni-reference-${Date.now()}.${image.ext}`,
          image.mime
        );

        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${LABEL}: mengirim perintah... (2/3)`
        ).catch(() => {});
        acceptedRunId = await floraGenerate(
          apiKey,
          ws,
          'i2v-gengateway-omni-1-1-flash-gg',
          {
            image_urls: [uploadedImageUrl],
            aspect_ratio: ratio,
            resolution: '1080p',
            duration: '10',
          },
          prompt,
          'video'
        );

        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${LABEL}: video sedang dibuat... (3/3)\nOutput 1080p · 10 detik. Hasil dikirim otomatis.`
        ).catch(() => {});
        const resultUrl = await floraPollRun(apiKey, acceptedRunId, 20 * 60 * 1000);
        const delivered = await sendResult(
          chatId,
          resultUrl,
          `✨ ${LABEL} (${ratio} · 10 detik · 1080p)\n\n/menu untuk buat lagi`,
          true
        );
        if (delivered) {
          refund = false;
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
          console.log(`[${userId}] ${LABEL} done — internal run ${acceptedRunId}`);
        }
        return;
      } catch (err: any) {
        const desc = describeError(err);
        console.error(`[${userId}] ${LABEL} attempt ${attempt + 1} failed (key …${apiKey.slice(-8)}): ${desc}`);

        // Once a run is accepted it may already be billable. Never submit a
        // second upstream job; refund the customer instead.
        if (acceptedRunId) {
          if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
          const friendly = generationErrorMessage(err);
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
            .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
          return;
        }

        if (isFloraKeyExhaustedError(desc)) {
          await markFloraKeyDead(apiKey).catch(() => {});
          skippedKeys.add(apiKey);
          continue;
        }

        const friendly = generationErrorMessage(err);
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
          .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
        return;
      }
    }
  } catch (err: any) {
    console.error(`[${userId}] ${LABEL} outer error: ${describeError(err)}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Flora 480p generation with per-route delivery policy ──────────

function isExplicitFlora480KeyRejection(err: any): boolean {
  const status = Number(err?.response?.status);
  if ([401, 402, 403].includes(status)) return true;
  // A gateway/transport failure may mention quota or auth in its text even
  // after the paid request was accepted. It is never proof of rejection.
  if (status >= 500 || (!err?.response && err?.isAxiosError)) return false;
  const raw = describeError(err).toLowerCase();
  return /\b(unauthorized|invalid api key|invalid_credentials|quota exhausted|quota exceeded|quota_exceeded|limit exceeded|insufficient credits|insufficient_credits|billing_not_enough_credits|payment required|forbidden)\b/.test(raw);
}

const FLORA480_POST_ACCEPT_ERROR_CODES = new Set([
  'FLORA_RUN_FAILED',
  'FLORA_RUN_TIMEOUT',
  'FLORA_RUN_COMPLETED_NO_OUTPUT',
  'FLORA_RUN_COMPLETED_NO_URL',
  'FLORA_REQUIRED_UPSCALE_FAILED',
  'FLORA_REQUIRED_UPSCALE_DELIVERY_FAILED',
]);

function flora480PostAcceptDiagnostic(err: any, stage: string, runId: string): string {
  // Provider IDs are useful for correlating their run-status logs, but never
  // echo arbitrary response text, URLs, prompts, or credential material.
  const safeRunId = /^[A-Za-z0-9._:-]{1,100}$/.test(runId) ? runId : '[redacted]';
  const rawCode = String(err?.message ?? '').match(/^([A-Z][A-Z0-9_]{2,63})(?=:|$)/)?.[1];
  const code = isExplicitFlora480KeyRejection(err)
    ? 'POST_ACCEPT_CREDENTIAL_REJECTION'
    : rawCode && FLORA480_POST_ACCEPT_ERROR_CODES.has(rawCode) ? rawCode : 'UNCLASSIFIED';
  const status = Number(err?.response?.status);
  const httpStatus = Number.isInteger(status) && status >= 100 && status <= 599
    ? ` httpStatus=${status}` : '';
  return `stage=${stage} run=${safeRunId} code=${code}${httpStatus}`;
}

async function runFlora480Video(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  modelKey: Flora480VideoModelKey,
  imageUrl: string,
  prompt: string,
  ratio: Flora480AspectRatio,
  durationSeconds: number,
  referenceVideoFileId?: string,
  referenceVideoMime?: string,
  referenceAudios: Seedance25Media[] = [],
  referenceImageFileIds: string[] = [],
): Promise<void> {
  const config = FLORA_480_VIDEO_MODELS[modelKey];
  const LABEL = config.label;
  const PRICE = modelKey === 'seedance_2_5_480'
    ? durationSeconds * MODEL_PRICES.flora_seedance_2_5_480_per_second
    : modelKey === 'minimax_h3_480'
      ? MODEL_PRICES.flora_minimax_h3_480
      : modelKey === 'seedance_2_480' ? MODEL_PRICES.flora_seedance_2_480 : MODEL_PRICES.flora_wan_v3_480;
  const skippedKeys = new Set<string>();
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  let refund = true;
  try {
    if (referenceImageFileIds.length && (modelKey !== 'seedance_2_480'
      || referenceImageFileIds.length > FLORA_SEEDANCE2_MAX_IMAGES
      || new Set(referenceImageFileIds).size !== referenceImageFileIds.length)) throw Error('FLORA_INVALID_IMAGE_REFERENCES');
    if (referenceAudios.length && modelKey !== 'seedance_2_480') throw Error('FLORA_AUDIO_REFERENCE_UNSUPPORTED');
    const audios = referenceAudios.length ? await loadSeedanceReferenceAudios(referenceAudios, downloadTelegramFileBuffer) : [];
    const videoOnly = modelKey === 'seedance_2_480' && Boolean(referenceVideoFileId) && !imageUrl && !referenceImageFileIds.length;
    const images = referenceImageFileIds.length
      ? await Promise.all(referenceImageFileIds.map(async fileId => downloadBuffer(
          (await retryTelegramFileRead(() => bot.telegram.getFileLink(fileId))).href
        )))
      : videoOnly ? [] : [await downloadBuffer(imageUrl)];
    const image = images[0];
    const referenceVideo = referenceVideoFileId
      ? await downloadBuffer((await retryTelegramFileRead(
        () => bot.telegram.getFileLink(referenceVideoFileId)
      )).href)
      : undefined;
    for (let keyAttempt = 0; keyAttempt < 5; keyAttempt++) {
      const apiKey = await getNextFloraKey(skippedKeys);
      if (!apiKey) break;
      let skipAccount = false;

      // Catalog/workspace/upload failures are safely retryable before submit.
      // An ambiguous /generate result must never be submitted again.
      for (let preparationAttempt = 0; preparationAttempt < 3; preparationAttempt++) {
        let acceptedRunId: string | undefined;
        let submitting = false;
        let stage = 'catalog';
        try {
          const modelsRes = await floraHttp.get(`${FLORA_BASE}/models`, {
            headers: { Authorization: `Bearer ${apiKey}` },
          });
          let modelContract: ReturnType<typeof resolveFlora480VideoModelContract>;
          try {
            modelContract = resolveFlora480VideoModelContract(
              modelKey, modelsRes.data, durationSeconds, Boolean(referenceVideo), Boolean(image), audios.length,
              referenceImageFileIds.length ? images.length : undefined,
            );
          } catch (catalogError: any) {
            const code = String(catalogError?.message ?? '');
            if (code === 'FLORA_MODEL_UNAVAILABLE' || code === 'FLORA_MODEL_UNSUPPORTED_PARAMETERS') {
              console.warn(`[${userId}] ${LABEL}: skipping account with incompatible live model catalog`);
              skippedKeys.add(apiKey);
              skipAccount = true;
              break;
            }
            throw catalogError;
          }
          if (referenceVideo && !modelContract.videoReferenceParam) {
            throw new Error('FLORA_MODEL_UNSUPPORTED_PARAMETERS');
          }
          const modelId = modelContract.modelId;

          stage = 'workspace';
          const ws = await floraGetWorkspace(apiKey);
          await bot.telegram.editMessageText(
            chatId, statusMsgId, undefined,
            `⏳ ${LABEL}: mengunggah ${videoOnly ? 'video input' : `foto${referenceVideo ? ' dan video referensi' : ''}`}... (1/3)`
          ).catch(() => {});
          stage = 'upload';
          const uploadedImageUrls: string[] = [];
          for (const [index, image] of images.entries()) {
            uploadedImageUrls.push(await floraUploadImage(
              apiKey,
              ws.workspaceId,
              image.buf,
              `${modelKey}-reference-${index + 1}-${Date.now()}.${image.ext}`,
              image.mime
            ));
          }
          const uploadedImageUrl = uploadedImageUrls[0] ?? '';

          const uploadedVideoUrl = referenceVideo
            ? await floraUploadAsset(
              apiKey,
              ws.workspaceId,
              referenceVideo.buf,
              `${modelKey}-video-reference-${Date.now()}.${referenceVideo.ext}`,
              referenceVideoMime ?? referenceVideo.mime ?? 'video/mp4',
            )
            : undefined;
          const uploadedAudioUrls: string[] = [];
          if (audios.length && !modelContract.audioReferenceParam) throw Error('FLORA_MODEL_UNSUPPORTED_PARAMETERS');
          for (const audio of audios) {
            uploadedAudioUrls.push(await floraUploadAsset(
              apiKey, ws.workspaceId, audio.buffer, audio.name ?? 'reference.mp3', audio.mime ?? 'audio/mpeg',
            ));
          }
          const params = buildFlora480VideoParams(
            modelKey,
            uploadedImageUrl,
            ratio,
            durationSeconds,
            uploadedVideoUrl && modelContract.videoReferenceParam
              ? {
                  url: uploadedVideoUrl, parameter: modelContract.videoReferenceParam,
                  imageParameter: modelContract.imageReferenceParam,
                }
              : undefined,
            uploadedAudioUrls.length && modelContract.audioReferenceParam
              ? { urls: uploadedAudioUrls, parameter: modelContract.audioReferenceParam,
                  imageParameter: modelContract.imageReferenceParam }
              : undefined,
            referenceImageFileIds.length && modelContract.imageReferenceParam
              ? { urls: uploadedImageUrls, parameter: modelContract.imageReferenceParam }
              : undefined,
          );
          await bot.telegram.editMessageText(
            chatId, statusMsgId, undefined, `⏳ ${LABEL}: mengirim perintah... (2/3)`
          ).catch(() => {});
          stage = 'submit';
          submitting = true;
          acceptedRunId = await floraGenerate(apiKey, ws, modelId, params, prompt, 'video');
          submitting = false;

          await bot.telegram.editMessageText(
            chatId,
            statusMsgId,
            undefined,
            `⏳ ${LABEL}: video sedang dibuat... (3/3)\n${durationSeconds} detik · ${config.autoUpscale ? `hasil hingga ${config.deliveryResolution}` : '480p'}. Hasil dikirim otomatis.`
          ).catch(() => {});
          stage = 'poll';
          const resultUrl = await floraPollRun(apiKey, acceptedRunId, 20 * 60 * 1000);
          stage = 'upscale';
          const finalVideo = config.autoUpscale
            ? await upscaleGeneratedVideo(resultUrl, userId, chatId, statusMsgId)
            : { url: resultUrl, upscaled: false };
          if (config.mandatoryUpscale && !finalVideo.upscaled) {
            throw new Error('FLORA_REQUIRED_UPSCALE_FAILED');
          }
          stage = 'deliver';
          let delivered = await sendResult(
            chatId,
            finalVideo.url,
            `✨ ${LABEL} (${ratio} · ${durationSeconds} detik · ${finalVideo.upscaled ? config.deliveryResolution : '480p'})\n\n/menu untuk buat lagi`,
            true
          ).catch(() => false);
          if (config.mandatoryUpscale && !delivered) {
            throw new Error('FLORA_REQUIRED_UPSCALE_DELIVERY_FAILED');
          }
          if (!delivered && finalVideo.upscaled && !config.mandatoryUpscale) {
            delivered = await sendResult(
              chatId,
              resultUrl,
              `✨ ${LABEL} (${ratio} · ${durationSeconds} detik · 480p)\n\n/menu untuk buat lagi`,
              true
            ).catch(() => false);
          }
          if (delivered) {
            refund = false;
            markGenSuccess(userId);
            await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
            console.log(`[${userId}] ${LABEL} video delivered`);
          }
          return;
        } catch (err: any) {
          if (acceptedRunId) {
            if (isExplicitFlora480KeyRejection(err)) await markFloraKeyDead(apiKey).catch(() => {});
            const diagnostic = flora480PostAcceptDiagnostic(err, stage, acceptedRunId);
            console.error(`[${userId}] ${LABEL} failed after an accepted run ${diagnostic}; no resubmission will be attempted`);
            const message = generationErrorMessage(err, { stage });
            await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${message}\n\n/menu untuk coba lagi`)
              .catch(() => bot.telegram.sendMessage(chatId, `${message}\n\n/menu untuk coba lagi`));
            return;
          }

          const submitRejected = !submitting
            || [400, 401, 402, 403, 422].includes(Number(err?.response?.status));
          if (!submitting && stage === 'workspace' && isFloraWorkspaceSetupError(err)) {
            // Valid credentials can belong to an account without a project.
            // No upload or paid submit has happened; skip only this request.
            console.warn(`[${userId}] ${LABEL}: skipping account with missing workspace setup`);
            skippedKeys.add(apiKey);
            skipAccount = true;
            break;
          }
          if (submitRejected && isExplicitFlora480KeyRejection(err)) {
            await markFloraKeyDead(apiKey).catch(() => {});
            skippedKeys.add(apiKey);
            skipAccount = true;
            break;
          }

          const errorMessage = String(err?.message ?? '');
          if (errorMessage === 'FLORA_MODEL_UNAVAILABLE' || errorMessage === 'FLORA_MODEL_UNSUPPORTED_PARAMETERS') {
            console.warn(`[${userId}] ${LABEL}: skipping account with incompatible live model catalog`);
            skippedKeys.add(apiKey);
            skipAccount = true;
            break;
          }

          // The POST may have been accepted upstream even if its response was
          // lost or the server returned a generic error. Never retry it.
          if (submitting || stage === 'submit') {
            console.error(`[${userId}] ${LABEL} submit response was ambiguous; refusing to resubmit`);
            await bot.telegram.editMessageText(
              chatId, statusMsgId, undefined,
              `${generationErrorMessage(err, { stage })}\n\n/menu untuk coba lagi`
            ).catch(() => {});
            return;
          }

          const desc = describeError(err);
          if (preparationAttempt < 2 && isFloraRetryablePreSubmitError(desc)) {
            await new Promise(resolve => setTimeout(resolve, (preparationAttempt + 1) * 1_500));
            continue;
          }

          const message = generationErrorMessage(err, { stage });
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${message}\n\n/menu untuk coba lagi`)
            .catch(() => bot.telegram.sendMessage(chatId, `${message}\n\n/menu untuk coba lagi`));
          console.error(`[${userId}] ${LABEL} failed before an accepted run (${stage}); provider details withheld`);
          return;
        }
      }
      if (!skipAccount) break;
    }

    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      referenceVideoFileId && modelKey === 'seedance_2_480'
        ? '❌ Mode video input dengan pengaturan ini belum tersedia. Tidak ada video yang digenerate. Saldo akan dikembalikan; coba dengan foto acuan.\n\n/menu untuk coba lagi'
        : '❌ Layanan model ini sedang tidak tersedia. Saldo akan dikembalikan.\n\n/menu untuk coba lagi'
    ).catch(() => {});
  } catch (error) {
    console.error(`[${userId}] ${LABEL} runner failed; provider details withheld`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    try {
      if (refund) {
        try {
          await addSaldo(dbUserId, PRICE);
          await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
        } catch {
          // Do not blindly retry an increment after an ambiguous DB response:
          // it could double-credit. Retain a reconciliation reference instead
          // of falsely telling the customer their balance was restored.
          const reference = `video-${chatId}-${statusMsgId}`;
          console.error(`[REFUND_UNCONFIRMED] ref=${reference} dbUserId=${dbUserId} model=${modelKey} amount=${PRICE}; verify saldo before retrying credit`);
          await bot.telegram.sendMessage(
            chatId,
            `⚠️ Pengembalian saldo ${formatRupiah(PRICE)} belum dapat dikonfirmasi karena gangguan saldo. Hubungi admin dengan kode ${reference} agar diperiksa.`
          ).catch(() => {});
        }
      }
    } finally {
      releaseGenerating(dbUserId);
    }
  }
}

// ─── Background: native video routes (independent of existing suppliers) ────
async function runChinaVideo(
  chatId: number, userId: number, dbUserId: number, statusMsgId: number,
  modelKey: ChinaVideoModelKey, imageUrl: string, prompt: string, ratio: ChinaVideoRatio,
): Promise<void> {
  const config = CHINA_VIDEO_MODELS[modelKey];
  const publicOrigin = publicBaseUrl();
  if (!/^https:\/\//.test(publicOrigin) || !await chinaKeyPool.hasAvailable().catch(() => false)) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
      'Layanan model ini belum tersedia. Saldo tidak dipotong.\n\n/menu untuk kembali.').catch(() => {});
    return;
  }
  const charge = await beginCharge(dbUserId, config.price);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, config.price)).catch(() => {});
    return;
  }
  let refund = true;
  let referenceUrl: string | undefined;
  let lease: ChinaKeyLease | null = null;
  let deadReason: string | undefined;
  try {
    // Never hand a Telegram file URL to the supplier: it contains the bot token.
    // Serve a cropped JPEG from our existing random-token media endpoint instead.
    const source = await downloadBuffer(imageUrl);
    const edge = config.referenceEdge;
    const wide = Math.round(edge * 16 / 9 / 2) * 2;
    const frame = await sharp(source.buf)
      .rotate().resize(ratio === '9:16' ? edge : wide, ratio === '9:16' ? wide : edge, { fit: 'cover' })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 92 }).toBuffer();
    referenceUrl = await publishMedia(frame, false);
    let client: ChinaVideoClient | undefined;
    let taskId: string | undefined;
    const skippedIds: number[] = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      lease = await chinaKeyPool.acquire(skippedIds);
      if (!lease) break;
      skippedIds.push(lease.id);
      client = new ChinaVideoClient(lease.apiKey);
      let stage: 'catalog' | 'submit' = 'catalog';
      try {
        await client.ensureModel(modelKey);
        await chinaKeyPool.consume(lease);
        stage = 'submit';
        taskId = await client.submit(chinaVideoRequest(modelKey, referenceUrl, prompt, ratio));
        break;
      } catch (error) {
        const rejected = isChinaKeyRejection(error);
        const incompatible = stage === 'catalog' && error instanceof Error
          && error.message === 'CHINA_VIDEO_MODEL_UNAVAILABLE';
        if (!(rejected && error.safeToRotate) && !incompatible) throw error;
        await chinaKeyPool.release(lease, rejected ? 'rejected' : undefined);
        lease = null;
      }
    }
    if (!client || !taskId) throw new Error('CHINA_VIDEO_POOL_UNAVAILABLE');
    console.log(`[${userId}] native video accepted model=${modelKey} task=${taskId}`);
    let lastProgress = -1;
    await client.poll(taskId, async progress => {
      if (progress === lastProgress) return;
      lastProgress = progress;
      await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
        `Memproses ${config.label} • ${config.duration} detik • ${config.resolution}: ${progress}%.\nHasil dikirim otomatis.`
      ).catch(() => {});
    });
    const output = await client.download(taskId);
    const facts = await inspectChinaVideo(modelKey, ratio, output);
    const resultUrl = await publishMedia(output, true);
    const delivered = await sendResult(chatId, resultUrl,
      `${config.label} (${ratio} · ${config.duration} detik · ${config.resolution})\n` +
      `Resolusi: ${facts.width}×${facts.height}\n\n/menu untuk buat lagi`, true);
    if (!delivered) throw new Error('CHINA_VIDEO_DELIVERY_FAILED');
    refund = false;
    markGenSuccess(userId);
    await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
  } catch (error) {
    if (isChinaKeyRejection(error)) deadReason = 'rejected';
    // Raw upstream errors can contain account details; keep customer copy neutral.
    console.error(`[${userId}] native video failed model=${modelKey}; details withheld`);
    await notifyGenerationFailure(chatId, statusMsgId, error);
  } finally {
    try {
      if (refund) {
        try {
          await addSaldo(dbUserId, config.price);
          await bot.telegram.sendMessage(chatId, `Saldo ${formatRupiah(config.price)} dikembalikan (video tidak berhasil).`).catch(() => {});
        } catch {
          const reference = `video-${chatId}-${statusMsgId}`;
          console.error(`[REFUND_UNCONFIRMED] ref=${reference} dbUserId=${dbUserId} model=${modelKey} amount=${config.price}`);
          await bot.telegram.sendMessage(chatId,
            `Pengembalian saldo ${formatRupiah(config.price)} belum dapat dikonfirmasi. Hubungi admin dengan kode ${reference}.`
          ).catch(() => {});
        }
      }
    } finally {
      releaseGenerating(dbUserId);
      if (lease) await chinaKeyPool.release(lease, deadReason).catch(() => {
        console.error(`[CHINA_POOL_RELEASE_UNCONFIRMED] id=${lease?.id}; lease will expire automatically`);
      });
      if (referenceUrl) {
        const token = new URL(referenceUrl).pathname.split('/').at(-1)!;
        const entry = mediaStore.get(token);
        mediaStore.delete(token);
        if (entry) await fsp.unlink(entry.filePath).catch(() => {});
      }
    }
  }
}

// ─── Background: Flora image generation ─────────────────────────────────────

async function runFloraImage(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  modelId: string,
  label: string,
  prompt: string
) {
  const PRICE = MODEL_PRICES.flora_image;
  console.log(`[${userId}] ${label} Flora image started — model ${modelId}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }
  let refund = true;
  const skippedKeys = new Set<string>();

  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const apiKey = await getNextFloraKey(skippedKeys);
      if (!apiKey) {
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined,
          '❌ Layanan AI Image sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali'
        ).catch(() => {});
        return;
      }

      let acceptedRunId: string | undefined;
      try {
        const ws = await floraGetWorkspace(apiKey);
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${label}: mengirim prompt... (1/2)`
        ).catch(() => {});

        acceptedRunId = await floraGenerate(apiKey, ws, modelId, {}, prompt, 'image');

        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${label}: gambar sedang dibuat... (2/2)\nJangan tutup chat ini, hasil dikirim otomatis.`
        ).catch(() => {});

        const resultUrl = await floraPollRun(apiKey, acceptedRunId);
        const delivered = await sendImageResult(
          chatId,
          resultUrl,
          `🎨 ${label} selesai!\n\n/menu untuk buat lagi`
        );
        if (delivered) {
          refund = false;
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
          console.log(`[${userId}] ${label} Flora image done — run ${acceptedRunId}`);
        }
        return;
      } catch (err: any) {
        const desc = describeError(err);
        console.error(`[${userId}] ${label} Flora image attempt ${attempt + 1} failed (key …${apiKey.slice(-8)}): ${desc}`);

        // Setelah run ID diterima, Flora mungkin sudah menagih provider. Jangan
        // pernah submit ulang ke key lain; cukup refund saldo pengguna.
        if (acceptedRunId) {
          if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
          const friendly = generationErrorMessage(err);
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
            .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
          return;
        }

        if (isFloraKeyExhaustedError(desc)) {
          await markFloraKeyDead(apiKey).catch(() => {});
          skippedKeys.add(apiKey);
          continue;
        }

        const friendly = generationErrorMessage(err);
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
          .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
        return;
      }
    }
  } catch (err: any) {
    console.error(`[${userId}] ${label} Flora image outer error: ${describeError(err)}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function downloadTelegramFileBuffer(fileId: string): Promise<Buffer> {
  const fileLink = await bot.telegram.getFileLink(fileId);
  const res = await telegramHttp.get(fileLink.href, { responseType: 'arraybuffer' });
  return Buffer.from(res.data);
}

// ─── Background: AI lipsync ──────────────────────────────────────────────────

async function runFloraLipsync(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  modelId: string,
  label: string,
  mediaType: 'image' | 'video',
  mediaFileId: string,
  audioFileId: string,
  audioMime: string
) {
  const PRICE = MODEL_PRICES.lipsync;
  console.log(`[${userId}] ${label} lipsync started — model ${modelId}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  let refund = true;
  const skippedKeys = new Set<string>();
  try {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: mengunduh media... (1/3)`).catch(() => {});
    const [mediaBuffer, audioBuffer] = await Promise.all([
      downloadTelegramFileBuffer(mediaFileId),
      downloadTelegramFileBuffer(audioFileId),
    ]);

    for (let attempt = 0; attempt < 5; attempt++) {
      const apiKey = await getNextFloraKey(skippedKeys);
      if (!apiKey) {
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          '❌ Layanan AI Lipsync sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali'
        ).catch(() => {});
        return;
      }

      let acceptedRunId: string | undefined;
      try {
        const ws = await floraGetWorkspace(apiKey);
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: mengunggah media... (2/3)`).catch(() => {});
        const [mediaUrl, audioUrl] = await Promise.all([
          floraUploadAsset(
            apiKey,
            ws.workspaceId,
            mediaBuffer,
            mediaType === 'image' ? 'lipsync-image.jpg' : 'lipsync-video.mp4',
            mediaType === 'image' ? 'image/jpeg' : 'video/mp4'
          ),
          floraUploadAsset(apiKey, ws.workspaceId, audioBuffer, 'lipsync-audio', audioMime),
        ]);

        const params = mediaType === 'image'
          ? { image_url: mediaUrl, audio_url: audioUrl }
          : { video_url: mediaUrl, audio_url: audioUrl };
        acceptedRunId = await floraGenerate(
          apiKey,
          ws,
          modelId,
          params,
          'Synchronize the mouth and facial motion with the provided audio.',
          'video'
        );

        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          `⏳ ${label}: video lipsync sedang dibuat... (3/3)\nJangan tutup chat ini, hasil dikirim otomatis.`
        ).catch(() => {});

        const resultUrl = await floraPollRun(apiKey, acceptedRunId, 20 * 60 * 1000);
        const delivered = await sendResult(chatId, resultUrl, `🎙️ ${label} selesai!\n\n/menu untuk buat lagi`, true);
        if (delivered) {
          refund = false;
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
          console.log(`[${userId}] ${label} lipsync done — run ${acceptedRunId}`);
        }
        return;
      } catch (err: any) {
        const desc = describeError(err);
        console.error(`[${userId}] ${label} lipsync attempt ${attempt + 1} failed (key …${apiKey.slice(-8)}): ${desc}`);

        // A accepted run may already be paid. Never submit the same user media
        // again to another key; refund instead.
        if (acceptedRunId) {
          if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
          const friendly = generationErrorMessage(err);
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
            .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
          return;
        }

        if (isFloraKeyExhaustedError(desc)) {
          await markFloraKeyDead(apiKey).catch(() => {});
          skippedKeys.add(apiKey);
          continue;
        }

        const friendly = generationErrorMessage(err);
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
          .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
        return;
      }
    }
  } catch (err: any) {
    console.error(`[${userId}] ${label} lipsync outer error: ${describeError(err)}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (generate tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

async function sendTranscriptionResult(chatId: number, label: string, transcription: string): Promise<void> {
  const prefix = `📝 ${label} selesai!\n\n`;
  const footer = '\n\n/menu untuk proses lagi';
  const maxTextLength = 3800;
  const chunks: string[] = [];
  for (let start = 0; start < transcription.length; start += maxTextLength) {
    chunks.push(transcription.slice(start, start + maxTextLength));
  }
  for (let index = 0; index < chunks.length; index++) {
    const header = index === 0 ? prefix : '';
    const suffix = index === chunks.length - 1 ? footer : '';
    await bot.telegram.sendMessage(chatId, `${header}${chunks[index]}${suffix}`);
  }
}

// ─── Background: AI audio generation and transcription ───────────────────────

async function runFloraAudio(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  modelId: string,
  label: string,
  mode: 'generate' | 'transcribe',
  prompt: string,
  audioFileId?: string,
  audioMime?: string,
  voiceId?: string
) {
  const PRICE = MODEL_PRICES.audio;
  console.log(`[${userId}] ${label} audio ${mode} started — model ${modelId}`);

  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  let refund = true;
  const skippedKeys = new Set<string>();
  try {
    let inputAudio: Buffer | undefined;
    if (mode === 'transcribe') {
      if (!audioFileId) throw new Error('AUDIO_TRANSCRIPTION_FILE_MISSING');
      await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: mengunduh audio... (1/3)`).catch(() => {});
      inputAudio = await downloadTelegramFileBuffer(audioFileId);
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const apiKey = await getNextFloraKey(skippedKeys);
      if (!apiKey) {
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          '❌ Layanan AI Audio sedang tidak tersedia. Hubungi admin.\n\n/menu untuk kembali'
        ).catch(() => {});
        return;
      }

      let acceptedRunId: string | undefined;
      try {
        const ws = await floraGetWorkspace(apiKey);
        let params: Record<string, string> = voiceId ? { voice: voiceId } : {};
        let generationPrompt = prompt;
        if (mode === 'transcribe') {
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: mengunggah audio... (2/3)`).catch(() => {});
          const audioUrl = await floraUploadAsset(
            apiKey,
            ws.workspaceId,
            inputAudio!,
            'transcription-input',
            audioMime ?? 'audio/mpeg'
          );
          params = { audio_url: audioUrl };
          generationPrompt = 'Transcribe the provided audio accurately.';
        } else {
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `⏳ ${label}: mengirim prompt... (1/2)`).catch(() => {});
        }

        acceptedRunId = await floraGenerate(apiKey, ws, modelId, params, generationPrompt, 'audio');
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          mode === 'transcribe'
            ? `⏳ ${label}: mentranskripsikan audio... (3/3)\nJangan tutup chat ini, hasil dikirim otomatis.`
            : `⏳ ${label}: audio sedang dibuat... (2/2)\nJangan tutup chat ini, hasil dikirim otomatis.`
        ).catch(() => {});

        const result = await floraPollRunResult(apiKey, acceptedRunId, 20 * 60 * 1000);
        if (mode === 'transcribe') {
          if (!result.text) throw new Error('AUDIO_TRANSCRIPTION_NO_TEXT');
          await sendTranscriptionResult(chatId, label, result.text);
        } else {
          if (!result.url) throw new Error('AUDIO_GENERATION_NO_URL');
          await bot.telegram.sendAudio(chatId, result.url, {
            caption: `🎧 ${label} selesai!\n\n/menu untuk buat lagi`,
          });
        }

        refund = false;
        markGenSuccess(userId);
        await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
        console.log(`[${userId}] ${label} audio ${mode} done — run ${acceptedRunId}`);
        return;
      } catch (err: any) {
        const desc = describeError(err);
        console.error(`[${userId}] ${label} audio ${mode} attempt ${attempt + 1} failed (key …${apiKey.slice(-8)}): ${desc}`);

        // Never re-submit a job once it is accepted upstream; refund instead.
        if (acceptedRunId) {
          if (isFloraKeyExhaustedError(desc)) await markFloraKeyDead(apiKey).catch(() => {});
          const friendly = generationErrorMessage(err);
          await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
            .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
          return;
        }

        if (isFloraKeyExhaustedError(desc)) {
          await markFloraKeyDead(apiKey).catch(() => {});
          skippedKeys.add(apiKey);
          continue;
        }

        const friendly = generationErrorMessage(err);
        await bot.telegram.editMessageText(chatId, statusMsgId, undefined, `${friendly}\n\n/menu untuk coba lagi`)
          .catch(() => bot.telegram.sendMessage(chatId, `${friendly}\n\n/menu untuk coba lagi`));
        return;
      }
    }
  } catch (err: any) {
    console.error(`[${userId}] ${label} audio ${mode} outer error: ${describeError(err)}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (proses tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: ByteDance Video Upscaler 1K (Renderful AI) ──────────────────

async function runByteDanceUpscale(
  chatId: number,
  userId: number,
  dbUserId: number,
  statusMsgId: number,
  videoFileId: string
) {
  const PRICE = MODEL_PRICES.bytedance_upscale;
  const charge = await beginCharge(dbUserId, PRICE, 3);
  if (!charge.ok) {
    await bot.telegram.editMessageText(chatId, statusMsgId, undefined, chargeFailMsg(charge.reason, PRICE)).catch(() => {});
    return;
  }

  let refund = true;
  const skippedKeys = new Set<string>();

  try {
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      '⏳ *ByteDance Upscaler 1K* — mengunduh video...',
      { parse_mode: 'Markdown' }
    ).catch(() => {});
    const fileLink = await bot.telegram.getFileLink(videoFileId);
    const dlRes = await telegramHttp.get(fileLink.href, { responseType: 'arraybuffer', timeout: 120_000 });
    const videoBuf = Buffer.from(dlRes.data);
    await bot.telegram.editMessageText(
      chatId,
      statusMsgId,
      undefined,
      '⏳ *ByteDance Upscaler 1K* — menyiapkan video...',
      { parse_mode: 'Markdown' }
    ).catch(() => {});
    // The current official OpenAPI has no upload endpoint. Host the Telegram
    // bytes behind our temporary public link instead of leaking the bot-token URL.
    const videoUrl = await publishMedia(videoBuf, true);

    for (let attempt = 0; attempt < 5; attempt++) {
      const apiKey = await getNextRenderfulPoolKey(skippedKeys);
      if (!apiKey) {
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          '❌ ByteDance Upscaler sedang tidak tersedia. Coba lagi nanti.\n\n/menu untuk kembali'
        ).catch(() => {});
        return;
      }

      let submitted = false;
      try {
        await bot.telegram.editMessageText(
          chatId,
          statusMsgId,
          undefined,
          '⏳ *ByteDance Upscaler 1K* — meningkatkan resolusi video...\nHarap tunggu.',
          { parse_mode: 'Markdown' }
        ).catch(() => {});
        const createRes = await bytedanceUpscalerHttp.post(
          `${RENDERFUL_BASE}/generations`,
          {
            type: 'video-to-video',
            model: 'bytedance-video-upscaler',
            video_url: videoUrl,
            // Public product name remains "1K"; Renderful's supported API value
            // for that tier is 1080p.
            resolution: '1080p',
          },
          { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 120_000 }
        );
        const taskId = createRes.data?.id;
        if (!taskId) throw new Error('Renderful tidak mengembalikan task id');
        submitted = true;

        const resultUrl = await pollForResult(taskId, userId, apiKey, createRes.data?.poll_url, 120);
        const delivered = await sendResult(
          chatId,
          resultUrl,
          '⬆️ *ByteDance Upscaler 1K* selesai!\n\n/menu untuk buat lagi',
          true
        );
        if (delivered) {
          refund = false;
          markGenSuccess(userId);
          await bot.telegram.deleteMessage(chatId, statusMsgId).catch(() => {});
        }
        return;
      } catch (err: any) {
        const desc = describeError(err);
        console.error(`[${userId}] ByteDance Upscaler attempt ${attempt + 1} failed (key …${apiKey.slice(-8)}): ${desc}`);

        // Hanya pindah key sebelum provider menerima job. Setelah task id diterima,
        // jangan submit ulang karena job pertama mungkin tetap berbayar/berjalan.
        if (!submitted && isKeyExhaustedError(desc)) {
          await markRenderfulPoolKeyDead(apiKey);
          skippedKeys.add(apiKey);
          continue;
        }

        await notifyGenerationFailure(chatId, statusMsgId, err, submitted ? 'finishing' : undefined);
        return;
      }
    }
  } catch (err: any) {
    console.error(`[${userId}] ByteDance Upscaler outer error: ${describeError(err)}`);
    await notifyGenerationFailure(chatId, statusMsgId, err);
  } finally {
    if (refund) {
      await addSaldo(dbUserId, PRICE).catch(() => {});
      await bot.telegram.sendMessage(chatId, `↩️ Saldo ${formatRupiah(PRICE)} dikembalikan (proses tidak berhasil).`).catch(() => {});
    }
    releaseGenerating(dbUserId);
  }
}

// ─── Background: Image generation ────────────────────────────────────────────

async function downloadBuffer(url: string): Promise<{ buf: Buffer; mime: string; ext: string }> {
  const res = await telegramHttp.get(url, { responseType: 'arraybuffer', timeout: 60_000 });
  const buf = Buffer.from(res.data);
  const { mime, ext } = detectMime(buf);
  return { buf, mime, ext };
}

async function refundBridgeJob(job: BridgeJob, reason: string): Promise<void> {
  const refunded = await freebeatBridge.refund(job.id);
  if (!refunded) return;
  await bot.telegram.editMessageText(
    refunded.chatId,
    refunded.statusMessageId,
    undefined,
    `❌ Seedance 2.5 tidak berhasil diproses.\nSaldo ${formatRupiah(refunded.price)} sudah dikembalikan.`
  ).catch(() => {});
  await bot.telegram.sendMessage(
    refunded.chatId,
    `↩️ Saldo ${formatRupiah(refunded.price)} dikembalikan (${reason}).`
  ).catch(() => {});
}

async function refundExpiredBridgeJobs(): Promise<void> {
  const expired = await freebeatBridge.refundExpired();
  for (const job of expired) {
    await bot.telegram.editMessageText(
      job.chatId,
      job.statusMessageId,
      undefined,
      `❌ Order Seedance 2.5 tidak selesai tepat waktu.\nSaldo ${formatRupiah(job.price)} sudah dikembalikan.`
    ).catch(() => {});
    await bot.telegram.sendMessage(
      job.chatId,
      `↩️ Saldo ${formatRupiah(job.price)} dikembalikan karena Bridge tidak aktif.`
    ).catch(() => {});
  }
}

// ─── Launch ───────────────────────────────────────────────────────────────────

const app = express();
const PORT = process.env.PORT || 3000;
registerNewtakeMcpRoutes(app, newtakeMcpOAuth, publicBaseUrl);
// Random 256-bit token, bounded index, encrypted DB-backed image; survives process restarts.
app.get('/ref/sd25/:token/:image', async (req, res) => {
  if (!/^[0-9]\.jpg$/.test(req.params.image)) { res.status(404).end(); return; }
  try {
    const image = await octopusxStore.reference(req.params.token, Number(req.params.image.split('.')[0]));
    if (!image) { res.status(404).end(); return; }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(image);
  } catch { res.status(404).end(); }
});
app.use(express.json({ limit: '32kb' }));
registerNewtakePoolImportRoute(app, newtakeAccountPool, db);

app.get('/', (_req, res) => res.send('OK'));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

async function getBridgeAgent(req: any): Promise<BridgeAgent | null> {
  const agentId = String(req.get('x-bridge-agent') || '');
  const authorization = String(req.get('authorization') || '');
  const secret = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length).trim() : '';
  if (!agentId || !secret) return null;
  return freebeatBridge.authenticate(agentId, secret);
}

function isSafeRemoteUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2_000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

app.post('/bridge/enroll', async (req, res) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const enrollment = await freebeatBridge.enroll(code, name);
    if (!enrollment) return res.status(401).json({ error: 'Kode setup tidak valid atau sudah kedaluwarsa.' });
    return res.status(201).json(enrollment);
  } catch (error: any) {
    console.error('Bridge enrollment error:', error?.message ?? error);
    return res.status(500).json({ error: 'Gagal menghubungkan Bridge.' });
  }
});

app.post('/bridge/jobs/claim', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  try {
    const job = await freebeatBridge.claim(agent);
    if (!job) return res.json({ job: null });
    return res.json({
      job: {
        id: job.id,
        model: 'seedance-2.5',
        prompt: job.prompt,
        imagePath: `/bridge/jobs/${job.id}/image`,
      },
    });
  } catch (error: any) {
    console.error('Bridge claim error:', error?.message ?? error);
    return res.status(500).json({ error: 'Gagal mengambil antrean.' });
  }
});

app.post('/bridge/jobs/:id/heartbeat', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  const active = await freebeatBridge.renewLease(agent, req.params.id);
  return res.status(active ? 200 : 409).json({ active });
});

app.get('/bridge/jobs/:id/image', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  try {
    const fileId = await freebeatBridge.getImageFileId(agent, req.params.id);
    if (!fileId) return res.status(404).json({ error: 'Foto order tidak ditemukan.' });
    const fileLink = await bot.telegram.getFileLink(fileId);
    const image = await telegramHttp.get(fileLink.href, { responseType: 'arraybuffer', timeout: 120_000 });
    res.setHeader('Content-Type', String(image.headers['content-type'] || 'application/octet-stream'));
    res.setHeader('Cache-Control', 'no-store');
    return res.send(Buffer.from(image.data));
  } catch (error: any) {
    console.error('Bridge image error:', error?.message ?? error);
    return res.status(502).json({ error: 'Gagal mengambil foto Telegram.' });
  }
});

app.post('/bridge/jobs/:id/accepted', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  const providerRef = typeof req.body?.providerRef === 'string' ? req.body.providerRef : null;
  const accepted = await freebeatBridge.markAccepted(agent, req.params.id, providerRef);
  return res.status(accepted ? 200 : 409).json({ accepted });
});

app.post('/bridge/jobs/:id/complete', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  if (!isSafeRemoteUrl(req.body?.videoUrl)) return res.status(400).json({ error: 'URL video tidak valid.' });
  try {
    const job = await freebeatBridge.complete(agent, req.params.id, req.body.videoUrl);
    if (!job) return res.status(409).json({ error: 'Order tidak dapat diselesaikan.' });
    const delivered = await sendResult(
      job.chatId,
      job.outputUrl!,
      '🎬 Seedance 2.5 I2V\n\n/menu untuk buat lagi',
      true
    );
    if (!delivered) {
      const failed = await freebeatBridge.failCompletedDelivery(job.id, 'Pengiriman hasil Telegram gagal');
      if (failed) await refundBridgeJob(failed, 'hasil video tidak bisa dikirim');
      return res.status(502).json({ error: 'Video selesai tetapi gagal dikirim ke Telegram.' });
    }
    await incrementKlingUsage(job.dbUserId).catch(() => {});
    markGenSuccess(job.telegramUserId);
    await freebeatBridge.markDelivered(job.id);
    await bot.telegram.deleteMessage(job.chatId, job.statusMessageId).catch(() => {});
    return res.json({ completed: true });
  } catch (error: any) {
    console.error('Bridge completion error:', error?.message ?? error);
    return res.status(500).json({ error: 'Gagal menyelesaikan order.' });
  }
});

app.post('/bridge/jobs/:id/fail', async (req, res) => {
  const agent = await getBridgeAgent(req);
  if (!agent) return res.status(401).json({ error: 'Bridge tidak terdaftar.' });
  const message = typeof req.body?.message === 'string' ? req.body.message : 'Bridge gagal memproses order';
  try {
    const job = await freebeatBridge.fail(agent, req.params.id, message);
    if (!job) return res.status(409).json({ error: 'Order tidak dapat diubah.' });
    await refundBridgeJob(job, 'generate tidak berhasil');
    return res.json({ refunded: true });
  } catch (error: any) {
    console.error('Bridge failure error:', error?.message ?? error);
    return res.status(500).json({ error: 'Gagal memproses refund Bridge.' });
  }
});

// Serve self-hosted result files. The token is an unguessable random id mapped to
// a file we wrote ourselves — it is never used to build a path, so there's no way
// to traverse the filesystem with it.
app.get('/dl/:token', (req, res) => {
  // Preserve old token-only links while allowing extension-aware upstream fetchers.
  // Never derive a filesystem path from a request parameter.
  const [token, requestedExtension, ...extra] = req.params.token.split('.');
  const entry = extra.length ? undefined : mediaStore.get(token);
  if (!entry || entry.expiresAt < Date.now()
    || (requestedExtension !== undefined && entry.filename !== `output.${requestedExtension}`)) {
    res.status(404).send('Link sudah tidak berlaku.');
    return;
  }
  res.setHeader('Content-Type', entry.contentType);
  res.setHeader('Content-Disposition', `inline; filename="${entry.filename}"`);
  const stream = createReadStream(entry.filePath);
  stream.on('error', () => { if (!res.headersSent) res.status(404).end(); });
  stream.pipe(res);
});

app.listen(PORT, () => {
  console.log(`✅ Health check server berjalan di port ${PORT}`);
});

// Ensure the Picsart schema exists BEFORE handlers go live, so an early
// /addpicsartkey can't hit a missing table on cold start.
(async () => {
  try {
    await picsart.ensurePicsartSchema();
    await picsartTokenStore.ensureSchema();
    console.log('✅ Picsart schema siap');
    await ensureBalanceSchema();
    console.log('✅ Saldo schema siap');
    if (await applyEdanbotPoolReplacement()) {
      console.log('✅ Sesi Edanbot aktif di pool sudah diganti');
    }
    await ensureOneOverPool();
    await alrizKeyPool.ensureSchema();
    console.log('✅ Pool Seedance 2.5 siap');
    await freebeatBridge.ensureSchema();
    console.log('✅ Antrean Freebeat Bridge siap');
    // Keep the refresh token alive forever on a dedicated account (seed once).
    picsart.startPicsartKeepalive();
    console.log('✅ Picsart keepalive aktif (refresh tiap 3 hari)');
  } catch (e: any) {
    console.error('❌ Picsart schema gagal:', e?.message ?? e);
  }
  try {
    await vivareelKeyPool.ensureSchema();
    if (process.env.VIVAREEL_API_KEY) await vivareelKeyPool.addKeys([process.env.VIVAREEL_API_KEY]);
    console.log('Wan key pool ready');
  } catch {
    console.error('Wan key pool initialization failed; credential details withheld');
  }
  try {
    await chinaKeyPool.ensureSchema();
    if (process.env.CHINAAPI_API_KEY) await chinaKeyPool.addKeys([process.env.CHINAAPI_API_KEY]);
  } catch {
    console.error('ChinaAPI pool initialization failed; credential details withheld');
  }
  try {
    await deapiKeyPool.ensureSchema();
    await microdramaStore.ensureSchema();
    console.log('Microdrama admin storage ready');
  } catch {
    console.error('Microdrama storage initialization failed; feature disabled, details withheld');
  }
  try {
    await veniceKeyPool.ensureSchema();
    if (process.env.VENICE_API_KEY) await veniceKeyPool.addKeys([process.env.VENICE_API_KEY]);
    console.log('Venice key pool ready');
  } catch {
    console.error('Venice pool initialization failed; credential details withheld');
  }
  try {
    await newtakeAccountPool.ensureSchema();
    if (newtakeVideoStore && newtakeVideoWorker) {
      await newtakeVideoStore.ensureSchema();
      const verified = await newtakeVideoStore.verifyEncryption();
      const active = await newtakeVideoStore.active();
      for (const job of active) {
        newtakeLocalJobs.add(job.id);
        generating.set(job.user_id, (generating.get(job.user_id) ?? 0) + 1);
      }
      newtakeVideoReady = verified > 0;
      // Recovery is independent of the menu gate: disabling new orders never abandons paid jobs.
      void newtakeVideoWorker.tick().catch(() => console.error('[newtake] recovery pending'));
      setInterval(() => { void newtakeVideoWorker.tick().catch(() => console.error('[newtake] recovery pending')); }, 15000);
      console.log(`Newtake two-slot worker ready; ${verified} enabled account(s) decrypted; ${active.length} order(s) recovered`);
    }
  } catch {
    console.error('Newtake pool initialization failed; credential details withheld');
  }
  try {
    await octopusxStore.ensureSchema();
    await ensureOctopusxImportSchema(db);
    const importedOctopusxKeys = await consumeOctopusxImports(db, octopusxStore.crypto, DATABASE_URL);
    if (importedOctopusxKeys) console.log(`OctopusX imported ${importedOctopusxKeys} pending database key(s); credentials withheld`);
    try { await octopusxStore.keys.sync(); }
    catch {
      console.warn('Optional OctopusX environment import failed; existing DB keys remain available; details withheld');
    }
    await octopusxStore.verifyConfiguration();
    const active = await octopusxStore.active();
    for (const job of active) {
      octopusxLocalJobs.add(job.id);
      generating.set(job.user_id, (generating.get(job.user_id) ?? 0) + 1);
    }
    octopusxReady = true;
    // Independent of public menu readiness: accepted jobs must keep their original key.
    void octopusxWorker.tick().catch(() => console.error('[octopusx] recovery pending'));
    setInterval(() => { void octopusxWorker.tick().catch(() => console.error('[octopusx] recovery pending')); }, 15000);
    console.log(`OctopusX worker ready; ${active.length} order(s) recovered`);
  } catch {
    console.error('OctopusX unavailable: check API key, existing SESSION_SECRET and schema; details withheld');
  }
  try {
    await smlP4Orders.ensureSchema();
    const recoverSmlP4 = () => smlP4Orders.recover(async order => {
      await bot.telegram.sendMessage(Number(order.chat_id),
        `Saldo ${formatRupiah(order.price)} untuk ${SML_P4.label} dikembalikan karena proses terputus. ` +
        'Permintaan tidak dijalankan ulang. /menu untuk mulai lagi.').catch(() => {});
    });
    setInterval(() => { void recoverSmlP4().catch(() => console.error('[sml-p4] refund recovery pending')); }, 30000);
    await recoverSmlP4();
    await smlKeyPool.ensureSchema();
    await smlKeyPool.verifyEncryption();
    smlP4Ready = true;
    console.log('SD P4 order journal ready');
  } catch {
    console.error('SD P4 unavailable; check configuration and database, details withheld');
  }
  try {
    await oneOverWan3KeyPool.ensureSchema();
    await oneOverWan3KeyPool.verifyEncryption();
    oneOverWan3Ready = true;
    console.log('OneOver Wan 3.0 database key pool ready');
  } catch {
    console.error('OneOver Wan 3.0 unavailable; key pool not ready, details withheld');
  }
  try {
    await oneOverSeedance25Orders.ensureSchema();
    oneOverSeedance25OrdersReady = true;
    console.log('OneOver Seedance 2.5 order tracking ready');
  } catch {
    console.error('OneOver Seedance 2.5 unavailable; order tracking not ready, details withheld');
  }
  try {
    await apiFinderKeyPool.ensureSchema();
    try { await apiFinderKeyPool.sync(); }
    catch { console.warn('[api-finder] optional environment import failed; stored pool entries remain available'); }
    await apiFinderKeyPool.verifyEncryption();
    apiFinderPoolReady = true;
    console.log('API Finder encrypted key pool ready');
  } catch {
    console.error('API Finder key pool unavailable; new orders disabled, details withheld');
  }
  try {
    await klinggiareKeys.ensureSchema();
    await klinggiareStore.ensureSchema();
    klinggiareReady = true;
    const tick = () => void klinggiareWorker.tick().catch(() => console.error('[kgg] recovery pending'));
    tick();
    setInterval(tick, 15_000);
    console.log('Kling order queue ready');
  } catch {
    console.error('Kling order queue unavailable, details withheld');
  }
  try {
    await seaviKeyPool.ensureSchema();
    await seaviKeyPool.verifyEncryption();
    console.log('SeaVi encrypted credential pool ready');
  } catch {
    console.error('SeaVi credential pool not ready, details withheld');
  }
  try {
    await mageP2Orders.ensureSchema();
    await mageKeyPool.ensureSchema();
    try { await mageKeyPool.sync(); }
    catch { console.warn('[mage] optional environment import failed; existing DB keys remain available; details withheld'); }
    await mageKeyPool.verifyEncryption();
    const recoverMageP2 = () => mageP2Orders.recover(async order => {
      await bot.telegram.sendMessage(Number(order.chat_id),
        `Saldo ${formatRupiah(order.price)} untuk Seedance 2.5 P2 dikembalikan karena proses terputus. ` +
        'Permintaan tidak dijalankan ulang. /menu untuk mulai lagi.').catch(() => {});
    });
    await recoverMageP2();
    setInterval(() => { void recoverMageP2().catch(() => console.error('[mage-p2] refund recovery pending')); }, 30000);
    // An empty pool is valid: the first admin import enables P2 without restart.
    mageP2Ready = true;
    console.log('Mage P2 DB key pool and order journal ready');
  } catch {
    console.error('Mage P2 unavailable; new orders disabled, details withheld');
  }
  try {
    await mageKeyPool.ensureSchema();
    await mageKeyPool.verifyEncryption();
    await mageImageOrders.ensureSchema();
    const recoverMageImages = () => mageImageOrders.recover(async order => {
      await bot.telegram.sendMessage(Number(order.chat_id),
        `Saldo ${formatRupiah(order.price)} untuk ${order.model === 'banana3_8k' ? 'Nano Banana 3 8K' : 'Seedream 5.5 4K'} dikembalikan karena proses terputus. ` +
        'Permintaan tidak dijalankan ulang. /menu untuk mulai lagi.').catch(() => {});
    });
    await recoverMageImages();
    setInterval(() => { void recoverMageImages().catch(() => console.error('[mage-image] refund recovery pending')); }, 30000);
    mageImageReady = true;
    console.log('Mage Image order journal ready');
  } catch {
    console.error('Mage Image unavailable; new orders disabled, details withheld');
  }
  try {
    await mageKeyPool.ensureSchema();
    await mageKeyPool.verifyEncryption();
    await magePixverse7Orders.ensureSchema();
    const recoverMagePixverse7 = () => magePixverse7Orders.recover(async order => {
      await bot.telegram.sendMessage(Number(order.chat_id),
        `Saldo ${formatRupiah(order.price)} untuk PixVerse 7 dikembalikan karena proses terputus. ` +
        'Permintaan tidak dijalankan ulang. /menu untuk mulai lagi.').catch(() => {});
    });
    await recoverMagePixverse7();
    setInterval(() => { void recoverMagePixverse7().catch(() => console.error('[mage-pixverse7] refund recovery pending')); }, 30000);
    magePixverse7Ready = true;
    console.log('Mage PixVerse 7 order journal ready');
  } catch {
    console.error('Mage PixVerse 7 unavailable; new orders disabled, details withheld');
  }
  try {
    await mageKeyPool.ensureSchema();
    await mageKeyPool.verifyEncryption();
    await mageSeedance26FlashOrders.ensureSchema();
    const recoverMageSeedance26Flash = () => mageSeedance26FlashOrders.recover(async order => {
      const label = order.product_code === 'seedance25_p3_i2v'
        ? SEEDANCE25_P3_I2V_LABEL
        : 'Seedance 2.6 Flash';
      await bot.telegram.sendMessage(Number(order.chat_id),
        `Saldo ${formatRupiah(order.price)} untuk ${label} dikembalikan karena proses terputus. ` +
        'Permintaan tidak dijalankan ulang. /menu untuk mulai lagi.').catch(() => {});
    });
    await recoverMageSeedance26Flash();
    setInterval(() => {
      void recoverMageSeedance26Flash().catch(() => console.error('[mage-seedance26-flash] refund recovery pending'));
    }, 30000);
    mageSeedance26FlashReady = true;
    console.log('Seedance 2.6 Flash order journal ready');
  } catch {
    console.error('Seedance 2.6 Flash unavailable; new orders disabled, details withheld');
  }
  try {
    await newtakeMcpStore.ensureSchema();
    console.log('Newtake MCP OAuth storage ready; inspection only, generation disabled');
  } catch {
    console.error('Newtake MCP OAuth storage unavailable; credential details withheld');
  }
  try {
    await vgenvKeyPool.ensureSchema();
    if (process.env.VGENV_API_KEY) await vgenvKeyPool.addKeys([process.env.VGENV_API_KEY]);
    await vgenvJobs.ensureSchema();
    const verifiedKeys = await vgenvKeyPool.verifyEncryption();
    for (const job of await vgenvJobs.recoverableUsers()) {
      vgenvLocalJobs.add(job.request_key);
      generating.set(job.user_id, (generating.get(job.user_id) ?? 0) + 1);
    }
    vgenvPoolReady = true;
    console.log(`Vgenv concurrent key pool and recovery ready; encryption verified for ${verifiedKeys} enabled key(s)`);
    const recover = () => vgenvRecovery.tick().catch(() => console.error('[vgenv] recovery requires attention'));
    setInterval(() => { void recover(); }, 15000);
    void recover();
  } catch {
    console.error('Vgenv video journal unavailable; new tasks will fail before charging');
  }
  try {
    await modelAvailability.initialize();
    console.log('✅ Kontrol ketersediaan model siap');
  } catch {
    console.error('Model availability storage failed; model starts are disabled until status is available.');
  }
  void launchBotWithConflictRetry();
  console.log('✅ Bot berjalan...');
  await refundExpiredBridgeJobs();
  setInterval(() => { void refundExpiredBridgeJobs().catch((e: any) => console.error('Bridge refund recovery error:', e?.message ?? e)); }, 60_000);

  // Poller top-up QRIS (mode polling, tanpa webhook). Cek order PENDING tiap 15s.
  if (klikqris.klikqrisConfigured()) {
    void pollPendingTopups(); // sekali langsung saat startup — pulihkan order tertunda
    setInterval(() => { void pollPendingTopups(); }, 15_000);
    console.log('✅ Poller top-up KlikQRIS My PG aktif (order lama tetap didukung; cek tiap 15 detik)');
  } else {
    console.warn('⚠️ KLIKQRIS_API_KEY / KLIKQRIS_MERCHANT_ID belum diset — fitur /topup nonaktif');
  }
})();

// Global guard: a thrown error inside any command must NOT crash the whole bot
// (a crash restarts the process and wipes all in-memory logins → "login mulu").
bot.catch(async (err, ctx) => {
  const anyErr = err as any;
  const desc: string = anyErr?.response?.description || anyErr?.message || '';

  // Expected & harmless: user tapped the same button, so the edit produces an
  // identical message. Telegram rejects it with 400 "message is not modified".
  // Nothing is broken — swallow it silently so it doesn't spam the logs.
  if (desc.includes('message is not modified')) return;

  // Transient network blip talking to api.telegram.org (ETIMEDOUT / socket
  // hang up). The update is lost but the bot stays up; log a one-liner instead
  // of a full stack trace and don't try to reply (that would time out too).
  if (isTransientNetworkError(err)) {
    console.warn(`⚠️ Network timeout on ${ctx?.updateType} (code=${anyErr?.code ?? 'n/a'}, bot masih jalan)`);
    return;
  }

  if (isTelegramRateLimitError(err)) {
    console.warn(`⚠️ Telegram rate limit on ${ctx?.updateType}; retry_after=${telegramRetryAfterSeconds(err) ?? 'unknown'}s; no extra reply`);
    return;
  }
  console.error(`⚠️ Bot error on update ${ctx?.updateType}:`, err);
  try {
    await ctx?.reply(generationErrorMessage(err));
  } catch {
    /* ignore reply failures */
  }
});

// Last-resort guards so an unhandled async error keeps the bot alive instead of
// killing the process (which would log everyone out on restart).
process.on('unhandledRejection', (reason) => {
  if (isTransientNetworkError(reason)) {
    console.warn(`⚠️ Network timeout ke Telegram (code=${(reason as any)?.code ?? 'n/a'}, bot masih jalan)`);
    return;
  }
  console.error('⚠️ Unhandled promise rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught exception:', err);
});

let botShuttingDown = false;

async function launchBotWithConflictRetry() {
  let attempt = 0;
  while (!botShuttingDown) {
    attempt++;
    try {
      await bot.launch({ allowedUpdates: ['message', 'callback_query'] });
      return;
    } catch (err: any) {
      if (botShuttingDown) return;
      const code = err?.response?.error_code;
      const isConflict = code === 409 || /409:\s*Conflict/i.test(String(err?.message ?? ''));
      const isTransient = isTransientNetworkError(err);
      if (isConflict || isTransient) {
        const delayMs = isConflict ? 4000 : Math.min(15_000, 2000 * attempt);
        console.warn(`⚠️ Telegram polling berhenti (${isConflict ? '409 Conflict saat swap deploy' : 'network blip'}), retry #${attempt} dalam ${delayMs / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        continue;
      }
      console.error('⚠️ bot.launch gagal:', err);
      await new Promise(resolve => setTimeout(resolve, 10_000));
    }
  }
}

// Telegraf's bot.stop() throws "Bot is not running!" if launch never fully
// completed (e.g. startup was delayed by a network/DB outage) or if it was
// already stopped. Thrown from inside a signal handler that becomes an
// uncaughtException, so guard it — a shutdown attempt must never crash noisily.
function stopBot(signal: string) {
  botShuttingDown = true;
  try {
    bot.stop(signal);
  } catch (e: any) {
    console.warn(`Bot stop (${signal}) skipped: ${e?.message ?? e}`);
  }
}
process.once('SIGINT', () => stopBot('SIGINT'));
process.once('SIGTERM', () => stopBot('SIGTERM'));
