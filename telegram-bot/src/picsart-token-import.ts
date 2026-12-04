export const PICSART_IMPORT_MAX_BYTES = 256 * 1024;
export const PICSART_IMPORT_MAX_LINES = 100;
export interface PicsartTokenEntry { token: string; label?: string }

export function normalizePicsartToken(raw: string): string | null {
  let token = raw.trim();
  if (/%[0-9a-f]{2}/i.test(token)) {
    try { token = decodeURIComponent(token); } catch { return null; }
  }
  return token.length <= 8192 && /^rt:[^\s;'"<>]+$/.test(token) ? token : null;
}

export function parsePicsartTokens(raw: string) {
  if (Buffer.byteLength(raw, 'utf8') > PICSART_IMPORT_MAX_BYTES) throw Error('PICSART_IMPORT_TOO_LARGE');
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > PICSART_IMPORT_MAX_LINES) throw Error('PICSART_IMPORT_TOO_MANY');
  const entries: PicsartTokenEntry[] = [], seen = new Set<string>();
  let invalid = 0, duplicates = 0;
  for (const line of lines) {
    const [first, ...rest] = line.split(/\s+/);
    const token = normalizePicsartToken(first), label = rest.join(' ') || undefined;
    if (!token || (label && (label.length > 120 || /rt(?::|%3a)/i.test(label) || /[\x00-\x1f\x7f]/.test(label)))) {
      invalid++; continue;
    }
    if (seen.has(token)) { duplicates++; continue; }
    seen.add(token); entries.push({ token, label });
  }
  return { entries, invalid, duplicates, total: lines.length };
}

export function decodePicsartTokenFile(bytes: Buffer): string {
  if (!bytes.length || bytes.length > PICSART_IMPORT_MAX_BYTES) throw Error('PICSART_IMPORT_FILE_SIZE');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (text.includes('\0')) throw Error('PICSART_IMPORT_FILE_ENCODING');
  return text;
}
