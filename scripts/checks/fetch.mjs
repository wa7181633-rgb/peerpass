// Shared fetch with browser-perspective diagnosis.
// Node's fetch does NOT enforce CORS; we infer browser behavior from response headers.

const DEFAULT_TIMEOUT_MS = 10000;

export function normalizeTarget(targetUrl) {
  let u;
  try { u = new URL(targetUrl); }
  catch { throw new Error(`Invalid target URL: ${targetUrl}`); }

  const isManifestDirect = /agent-manifest\.json$/i.test(u.pathname);
  const manifestUrl = isManifestDirect
    ? u.href
    : new URL('agent-manifest.json', u.href).href;

  return {
    targetUrl: u.href,
    origin: u.origin,
    host: u.host,
    protocol: u.protocol,
    isLoopback: isLoopbackHost(u.hostname),
    manifestUrl,
    isManifestDirect,
  };
}

export function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || h.endsWith('.localhost');
}

export async function fetchWithDiag(url, {
  timeoutMs = DEFAULT_TIMEOUT_MS,
  callerOrigin = null,
  method = 'GET',
} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const diag = {
    url,
    method,
    ok: false,
    httpStatus: null,
    headers: {},
    bodyText: null,
    status: null,
    redirectLocation: null,
    corsReadable: null,
    corsBlocked: false,
    networkError: false,
    aborted: false,
    error: null,
  };

  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'manual',
      headers: { 'accept': 'application/json, text/plain;q=0.9, */*;q=0.1' },
    });

    diag.httpStatus = res.status;
    res.headers.forEach((v, k) => { diag.headers[k.toLowerCase()] = v; });

    if (res.status >= 300 && res.status < 400) {
      diag.status = 'redirect';
      diag.redirectLocation = res.headers.get('location') || null;
    } else {
      diag.bodyText = await res.text();
      diag.status = res.status >= 200 && res.status < 300 ? 'ok' : 'http-error';
    }

    diag.ok = diag.status === 'ok';
    diag.corsReadable = inferCorsReadable(diag.headers, callerOrigin);
    if (diag.corsReadable === false) diag.corsBlocked = true;
  } catch (err) {
    if (err?.name === 'AbortError') {
      diag.status = 'timeout';
      diag.aborted = true;
    } else {
      diag.status = 'network-error';
      diag.networkError = true;
    }
    diag.error = String(err?.message || err);
  } finally {
    clearTimeout(timer);
  }
  return diag;
}

function inferCorsReadable(headers, callerOrigin) {
  const acao = headers['access-control-allow-origin'];
  if (!acao) return false;
  if (acao === '*') return true;
  if (callerOrigin && acao === callerOrigin) return true;
  return false;
}

export function isJsonContentType(headers) {
  const ct = (headers['content-type'] || '').toLowerCase();
  return ct.includes('application/json') || ct.includes('text/json');
}
