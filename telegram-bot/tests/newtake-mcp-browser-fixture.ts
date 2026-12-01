/**
 * Isolated browser regression fixture. No database, Telegram, or upstream OAuth.
 * A browser tester proxies https://mcp.example.com/** to this loopback server,
 * preserving the browser-generated Origin/Cookie headers and response headers.
 */
import express from 'express';
import { registerNewtakeMcpRoutes } from '../src/newtake-mcp-routes';
import type { NewtakeMcpOAuth } from '../src/newtake-mcp-oauth';

const base = 'https://mcp.example.com';
const ticket = 'a'.repeat(43);
const consumed = new Set<string>();
const app = express();
let begins = 0;

app.use((req, res, next) => {
  // Reproduce the old policy using the same production form and CSRF checks.
  if (req.method === 'GET' && req.query.legacy === '1') {
    const send = res.send.bind(res);
    res.send = ((body: unknown) => {
      res.set('Referrer-Policy', 'no-referrer');
      return send(typeof body === 'string'
        ? body.replace('name="referrer" content="same-origin"', 'name="referrer" content="no-referrer"')
        : body);
    }) as typeof res.send;
  }
  next();
});

const oauth = {
  async validLink(value: string) { return value === ticket; },
  async begin(value: string, browser: string) {
    if (value !== ticket || consumed.has(browser)) throw Error('MOCK_LINK_USED');
    consumed.add(browser);
    begins++;
    return `${base}/mock-authorize`;
  },
} as unknown as NewtakeMcpOAuth;
registerNewtakeMcpRoutes(app, oauth, () => base);
app.get('/mock-authorize', (_req, res) => res.type('html').send(
  '<!doctype html><title>Mock OAuth reached</title><h1>Mock OAuth reached</h1>',
));
app.get('/test-state', (_req, res) => res.json({ begins }));
const port = Number(process.env.MCP_BROWSER_TEST_PORT || 3971);
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Isolated MCP browser fixture listening on 127.0.0.1:${port}`);
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => server.close(() => process.exit(0)));
}
