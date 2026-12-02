import sharp from 'sharp';
import type { Seedance12Image } from './seedance12';

/** Independent of the paused Flash Duo pipeline; preserve framing and proportions. */
export async function normalizeSeedance12Reference(image: Seedance12Image): Promise<Seedance12Image> {
  const metadata = await sharp(image.buffer, { limitInputPixels: 40_000_000 }).metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '')) throw Error('SEEDANCE12_IMAGE_FORMAT');
  const { data, info } = await sharp(image.buffer, { limitInputPixels: 40_000_000 })
    .rotate().flatten({ background: '#f4f4f4' })
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .raw().toBuffer({ resolveWithObject: true });
  const width = Math.max(info.width, Math.ceil(info.height / 2.4));
  const height = Math.max(info.height, Math.ceil(info.width / 2.4));
  const left = Math.floor((width - info.width) / 2);
  const top = Math.floor((height - info.height) / 2);
  const scale = Math.max(1, 320 / Math.min(width, height));
  const padded = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  }).extend({
    left, right: width - info.width - left,
    top, bottom: height - info.height - top, background: '#f4f4f4',
  }).raw().toBuffer({ resolveWithObject: true });
  // Materialize padding before resize: Sharp otherwise schedules resize first.
  const buffer = await sharp(padded.data, {
    raw: { width: padded.info.width, height: padded.info.height, channels: padded.info.channels },
  }).resize({ width: Math.ceil(width * scale), height: Math.ceil(height * scale), fit: 'fill' })
    .jpeg({ quality: 92 }).toBuffer();
  return { buffer, name: image.name.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg' };
}
