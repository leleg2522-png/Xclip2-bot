import { SeaviClient } from './seavi-client';
import { SeaviKeyPool, withSeaviCredential } from './seavi-key-pool';

export const SEAVI_KLING_P2 = {
  modelId: 'mc26pro_server25',
  maxImageBytes: 4 * 1024 * 1024,
  maxVideoBytes: 4 * 1024 * 1024,
  minReferenceSeconds: 3,
  maxReferenceSeconds: 30,
  maxPromptChars: 15_000,
  salePrice: 4_000,
} as const;

export function validateSeaviKlingP2Media(input: {
  imageBytes: number;
  imageMime: string;
  videoBytes: number;
  videoMime: string;
  videoSeconds: number;
  prompt: string;
}) {
  if (!Number.isSafeInteger(input.imageBytes) || input.imageBytes < 1
    || input.imageBytes > SEAVI_KLING_P2.maxImageBytes) throw new Error('SEAVI_IMAGE_SIZE_INVALID');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(input.imageMime)) {
    throw new Error('SEAVI_IMAGE_TYPE_INVALID');
  }
  if (!Number.isSafeInteger(input.videoBytes) || input.videoBytes < 1
    || input.videoBytes > SEAVI_KLING_P2.maxVideoBytes) throw new Error('SEAVI_VIDEO_SIZE_INVALID');
  if (!['video/mp4', 'video/quicktime', 'video/webm'].includes(input.videoMime)) {
    throw new Error('SEAVI_VIDEO_TYPE_INVALID');
  }
  if (!Number.isFinite(input.videoSeconds)
    || input.videoSeconds < SEAVI_KLING_P2.minReferenceSeconds
    || input.videoSeconds > SEAVI_KLING_P2.maxReferenceSeconds) {
    throw new Error('SEAVI_VIDEO_DURATION_INVALID');
  }
  if (typeof input.prompt !== 'string' || input.prompt.length > SEAVI_KLING_P2.maxPromptChars) {
    throw new Error('SEAVI_PROMPT_TOO_LONG');
  }
}

export async function generateSeaviKlingP2(
  input: { imageUrl: string; videoUrl: string; prompt: string },
  pool: SeaviKeyPool,
  options: {
    onStatus?: (status: 'queued' | 'processing') => void;
    clientFor?: (key: string) => Pick<SeaviClient, 'generateMotionControl'>;
  } = {},
) {
  const clientFor = options.clientFor ?? (key => new SeaviClient(key));
  return withSeaviCredential(pool, (credential, accepted) =>
    clientFor(credential.key).generateMotionControl(
      input,
      accepted,
      options.onStatus,
    ));
}
