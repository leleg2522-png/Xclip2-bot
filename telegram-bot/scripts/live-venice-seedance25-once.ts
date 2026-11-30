// Owner-authorized one-time Venice 30s test; resume accepted IDs, never replay.
import fs from 'node:fs/promises';
import path from 'node:path';
import axios from 'axios';
import { Pool } from 'pg';
import { VeniceSeedance25, veniceResponseFailure, type VeniceJob, type VeniceSeedanceInput } from '../src/venice-seedance25';
import { inspectFloraUpscaleVideo, normalizeFlora1080 } from '../src/flora-upscale-media';

// This flag selects exactly one separately approved retest, not an arbitrary
// new run name. Its own durable submit marker prevents any further replay.
const authorizedRetest = process.argv.includes('--authorized-retest');
const wan3 = process.argv.includes('--wan3-once');
if (wan3 && authorizedRetest) throw Error('CONFLICTING_TEST_MODES');
const root = path.resolve(__dirname, wan3 ? '../../generated-artifacts/venice-wan3-owner-once' : authorizedRetest
  ? '../../generated-artifacts/venice-seedance25-owner-retest-once'
  : '../../generated-artifacts/venice-seedance25-owner-once');
const statePath = path.join(root, 'state.json');
const nativePath = path.join(root, 'native-480p.mp4');
const outputPath = path.join(root, 'output-1080p.mp4');
const base = 'https://api.renderful.ai/api/v1';
const http = axios.create({ proxy: false, timeout: 180_000, maxContentLength: 250 * 1024 * 1024 });
const db = new Pool({ connectionString: process.env.RAILWAY_DATABASE_URL,
  ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15_000 });
