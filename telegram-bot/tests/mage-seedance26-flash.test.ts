import assert from 'node:assert/strict';
import {
  mageSeedance26FlashConfig,
  MageSeedance26FlashClient,
} from '../src/mage-seedance26-flash';

async function main() {
  assert.deepEqual(mageSeedance26FlashConfig('  A clear scene  '), {
    model_id: 'seedance-2.6-flash',
    prompt: 'A clear scene',
    duration: '30',
    resolution: '720p',
  });
  assert.deepEqual(mageSeedance26FlashConfig('A person walks', '9:16', [
    'https://mage.space/a.jpg',
    'https://cdn.mage.space/b.png',
  ]), {
    model_id: 'seedance-2.6-flash',
    prompt: 'A person walks',
    duration: '30',
    resolution: '720p',
    aspect_ratio: '9:16',
    image: 'https://mage.space/a.jpg',
    additional_images: ['https://cdn.mage.space/b.png'],
  });
  assert.throws(() => mageSeedance26FlashConfig('prompt', '4:3'), /INPUT_INVALID/);
  assert.throws(() => mageSeedance26FlashConfig('prompt', undefined, Array(11).fill('https://mage.space/a.jpg')), /INPUT_INVALID/);
  assert.throws(() => mageSeedance26FlashConfig('prompt', undefined, ['http://mage.space/a.jpg']), /MEDIA_URL_INVALID/);

  const calls: any[] = [];
  const client = new MageSeedance26FlashClient('unit-test-key', {
    request: async (request: any) => {
      calls.push(request);
      if (request.url === 'https://mcp.mage.space/mcp') {
        return { data: { result: { structuredContent: { estimate: {
          status: 'priced', gems: 1800, balance: 5365, enough_gems: true,
        } } } } };
      }
      return { data: { request_id: '12345678-1234-4234-9234-123456789abc' } };
    },
  } as any);
  const config = mageSeedance26FlashConfig('A scene', '16:9');
  assert.equal(await client.quoteSeedance26Flash(config), 1800);
  assert.equal(calls[0].data.params.arguments.architecture, 'seedance');
  assert.equal(calls[0].data.params.arguments.config.model_id, 'seedance-2.6-flash');
  assert.equal(calls[0].data.params.arguments.config.duration, '30');
  assert.equal(await client.submitSeedance26Flash(config, 'unit-test-idempotency'),
    '12345678-1234-4234-9234-123456789abc');
  assert.equal(calls[1].url, 'https://api.mage.space/v1/seedance/generate');
  console.log('Mage Seedance 2.6 Flash config and API passed: 30s/720p, optional ratio, T2V/I2V, quote and submit contract.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
