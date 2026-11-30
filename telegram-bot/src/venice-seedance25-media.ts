import sharp from 'sharp';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const exec = promisify(execFile);
const INPUT_LIMIT = 19 * 1024 * 1024;
export type VeniceMediaKind = 'image' | 'video' | 'audio';

/** Re-encode validated bytes into Venice-supported formats; never expose Telegram URLs. */
export async function prepareVeniceReference(bytes: Buffer, kind: VeniceMediaKind) {
  if (!bytes.length || bytes.length > INPUT_LIMIT) throw Error('VENICE_MEDIA_SIZE_LIMIT');
  if (kind === 'image') {
    const buffer = await sharp(bytes).rotate().png().toBuffer();
    const facts = await sharp(buffer).metadata();
    const width = facts.width ?? 0, height = facts.height ?? 0;
    if (Math.min(width, height) < 300 || width / height <= 0.4 || width / height >= 2.5) {
      throw Error('VENICE_INVALID_IMAGE');
    }
    if (buffer.length > INPUT_LIMIT) throw Error('VENICE_MEDIA_SIZE_LIMIT');
    return { buffer, duration: undefined };
  }
  const dir = await mkdtemp(join(tmpdir(), 'venice-ref-'));
  try {
    const input = join(dir, 'input'), output = join(dir, kind === 'audio' ? 'ref.mp3' : 'ref.mp4');
    await writeFile(input, bytes);
    const { stdout } = await exec('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', input],
      { timeout: 15_000, maxBuffer: 1024 * 1024 });
    const facts = JSON.parse(stdout), duration = Number(facts.format?.duration);
    if (!facts.streams?.some((stream: any) => stream.codec_type === kind)
      || !Number.isFinite(duration) || duration < 2 || duration > 30) {
      throw Error('VENICE_REFERENCE_DURATION_LIMIT');
    }
    const encoding = kind === 'audio'
      ? ['-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', '192k']
      : ['-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'fast',
        '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart'];
    await exec('ffmpeg', ['-nostdin', '-y', '-i', input, ...encoding, output],
      { timeout: 120_000, maxBuffer: 1024 * 1024 });
    const buffer = await readFile(output);
    const max = kind === 'audio' ? 15 * 1024 * 1024 : INPUT_LIMIT;
    if (!buffer.length || buffer.length > max) throw Error('VENICE_MEDIA_SIZE_LIMIT');
    return { buffer, duration };
  } finally { await rm(dir, { recursive: true, force: true }); }
}
