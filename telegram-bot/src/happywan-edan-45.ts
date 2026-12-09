import { randomUUID } from 'node:crypto';

export const HAPPYWAN_45_ASPECT_RATIOS = ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'] as const;
export type HappyWan45AspectRatio = typeof HAPPYWAN_45_ASPECT_RATIOS[number];

export const HAPPYWAN_EDAN_45 = {
  label: 'HappyWAN 45s',
  model: 'happy-wan-480p',
  duration: 45,
  resolution: '480p',
  defaultAspectRatio: '9:16' as HappyWan45AspectRatio,
  aspectRatios: HAPPYWAN_45_ASPECT_RATIOS,
  maxImages: 10,
  maxImageBytes: 10 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
  maxPromptChars: 25_000,
  pollTimeoutMs: 25 * 60 * 1000,
} as const;

export type EdanHappyWanImage = { buffer: Buffer; name: string; mime: string };
export type EdanHappyWanAsset = { type: string; url: string; name?: string; size?: number };
type Cookie = { id: number; cookie: string };

type Dependencies = {
  cookies(): Promise<Cookie[]>;
  markDead(id: number): Promise<void>;
  upload(cookie: string, image: EdanHappyWanImage): Promise<EdanHappyWanAsset>;
  submit(cookie: string, body: ReturnType<typeof happyWanEdan45Request>): Promise<string>;
  poll(cookie: string, jobId: string): Promise<string>;
  onStatus?(stage: 'upload' | 'submit' | 'poll'): void;
};

export function isHappyWan45AspectRatio(value: unknown): value is HappyWan45AspectRatio {
  return typeof value === 'string' && (HAPPYWAN_45_ASPECT_RATIOS as readonly string[]).includes(value);
}

export function validateHappyWan45Prompt(raw: string): string {
  const prompt = raw.replace(/\r\n?/g, '\n').trim();
  if (!prompt) {
    throw new Error('Prompt tidak boleh kosong. Kirim deskripsi video atau file .txt UTF-8.');
  }
  if (prompt.length > HAPPYWAN_EDAN_45.maxPromptChars) {
    throw new Error(
      `Prompt terlalu panjang (${prompt.length.toLocaleString('id-ID')} karakter). ` +
      `Maksimal ${HAPPYWAN_EDAN_45.maxPromptChars.toLocaleString('id-ID')} karakter.`,
    );
  }
  return prompt;
}

function isEdanbotAssetUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'edanbot.digital'
      && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function happyWanEdan45Request(
  prompt: string,
  aspectRatio: HappyWan45AspectRatio,
  assets: EdanHappyWanAsset[],
) {
  const text = validateHappyWan45Prompt(prompt);
  if (!isHappyWan45AspectRatio(aspectRatio)) {
    throw new Error('EDANBOT_HAPPYWAN_45_INVALID_RATIO');
  }
  if (assets.length > HAPPYWAN_EDAN_45.maxImages
    || new Set(assets.map(asset => asset.url)).size !== assets.length
    || assets.some(asset => asset.type !== 'image' || !isEdanbotAssetUrl(asset.url))) {
    throw new Error('EDANBOT_HAPPYWAN_45_INVALID_REFERENCES');
  }
  return {
    model: HAPPYWAN_EDAN_45.model,
    request_id: `${randomUUID()}-0`,
    fields: {
      prompt: text,
      aspect_ratio: aspectRatio,
      duration: HAPPYWAN_EDAN_45.duration,
      resolution: HAPPYWAN_EDAN_45.resolution,
      reference_images: assets.map(asset => asset.url),
    },
  };
}

function isAuthFailure(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === 401 || status === 403;
}

export async function generateHappyWanEdan45(
  prompt: string,
  aspectRatio: HappyWan45AspectRatio,
  images: EdanHappyWanImage[],
  deps: Dependencies,
) {
  const text = validateHappyWan45Prompt(prompt);
  if (!isHappyWan45AspectRatio(aspectRatio)) {
    throw new Error('EDANBOT_HAPPYWAN_45_INVALID_RATIO');
  }
  const totalBytes = images.reduce((sum, image) => sum + image.buffer.length, 0);
  if (images.length > HAPPYWAN_EDAN_45.maxImages
    || images.some(image => !image.buffer.length || image.buffer.length > HAPPYWAN_EDAN_45.maxImageBytes)
    || totalBytes > HAPPYWAN_EDAN_45.maxTotalBytes) {
    throw new Error('EDANBOT_HAPPYWAN_45_INVALID_REFERENCES');
  }

  const cookies = await deps.cookies();
  if (!cookies.length) throw new Error('EDANBOT_NO_COOKIE');
  for (const entry of cookies) {
    let jobId: string | undefined;
    try {
      const assets: EdanHappyWanAsset[] = [];
      if (images.length > 0) {
        deps.onStatus?.('upload');
        for (const image of images) {
          assets.push(await deps.upload(entry.cookie, image));
        }
      }
      const body = happyWanEdan45Request(text, aspectRatio, assets);
      deps.onStatus?.('submit');
      jobId = await deps.submit(entry.cookie, body);
      if (typeof jobId !== 'string' || !/^[a-zA-Z0-9_-]{1,200}$/.test(jobId)) {
        jobId = undefined;
        throw new Error('EDANBOT_HAPPYWAN_45_NO_JOB_ID');
      }
      deps.onStatus?.('poll');
      const url = await deps.poll(entry.cookie, jobId);
      if (!url || new URL(url).protocol !== 'https:') {
        throw new Error('EDANBOT_HAPPYWAN_45_NO_RESULT');
      }
      return { url, jobId };
    } catch (error) {
      if (isAuthFailure(error)) {
        await deps.markDead(entry.id).catch(() => {});
        if (!jobId) continue;
      }
      if (jobId) {
        throw new Error(`EDANBOT_HAPPYWAN_45_ACCEPTED_JOB_FAILED ${jobId}`, { cause: error });
      }
      throw error;
    }
  }
  throw new Error('EDANBOT_NO_VALID_COOKIE');
}
