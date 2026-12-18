import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { newtakeModel, type NewtakeRatio, type NewtakeVideoInput } from './newtake-video';
export function validateNewtakeFacts(probe: any, ratio: NewtakeRatio,
  options: { shortEdge?: number; minShortEdge?: number; expectedAspect?: number;
    requireAudio?: boolean; duration?: number } = {}) {
  const video = probe.streams?.find((s: any) => s.codec_type === 'video');
  const width = Number(video?.width), height = Number(video?.height), seconds = Number(probe.format?.duration);
  const [ratioWidth, ratioHeight] = ratio === 'auto' ? [NaN, NaN] : ratio.split(':').map(Number);
  const expected = ratio === 'auto' ? Number(options.expectedAspect) : ratioWidth / ratioHeight;
  const shortEdge = Math.min(width, height);
  const validShortEdge = options.minShortEdge !== undefined
    ? shortEdge >= options.minShortEdge
    : shortEdge === (options.shortEdge ?? 480);
  if (!Number.isInteger(width) || !Number.isInteger(height) || !validShortEdge
    || !Number.isFinite(expected)
    || Math.abs(width / height / expected - 1) > 0.04 || !Number.isFinite(seconds)
    || Math.abs(seconds - (options.duration ?? 30)) > 0.5
    || ((options.requireAudio ?? true) && !probe.streams.some((s: any) => s.codec_type === 'audio'))) {
    throw Error('NEWTAKE_OUTPUT_SPEC_MISMATCH');
  }
  return { width, height, seconds };
}
async function probeNewtakeFile(file: string) {
  const { stdout } = await promisify(execFile)('ffprobe',
    ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file],
    { timeout: 30000, maxBuffer: 1024 * 1024 });
  return JSON.parse(stdout);
}
/** A MAGI result is never delivered as native 1080p if finishing fails. */
export async function prepareNewtakeDelivery(bytes: Buffer, input: NewtakeVideoInput): Promise<Buffer> {
  const config = newtakeModel(input.model);
  if (input.model === 'kling21_p2') {
    const image = input.images[0];
    if (!image) throw Error('NEWTAKE_OUTPUT_SPEC_MISMATCH');
    await inspectNewtakeVideo(bytes, 'auto', input.duration ?? config.duration, {
      minShortEdge: 1080, expectedAspect: image.width / image.height, requireAudio: false,
    });
    return bytes;
  }
  if (config.resolution.toLowerCase() === '480p') {
    await inspectNewtakeVideo(bytes, input.ratio, input.duration ?? config.duration, {
      shortEdge: 480,
      requireAudio: config.audio,
    });
    return bytes;
  }
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'newtake-magi-'));
  try {
    const source = path.join(dir, 'source.mp4'), output = path.join(dir, '480p.mp4');
    await fs.writeFile(source, bytes);
    const before = await probeNewtakeFile(source);
    const duration = input.duration ?? config.duration;
    validateNewtakeFacts(before, input.ratio, { shortEdge: 1080, requireAudio: false, duration });
    const hasAudio = before.streams.some((s: any) => s.codec_type === 'audio');
    const scale = input.ratio === '16:9' ? '-2:480' : input.ratio === '9:16' ? '480:-2' : '480:480';
    await promisify(execFile)('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-i', source,
      '-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale=${scale}`,
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '2',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output,
    ], { timeout: 180000, maxBuffer: 1024 * 1024 });
    validateNewtakeFacts(await probeNewtakeFile(output), input.ratio, { requireAudio: hasAudio, duration });
    return await fs.readFile(output);
  } catch { throw Error('NEWTAKE_MAGI_FINISHING_FAILED'); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}
export async function inspectNewtakeVideo(
  bytes: Buffer,
  ratio: NewtakeRatio,
  duration = 30,
  options: { shortEdge?: number; minShortEdge?: number; expectedAspect?: number; requireAudio?: boolean } = {},
) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'newtake-'));
  try {
    const file = path.join(dir, 'video.mp4');
    await fs.writeFile(file, bytes);
    return validateNewtakeFacts(await probeNewtakeFile(file), ratio, { ...options, duration });
  } catch { throw Error('NEWTAKE_OUTPUT_SPEC_MISMATCH'); }
  finally { await fs.rm(dir, { recursive: true, force: true }); }
}
