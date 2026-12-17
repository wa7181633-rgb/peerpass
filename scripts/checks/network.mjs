// Gate G2/G3: network fetch, CORS, parse, structural validation, forbidden token scan.
// Maps to spec: 2.0-M1, 2.0-M2, 3.1-M1a/b/c/d, 2.2-M1 (declarative only), 3.2-M4.

import { fetchWithDiag } from './fetch.mjs';

const FORBIDDEN_TOKEN_PATTERNS = [
  { token: 'include',    re: /^\s*include\s+/m,        label: 'HOCON include directive' },
  { token: 'file://',    re: /file:\/\/[^\s"']+/,      label: 'file:// URL' },
  { token: '${ENV}',     re: /\$\{[A-Z_][A-Z0-9_]*\}/,  label: 'environment substitution' },
];

export async function checkNetworkFetch(ctx) {
  const base = { checkId: '3.2-M4', specRef: 'Section 3.2', gate: 'G4' };
  if (!ctx.networkUrl) {
    return { ...base, status: 'unknown', evidence: { reason: 'no-network-url' } };
  }
  const diag = await fetchWithDiag(ctx.networkUrl, { callerOrigin: ctx.origin });
  ctx.networkFetch = diag;

  if (diag.status === 'timeout' || diag.status === 'network-error') {
    return { ...base, status: 'unknown', evidence: { httpStatus: null, status: diag.status, error: diag.error } };
  }
  if (diag.corsBlocked) {
    return { ...base, status: 'fail',
      evidence: { httpStatus: diag.httpStatus, corsBlocked: true, acaoHeader: diag.headers['access-control-allow-origin'] || null },
      fix: `Send Access-Control-Allow-Origin: ${ctx.origin} or * on the network artifact.` };
  }
  if (diag.httpStatus !== 200) {
    return { ...base, status: 'fail', evidence: { httpStatus: diag.httpStatus } };
  }
  ctx.networkRaw = diag.bodyText;
  return { ...base, status: 'pass',
    evidence: { httpStatus: 200, acaoHeader: diag.headers['access-control-allow-origin'] || null,
      contentType: diag.headers['content-type'] || null } };
}

export function checkForbiddenTokens(ctx) {
  const base = { checkId: '2.0-M2', specRef: 'Section 2.0', gate: 'G2' };
  const raw = ctx.networkRaw || '';
  const hits = [];
  const lines = raw.split(/\r?\n/);
  for (const p of FORBIDDEN_TOKEN_PATTERNS) {
    lines.forEach((line, i) => {
      if (p.re.test(line)) hits.push({ token: p.token, label: p.label, line: i + 1, snippet: line.trim().slice(0, 120) });
    });
  }
  if (hits.length > 0) {
    return { ...base, status: 'fail', evidence: { forbiddenTokens: [...new Set(hits.map(h => h.token))], occurrences: hits },
      fix: 'Replace includes/env-substitutions/file:// paths with fully resolved values before publishing.' };
  }
  return { ...base, status: 'pass', evidence: { forbiddenTokens: [], occurrences: [] } };
}

export function parseNetworkArtifact(raw) {
  try {
    return { format: 'json', parsed: JSON.parse(raw), parseError: null };
  } catch (e) {
    const hoconish = /=\s*["{]/.test(raw) || /^\s*include\s/m.test(raw) || /\$\{[A-Z_]+\}/.test(raw);
    return { format: hoconish ? 'hocon' : 'unknown', parsed: null, parseError: String(e.message) };
  }
}

export function checkNetworkStructure(ctx) {
  const base = { checkId: '3.1-M1', specRef: 'Section 3.1', gate: 'G3' };
  const raw = ctx.networkRaw;
  if (!raw) return { ...base, status: 'unknown', evidence: { reason: 'no-network-artifact' } };

  const parsed = parseNetworkArtifact(raw);
  ctx.networkFormat = parsed.format;

  if (parsed.format === 'hocon') {
    return { ...base, status: 'unknown',
      evidence: { format: 'hocon', parseError: parsed.parseError,
        note: 'HOCON detected; publish resolved JSON equivalent for deterministic verification.' },
      fix: 'Publish a resolved JSON equivalent of the network (spec §2 allows JSON equivalent).' };
  }
  if (parsed.format === 'unknown') {
    return { ...base, status: 'fail', evidence: { parseError: parsed.parseError, modelCalls: 0 },
      fix: 'Network artifact is neither valid JSON nor recognizable HOCON.' };
  }

  const net = parsed.parsed;
  const problems = [];

  if (typeof net?.name !== 'string' || !net.name) problems.push({ kind: 'missing-name' });

  const agents = net?.agents;
  const agentList = Array.isArray(agents)
    ? agents
    : (agents && typeof agents === 'object'
        ? Object.entries(agents).map(([name, def]) => ({ name, ...def }))
        : []);

  const names = agentList.map(a => a?.name).filter(Boolean);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);

  if (dupes.length > 0) problems.push({ kind: 'duplicate-agents', duplicateAgents: [...new Set(dupes)] });

  const frontAgent = net?.frontman ?? net?.front_agent ?? net?.frontAgent ?? net?.front_agent_name;
  if (!frontAgent) {
    problems.push({ kind: 'missing-front-agent', frontAgent: null });
  } else if (!names.includes(frontAgent)) {
    problems.push({ kind: 'front-agent-not-defined', frontAgent, definedAgents: names });
  }

  const unsupportedExec = agentList.filter(a =>
    a && (a.exec || a.executable || a.code || a.command));
  if (unsupportedExec.length > 0) {
    problems.push({ kind: 'unsupported-exec', agents: unsupportedExec.map(a => a.name) });
  }

  ctx.network = net;
  ctx.agentNames = names;
  ctx.frontAgent = frontAgent;

  if (problems.length > 0) {
    return { ...base, status: 'fail',
      evidence: { problems, parseError: false, modelCalls: 0 },
      fix: 'Reject malformed or structurally invalid networks before any model call (spec 3.1-M1).' };
  }

  return { ...base, status: 'pass',
    evidence: { format: 'json', networkName: net.name, frontman: frontAgent, agentCount: agentList.length, modelCalls: 0 } };
}

export function checkDeclarativeOnly(ctx) {
  const base = { checkId: '2.2-M1', specRef: 'Section 2.2', gate: 'G3' };
  if (!ctx.network) return { ...base, status: 'unknown', evidence: { reason: 'no-parsed-network' } };

  const surfaces = collectInstructionStrings(ctx.network);
  const secretMatches = scanSecretPatterns(surfaces);

  if (secretMatches.length > 0) {
    return { ...base, status: 'fail',
      evidence: { declarativeOnly: true, secretMatches },
      fix: 'Remove secrets from published network text. Instructions/schemas are public (spec 2.2-M1).' };
  }
  return { ...base, status: 'pass', evidence: { declarativeOnly: true, secretMatches: [] } };
}

function collectInstructionStrings(net) {
  const out = [];
  const walk = (node, path) => {
    if (!node) return;
    if (typeof node === 'string') { out.push({ path, value: node }); return; }
    if (Array.isArray(node)) { node.forEach((v, i) => walk(v, `${path}[${i}]`)); return; }
    if (typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(net, '');
  return out;
}

export function scanSecretPatterns(surfaces) {
  const patterns = [
    { name: 'openai-sk',  re: /\bsk-[A-Za-z0-9]{16,}\b/ },
    { name: 'canary',     re: /\bsk-peerpass-canary-[A-Za-z0-9-]+\b/ },
    { name: 'google-aiza',re: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
    { name: 'aws-akia',   re: /\bAKIA[0-9A-Z]{16}\b/ },
    { name: 'bearer',     re: /\bBearer\s+[A-Za-z0-9._-]{20,}\b/ },
  ];
  const matches = [];
  for (const s of surfaces) {
    for (const p of patterns) {
      if (p.re.test(s.value)) matches.push({ path: s.path, pattern: p.name });
    }
  }
  return matches;
}
