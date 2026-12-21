import assert from 'node:assert/strict';
import { MagePixverse7Client, magePixverse7Config } from '../src/mage-pixverse7';

async function main() {
  const url = 'https://mage.space/uploads/first.png';
  const config = magePixverse7Config('  A cinematic city at dawn  ', '16:9', url);
  assert.deepEqual(config, {
    model_id: 'pixverse-7.0', prompt: 'A cinematic city at dawn', aspect_ratio: '16:9',
    resolution: '480p', duration: '60', first_image: url,
  });
  assert.throws(() => magePixverse7Config('', '16:9'), /MAGE_PIXVERSE7_INPUT_INVALID/);
  assert.throws(() => magePixverse7Config('prompt', '5:4' as any), /MAGE_PIXVERSE7_INPUT_INVALID/);
  assert.throws(() => magePixverse7Config('prompt', '16:9', 'https://elsewhere.example/image.png'), /MAGE_MEDIA_URL_INVALID/);
  assert.throws(() => magePixverse7Config('x'.repeat(20_001), '9:16'), /MAGE_PIXVERSE7_INPUT_INVALID/);
  const calls: any[] = [], requestId = '12345678-1234-4234-9234-123456789abc';
  const http = { request: async (request: any) => {
    calls.push(request);
    if (request.url.endsWith('/mcp')) return { data: { result: { structuredContent: { estimate: {
      status: 'priced', gems: 3200, balance: 5000, enough_gems: true,
    } } } } };
    if (request.url.endsWith('/pixverse_video/generate')) return { data: { request_id: requestId } };
    return { data: { status: 'completed', result: { url } } };
  } };
  const client = new MagePixverse7Client('fake-key-for-unit-test', http as any);
  assert.equal(await client.quotePixverse7(config), 3200);
  assert.equal(calls[0].data.params.arguments.architecture, 'pixverse_video');
  assert.equal(calls[0].data.params.arguments.config.duration, '60');
  assert.equal(await client.submitPixverse7(config, 'unit-test-idempotency'), requestId);
  assert.equal(calls[1].url, 'https://api.mage.space/v1/pixverse_video/generate');
  assert.equal(calls[1].headers['Idempotency-Key'], 'unit-test-idempotency');
  assert.deepEqual(await client.progress(requestId), { status: 'completed', url });
  console.log('Mage PixVerse 7 API passed: validation, 60-second 480p quote, idempotent submit, and polling.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
