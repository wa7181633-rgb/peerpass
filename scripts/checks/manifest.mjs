// Gate G1 (Manifest discovery) + G4 (cross-origin readability) for the manifest.
// Maps to spec: 3.2-M2 (exact name match), 3.3-M1a (HTTPS), 3.3-M1b (404 vs CORS vs 200).

import { fetchWithDiag, isJsonContentType, isLoopbackHost } from './fetch.mjs';

export async function checkHttps(ctx) {
  const u = new URL(ctx.targetUrl);
  const isProdHttp = u.protocol === 'http:' && !isLoopbackHost(u.hostname);
  return {
    checkId: '3.3-M1a',
    specRef: 'Section 3.3',
    gate: 'G1',
    status: isProdHttp ? 'fail' : 'pass',
    evidence: { protocol: u.protocol, host: u.host, isLoopback: isLoopbackHost(u.hostname) },
    fix: isProdHttp ? 'Serve the site over HTTPS (non-loopback HTTP is not conforming).' : undefined,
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
    const loc = diag.redirectLocation || '';
    const crossOrigin = loc && !loc.startsWith(ctx.origin);
    return {
      ...base, status: 'unknown',
      evidence: { httpStatus: diag.httpStatus, redirectLocation: loc, crossOriginRedirect: crossOrigin },
      fix: 'Manifests should be served directly at the documented URL; avoid redirects.',
    };
  }
  if (diag.httpStatus === 404) {
    return { ...base, status: 'fail', evidence: { httpStatus: 404, corsBlocked: false, contentType: diag.headers['content-type'] || null },
      fix: `Publish agent-manifest.json at ${ctx.manifestUrl} with HTTP 200.` };
  }
  if (diag.httpStatus >= 400) {
    return { ...base, status: 'fail', evidence: { httpStatus: diag.httpStatus } };
  }
  if (diag.corsBlocked) {
    return {
      ...base, status: 'fail',
      evidence: { httpStatus: diag.httpStatus, corsBlocked: true, acaoHeader: diag.headers['access-control-allow-origin'] || null },
      fix: `Send Access-Control-Allow-Origin: ${ctx.origin} or * on agent-manifest.json.`,
    };
  }
  if (!isJsonContentType(diag.headers)) {
    return { ...base, status: 'fail', evidence: { httpStatus: diag.httpStatus, contentType: diag.headers['content-type'] || null },
      fix: 'Serve agent-manifest.json with Content-Type: application/json.' };
  }

  let manifest;
  try { manifest = JSON.parse(diag.bodyText); }
  catch (e) {
    return { ...base, status: 'fail', evidence: { httpStatus: diag.httpStatus, jsonParseError: String(e.message) },
      fix: 'agent-manifest.json is not valid JSON.' };
  }
  ctx.manifest = manifest;
  ctx.manifestRaw = diag.bodyText;

  return { ...base, status: 'pass',
    evidence: { httpStatus: diag.httpStatus, contentType: diag.headers['content-type'],
      acaoHeader: diag.headers['access-control-allow-origin'] || null,
      networkCount: countNetworks(manifest) } };
}

export function countNetworks(manifest) {
  if (!manifest) return 0;
  const n = manifest.network;
  if (Array.isArray(n)) return n.length;
  if (n && typeof n === 'object') return Object.keys(n).length;
  return 0;
}

export function extractNetworkEntries(manifest) {
  const n = manifest?.network;
  if (!n) return [];
  if (Array.isArray(n)) {
    return n.map((e, i) => typeof e === 'string'
      ? { name: null, path: e, index: i }
      : { name: e.name ?? null, path: e.path ?? e.url ?? null, index: i, ...e });
  }
  if (typeof n === 'object') {
    return Object.entries(n).map(([name, v]) => typeof v === 'string'
      ? { name, path: v }
      : { name, ...v, path: v.path ?? v.url ?? null });
  }
  return [];
}

export async function resolveAndMatchNetwork(ctx) {
  const entries = extractNetworkEntries(ctx.manifest || {});
  const base = { checkId: '3.2-M2', specRef: 'Section 3.2', gate: 'G2' };

  if (entries.length === 0) {
    return { ...base, status: 'fail', evidence: { requestedName: ctx.requestedNetworkName ?? null, availableNames: [], fallbackUsed: false },
      fix: 'Manifest must declare at least one network entry with a resolvable path.' };
  }

  let chosen;
  if (ctx.requestedNetworkName) {
    chosen = entries.find(e => e.name === ctx.requestedNetworkName);
    if (!chosen) {
      return { ...base, status: 'fail',
        evidence: { requestedName: ctx.requestedNetworkName, availableNames: entries.map(e => e.name), fallbackUsed: false },
        fix: `No network named "${ctx.requestedNetworkName}". Published names: ${entries.map(e => e.name).join(', ') || '(none)'}. Exact match required; no fallback.` };
    }
  } else {
    chosen = entries[0];
  }

  if (!chosen.path) {
    return { ...base, status: 'fail',
      evidence: { requestedName: ctx.requestedNetworkName ?? null, chosenName: chosen.name ?? null, pathMissing: true },
      fix: 'Network entry is missing a path/url field.' };
  }

  ctx.networkUrl = new URL(chosen.path, ctx.manifestUrl).href;
  ctx.chosenNetworkName = chosen.name ?? null;

  return { ...base, status: 'pass',
    evidence: { requestedName: ctx.requestedNetworkName ?? null, availableNames: entries.map(e => e.name),
      resolvedNetworkUrl: ctx.networkUrl, fallbackUsed: false } };
}
