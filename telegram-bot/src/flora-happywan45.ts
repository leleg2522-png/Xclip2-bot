export const FLORA_HAPPYWAN45_DURATION_SECONDS = 45;
export const FLORA_HAPPYWAN45_RESOLUTION = '480p';
export const FLORA_HAPPYWAN45_MAX_PROMPT_CHARS = 5_000;
export const FLORA_HAPPYWAN45_RATIOS = ['auto', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;
export type FloraHappyWan45Ratio = typeof FLORA_HAPPYWAN45_RATIOS[number];
export type FloraHappyWan45Mode = 'text-to-video' | 'image-to-video';

type CatalogParam = {
  name?: string;
  type?: string;
  items?: { type?: string };
  options?: Array<{ value?: unknown }>;
  required?: boolean;
  default?: unknown;
};

type CatalogModel = {
  model_id?: string;
  name?: string;
  display_name?: string;
  type?: string;
  capabilities?: string[];
  params?: CatalogParam[];
};

export type FloraHappyWan45Workspace = { workspaceId: string; projectId: string };
export type FloraHappyWan45Params = {
  duration: '45';
  resolution: '480p';
  aspect_ratio: FloraHappyWan45Ratio;
  image_url?: string;
  audio?: true;
};

function catalogRows(raw: unknown): CatalogModel[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const value = raw as { models?: unknown; data?: unknown };
    if (Array.isArray(value.models)) return value.models as CatalogModel[];
    if (Array.isArray(value.data)) return value.data as CatalogModel[];
  }
  return [];
}

