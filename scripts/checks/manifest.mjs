// Gate G1 (Manifest discovery) + G4 (cross-origin readability) for the manifest.
import { fetchWithDiag, isJsonContentType, isLoopbackHost } from './fetch.mjs';

export function isPrivateRfc1918Host(hostname) {
  const h = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  const match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const octets = match.slice(1).map(Number);
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = octets;
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

export async function checkHttps(ctx) {
  const u = new URL(ctx.targetUrl);
  const isProdHttp = u.protocol === 'http:' && !isLoopbackHost(u.hostname);
  return {
    checkId: '3.3-M1a',
    specRef: 'Section 3.3',
    gate: 'G1',
    status: isProdHttp ? 'fail' : 'pass',
    evidence: {
      protocol: u.protocol,
      host: u.host,
      isLoopback: isLoopbackHost(u.hostname),
    },
    fix: isProdHttp
      ? 'Serve the site over HTTPS (non-loopback HTTP is not conforming).'
      : undefined,
  };
}

export async function checkManifestReachable(ctx) {
  const diag = await fetchWithDiag(ctx.manifestUrl, { callerOrigin: ctx.origin });
  ctx.manifestFetch = diag;
  const base = { checkId: '3.3-M1b', specRef: 'Section 3.3', gate: 'G1' };

  if (diag.status === 'timeout') {
    return { ...base, status: 'unknown', evidence: { httpStatus: null, timeout: true, networkError: false } };
  }
  if (diag.status === 'network-error') {
    return { ...base, status: 'unknown', evidence: { httpStatus: null, timeout: false, networkError: true, error: diag.error } };
  }
  if (diag.status === 'redirect') {
    return {
      ...base,
      status: 'unknown',
      evidence: {
        httpStatus: diag.httpStatus,
        redirectLocation: diag.redirectLocation || null,
        crossOriginRedirect: Boolean(diag.redirectLocation && !diag.redirectLocation.startsWith(ctx.origin)),
      },
      fix: 'Serve the manifest directly at its documented URL; avoid redirects.',
    };
  }
  if (diag.httpStatus === 404) {
    return {
      ...base,
      status: 'fail',
      evidence: { httpStatus: 404, corsBlocked: false, contentType: diag.headers['content-type'] || null },
      fix: `Publish agent-manifest.json at ${ctx.manifestUrl} with HTTP 200.`,
    };
  }
  if (diag.httpStatus >= 400) {
    return { ...base, status: 'fail', evidence: { httpStatus: diag.httpStatus } };
  }
  if (diag.corsBlocked) {
    return {
      ...base,
      status: 'fail',
      evidence: {
        httpStatus: diag.httpStatus,
        corsBlocked: true,
        acaoHeader: diag.headers['access-control-allow-origin'] || null,
      },
      fix: `Send Access-Control-Allow-Origin: ${ctx.origin} or * on agent-manifest.json.`,
    };
  }
  if (!isJsonContentType(diag.headers)) {
    return {
      ...base,
      status: 'fail',
      evidence: { httpStatus: diag.httpStatus, contentType: diag.headers['content-type'] || null },
      fix: 'Serve agent-manifest.json with Content-Type: application/json.',
    };
  }

  let manifest;
  try {
    manifest = JSON.parse(diag.bodyText);
  } catch (e) {
    return {
      ...base,
      status: 'fail',
      evidence: { httpStatus: diag.httpStatus, jsonParseError: String(e.message) },
      fix: 'agent-manifest.json is not valid JSON.',
    };
  }

  ctx.manifest = manifest;
  ctx.manifestRaw = diag.bodyText;
  return {
    ...base,
    status: 'pass',
    evidence: {
      httpStatus: diag.httpStatus,
      contentType: diag.headers['content-type'],
      acaoHeader: diag.headers['access-control-allow-origin'] || null,
      networkCount: countNetworks(manifest),
    },
  };
}

export function checkLoopbackPublished(ctx, extraRoot = null) {
  const loopbackRefs = [];
  const privateRefs = [];
  const seenLoopback = new Set();
  const seenPrivate = new Set();
  const baseUrl = ctx.manifestUrl || ctx.targetUrl;

  function recordUrl(value, path) {
    let u;
    try {
      u = new URL(value, baseUrl);
    } catch {
      return;
    }
    const host = u.hostname.replace(/^\[|\]$/g, '');
    const key = `${path}|${value}`;
    if (isLoopbackHost(host)) {
      if (!seenLoopback.has(key)) {
        seenLoopback.add(key);
        loopbackRefs.push({ path, url: value, host });
      }
      return;
    }
    if (isPrivateRfc1918Host(host)) {
      if (!seenPrivate.has(key)) {
        seenPrivate.add(key);
        privateRefs.push({ path, url: value, host });
      }
    }
  }

  function walk(value, path = '$', depth = 0) {
    if (depth > 12 || value == null) return;
    if (typeof value === 'string') {
      // Only treat strings that look like URLs or explicit host/endpoint references as candidates
      if (/^https?:\/\//i.test(value) || value.startsWith('//') || /^(localhost|127\.0\.0\.1|\[?::1\]?|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?(\/|$)/i.test(value)) {
        const candidate = /^https?:\/\//i.test(value) || value.startsWith('//') ? value : `http://${value}`;
        recordUrl(candidate, path);
      } else {
        recordUrl(value, path);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}[${i}]`, depth + 1));
      return;
    }
    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        walk(v, `${path}.${k}`, depth + 1);
      }
    }
  }

  walk(ctx.manifest, '$.manifest');
  const networkRoot = extraRoot ?? ctx.network ?? null;
  if (networkRoot && networkRoot !== ctx.manifest) {
    walk(networkRoot, '$.network');
  }

  const base = { checkId: '3.3-M1d', specRef: 'Section 3.3', gate: 'G1' };

  // C2: Local loopback development targets are allowed per §3.3-M1a
  if (ctx.isLoopback) {
    return {
      ...base,
      status: 'pass',
      evidence: {
        manifestIsLoopback: true,
        loopbackRefs,
        privateRefs,
        ssrfRisk: false,
      },
    };
  }

  const hasSsrfRisk = loopbackRefs.length > 0 || privateRefs.length > 0;
  return {
    ...base,
    status: hasSsrfRisk ? 'fail' : 'pass',
    evidence: {
      manifestIsLoopback: loopbackRefs.length > 0,
      loopbackRefs,
      privateRefs,
      ssrfRisk: hasSsrfRisk,
    },
    fix: hasSsrfRisk
      ? 'Remove loopback/private-network endpoints from published manifest and network references. Never direct a remote caller to its own localhost or internal services.'
      : undefined,
  };
}

export function countNetworks(m) {
  if (!m) return 0;
  const n = m.network;
  if (Array.isArray(n)) return n.length;
  if (n && typeof n === 'object') return Object.keys(n).length;
  return 0;
}

export function extractNetworkEntries(m) {
  const n = m?.network;
  if (!n) return [];
  if (Array.isArray(n)) {
    return n.map((e, i) =>
      typeof e === 'string'
        ? { name: null, path: e, index: i }
        : { name: e.name ?? null, path: e.path ?? e.url ?? null, index: i, ...e }
    );
  }
  if (typeof n === 'object') {
    return Object.entries(n).map(([name, v]) =>
      typeof v === 'string'
        ? { name, path: v }
        : { name, ...v, path: v.path ?? v.url ?? null }
    );
  }
  return [];
}

export async function resolveAndMatchNetwork(ctx) {
  const entries = extractNetworkEntries(ctx.manifest || {});
  const base = { checkId: '3.2-M2', specRef: 'Section 3.2', gate: 'G2' };

  if (!entries.length) {
    return {
      ...base,
      status: 'fail',
      evidence: { requestedName: ctx.requestedNetworkName ?? null, availableNames: [], fallbackUsed: false },
      fix: 'Manifest must declare at least one network entry with a resolvable path.',
    };
  }

  let chosen;
  if (ctx.requestedNetworkName) {
    chosen = entries.find((e) => e.name === ctx.requestedNetworkName);
    if (!chosen) {
      return {
        ...base,
        status: 'fail',
        evidence: {
          requestedName: ctx.requestedNetworkName,
          availableNames: entries.map((e) => e.name),
          fallbackUsed: false,
        },
        fix: `No network named "${ctx.requestedNetworkName}". Exact match required; no fallback.`,
      };
    }
  } else {
    chosen = entries[0];
  }

  if (!chosen.path) {
    return {
      ...base,
      status: 'fail',
      evidence: { requestedName: ctx.requestedNetworkName ?? null, chosenName: chosen.name ?? null, pathMissing: true },
      fix: 'Network entry is missing a path/url field.',
    };
  }

  ctx.networkUrl = new URL(chosen.path, ctx.manifestUrl).href;
  ctx.chosenNetworkName = chosen.name ?? null;
  return {
    ...base,
    status: 'pass',
    evidence: {
      requestedName: ctx.requestedNetworkName ?? null,
      availableNames: entries.map((e) => e.name),
      resolvedNetworkUrl: ctx.networkUrl,
      fallbackUsed: false,
    },
  };
}
