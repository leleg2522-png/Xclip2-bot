// One explicitly requested HappyWAN identity check. Uses Picsart pool credits,
// never changes customer saldo, never submits twice, and keeps output ignored.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

if (!process.argv.includes('--paid')) throw Error('PAID_TEST_AUTHORIZATION_REQUIRED');
if (!process.env.RAILWAY_DATABASE_URL) throw Error('RAILWAY_DATABASE_URL_MISSING');

const root = path.resolve(import.meta.dirname, '../..');
const imagePath = path.resolve(
  root,
  process.env.HAPPYWAN_TEST_IMAGE
    ?? 'attached_assets/photo_2026-12-04_03-36-12_1796752756650.jpg',
);
const testRunId = process.env.HAPPYWAN_TEST_RUN_ID ?? 'happywan-character-once';
if (!/^[a-z0-9-]{1,48}$/.test(testRunId)) throw Error('QA_INVALID_TEST_RUN_ID');
const dir = path.join(root, 'generated-artifacts', testRunId);
fs.mkdirSync(dir, { recursive: true });
const outputPath = path.join(dir, 'happywan-character-test.mp4');
const statePath = path.join(dir, 'state.json');
let state = fs.existsSync(statePath)
  ? JSON.parse(fs.readFileSync(statePath, 'utf8'))
  : {};
const lockPath = path.join(dir, 'running.lock');
const lock = fs.openSync(lockPath, 'wx');
const save = patch => {
  state = { ...state, ...patch };
  fs.writeFileSync(`${statePath}.tmp`, JSON.stringify(state, null, 2));
  fs.renameSync(`${statePath}.tmp`, statePath);
};

const require = createRequire(path.join(root, 'telegram-bot/dist/picsart.js'));
const { Pool } = require('pg');
const db = new Pool({
  connectionString: process.env.RAILWAY_DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15_000,
});
const context = vm.createContext({
  exports: {},
  require,
  process,
  Buffer,
  URL,
  console: { log() {}, warn() {}, error() {} },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
});
vm.runInContext(
  `${fs.readFileSync(path.join(root, 'telegram-bot/dist/picsart.js'), 'utf8')}
   exports.qa = { http, initPicsart, getCredits, uploadFile, buildPicsartI2vParams,
     quoteHappyWanCredits, submitPicsartI2v, pollPicsartI2vResult };`,
  context,
);
const picsart = context.exports;
const {
  http, getCredits, uploadFile, buildPicsartI2vParams,
  quoteHappyWanCredits, submitPicsartI2v, pollPicsartI2vResult,
} = picsart.qa;
let observedQuote;

picsart.initPicsart({
  query(sql, values) {
    if (/^\s*SELECT\b/i.test(sql)
      || /^\s*UPDATE picsart_credentials\s+SET access_token\b/is.test(sql)) {
      return db.query(sql, values);
    }
    throw Error('QA_DATABASE_WRITE_BLOCKED');
  },
});

http.interceptors.response.use(response => {
  if (/\/v1\/models\/options(?:\?|$)/.test(response.config.url ?? '')) {
    const credits = response.data?.response?.credits;
    if (typeof credits === 'number' && Number.isFinite(credits)) {
      observedQuote = credits;
      console.log('QUOTE_CREDITS', credits);
    }
  }
  return response;
});

const prompt =
  'Create one continuous cinematic fantasy video using the exact character in the reference image. Keep the same character design throughout: long black hair, dark blindfold, black outfit with crimson fabric and gold ornaments, same visible face and body proportions. Do not redesign, replace, or change her identity, hairstyle, blindfold, clothing, or accessories. Animate her gliding forward through the sky with hair and fabric moving naturally, while preserving the original character. Keep the flying pose and composition recognizable; smooth tracking camera, detailed fantasy city and clouds, no additional characters, no text, no logos.';
const expectedQuoteCredits = 50;
const maxQuoteCredits = 90;

function safeCode(error) {
  const message = String(error?.message ?? '');
  return message.match(/^(?:QA|PICSART)_[A-Z0-9_]+(?: status \d{3})?/)?.[0]
    ?? (error?.code ? `NETWORK_${String(error.code).slice(0, 40)}` : 'LIVE_TEST_FAILED');
}