function normalizedName(row: CatalogModel): string {
  return String(row.name ?? row.display_name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function paramValues(row: CatalogModel, name: string): string[] {
  const param = row.params?.find(item => item.name === name);
  return Array.isArray(param?.options) ? param.options.map(option => String(option.value)) : [];
}

export function resolveFloraHappyWan45Model(
  rawCatalog: unknown,
  mode: FloraHappyWan45Mode,
  ratio: FloraHappyWan45Ratio,
): { modelId: string; audio: boolean } {
  if (!(FLORA_HAPPYWAN45_RATIOS as readonly string[]).includes(ratio)) {
    throw Error('FLORA_HAPPYWAN45_INVALID_RATIO');
  }
  const candidates = catalogRows(rawCatalog).filter(row =>
    row.type === 'video'
    && normalizedName(row) === 'happywan'
    && row.capabilities?.includes(mode));
  for (const row of candidates) {
    if (!row.model_id?.trim() || !Array.isArray(row.params)
      || !paramValues(row, 'duration').includes(String(FLORA_HAPPYWAN45_DURATION_SECONDS))
      || !paramValues(row, 'resolution').includes(FLORA_HAPPYWAN45_RESOLUTION)
      || !paramValues(row, 'aspect_ratio').includes(ratio)) continue;
    if (mode === 'image-to-video'
      && !row.params.some(param => param.name === 'image_url' && param.type === 'string')) continue;
    const expected = new Set([
      'duration', 'resolution', 'aspect_ratio', 'audio',
      ...(mode === 'image-to-video' ? ['image_url'] : []),
    ]);
    if (row.params.some(param => param.required && param.default == null && !expected.has(String(param.name)))) {
      continue;
    }
    const audioParam = row.params.find(param => param.name === 'audio');
    return { modelId: row.model_id, audio: audioParam?.type === 'bool' };
  }
  throw Error(candidates.length
    ? 'FLORA_HAPPYWAN45_UNSUPPORTED_PARAMETERS'
    : 'FLORA_HAPPYWAN45_MODEL_UNAVAILABLE');
}

export function buildFloraHappyWan45Params(
  mode: FloraHappyWan45Mode,
  ratio: FloraHappyWan45Ratio,
  imageUrl?: string,
  includeAudio = true,
): FloraHappyWan45Params {
  if (!(FLORA_HAPPYWAN45_RATIOS as readonly string[]).includes(ratio)) {
    throw Error('FLORA_HAPPYWAN45_INVALID_RATIO');
  }
  if (mode === 'image-to-video' && (!imageUrl || !imageUrl.startsWith('https://'))) {
    throw Error('FLORA_HAPPYWAN45_IMAGE_REQUIRED');
  }
  if (mode === 'text-to-video' && imageUrl) throw Error('FLORA_HAPPYWAN45_UNEXPECTED_IMAGE');
  return {
    duration: '45',
    resolution: '480p',
    aspect_ratio: ratio,
    ...(mode === 'image-to-video' ? { image_url: imageUrl } : {}),
    ...(includeAudio ? { audio: true as const } : {}),
  };
}

export interface FloraHappyWan45Api {
  getKey(skip: Set<string>): Promise<string | null>;
  markDead(key: string): Promise<void>;
  workspace(key: string): Promise<FloraHappyWan45Workspace>;
  models(key: string): Promise<unknown>;
  upload(key: string, workspaceId: string, image: { buffer: Buffer; name: string; mime: string }): Promise<string>;
  generate(
    key: string,
    workspace: FloraHappyWan45Workspace,
    modelId: string,
    params: FloraHappyWan45Params,
    prompt: string,
  ): Promise<string>;
  poll(key: string, runId: string, maxMs: number): Promise<string>;
  exhausted(error: unknown): boolean;
  submitRejected(error: unknown): boolean;
  status?(text: string): Promise<void>;
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return '';
}

function isSetupOrModelError(error: unknown): boolean {
  return /^(?:FLORA_NO_(?:WORKSPACE|PROJECT)|FLORA_HAPPYWAN45_(?:MODEL_UNAVAILABLE|UNSUPPORTED_PARAMETERS))(?::|$)/
    .test(messageOf(error));
}

/** Resolve each key's catalog independently and never replay an accepted or ambiguous submit. */
export async function generateFloraHappyWan45(
  input: {
    prompt: string;
    ratio: FloraHappyWan45Ratio;
    image?: { buffer: Buffer; name: string; mime: string };
  },
  api: FloraHappyWan45Api,
): Promise<{ runId: string; url: string }> {
  const prompt = input.prompt.trim();
  if (!prompt || [...prompt].length > FLORA_HAPPYWAN45_MAX_PROMPT_CHARS) {
    throw Error('FLORA_HAPPYWAN45_INVALID_PROMPT');
  }
  if (input.image && (!input.image.buffer.length || !input.image.name || !input.image.mime)) {
    throw Error('FLORA_HAPPYWAN45_INVALID_IMAGE');
  }
  const mode: FloraHappyWan45Mode = input.image ? 'image-to-video' : 'text-to-video';
  const skipped = new Set<string>();

  for (let attempt = 0; attempt < 100; attempt++) {
    const key = await api.getKey(skipped);
    if (!key) throw Error('FLORA_HAPPYWAN45_UNAVAILABLE');
    skipped.add(key);
    let stage: 'setup' | 'catalog' | 'upload' | 'submit' | 'run' = 'setup';
    let accepted = false;
    try {
      const workspace = await api.workspace(key);
      stage = 'catalog';
      const contract = resolveFloraHappyWan45Model(await api.models(key), mode, input.ratio);
      let imageUrl: string | undefined;
      if (input.image) {
        stage = 'upload';
        imageUrl = await api.upload(key, workspace.workspaceId, input.image);
        if (!imageUrl.startsWith('https://')) throw Error('FLORA_HAPPYWAN45_IMAGE_UPLOAD_FAILED');
      }
      const params = buildFloraHappyWan45Params(mode, input.ratio, imageUrl, contract.audio);
      stage = 'submit';
      await api.status?.('⏳ HappyWAN sedang membuat video 45 detik · 480p...');
      const runId = await api.generate(key, workspace, contract.modelId, params, prompt);
      if (typeof runId !== 'string' || !runId.trim()) throw Error('FLORA_HAPPYWAN45_SUBMIT_UNCERTAIN');
      accepted = true;
      stage = 'run';
      const url = await api.poll(key, runId, 30 * 60 * 1000);
      if (typeof url !== 'string' || !url.startsWith('https://')) throw Error('FLORA_HAPPYWAN45_OUTPUT_INVALID');
      return { runId, url };
    } catch (error) {
      const exhausted = api.exhausted(error);
      if (exhausted) await api.markDead(key).catch(() => {});
      if (accepted || stage === 'run') throw error;
      if (stage === 'submit') {
        if (!api.submitRejected(error)) throw Error('FLORA_HAPPYWAN45_SUBMIT_UNCERTAIN');
        continue;
      }
      if (exhausted || isSetupOrModelError(error)) continue;
      throw error;
    }
  }
  throw Error('FLORA_HAPPYWAN45_UNAVAILABLE');
}