let state: any = {};
let ownsLock = false;
async function save(patch: Record<string, unknown>) {
  state = { ...state, ...patch };
  await fs.writeFile(statePath + '.tmp', JSON.stringify(state, null, 2), { mode: 0o600 });
  await fs.rename(statePath + '.tmp', statePath);
}
async function exists(file: string) {
  try { await fs.access(file); return true; } catch { return false; }
}
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
async function wanRequest(phase: 'QUOTE' | 'SUBMIT', payload: object) {
  let response: Response;
  try {
    response = await fetch(`https://api.venice.ai/api/v1/video/${phase === 'QUOTE' ? 'quote' : 'queue'}`, {
      method: 'POST', headers: {
        Authorization: `Bearer ${process.env.VENICE_API_KEY}`, 'Content-Type': 'application/json',
      }, body: JSON.stringify(payload), signal: AbortSignal.timeout(phase === 'QUOTE' ? 30_000 : 120_000),
    });
  } catch { throw Error(phase === 'SUBMIT' ? 'VENICE_SUBMIT_AMBIGUOUS' : 'VENICE_QUOTE_REQUEST_FAILED'); }
  if (!response.ok) throw await veniceResponseFailure(response, phase);
  const result: any = await response.json().catch(() => null);
  if (!result) throw Error(phase === 'SUBMIT' ? 'VENICE_SUBMIT_AMBIGUOUS' : 'VENICE_QUOTE_INVALID');
  return result;
}
async function main() {
  if (!process.argv.includes('--paid-once')) throw Error('PAID_AUTHORIZATION_REQUIRED');
  if (!process.env.VENICE_API_KEY || !process.env.RAILWAY_DATABASE_URL) throw Error('TEST_SECRETS_MISSING');
  if (authorizedRetest) {
    const priorRoot = path.resolve(__dirname, '../../generated-artifacts/venice-seedance25-owner-once');
    const prior = JSON.parse(await fs.readFile(path.join(priorRoot, 'state.json'), 'utf8'));
    if (prior.lastError !== 'VENICE_SUBMIT_HTTP_402' || prior.native?.queueId
      || prior.finishingAttempted || await exists(path.join(priorRoot, 'run.lock'))) {
      throw Error('PRIOR_TEST_NOT_CONFIRMED_REJECTED');
    }
  }
  await fs.mkdir(root, { recursive: true });
  if (await exists(statePath)) state = JSON.parse(await fs.readFile(statePath, 'utf8'));
  if (state.completedAt) { console.log('TEST_ALREADY_COMPLETED'); return; }
  await (await fs.open(path.join(root, 'run.lock'), 'wx', 0o600)).close();
  ownsLock = true;
  if (state.native?.stage === 'submitting' && !state.native?.queueId) {
    throw Error('AMBIGUOUS_NATIVE_DO_NOT_REPLAY');
  }
  if (state.finishingAttempted && !state.finishingId) throw Error('AMBIGUOUS_UPSCALE_DO_NOT_REPLAY');
  await save({ startedAt: state.startedAt ?? new Date().toISOString(),
    botSaldoCharged: false, duration: 30, ratio: '9:16', nativeResolution: '480p', generatedAudio: true,
    testModel: wan3 ? 'wan-3-0-text-to-video' : 'seedance-2-5-text-to-video-basic' });

  // Read-only provider-key preflight. Never edit balances or key-pool status.
  const rows = await db.query(state.finishingKeyId
    ? 'SELECT id, api_key FROM renderful_key_pool WHERE id=$1'
    : "SELECT id, api_key FROM renderful_key_pool WHERE status <> 'dead' ORDER BY id",
  state.finishingKeyId ? [state.finishingKeyId] : []);
  let key: { id: number; api_key: string } | undefined;
  for (const row of rows.rows) {
    try {
      const { data } = await http.get(`${base}/account/balance`, {
        headers: { Authorization: `Bearer ${row.api_key}` },
      });
      if (Number(data.balance_available) > 0 || state.finishingId) { key = row; break; }
    } catch { /* Do not log transport errors containing credentials. */ }
  }
  if (!key) throw Error('NO_READY_RENDERFUL_KEY');
  await save({ finishingKeyId: key.id });
  console.log('RENDERFUL_READ_ONLY_PREFLIGHT_OK');
  const input: VeniceSeedanceInput = {
    prompt: 'Create a continuous 30-second photorealistic cinematic shot of a quiet tropical garden at sunrise. ' +
      'The camera slowly moves forward along a gray stone path toward a small wooden bridge over a clear koi pond. ' +
      'Orange and white koi swim gently beneath the water, a light breeze moves bamboo leaves, and warm sunbeams ' +
      'illuminate tiny water droplets. Maintain the same garden and bridge throughout the shot with realistic ' +
      'motion, smooth camera movement and no cuts. Natural birdsong, soft wind and flowing water ambience. ' +
      'No people, no dialogue, no subtitles, no text, no logos.',
    ratio: '9:16', duration: 30, audio: true, images: [], videos: [], audios: [],
  };
  await fs.writeFile(path.join(root, 'prompt.txt'), input.prompt);
  let lastMinute = -1;
  const client = new VeniceSeedance25(process.env.VENICE_API_KEY, fetch, async ms => {
    const minute = Math.floor((Date.now() - Date.parse(state.startedAt)) / 60_000);
    if (minute !== lastMinute) { lastMinute = minute; console.log('ELAPSED_MINUTES', minute); }
    await sleep(ms);
  });
  if (!await exists(nativePath)) {
    let bytes: Buffer;
    if (state.native?.queueId) {
      console.log('RESUME_EXISTING_NATIVE_ID');
      bytes = await client.retrieve(state.native as VeniceJob);
    } else {
      const wanPricing = { model: 'wan-3-0-text-to-video', duration: '30s', resolution: '480p',
        aspect_ratio: '9:16', audio: true };
      const quoteUsd = wan3 ? (await wanRequest('QUOTE', wanPricing)).quote : await client.quote(input);
      if (typeof quoteUsd !== 'number' || !Number.isFinite(quoteUsd) || quoteUsd <= 0) {
        throw Error('VENICE_QUOTE_INVALID');
      }
      if (quoteUsd > (wan3 ? 1.95 : 3.86)) throw Error('VENICE_QUOTE_EXCEEDS_TEST_CAP');
      await save({ quoteUsd });
      console.log('VENICE_QUOTE_USD', quoteUsd);
      if (wan3) {
        const native: VeniceJob = { model: wanPricing.model, stage: 'submitting', quoteUsd };
        await save({ native });
        console.log('VENICE_STAGE', native.stage);
        const accepted = await wanRequest('SUBMIT', { ...wanPricing, prompt: input.prompt });
        if (typeof accepted.queue_id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(accepted.queue_id)) {
          throw Error('VENICE_SUBMIT_AMBIGUOUS');
        }
        native.stage = 'submitted';
        native.queueId = accepted.queue_id;
        // Persist acceptance before any validation, polling or download.
        await save({ native });
        if (accepted.download_url !== undefined) {
          const url = new URL(accepted.download_url);
          if (url.protocol !== 'https:' || url.username || url.password) throw Error('VENICE_DOWNLOAD_URL_INVALID');
          native.downloadUrl = url.href;
          await save({ native });
        }
        console.log('WAN3_ONE_JOB_ACCEPTED');
        if (accepted.model !== native.model) throw Error('VENICE_MODEL_MISMATCH');
        bytes = await client.retrieve(native);
        native.stage = 'completed';
        await save({ native });
      } else {
        bytes = await client.generate(input, quoteUsd, async native => {
          await save({ native });
          console.log('VENICE_STAGE', native.stage);
        });
      }
    }
    await fs.writeFile(nativePath + '.tmp', bytes);
    await fs.rename(nativePath + '.tmp', nativePath);
  }
  const nativeBytes = await fs.readFile(nativePath);
  const nativeFacts = await inspectFloraUpscaleVideo(nativeBytes);
  await save({ nativeFacts, nativeCompletedAt: state.nativeCompletedAt ?? new Date().toISOString() });
  console.log('NATIVE_READY', JSON.stringify(nativeFacts));
  if (Math.abs(nativeFacts.duration - 30) > 0.35 || Math.min(nativeFacts.width, nativeFacts.height) !== 480) {
    throw Error('NATIVE_OUTPUT_SETTINGS_MISMATCH');
  }
  // Venice may supply a signed delivery URL. Otherwise use an explicitly supplied
  // temporary self-hosted copy of our own native bytes; never a Telegram-token URL.
  let sourceUrl = state.nativePublicUrl ?? state.native?.downloadUrl;
  if (!sourceUrl && wan3 && process.env.REPLIT_DEV_DOMAIN) {
    sourceUrl = new URL(
      '/api/download/venice-wan3-qa-a682fa082e02ad8c530ea78faa8fda53.mp4',
      `https://${process.env.REPLIT_DEV_DOMAIN}`,
    ).href;
    await save({ nativePublicUrl: sourceUrl });
  }
  if (!sourceUrl) throw Error('NATIVE_READY_REQUIRES_PUBLIC_HOST');
  if (!state.finishingId) {
    const check = await http.get(sourceUrl, { responseType: 'arraybuffer' });
    if (!Buffer.from(check.data).equals(nativeBytes)) throw Error('HOSTED_NATIVE_MISMATCH');
    if (state.finishingAttempted) throw Error('AMBIGUOUS_UPSCALE_DO_NOT_REPLAY');
    await save({ finishingAttempted: true });
    const response = await http.post(`${base}/generations`, {
      type: 'video-to-video', model: 'bytedance-video-upscaler',
      video_url: sourceUrl, resolution: '1080p',
    }, { headers: { Authorization: `Bearer ${key.api_key}` } });
    const id = response.data?.id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(id)) throw Error('UPSCALE_SUBMIT_AMBIGUOUS');
    await save({ finishingId: id });
    console.log('ONE_RENDERFUL_JOB_ACCEPTED');
  }
  let outputUrl = state.finishingResultUrl;
  for (let attempt = 0; !outputUrl && attempt < 180; attempt++) {
    await sleep(10_000);
    let data: any;
    try {
      data = (await http.get(`${base}/generations/${state.finishingId}`, {
        headers: { Authorization: `Bearer ${key.api_key}` },
      })).data;
    } catch (error: any) {
      if (!error.response || error.response.status >= 500 || error.response.status === 429) continue;
      throw Error(`UPSCALE_POLL_HTTP_${error.response.status}`);
    }
    if (data.status !== state.finishingStatus) {
      await save({ finishingStatus: data.status });
      console.log('RENDERFUL_STATUS', data.status);
    }
    if (['failed', 'cancelled'].includes(data.status)) throw Error('UPSCALE_GENERATION_FAILED');
    if (data.status === 'completed') {
      const output = data.output ?? data.outputs?.[0];
      outputUrl = typeof output === 'string' ? output : output?.url ?? output?.video_url;
      if (!outputUrl) throw Error('UPSCALE_OUTPUT_MISSING');
      await save({ finishingResultUrl: outputUrl });
    }
  }
  if (!outputUrl) throw Error('UPSCALE_POLL_TIMEOUT');
  const output = Buffer.from((await http.get(outputUrl, { responseType: 'arraybuffer' })).data);
  const final = await normalizeFlora1080(nativeBytes, output);
  await fs.writeFile(outputPath, final);
  const facts = await inspectFloraUpscaleVideo(final);
  await save({ completedAt: new Date().toISOString(), finalFacts: facts });
  console.log('TEST_COMPLETED_1080P', JSON.stringify(facts));
}
main().catch(async error => {
  const message = typeof error?.message === 'string' && /^[A-Z][A-Z0-9_]{1,100}$/.test(error.message)
    ? error.message : `TEST_REQUEST_FAILED${error?.response?.status ? `_HTTP_${Number(error.response.status)}` : ''}`;
  if (ownsLock) await save({ lastError: message, stoppedAt: new Date().toISOString() }).catch(() => {});
  console.error('TEST_STOPPED', message);
  process.exitCode = 1;
}).finally(async () => {
  if (ownsLock) await fs.rm(path.join(root, 'run.lock'), { force: true });
  await db.end();
});
