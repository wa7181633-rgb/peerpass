// Gate G6: canary key leak scan across all collected surfaces (spec 4.0-M2).
import { scanSecretPatterns } from './network.mjs';

export function checkCanaryLeak(ctx, canary = 'sk-peerpass-canary-999') {
  const base = { checkId: '4.0-M2', specRef: 'Section 4.0', gate: 'G6' };

  const surfaces = [];
  const push = (name, value) => { if (typeof value === 'string') surfaces.push({ path: name, value }); };

  push('url.target', ctx.targetUrl || '');
  push('url.manifest', ctx.manifestUrl || '');
  push('url.network', ctx.networkUrl || '');
  push('manifest', ctx.manifestRaw || '');
  push('network', ctx.networkRaw || '');

  if (ctx.runtimeSurfaces) {
    for (const [k, v] of Object.entries(ctx.runtimeSurfaces)) push(`runtime.${k}`, v);
  }

  const canaryHits = surfaces.filter(s => s.value.includes(canary)).map(s => s.path);
  const genericHits = scanSecretPatterns(surfaces);

  if (canaryHits.length > 0 || genericHits.length > 0) {
    return { ...base, status: 'fail',
      evidence: { canaryOccurrences: canaryHits.length, canaryPaths: canaryHits, genericMatches: genericHits,
        scannedSurfaces: surfaces.map(s => s.path) },
      fix: 'Keys must never appear in URLs, manifests, network specs, prompts, action args, traces, analytics, or peer requests (spec 4.0-M2).' };
  }

  return { ...base, status: 'pass',
    evidence: { canaryOccurrences: 0, canaryPaths: [], genericMatches: [],
      scannedSurfaces: surfaces.map(s => s.path) } };
}
