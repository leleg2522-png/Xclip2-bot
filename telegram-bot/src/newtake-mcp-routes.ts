import express, { type Express, type Request, type Response } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { NewtakeMcpOAuth, newtakeMcpPublicBase } from './newtake-mcp-oauth';
import { NEWTAKE_MCP_ORIGIN } from './newtake-mcp-http';

const COOKIE = '__Host-newtake-mcp';
function browserCookie(req: Request) {
  const values = (req.headers.cookie ?? '').split(';').map(s => s.trim()).filter(s => s.startsWith(`${COOKIE}=`));
  if (values.length !== 1) return '';
  const value = values[0].slice(COOKIE.length + 1);
  return /^[a-zA-Z0-9_-]{43}$/.test(value) ? value : '';
}
function page(res: Response, status: number, title: string, text: string, form?: { ticket: string; csrf: string }) {
  res.status(status).type('html').send(`<!doctype html><html lang="id"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="${form ? 'same-origin' : 'no-referrer'}">
<title>${title}</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#101419;color:#edf1f5;margin:0;padding:48px 20px}
main{max-width:560px;margin:8vh auto;border:1px solid #35414d;padding:28px;border-radius:16px}
h1{font-size:26px;line-height:1.25}p{color:#c3cdd7}button{background:#a8f0ca;color:#10251b;border:0;border-radius:8px;padding:13px 20px;font:600 16px system-ui;cursor:pointer}
small{display:block;margin-top:24px;color:#a3afbd}</style></head><body><main>
<h1>${title}</h1><p>${text}</p>${form ? `<form method="post" action="/admin/newtake-mcp/connect/${form.ticket}">
<input type="hidden" name="csrf" value="${form.csrf}"><button type="submit">Lanjut ke login Newtake</button></form>` : ''}
<small>Xclip · koneksi admin Newtake. Tidak ada generate berbayar pada tahap ini.</small></main></body></html>`);
}
export function registerNewtakeMcpRoutes(app: Express, oauth: NewtakeMcpOAuth, base: () => string) {
  const router = express.Router();
  router.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store', Pragma: 'no-cache', 'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
      // Chromium also applies form-action to the POST's OAuth redirect.
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${NEWTAKE_MCP_ORIGIN}; base-uri 'none'; frame-ancestors 'none'`,
    });
    next();
  });
  router.get('/connect/:ticket', async (req, res) => {
    try {
      const ticket = String(req.params.ticket);
      if (!await oauth.validLink(ticket)) return page(res, 410, 'Tautan tidak aktif', 'Buat tautan baru melalui /newtakemcp di chat pribadi bot.');
      // no-referrer makes native form POSTs send Origin: null. Preserve the
      // same-origin Origin check without leaking the ticket to external sites.
      res.set('Referrer-Policy', 'same-origin');
      // Link previews and GET requests never register an OAuth client or consume a ticket.
      const browser = browserCookie(req) || randomBytes(32).toString('base64url');
      res.cookie(COOKIE, browser, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 10 * 60 * 1000 });
      return page(res, 200, 'Hubungkan akun Newtake',
        'Login berikutnya berlangsung di Newtake. Koneksi ini hanya dipakai untuk memeriksa kesiapan MCP dan model. ' +
        'Token disimpan terenkripsi di server bot. Model dan saldo pelanggan tidak berubah.',
        { ticket, csrf: browser });
    } catch { return page(res, 503, 'Koneksi belum siap', 'Periksa konfigurasi bot atau buat tautan baru melalui /newtakemcp.'); }
  });
  router.post('/connect/:ticket', express.urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
    try {
      const browser = browserCookie(req), csrf = req.body?.csrf;
      if (req.get('origin') !== newtakeMcpPublicBase(base()) || !browser || typeof csrf !== 'string'
        || !/^[a-zA-Z0-9_-]{43}$/.test(csrf) || !timingSafeEqual(Buffer.from(browser), Buffer.from(csrf))) {
        return page(res, 403, 'Permintaan tidak valid', 'Buka kembali tautan koneksi dari chat pribadi bot.');
      }
      return res.redirect(303, await oauth.begin(String(req.params.ticket), browser));
    } catch { return page(res, 400, 'Koneksi belum dimulai', 'Tautan mungkin kedaluwarsa atau layanan OAuth belum siap. Buat tautan baru lewat /newtakemcp.'); }
  });
  router.get('/callback', async (req, res) => {
    try {
      const single = (key: string) => {
        const value = req.query[key];
        if (value === undefined) return undefined;
        if (typeof value !== 'string' || value.length > 8000) throw Error('MCP_CALLBACK_INVALID');
        return value;
      };
      await oauth.callback({ state: single('state') ?? '', code: single('code'), error: single('error'), issuer: single('iss') },
        browserCookie(req));
      res.clearCookie(COOKIE, { httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
      return page(res, 200, 'Newtake berhasil dihubungkan',
        'Kembali ke chat pribadi bot dan jalankan /ceknewtakemcp untuk memeriksa kesiapan serta model. Tidak ada video yang dibuat.');
    } catch {
      return page(res, 400, 'Otorisasi belum selesai',
        'Izin mungkin dibatalkan, tautan kedaluwarsa, atau browser berbeda. Kembali ke bot dan buat tautan baru lewat /newtakemcp.');
    }
  });
  // Do not leak parser errors, submitted codes, cookies or form content through Express's default error page.
  router.use((_err: unknown, _req: Request, res: Response, _next: unknown) => {
    page(res, 400, 'Permintaan tidak valid', 'Kembali ke bot untuk membuat tautan koneksi baru.');
  });
  app.use('/admin/newtake-mcp', router);
}
