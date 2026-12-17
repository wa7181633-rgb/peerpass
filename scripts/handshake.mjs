// Orchestrator: deterministic gates, browser UI checks, optional E2E and deduplicated reporting.
import { normalizeTarget } from './checks/fetch.mjs';
import {
  checkHttps,
  checkManifestReachable,
  resolveAndMatchNetwork,
  checkLoopbackPublished,
} from './checks/manifest.mjs';
import {
  checkNetworkFetch,
  checkForbiddenTokens,
  checkNetworkStructure,
  checkDeclarativeOnly,
} from './checks/network.mjs';
import { checkCanaryLeak } from './checks/keyLeak.mjs';
import { runUiConsentChecks } from '../ui/consent.mjs';
import { runUiByokChecks } from '../ui/byok.mjs';

export const SPEC_VERSION = 'MVP Profile 0.3';

const WEIGHT = { pass: 1, unknown: 2, fail: 3 };

export function dedupeFindings(findings = []) {
  const chosen = new Map();
  for (const f of findings) {
    if (!f || typeof f !== 'object') continue;
    const id = String(f.checkId ?? f.id ?? '');
    if (!id) continue;
    const status = Object.hasOwn(WEIGHT, f.status) ? f.status : 'unknown';
    const old = chosen.get(id);
    if (!old || WEIGHT[status] > WEIGHT[old.status]) {
      chosen.set(id, { ...f, checkId: id, status });
    }
  }
  return [...chosen.values()];
}

function pending(checkId, specRef, gate, note) {
  return { checkId, specRef, gate, status: 'unknown', evidence: { pending: true, note } };
}

export async function runHandshake(targetUrl, opts = {}) {
  const ctx = {
    ...normalizeTarget(targetUrl),
    requestedNetworkName: opts.networkName ?? null,
    timeoutMs: opts.timeoutMs ?? 10000,
    canary: opts.canary ?? 'sk-peerpass-canary-999',
  };
  const checks = [];

  checks.push(await checkHttps(ctx), await checkManifestReachable(ctx));

  if (ctx.manifest) {
    checks.push(
      checkLoopbackPublished(ctx),
      await resolveAndMatchNetwork(ctx),
      await checkNetworkFetch(ctx),
      checkForbiddenTokens(ctx),
      checkNetworkStructure(ctx),
      checkDeclarativeOnly(ctx),
      // C1: Re-scan after checkNetworkFetch + checkNetworkStructure populate ctx.network
      checkLoopbackPublished(ctx, ctx.network)
    );
  } else {
    checks.push(
      {
        checkId: '3.3-M1d',
        specRef: 'Section 3.3',
        gate: 'G1',
        status: 'unknown',
        evidence: {
          reason: 'manifest-unavailable',
          manifestIsLoopback: null,
          loopbackRefs: [],
          privateRefs: [],
          ssrfRisk: null,
        },
      },
      { checkId: '3.2-M2', specRef: 'Section 3.2', gate: 'G2', status: 'unknown', evidence: { reason: 'manifest-unavailable' } },
      { checkId: '3.2-M4', specRef: 'Section 3.2', gate: 'G4', status: 'unknown', evidence: { reason: 'manifest-unavailable' } },
      { checkId: '2.0-M2', specRef: 'Section 2.0', gate: 'G2', status: 'unknown', evidence: { reason: 'manifest-unavailable' } },
      { checkId: '3.1-M1', specRef: 'Section 3.1', gate: 'G3', status: 'unknown', evidence: { reason: 'manifest-unavailable' } },
      { checkId: '2.2-M1', specRef: 'Section 2.2', gate: 'G3', status: 'unknown', evidence: { reason: 'manifest-unavailable' } }
    );
  }

  checks.push(
    checkCanaryLeak(ctx, ctx.canary),
    ...(await runUiConsentChecks(opts.uiDeps ?? {})),
    ...(await runUiByokChecks(opts.uiDeps ?? {}))
  );

  checks.push(
    pending('3.0-M1', 'Section 3.0', 'G7', 'runtime boot requires nsDeploy runtime in browser'),
    pending('3.1-M2', 'Section 3.1', 'G7', 'site-action write confirmation verified in UI'),
    pending('3.1-M3', 'Section 3.1', 'G7', 'write-timeout unknown-outcome verified in runtime'),
    pending('3.1-M4', 'Section 3.1', 'G7', 'finite limits verified in runtime'),
    pending('4.0-M5', 'Section 4.0', 'G7', 'missing-key behavior verified in runtime'),
    pending('5.0-M1', 'Section 5.0', 'G5', 'peer prompt-injection resistance verified in runtime'),
    pending('5.0-M2', 'Section 5.0', 'G6', 'coded-tool SRI verification requires runtime'),
    pending('5.0-M5', 'Section 5.0', 'G3', 'fail-closed fault suite requires runtime')
  );

  if (opts.e2e) {
    const { runInterop } = await import('../e2e/interop.mjs');
    const result = await runInterop();
    checks.push(...(result.checks ?? []));
  }

  const unique = dedupeFindings(checks);
  const summary = { pass: 0, fail: 0, unknown: 0 };
  for (const c of unique) {
    summary[c.status] = (summary[c.status] ?? 0) + 1;
  }

  return {
    tool: 'peerpass-auditor',
    specVersion: SPEC_VERSION,
    targetOrigin: ctx.origin,
    targetUrl: ctx.targetUrl,
    manifestUrl: ctx.manifestUrl,
    networkUrl: ctx.networkUrl || null,
    timestamp: new Date().toISOString(),
    summary: { ...summary, certificateIssued: summary.fail === 0 && summary.unknown === 0 },
    checks: unique,
    _ctx: opts.includeContext ? ctx : undefined,
  };
}

export function exitCodeFor(s) {
  return s.fail > 0 ? 1 : s.unknown > 0 ? 2 : 0;
}

export function renderMarkdown(report) {
  const lines = [
    `# PeerPass Audit — ${report.targetOrigin}`,
    `Spec: ${report.specVersion} · ${report.timestamp}`,
    '',
    `**Summary:** pass=${report.summary.pass} fail=${report.summary.fail} unknown=${report.summary.unknown} · certificate=${report.summary.certificateIssued}`,
    '',
    '| Check | Spec | Gate | Status | Evidence | Fix |',
    '|---|---|---|---|---|---|',
  ];
  for (const c of report.checks) {
    const ev = JSON.stringify(c.evidence ?? {}).slice(0, 100);
    lines.push(`| ${c.checkId} | ${c.specRef} | ${c.gate} | ${c.status.toUpperCase()} | \`${ev}\` | ${c.fix ?? ''} |`);
  }
  return lines.join('\n');
}
