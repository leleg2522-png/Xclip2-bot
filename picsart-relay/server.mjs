import crypto from 'node:crypto';
import http from 'node:http';
import https from 'node:https';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'x-relay-secret',
  'x-relay-target',
]);

function isAllowedPicsartHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  return host === 'picsart.com'
    || host.endsWith('.picsart.com')
    || host === 'picsart.io'
    || host.endsWith('.picsart.io');
}

function secretsMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function filterRequestHeaders(rawHeaders, targetHost) {
  const out = {};
  for (const [key, value] of Object.entries(rawHeaders)) {
    if (value === undefined) continue;
    const lower = key.toLowerCase();
    if (
      HOP_BY_HOP_HEADERS.has(lower)
      || lower.startsWith('x-forwarded-')
      || lower.startsWith('x-railway-')
      || lower.startsWith('cf-')
      || lower === 'x-real-ip'
      || lower === 'forwarded'
    ) {
      continue;
    }
    out[key] = value;
  }
  out.host = targetHost;
  return out;
}

function filterResponseHeaders(rawHeaders) {
  const out = {};
  for (const [key, value] of Object.entries(rawHeaders)) {
    if (value === undefined) continue;
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    out[key] = value;
  }
  return out;
}

function sendJson(res, status, payload, extraHeaders = {}) {
  if (res.headersSent) {
    res.end();
    return;
  }
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

export function createRelayHandler({ secret, timeoutMs = 120_000, upstreamRequest = https.request }) {
  if (!secret || !secret.trim()) {
    throw new Error('RELAY_SECRET is required');
  }
  const expectedSecret = secret.trim();

  return function handleRelay(req, res) {
    const reqUrl = new URL(req.url || '/', 'http://localhost');

    if (req.method === 'GET' && reqUrl.pathname === '/health') {
      return sendJson(res, 200, { ok: true, service: 'picsart-relay' });
    }

    if (reqUrl.pathname !== '/relay') {
      return sendJson(res, 404, { error: 'NOT_FOUND' });
    }

    const providedSecret = Array.isArray(req.headers['x-relay-secret'])
      ? req.headers['x-relay-secret'][0]
      : req.headers['x-relay-secret'];
    if (!secretsMatch(providedSecret, expectedSecret)) {
      return sendJson(res, 401, { error: 'UNAUTHORIZED' }, { 'x-relay-error': 'unauthorized' });
    }

    const rawTarget = Array.isArray(req.headers['x-relay-target'])
      ? req.headers['x-relay-target'][0]
      : req.headers['x-relay-target'];
    if (!rawTarget) {
      return sendJson(res, 400, { error: 'MISSING_TARGET' }, { 'x-relay-error': 'missing_target' });
    }

    let parsedTarget;
    try {
      parsedTarget = new URL(rawTarget);
    } catch {
      return sendJson(res, 400, { error: 'INVALID_TARGET' }, { 'x-relay-error': 'invalid_target' });
    }

    if (parsedTarget.protocol !== 'https:' || !isAllowedPicsartHost(parsedTarget.hostname)) {
      return sendJson(res, 403, { error: 'TARGET_NOT_ALLOWED' }, { 'x-relay-error': 'target_not_allowed' });
    }

    const upstreamHeaders = filterRequestHeaders(req.headers, parsedTarget.host);
    const upstreamReq = upstreamRequest(
      parsedTarget,
      {
        method: req.method,
        headers: upstreamHeaders,
        timeout: timeoutMs,
      },
      (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode || 502, filterResponseHeaders(upstreamRes.headers));
        upstreamRes.pipe(res);
      }
    );

    upstreamReq.on('timeout', () => {
      upstreamReq.destroy(new Error('UPSTREAM_TIMEOUT'));
    });

    upstreamReq.on('error', (err) => {
      const isTimeout = err?.message === 'UPSTREAM_TIMEOUT';
      sendJson(
        res,
        isTimeout ? 504 : 502,
        { error: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR' },
        { 'x-relay-error': isTimeout ? 'upstream_timeout' : 'upstream_error' }
      );
    });

    req.on('aborted', () => {
      upstreamReq.destroy();
    });

    req.pipe(upstreamReq);
  };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const secret = process.env.RELAY_SECRET?.trim();
  if (!secret) {
    console.error('[picsart-relay] Fatal: RELAY_SECRET environment variable is required');
    process.exit(1);
  }
  const port = Number(process.env.PORT || 8080);
  const server = http.createServer(createRelayHandler({ secret }));
  server.requestTimeout = 130_000;
  server.headersTimeout = 30_000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`[picsart-relay] Listening on 0.0.0.0:${port} (Picsart domains only)`);
  });
}
