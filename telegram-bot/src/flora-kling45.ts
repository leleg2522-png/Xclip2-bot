export const FLORA_KLING45_DURATION_SECONDS = 45;
export const FLORA_KLING45_RESOLUTION = '480p';
export const FLORA_KLING45_MAX_PROMPT_CHARS = 5_000;
export const FLORA_KLING45_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] as const;
export type FloraKling45Ratio = typeof FLORA_KLING45_RATIOS[number];
export type FloraKling45Mode = 'text-to-video' | 'image-to-video' | 'first-last-frame-to-video';

type CatalogParam = {
  name?: string;
  type?: string;
  items?: { type?: string };
  options?: Array<{ value?: unknown }>;
};
type CatalogModel = {
  model_id?: string;
  name?: string;
  display_name?: string;
  type?: string;
  capabilities?: string[];
  params?: CatalogParam[];
};
export type FloraKling45Workspace = { workspaceId: string; projectId: string };
export type FloraKling45Frame = { buffer: Buffer; name: string; mime: string };
export type FloraKling45Params = {
  duration: '45';
  resolution: '480p';
  aspect_ratio?: FloraKling45Ratio;
  image_url?: string;
  image_urls?: string[];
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

function values(row: CatalogModel, name: string): string[] {
  const param = row.params?.find(item => item.name === name);
  return Array.isArray(param?.options) ? param.options.map(option => String(option.value)) : [];
}

function supportsArrayOfStrings(row: CatalogModel, name: string): boolean {
  const param = row.params?.find(item => item.name === name);
  return param?.type === 'string[]' || (param?.type === 'array' && param.items?.type === 'string');
}

export function resolveFloraKling45Model(
  rawCatalog: unknown,
  mode: FloraKling45Mode,
  ratio: FloraKling45Ratio,
): string {
  if (!(FLORA_KLING45_RATIOS as readonly string[]).includes(ratio)) throw Error('FLORA_KLING45_INVALID_RATIO');
  const candidates = catalogRows(rawCatalog).filter(row =>
    row.type === 'video'
    && String(row.name ?? row.display_name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'kling45preview'
    && row.capabilities?.includes(mode));
  for (const row of candidates) {
    if (!row.model_id?.trim()
      || !values(row, 'duration').includes(String(FLORA_KLING45_DURATION_SECONDS))
      || !values(row, 'resolution').includes(FLORA_KLING45_RESOLUTION)) continue;
    if (mode === 'text-to-video' && !values(row, 'aspect_ratio').includes(ratio)) continue;
    if (mode === 'image-to-video' && !row.params?.some(param => param.name === 'image_url' && param.type === 'string')) continue;
    if (mode === 'first-last-frame-to-video' && !supportsArrayOfStrings(row, 'image_urls')) continue;
    return row.model_id;
  }
  throw Error('FLORA_KLING45_MODEL_UNAVAILABLE');
}

export function buildFloraKling45Params(
  mode: FloraKling45Mode,
  ratio: FloraKling45Ratio,
  imageUrls: string[] = [],
): FloraKling45Params {
  if (!(FLORA_KLING45_RATIOS as readonly string[]).includes(ratio)) throw Error('FLORA_KLING45_INVALID_RATIO');
  if (mode === 'text-to-video') {
    if (imageUrls.length) throw Error('FLORA_KLING45_INVALID_REFERENCES');
    return { duration: '45', resolution: '480p', aspect_ratio: ratio };
  }
  if (mode === 'image-to-video') {
    if (imageUrls.length !== 1 || !imageUrls[0]?.trim()) throw Error('FLORA_KLING45_INVALID_REFERENCES');
    return { duration: '45', resolution: '480p', image_url: imageUrls[0] };
  }
  if (mode === 'first-last-frame-to-video') {
    if (imageUrls.length !== 2 || imageUrls.some(url => !url?.trim())) throw Error('FLORA_KLING45_INVALID_REFERENCES');
    return { duration: '45', resolution: '480p', image_urls: imageUrls };
  }
  throw Error('FLORA_KLING45_INVALID_MODE');
}

export interface FloraKling45Api {
  getKey(skip: Set<string>): Promise<string | null>;
  markDead(key: string): Promise<void>;
  workspace(key: string): Promise<FloraKling45Workspace>;
  models(key: string): Promise<unknown>;
  upload(key: string, workspaceId: string, frame: FloraKling45Frame): Promise<string>;
  generate(key: string, workspace: FloraKling45Workspace, modelId: string, params: FloraKling45Params, prompt: string): Promise<string>;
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
  return /^(?:FLORA_NO_(?:WORKSPACE|PROJECT)|FLORA_KLING45_MODEL_UNAVAILABLE):/.test(messageOf(error))
    || messageOf(error) === 'FLORA_KLING45_MODEL_UNAVAILABLE';
}

/** Use the account's live catalog and never replay an accepted or ambiguous paid submit. */
export async function generateFloraKling45(
  input: { prompt: string; ratio: FloraKling45Ratio; frames: FloraKling45Frame[] },
  api: FloraKling45Api,
): Promise<{ runId: string; url: string }> {
  const prompt = input.prompt.trim();
  if (!prompt || [...prompt].length > FLORA_KLING45_MAX_PROMPT_CHARS) throw Error('FLORA_KLING45_INVALID_PROMPT');
  if (!Array.isArray(input.frames) || input.frames.length > 2) throw Error('FLORA_KLING45_INVALID_REFERENCES');
  const mode: FloraKling45Mode = input.frames.length === 0 ? 'text-to-video'
    : input.frames.length === 1 ? 'image-to-video' : 'first-last-frame-to-video';
  const skipped = new Set<string>();

  for (let attempt = 0; attempt < 100; attempt++) {
    const key = await api.getKey(skipped);
    if (!key) throw Error('FLORA_KLING45_UNAVAILABLE');
    skipped.add(key);
    let stage: 'setup' | 'catalog' | 'upload' | 'submit' | 'run' = 'setup';
    let accepted = false;
    try {
      const workspace = await api.workspace(key);
      stage = 'catalog';
      const modelId = resolveFloraKling45Model(await api.models(key), mode, input.ratio);
      const imageUrls: string[] = [];
      for (const frame of input.frames) {
        stage = 'upload';
        imageUrls.push(await api.upload(key, workspace.workspaceId, frame));
      }
      const params = buildFloraKling45Params(mode, input.ratio, imageUrls);
      stage = 'submit';
      await api.status?.('⏳ Kling 4.5 sedang membuat video 45 detik · 480p...');
      const runId = await api.generate(key, workspace, modelId, params, prompt);
      if (typeof runId !== 'string' || !runId.trim()) throw Error('FLORA_KLING45_SUBMIT_UNCERTAIN');
      accepted = true;
      stage = 'run';
      const url = await api.poll(key, runId, 30 * 60 * 1000);
      if (typeof url !== 'string' || !url.startsWith('https://')) throw Error('FLORA_KLING45_OUTPUT_INVALID');
      return { runId, url };
    } catch (error) {
      const exhausted = api.exhausted(error);
      if (exhausted) await api.markDead(key).catch(() => {});
      if (accepted || stage === 'run') throw error;
      if (stage === 'submit') {
        if (!api.submitRejected(error)) throw Error('FLORA_KLING45_SUBMIT_UNCERTAIN');
        continue;
      }
      if (exhausted || isSetupOrModelError(error)) continue;
      throw error;
    }
  }
  throw Error('FLORA_KLING45_UNAVAILABLE');
}