async function main() {
  if (state.status === 'completed' && fs.existsSync(outputPath)) {
    console.log('TEST_ALREADY_COMPLETE', path.relative(root, outputPath));
    return;
  }
  if (state.submitAttempted && !state.jobId) {
    throw Error('QA_AMBIGUOUS_SUBMIT_DO_NOT_RETRY');
  }

  let credentialId = state.credentialId;
  let jobId = state.jobId;

  if (!jobId) {
    if (!fs.existsSync(imagePath)) throw Error('QA_TEST_IMAGE_MISSING');
    const image = fs.readFileSync(imagePath);
    if (image.length > 20 * 1024 * 1024) throw Error('QA_TEST_IMAGE_TOO_LARGE');
    const candidates = await db.query(`SELECT id FROM picsart_credentials
      WHERE status='available'
      ORDER BY (access_expires_at > NOW() + INTERVAL '5 minutes') DESC NULLS LAST,
        updated_at DESC LIMIT 20`);
    console.log('AVAILABLE_ACCOUNT_CANDIDATES', candidates.rowCount ?? 0);

    let prepared;
    for (const row of candidates.rows) {
      try {
        const balance = await getCredits(row.id);
        if (!Number.isFinite(balance.credits) || balance.credits <= 0) continue;
        if (balance.credits < expectedQuoteCredits) {
          console.log('ACCOUNT_BALANCE_BELOW_LAST_HAR_QUOTE');
          continue;
        }
        const imageUrl = await uploadFile(
          row.id, image, 'happywan-character-reference.jpg', 'image/jpeg', { gateway: true },
        );
        const params = buildPicsartI2vParams('happywan', prompt, '', {
          happyWanAspectRatio: '16:9',
          imageUrls: [imageUrl],
        });
        observedQuote = undefined;
        const quote = await quoteHappyWanCredits(row.id, params);
        if (quote > maxQuoteCredits) throw Error('QA_QUOTE_EXCEEDS_TEST_BUDGET');
        prepared = { credentialId: row.id, imageUrl, quote };
        break;
      } catch (error) {
        if (safeCode(error) === 'QA_QUOTE_EXCEEDS_TEST_BUDGET') throw error;
        console.log('ACCOUNT_PREFLIGHT_SKIPPED', safeCode(error));
      }
    }
    if (!prepared) throw Error('QA_NO_READY_ACCOUNT');

    credentialId = prepared.credentialId;
    save({
      model: 'happywan',
      aspectRatio: '16:9',
      durationSeconds: 25,
      resolution: '480P',
      referenceCount: 1,
      credentialId,
      quotedCredits: prepared.quote,
      submitAttempted: true,
      submittedAt: new Date().toISOString(),
    });
    // This is the only paid submit in the script. If its response is ambiguous,
    // the state file prevents any replay.
    jobId = await submitPicsartI2v(
      credentialId,
      'happywan',
      prompt,
      '',
      { happyWanAspectRatio: '16:9', imageUrls: [prepared.imageUrl] },
    );
    if (typeof jobId !== 'string' || !/^[A-Za-z0-9_-]{1,160}$/.test(jobId)) {
      throw Error('QA_SUBMIT_NO_VALID_JOB_ID');
    }
    save({ jobId, status: 'accepted' });
    console.log('PAID_JOB_ACCEPTED');
  } else {
    console.log('RESUMING_ACCEPTED_JOB_WITHOUT_RESUBMIT');
  }

  let lastMinute = 0;
  const result = await pollPicsartI2vResult(credentialId, 'happywan', jobId, {
    intervalMs: 5_000,
    onTick: elapsedMs => {
      const minute = Math.floor(elapsedMs / 60_000);
      if (minute > lastMinute) {
        lastMinute = minute;
        console.log('POLLING_MINUTES', minute);
      }
    },
  });
  save({ status: 'generated', usedCredits: result.credits ?? null });
  const response = await http.get(result.url, {
    responseType: 'arraybuffer',
    timeout: 180_000,
    maxContentLength: 200 * 1024 * 1024,
  });
  const bytes = Buffer.from(response.data);
  if (bytes.length < 16 || bytes.subarray(4, 8).toString() !== 'ftyp') {
    throw Error('QA_RESULT_NOT_MP4');
  }
  fs.writeFileSync(outputPath, bytes);
  save({
    status: 'completed',
    usedCredits: result.credits ?? null,
    completedAt: new Date().toISOString(),
    output: path.relative(root, outputPath),
  });
  console.log('TEST_COMPLETE', path.relative(root, outputPath), 'CREDITS', result.credits ?? 'unreported');
}

main().catch(error => {
  const code = safeCode(error);
  save({ status: state.jobId ? 'accepted' : 'failed', lastError: code });
  console.error('TEST_FAILED', code);
  process.exitCode = 1;
}).finally(async () => {
  await db.end();
  fs.closeSync(lock);
  fs.unlinkSync(lockPath);
});
