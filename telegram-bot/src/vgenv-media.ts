import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { VgenvRatio } from './vgenv';

export function validateVgenvFacts(probe: any, ratio: VgenvRatio) {
  const video = probe.streams?.find((s: any) => s.codec_type === 'video');
  const seconds = Number(probe.format?.duration);
  const width = Number(video?.width), height = Number(video?.height);
  const expected = ratio === '9:16' ? 9 / 16 : ratio === '16:9' ? 16 / 9 : 1;
  if (!Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) !== 768
    || Math.abs(width / height / expected - 1) > 0.04 || !Number.isFinite(seconds)
    || seconds < 29.5 || seconds > 30.5) throw Error('VGENV_OUTPUT_SPEC_MISMATCH');
  return { width, height, seconds, audio: probe.streams.some((s: any) => s.codec_type === 'audio') };
}
export async function inspectVgenv(bytes: Buffer, ratio: VgenvRatio) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'vgenv-'));
  try {
    const file = path.join(dir, 'video.mp4');
    await fs.writeFile(file, bytes);
    const { stdout } = await promisify(execFile)('ffprobe', [
      '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file,
    ], { timeout: 30000, maxBuffer: 1024 * 1024 });
    return validateVgenvFacts(JSON.parse(stdout), ratio);
  } catch { throw Error('VGENV_OUTPUT_SPEC_MISMATCH'); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}
