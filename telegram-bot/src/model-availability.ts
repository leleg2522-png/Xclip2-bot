export type ModelControlItem = {
  key: string;
  label: string;
  group: 'Video' | 'Gambar' | 'Audio' | 'Chat' | 'Tools';
  callbacks: string[];
};

export const MODEL_CONTROL_ITEMS: readonly ModelControlItem[] = [
  { key: 'video_vela', label: 'Vela AI', group: 'Video', callbacks: ['mode_bvideo_vela'] },
  { key: 'video_muse', label: 'MUSE AI', group: 'Video', callbacks: ['mode_bvideo_muse'] },
  { key: 'video_muse2', label: 'MUSE 2 · 30 detik · 720p', group: 'Video', callbacks: ['mode_bvideo_muse2'] },
  { key: 'video_ltx_budget', label: 'LTX 2.5 Paket Hemat', group: 'Video', callbacks: ['mode_bvideo_deapi_ltx'] },
  { key: 'video_h3_budget', label: 'MiniMax H3 Turbo Paket Hemat', group: 'Video', callbacks: ['mode_bvideo_deapi_h3'] },
  { key: 'video_genjutsu', label: 'Genjutsu', group: 'Video', callbacks: ['mode_genjutsu'] },
  { key: 'video_heygen', label: 'Heygen Video', group: 'Video', callbacks: ['mode_har_heygen'] },
  { key: 'video_seedance2_mini', label: 'Seedance 2.0 Mini', group: 'Video', callbacks: ['mode_pi2v_seedance_2_mini'] },
  { key: 'video_seedance2_fast', label: 'Seedance 2.0 Fast', group: 'Video', callbacks: ['mode_pi2v_seedance_2_fast'] },
  { key: 'video_seedance2', label: 'Seedance 2.0', group: 'Video', callbacks: ['mode_pi2v_seedance_2'] },
  { key: 'video_seedance25_oneover', label: 'Seedance 2.5', group: 'Video', callbacks: ['mode_oneover_seedance25'] },
  { key: 'video_seedance25_12', label: 'Seedance 2.5 · 12 detik · 480p', group: 'Video', callbacks: ['mode_seedance12'] },
  { key: 'video_seedance25_flash', label: 'Seedance 2.5 Flash', group: 'Video', callbacks: ['mode_seedance25_flash', 'mode_seedance25_flash_edanbot'] },
  { key: 'video_seedance26_flash', label: 'Seedance 2.6', group: 'Video', callbacks: ['mode_seedance26_flash'] },
  { key: 'video_kling45_api_finder', label: 'Kling 4.5 · 45 detik · 480p', group: 'Video', callbacks: ['mode_api_finder_kling45'] },
  { key: 'video_seedance25_flash_30', label: 'Seedance 2.5 Flash 30 detik', group: 'Video', callbacks: ['mode_ntvideo'] },
  { key: 'video_seedance25_standard_30', label: 'Seedance 2.5 Biasa 30 detik', group: 'Video', callbacks: ['mode_ntvideo_standard'] },
  { key: 'video_magi_30', label: 'MAGI-2 15 detik', group: 'Video', callbacks: ['mode_ntvideo_magi'] },
  { key: 'video_seedance25_p3_i2v', label: 'Seedance 2.5 P3', group: 'Video', callbacks: ['mode_posbot_s25_i2v'] },
  { key: 'video_seedance25_edan_480', label: 'Seedance 2.5 P3 Hemat', group: 'Video', callbacks: ['mode_seedance25_edan_480'] },
  { key: 'video_seedance25_p2', label: 'Seedance 2.5 P2', group: 'Video', callbacks: ['mode_seedance25_p2'] },
  { key: 'video_seedance25_flash_p2_15', label: 'Seedance 2.5 Flash P2 · 15 detik', group: 'Video', callbacks: ['mode_seedance25_flash_p2_15'] },
  { key: 'video_seedance25_flash_p2_30', label: 'Seedance 2.5 Flash P2 · 30 detik', group: 'Video', callbacks: ['mode_seedance25_flash_p2_30'] },
  { key: 'video_seedance25_p4', label: 'SD 2,5 P4', group: 'Video', callbacks: ['mode_seedance25_p4'] },
  { key: 'video_seedance25_p3_r2v', label: 'Seedance 2.5 P3 R2V', group: 'Video', callbacks: ['mode_posbot_s25_r2v'] },
  { key: 'video_grok', label: 'Grok Imagine Video', group: 'Video', callbacks: ['mode_pi2v_grok_imagine'] },
  { key: 'video_creatify', label: 'Creatify Boreal', group: 'Video', callbacks: ['mode_pi2v_creatify_boreal'] },
  { key: 'video_ltx_pro', label: 'LTX 2.5 Pro', group: 'Video', callbacks: ['mode_pi2v_ltx_pro'] },
  { key: 'video_ltx_fast', label: 'LTX 2.5 Fast', group: 'Video', callbacks: ['mode_pi2v_ltx_fast'] },
  { key: 'video_pixverse', label: 'PixVerse v6', group: 'Video', callbacks: ['mode_pi2v_pixverse_v6'] },
  { key: 'video_pixverse_v7_fusion', label: 'PixVerse V7 Fusion', group: 'Video', callbacks: ['mode_pi2v_pixverse_v7_fusion'] },
  { key: 'video_kling_turbo', label: 'Kling v3 Turbo', group: 'Video', callbacks: ['mode_pi2v_kling_v3_turbo'] },
  { key: 'video_kling26', label: 'Kling v2.6 Pro', group: 'Video', callbacks: ['mode_pi2v_kling_v26_pro'] },
  { key: 'video_kling_v3', label: 'Kling v3 Pro', group: 'Video', callbacks: ['mode_pi2v_kling_v3'] },
  { key: 'video_kling4_i2v', label: 'Kling 4 Image-to-Video', group: 'Video', callbacks: ['mode_pi2v_kling_v4'] },
  { key: 'video_kling4_t2v', label: 'Kling 4 Text-to-Video', group: 'Video', callbacks: ['mode_pi2v_kling_v4_t2v'] },
  { key: 'video_kling4_pro', label: 'Kling 4 Pro Image-to-Video', group: 'Video', callbacks: ['mode_pi2v_kling_v4_regular'] },
  { key: 'video_kling4_frames', label: 'Kling 4 Pro Start-End Frame', group: 'Video', callbacks: ['mode_pi2v_kling_v4_frames'] },
  { key: 'video_kling45_i2v', label: 'Kling 4.5 Preview Image-to-Video', group: 'Video', callbacks: ['mode_pi2v_kling_v45_i2v'] },
  { key: 'video_kling45_t2v', label: 'Kling 4.5 Preview Text-to-Video', group: 'Video', callbacks: ['mode_pi2v_kling_v45_t2v'] },
  { key: 'video_kling_omni', label: 'Kling Omni', group: 'Video', callbacks: ['mode_pi2v_kling_omni'] },
  { key: 'video_china_minimax', label: 'ChinaAPI MiniMax H3', group: 'Video', callbacks: ['mode_china_minimax_h3'] },
  { key: 'video_wan', label: 'Wan 3.0', group: 'Video', callbacks: ['mode_pi2v_wan_v3'] },
  { key: 'video_happywan', label: 'HappyWAN', group: 'Video', callbacks: ['mode_pi2v_happywan'] },
  { key: 'video_happywan_45s', label: 'HappyWAN 43s', group: 'Video', callbacks: ['mode_happywan_45s'] },
  { key: 'video_mage_happywan_45s', label: 'HappyWAN 45s P2 · Newtake', group: 'Video', callbacks: ['mode_mage_happywan_45s'] },
  { key: 'video_flora_happywan45', label: 'HappyWAN 45 detik · 480p', group: 'Video', callbacks: ['mode_flora_happywan45'] },
  { key: 'video_mage_pixverse7', label: 'PixVerse 7 · Mage', group: 'Video', callbacks: ['mode_mage_pixverse7'] },
  { key: 'video_mage_seedance26_flash', label: 'Seedance 2.6 Flash', group: 'Video', callbacks: ['mode_mage_seedance26_flash'] },
  { key: 'video_minimax_uncensored', label: 'MiniMax H3 Uncensored', group: 'Video', callbacks: ['mode_flora_minimax_h3_480'] },
  { key: 'video_wan_uncensored', label: 'Wan 3.0 Uncensored', group: 'Video', callbacks: ['mode_flora_wan_v3_480'] },
  { key: 'video_seedance2_uncensored', label: 'Seedance 2 Uncensored', group: 'Video', callbacks: ['mode_flora_seedance_2_480'] },
  { key: 'video_seedance25_uncensored', label: 'Seedance 2.5 Uncensored', group: 'Video', callbacks: ['mode_flora_seedance_2_5_480'] },
  { key: 'video_kling21', label: 'Kling 2.1 Pro', group: 'Video', callbacks: ['mode_kling21'] },
  { key: 'video_kling21_p2', label: 'Kling 2.1 P2', group: 'Video', callbacks: ['mode_kling21p2'] },
  { key: 'video_kling45_16', label: 'Kling 4.5 · 16 detik · 480p', group: 'Video', callbacks: ['mode_kgg_k45'] },
  { key: 'video_kling_mc_p6', label: 'Kling Motion Control P6 Slow', group: 'Video', callbacks: ['mode_kgg_mc'] },
  { key: 'video_gemini11', label: 'Gemini Omni Flash 1.1', group: 'Video', callbacks: ['mode_gomni11_flora'] },
  { key: 'video_runway', label: 'Runway Gen-4.5', group: 'Video', callbacks: ['mode_rw'] },
  { key: 'video_sora', label: 'Sora 2', group: 'Video', callbacks: ['mode_sora'] },
  { key: 'video_veo_fast', label: 'Veo 3.1 Fast', group: 'Video', callbacks: ['mode_veofast'] },
  { key: 'video_veo_lite', label: 'Veo 3.1 Lite Full HD', group: 'Video', callbacks: ['mode_veolite'] },
  { key: 'video_veo_720', label: 'Veo 3.1 Lite 720p', group: 'Video', callbacks: ['mode_veo31'] },
  { key: 'video_minimax_h3', label: 'MiniMax H3', group: 'Video', callbacks: ['mode_minimax_h3'] },
  { key: 'video_minimax_h3_30', label: 'Xclip 30 detik', group: 'Video', callbacks: ['mode_vgenv_h3'] },
  { key: 'video_gemini_omni', label: 'Gemini Omni', group: 'Video', callbacks: ['mode_gomni'] },
  { key: 'video_gemini_omni12', label: 'Gemini Omni 1.2', group: 'Video', callbacks: ['mode_gomni12'] },
  { key: 'video_kling_mc_p1', label: 'Kling Motion Control P1', group: 'Video', callbacks: ['mode_kling'] },
  { key: 'video_kling_mc_p2', label: 'Kling Motion Control P2', group: 'Video', callbacks: ['mode_klingp2'] },
  { key: 'video_kling_mc_p3', label: 'Kling Motion Control P3', group: 'Video', callbacks: ['mode_klingp3'] },
  { key: 'video_kling_mc_p4', label: 'Kling Motion Control P4', group: 'Video', callbacks: ['mode_klingp4'] },
  { key: 'video_kling_mc_std', label: 'Kling MC V3 STD', group: 'Video', callbacks: ['mode_klingmcstd'] },
  { key: 'video_xclip_motion', label: 'Xclip Motion', group: 'Video', callbacks: ['mode_har_xclip_motion'] },
  { key: 'video_kling_mc_p5', label: 'Kling Motion Control P5', group: 'Video', callbacks: ['mode_klingv3std'] },
  { key: 'image_seedream', label: 'Seedream 2.7', group: 'Gambar', callbacks: ['mode_seedream'] },
  { key: 'image_gpt2', label: 'GPT Image 2', group: 'Gambar', callbacks: ['mode_gptimg'] },
  { key: 'image_gpt25_sunburst', label: 'GPT Image 2.5 Sunburst', group: 'Gambar', callbacks: ['mode_gpt25_sunburst'] },
  { key: 'image_gpt25_flare', label: 'GPT Image 2.5 Flare', group: 'Gambar', callbacks: ['mode_gpt25_flare'] },
  { key: 'image_banana_pro', label: 'Nano Banana Pro', group: 'Gambar', callbacks: ['mode_nbpro'] },
  { key: 'image_banana2', label: 'Nano Banana 2', group: 'Gambar', callbacks: ['mode_nb2'] },
  { key: 'image_mage_banana3_8k', label: 'Nano Banana 3 8K', group: 'Gambar', callbacks: ['mode_mage_banana3'] },
  { key: 'image_mage_seedream55_4k', label: 'Seedream 5.5 4K', group: 'Gambar', callbacks: ['mode_mage_seedream55'] },
  { key: 'image_banana21', label: 'Nano Banana 2.1', group: 'Gambar', callbacks: ['menu_banana21', 'mode_har_banana21_t2i', 'mode_har_banana21_i2i'] },
  { key: 'image_banana2_lite', label: 'Nano Banana 2 Lite', group: 'Gambar', callbacks: ['mode_nb2lite'] },
  { key: 'image_flora', label: 'AI Image Generation', group: 'Gambar', callbacks: ['menu_flora_image'] },
  { key: 'chat_ai', label: 'Chat AI', group: 'Chat', callbacks: ['mode_chat'] },
  { key: 'audio_lipsync', label: 'AI Lipsync', group: 'Audio', callbacks: ['menu_lipsync', 'lipsync_select_'] },
  { key: 'audio_generation', label: 'AI Audio', group: 'Audio', callbacks: ['menu_audio', 'audio_select_'] },
  { key: 'tool_bytedance_upscale', label: 'ByteDance Upscaler', group: 'Tools', callbacks: ['mode_bytedance_upscale'] },
] as const;

