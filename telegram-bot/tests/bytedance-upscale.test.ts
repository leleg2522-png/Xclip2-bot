import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, '../src/index.ts'), 'utf8');

assert.match(source, /bytedance_upscale:\s*500/);
assert.match(source, /mode_bytedance_upscale/);
assert.match(source, /bytedance_upscale_wait_video/);
assert.match(source, /ByteDance Upscaler 1K/);
assert.match(source, /model:\s*'bytedance-video-upscaler'/);
assert.match(source, /type:\s*'video-to-video'/);
assert.match(source, /resolution:\s*'1080p'/);
assert.doesNotMatch(source, /`\$\{RENDERFUL_BASE\}\/uploads`/);
assert.match(source, /`\$\{RENDERFUL_BASE\}\/generations`/);
assert.match(source, /const bytedanceUpscalerHttp = axios\.create\(\{[\s\S]*?proxy:\s*false/);
assert.match(source, /bytedanceUpscalerHttp\.post\(\s*`\$\{RENDERFUL_BASE\}\/generations`/);
assert.match(source, /bytedanceUpscalerHttp\.get\(pollUrl/);
assert.match(source, /const videoUrl = await publishMedia\(videoBuf, true\)/);
assert.match(source, /CREATE TABLE IF NOT EXISTS renderful_key_pool/);
assert.match(source, /getNextRenderfulPoolKey/);
assert.match(source, /markRenderfulPoolKeyDead/);
assert.match(source, /if \(!submitted && isKeyExhaustedError\(desc\)\)/);
assert.match(source, /if \(refund\)[\s\S]*addSaldo\(dbUserId, PRICE\)/);
assert.doesNotMatch(source, /Layanan ByteDance Upscaler sedang tidak tersedia\. Pool API key kosong/);
assert.match(source, /ByteDance Upscaler sedang tidak tersedia\. Coba lagi nanti/);
assert.match(source, /customerSafeModelLabel[\s\S]*Renderful/);

// Seedance and regular Wan retain finishing; every Kling 4 variant bypasses it.
assert.match(source, /\(seedance1080 \|\| wanHD\)\s*\?\s*await upscaleGeneratedVideo\(upscaleSource, userId, chatId, statusMsgId\)/);
assert.match(source, /async function runPicsartSeedance25\([\s\S]*?const result = await picsart\.generateSeedance/);
assert.match(source.slice(source.indexOf('async function runPicsartSeedance25('), source.indexOf('// ─── Background: Seedance 2 Video Edit pipelines')), /upscaleGeneratedVideo/);
assert.match(source, /async function runMinimaxH3\([\s\S]*?const finalVideo = await upscaleGeneratedVideo\(result\.url, userId, chatId, statusMsgId\)/);
assert.match(source, /async function runFlora480Video\([\s\S]*?const finalVideo = config\.autoUpscale\s*\? await upscaleGeneratedVideo\(resultUrl, userId, chatId, statusMsgId\)/);
const autoUpscale = source.slice(
  source.indexOf('async function upscaleGeneratedVideo('),
  source.indexOf('// ─── Keyboards ───')
);
// Automatic finishing and the independent Rp500 tool both use Renderful.
assert.match(autoUpscale, /generateRenderful1080\(sourceUrl/);
assert.match(autoUpscale, /key: getNextRenderfulPoolKey/);
assert.match(autoUpscale, /disable: markRenderfulPoolKeyDead/);
assert.match(autoUpscale, /bytedanceUpscalerHttp\.post/);
assert.match(autoUpscale, /model: 'bytedance-video-upscaler'/);
assert.match(autoUpscale, /resolution: '1080p'/);
assert.match(autoUpscale, /normalize: normalizeFlora1080/);
assert.match(autoUpscale, /pollForResult\(taskId, userId, key, pollUrl, 120(?:, !!diagnostic)?\)/);
assert.doesNotMatch(autoUpscale, /getNextFloraKey|floraUploadVideo|floraGenerate|floraPollRun|generateFlora1080/);
assert.match(source, /Seedance 2\.5 Uncensored/);
assert.match(source, /if \(config\.mandatoryUpscale && !finalVideo\.upscaled\)/);
assert.match(source, /if \(!delivered && finalVideo\.upscaled\)/);

console.log('ByteDance Upscaler 1K Renderful pool contract checks passed.');
