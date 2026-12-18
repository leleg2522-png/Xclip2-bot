import { createHash } from 'node:crypto';
import { newtakeProposal, type NewtakeVideoInput, type NewtakeAsset } from './newtake-video';
export interface NewtakeAuth { accessToken: string; webid: string; providerAccountId: string; power: number }
export interface NewtakeProgress { status: number; taskResult?: unknown; progressPercent?: number; failedCategory?: string }
export class NewtakeVideoApi {
  constructor(private readonly send: typeof fetch = fetch, private readonly sleep = (ms: number) => new Promise(r => setTimeout(r, ms))) {}
  private async request(auth: NewtakeAuth, path: string, body: unknown, bridge = false) {
    const r = await this.send((bridge ? 'https://bridge.newtake.tv' : 'https://api.newtake.tv') + path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
      headers: { 'content-type': 'application/json', token: auth.accessToken,
        ...(auth.webid ? { webid: auth.webid } : {}), origin: 'https://www.newtake.ai',
        referer: 'https://www.newtake.ai/', 'x-language': 'en', 'user-agent': 'Mozilla/5.0' },
      body: JSON.stringify(body),
    });
    let result: any;
    try { result = await r.json(); } catch { throw Error('NEWTAKE_INVALID_RESPONSE'); }
    if (!r.ok || result.code !== 0) throw Error('NEWTAKE_UPSTREAM_UNAVAILABLE');
    return result.data;
  }
  async prepare(auth: NewtakeAuth, input: NewtakeVideoInput, requestId: string) {
    if (!/^[A-Za-z0-9-]+$/.test(auth.providerAccountId)) throw Error('NEWTAKE_INVALID_ACCOUNT_NAMESPACE');
    const assets: NewtakeAsset[] = [];
    for (const image of input.images) {
      const bytes = Buffer.from(image.bytes, 'base64'), sha = createHash('sha1').update(bytes).digest('hex');
      const signed = await this.request(auth, '/gateway/oss-server-api/oss-service/api/oss/pre-sign/4',
        { path: `upload-images/${auth.providerAccountId}/${sha}.jpg`, contentType: 'image/jpeg' }, true);
      const oss = new URL(signed.ossUrl);
      if (oss.protocol !== 'https:' || oss.username || oss.password || !oss.hostname.endsWith('.aliyuncs.com')) {
        throw Error('NEWTAKE_UNEXPECTED_UPLOAD_HOST');
      }
      assertNewtakeMediaUrl(signed.cdnUrl);
      const uploaded = await this.send(oss, { method: 'PUT', redirect: 'error', body: bytes,
        headers: { 'content-type': 'image/jpeg' }, signal: AbortSignal.timeout(60000) });
      if (!uploaded.ok) throw Error('NEWTAKE_UPLOAD_FAILED');
      if (input.model === 'kling21_p2') {
        assets.push({ url: signed.cdnUrl, width: image.width, height: image.height });
        continue;
      }
      const asset = await this.request(auth, '/api/third_asset/create',
        { assetUrl: signed.cdnUrl, assetType: 'image', force: false, version: 1 });
      if (typeof asset.uuid !== 'string' || !asset.uuid) throw Error('NEWTAKE_ASSET_MISSING');
      let id: string | undefined;
      for (let attempt = 0; attempt < 20; attempt++) {
        const checked = await this.request(auth, '/api/third_asset/check', { uuids: [asset.uuid] });
        const item = checked.list?.find((x: any) => x.uuid === asset.uuid);
        if (item?.status === 1 && typeof item.assetId === 'string' && item.assetId) { id = item.assetId; break; }
        await this.sleep(3000);
      }
      if (!id) throw Error('NEWTAKE_ASSET_NOT_READY');
      assets.push({ url: signed.cdnUrl, id, width: image.width, height: image.height });
    }
    return newtakeProposal(input, assets, requestId);
  }
  async quote(auth: NewtakeAuth, proposal: unknown) {
    const data = await this.request(auth, '/api/task/generation/power/calculator', proposal);
    if (typeof data?.power !== 'number' || !Number.isFinite(data.power)) throw Error('NEWTAKE_INVALID_QUOTE');
    return data.power;
  }
  /** Exactly one paid POST; no automatic retry, including explicit rejection. */
  async submit(auth: NewtakeAuth, proposal: unknown) {
    const r = await this.send('https://api.newtake.tv/api/task/generation/create', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
      headers: { 'content-type': 'application/json', token: auth.accessToken,
        ...(auth.webid ? { webid: auth.webid } : {}), origin: 'https://www.newtake.ai',
        referer: 'https://www.newtake.ai/', 'x-language': 'en' }, body: JSON.stringify(proposal),
    });
    return { http: r.status, raw: await r.text() };
  }
  async progress(auth: NewtakeAuth, taskId: string): Promise<NewtakeProgress> {
    const data = await this.request(auth, '/api/task/generation/progress', { taskIds: [taskId] });
    const item = data?.progresses?.find((p: any) => p.taskId === taskId);
    if (!item || ![0, 1, 2, 3].includes(item.status)) throw Error('NEWTAKE_PROGRESS_UNAVAILABLE');
    return item;
  }
}
export function assertNewtakeMediaUrl(raw: unknown): URL {
  if (typeof raw !== 'string') throw Error('NEWTAKE_MEDIA_MISSING');
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password
    || !['newtake.cloud', 'liblib.cloud', 'liblib.art'].some(h => url.hostname === h || url.hostname.endsWith('.' + h))) {
    throw Error('NEWTAKE_UNEXPECTED_MEDIA_HOST');
  }
  return url;
}
export function newtakeResultUrl(result: any) {
  const parsed = typeof result === 'string' ? JSON.parse(result) : result;
  return assertNewtakeMediaUrl(parsed?.videos?.[0]?.previewPath).href;
}