const callbackToKey = new Map<string, string>();
for (const item of MODEL_CONTROL_ITEMS) {
  for (const callback of item.callbacks) {
    if (callback.endsWith('_')) continue;
    if (callbackToKey.has(callback)) {
      throw new Error(`MODEL_CONTROL_DUPLICATE_CALLBACK: ${callback}`);
    }
    callbackToKey.set(callback, item.key);
  }
}

export function modelControlKeyForCallback(data: string): string | undefined {
  const direct = callbackToKey.get(data);
  if (direct) return direct;
  if (data.startsWith('cm_')) return 'chat_ai';
  if (data.startsWith('lipsync_select_')) return 'audio_lipsync';
  if (data.startsWith('audio_select_') || data.startsWith('audio_voice_')) return 'audio_generation';
  if (data.startsWith('floraimg_select_') || data.startsWith('floraimg_page_')) return 'image_flora';
  return undefined;
}

export function isModelControlKey(key: string): boolean {
  return MODEL_CONTROL_ITEMS.some(item => item.key === key);
}

export type ModelAvailabilityQuery = (
  sql: string,
  params?: unknown[],
) => Promise<{ rows: any[]; rowCount?: number | null }>;

export class ModelAvailabilityStore {
  private disabled = new Set<string>();
  private ready = false;

