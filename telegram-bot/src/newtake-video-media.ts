import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { NewtakeRatio } from './newtake-video';
export function validateNewtakeFacts(probe: any, ratio: NewtakeRatio) {
  const video = probe.streams?.find((s: any) => s.codec_type === 'video');
  const width = Number(video?.width), height = Number(video?.height), seconds = Number(probe.format?.duration);
  const expected = ratio === '16:9' ? 16 / 9 : ratio === '9:16' ? 9 / 16 : 1;
  if (!Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) !== 480
    || Math.abs(width / height / expected - 1) > 0.04 || !Number.isFinite(seconds)
    || seconds < 29.5 || seconds > 30.5 || !probe.streams.some((s: any) => s.codec_type === 'audio')) {
    throw Error('NEWTAKE_OUTPUT_SPEC_MISMATCH');
  }
  return { width, height, seconds };
}
export async function inspectNewtakeVideo(bytes: Buffer, ratio: NewtakeRatio) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'newtake-'));
  try {
    const file = path.join(dir, 'video.mp4');
    await fs.writeFile(file, bytes);
    const { stdout } = await promisify(execFile)('ffprobe',
      ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file],
      { timeout: 30000, maxBuffer: 1024 * 1024 });
    return validateNewtakeFacts(JSON.parse(stdout), ratio);
  } catch { throw Error('NEWTAKE_OUTPUT_SPEC_MISMATCH'); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}
