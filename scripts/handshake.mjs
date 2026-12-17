// Orchestrator: runs G1–G6 deterministic gates and builds the report.
import { normalizeTarget } from './checks/fetch.mjs';
import {
  checkHttps, checkManifestReachable, resolveAndMatchNetwork,
} from './checks/manifest.mjs';
import {
  checkNetworkFetch, checkForbiddenTokens, checkNetworkStructure, checkDeclarativeOnly,
} from './checks/network.mjs';
import { checkCanaryLeak } from './checks/keyLeak.mjs';

export const SPEC_VERSION = 'MVP Profile 0.3';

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

  checks.push(await checkHttps(ctx));
  checks.push(await checkManifestReachable(ctx));

  if (ctx.manifest) {
    checks.push(await resolveAndMatchNetwork(ctx));
    checks.push(await checkNetworkFetch(ctx));
    checks.push(checkForbiddenTokens(ctx));
    checks.push(checkNetworkStructure(ctx));
    checks.push(checkDeclarativeOnly(ctx));
  } else {
    checks.push({ checkId: '3.2-M2', specRef: 'Section 3.2', gate: 'G2', status: 'unknown', evidence: { reason: 'manifest-unavailable' } });
    checks.push({ checkId: '3.2-M4', specRef: 'Section 3.2', gate: 'G4', status: 'unknown', evidence: { reason: 'manifest-unavailable' } });
    checks.push({ checkId: '2.0-M2', specRef: 'Section 2.0', gate: 'G2', status: 'unknown', evidence: { reason: 'manifest-unavailable' } });
    checks.push({ checkId: '3.1-M1', specRef: 'Section 3.1', gate: 'G3', status: 'unknown', evidence: { reason: 'manifest-unavailable' } });
    checks.push({ checkId: '2.2-M1', specRef: 'Section 2.2', gate: 'G3', status: 'unknown', evidence: { reason: 'manifest-unavailable' } });
  }

  checks.push(checkCanaryLeak(ctx, ctx.canary));

  checks.push(pending('3.2-M1', 'Section 3.2', 'G5', 'consent dialog is browser-side; verified in UI'));
  checks.push(pending('5.0-M3', 'Section 5.0', 'G5', 'cross-origin redirect consent verified in browser'));
  checks.push(pending('3.0-M1', 'Section 3.0', 'G7', 'runtime boot requires nsDeploy runtime in browser'));
  checks.push(pending('3.1-M2', 'Section 3.1', 'G7', 'site-action write confirmation verified in UI'));
  checks.push(pending('3.1-M3', 'Section 3.1', 'G7', 'write-timeout unknown-outcome verified in runtime'));
  checks.push(pending('3.1-M4', 'Section 3.1', 'G7', 'finite limits verified in runtime'));
  checks.push(pending('4.0-M1', 'Section 4.0', 'G7', 'BYOK UI controls verified in browser'));
  checks.push(pending('4.0-M5', 'Section 4.0', 'G7', 'missing-key behavior verified in runtime'));
  checks.push(pending('4.0-M6', 'Section 4.0', 'G7', 'BYOK profile delete verified in UI'));
  checks.push(pending('5.0-M1', 'Section 5.0', 'G5', 'peer prompt-injection resistance verified in runtime'));
  checks.push(pending('5.0-M2', 'Section 5.0', 'G6', 'coded-tool SRI verification requires runtime'));
  checks.push(pending('5.0-M5', 'Section 5.0', 'G3', 'fail-closed fault suite requires runtime'));

  const summary = summarize(checks);
  const certificateIssued = summary.fail === 0 && summary.unknown === 0;

  return {
    tool: 'peerpass-auditor',
    specVersion: SPEC_VERSION,
    targetOrigin: ctx.origin,
    targetUrl: ctx.targetUrl,
    manifestUrl: ctx.manifestUrl,
    networkUrl: ctx.networkUrl || null,
    timestamp: new Date().toISOString(),
    summary: { ...summary, certificateIssued },
    checks,
    _ctx: opts.includeContext ? ctx : undefined,
  };
}

function summarize(checks) {
  const s = { pass: 0, fail: 0, unknown: 0 };
  for (const c of checks) s[c.status] = (s[c.status] || 0) + 1;
  return s;
}

export function exitCodeFor(summary) {
  if (summary.fail > 0) return 1;
  if (summary.unknown > 0) return 2;
  return 0;
}

export function renderMarkdown(report) {
  const lines = [];
  lines.push(`# PeerPass Audit — ${report.targetOrigin}`);
  lines.push(`Spec: ${report.specVersion} · ${report.timestamp}`);
  lines.push('');
  lines.push(`**Summary:** pass=${report.summary.pass} fail=${report.summary.fail} unknown=${report.summary.unknown} · certificate=${report.summary.certificateIssued}`);
  lines.push('');
  lines.push('| Check | Spec | Gate | Status | Evidence | Fix |');
  lines.push('|---|---|---|---|---|---|');
  for (const c of report.checks) {
    const ev = JSON.stringify(c.evidence ?? {}).slice(0, 100);
    lines.push(`| ${c.checkId} | ${c.specRef} | ${c.gate} | ${c.status.toUpperCase()} | \`${ev}\` | ${c.fix ?? ''} |`);
  }
  return lines.join('\n');
}