  constructor(private query: ModelAvailabilityQuery) {}

  async initialize(): Promise<void> {
    await this.query(`
      CREATE TABLE IF NOT EXISTS bot_model_availability (
        model_key TEXT PRIMARY KEY,
        enabled BOOLEAN NOT NULL,
        updated_by BIGINT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await this.reload();
  }

  async reload(): Promise<void> {
    const result = await this.query('SELECT model_key FROM bot_model_availability WHERE enabled = FALSE');
    const disabled = new Set<string>();
    for (const row of result.rows) {
      if (isModelControlKey(String(row.model_key))) disabled.add(String(row.model_key));
    }
    this.disabled = disabled;
    this.ready = true;
  }

  isEnabled(key: string): boolean {
    return this.ready && isModelControlKey(key) && !this.disabled.has(key);
  }

  async setEnabled(key: string, enabled: boolean, adminTelegramId: number): Promise<void> {
    if (!isModelControlKey(key)) throw new Error('MODEL_CONTROL_UNKNOWN_KEY');
    if (!this.ready) throw new Error('MODEL_CONTROL_NOT_READY');
    await this.query(
      `INSERT INTO bot_model_availability (model_key, enabled, updated_by, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (model_key) DO UPDATE
       SET enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [key, enabled, adminTelegramId],
    );
    if (enabled) this.disabled.delete(key);
    else this.disabled.add(key);
  }

  list(): Array<ModelControlItem & { enabled: boolean }> {
    return MODEL_CONTROL_ITEMS.map(item => ({ ...item, enabled: this.isEnabled(item.key) }));
  }
}

export function filterModelRows<T extends Array<Array<{ text?: string; callback_data?: string; url?: string }>>>(
  rows: T,
  isEnabled: (key: string) => boolean,
): T {
  const visible = rows.filter(row => row.every(button => {
    const key = button.callback_data ? modelControlKeyForCallback(button.callback_data) : undefined;
    return !key || isEnabled(key);
  }));
  return visible.filter(row => {
    if (row.length !== 1 || row[0].callback_data !== 'noop' || !row[0].text?.startsWith('──')) return true;
    const start = rows.indexOf(row as T[number]);
    for (let next = start + 1; next < rows.length; next++) {
      if (rows[next].length === 1 && rows[next][0].callback_data === 'noop') break;
      if (visible.includes(rows[next])) return true;
    }
    return false;
  }) as T;
}
