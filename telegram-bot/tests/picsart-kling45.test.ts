import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildKling45ModelV1OptionsRequest,
  buildKling45ModelV1SubmitRequest,
  buildKling45Params,
  KLING45_DURATION_SECONDS,
  KLING45_MODEL,
  KLING45_RESOLUTION,
} from '../src/picsart-kling45';
import { buildPicsartI2vParams, PICSART_I2V_MODELS } from '../src/picsart';
import { modelControlKeyForCallback } from '../src/model-availability';

const image = 'https://cdn.example.test/start-frame.jpg';

assert.equal(KLING45_MODEL, 'kling-v4-5-preview');
assert.equal(KLING45_DURATION_SECONDS, 25);
assert.equal(KLING45_RESOLUTION, '480p');

const textParams = buildKling45Params({ mode: 't2v', prompt: '  A quiet city at dawn  ', ratio: '9:16' });
assert.deepEqual(textParams, {
  prompt: 'A quiet city at dawn',
  aspectRatio: '9:16',
  duration: 25,
  resolution: '480p',
});

const imageParams = buildKling45Params({ mode: 'i2v', prompt: 'Animate the first frame', ratio: '16:9', imageUrl: image });
assert.deepEqual(imageParams, {
  prompt: 'Animate the first frame',
  aspectRatio: '16:9',
  duration: 25,
  resolution: '480p',
  startFrame: image,
});

assert.throws(() => buildKling45Params({ mode: 'i2v', prompt: 'prompt', ratio: '9:16' }), /IMAGE_REQUIRED/);
assert.throws(() => buildKling45Params({ mode: 'i2v', prompt: 'prompt', ratio: '9:16', imageUrl: 'http://example.test/a.jpg' }), /IMAGE_REQUIRED/);
assert.throws(() => buildKling45Params({ mode: 't2v', prompt: 'prompt', ratio: '9:16', imageUrl: image }), /UNEXPECTED_IMAGE/);
assert.throws(() => buildKling45Params({ mode: 't2v', prompt: ' ', ratio: '9:16' }), /INVALID_INPUT/);

const optionsRequest = buildKling45ModelV1OptionsRequest(imageParams) as any;
assert.equal(optionsRequest.params.model, KLING45_MODEL);
assert.deepEqual(optionsRequest.params.params, imageParams);

const submitRequest = buildKling45ModelV1SubmitRequest(imageParams, 'kling45-test.mp4') as any;
assert.equal(submitRequest.params.model, KLING45_MODEL);
assert.deepEqual(submitRequest.params.params, imageParams);
assert.equal(submitRequest.params.options.drive.name, 'kling45-test.mp4');
assert.equal(submitRequest.params.options.drive.attributes.model, KLING45_MODEL);
assert.equal(submitRequest.params.options.drive.attributes.aiSDKPayload.includes('Animate the first frame'), false);

assert.equal(PICSART_I2V_MODELS.kling_v45_i2v.workflowPath, 'v1/models');
assert.equal(PICSART_I2V_MODELS.kling_v45_t2v.workflowPath, 'v1/models');
assert.equal((buildPicsartI2vParams('kling_v45_i2v', 'Animate', image, { ratio: '9:16' }) as any).startFrame, image);
assert.equal((buildPicsartI2vParams('kling_v45_t2v', 'Create a scene', '', { ratio: '9:16' }) as any).startFrame, undefined);
assert.equal(modelControlKeyForCallback('mode_pi2v_kling_v45_i2v'), 'video_kling45_i2v');
assert.equal(modelControlKeyForCallback('mode_pi2v_kling_v45_t2v'), 'video_kling45_t2v');

const indexSource = readFileSync(resolve(__dirname, '../src/index.ts'), 'utf8');
assert.match(indexSource, /picsart_kling45:\s*5000/);
assert.match(indexSource, /opts\.model === 'kling_v45_i2v' \|\| opts\.model === 'kling_v45_t2v'/);

console.log('PASS Kling 4.5 Preview: 25s 480p draft, text and start-frame inputs, model-v1 quote/submit envelopes and bot catalog wiring.');
