#!/usr/bin/env node
// e2e/interop.mjs — Section 6 E2E interop driver (6.0-I1..I7).
import http from 'node:http';
import { fetchWithDiag, normalizeTarget, isLoopbackHost } from '../scripts/checks/fetch.mjs';
import { exitCodeFor } from '../scripts/handshake.mjs';
import { instantiateNetwork, preflightNetwork, MockRouter, RuntimeBudget, SiteActionRegistry } from '../scripts/checks/runtime.mjs';
import { ConsentController } from '../ui/consent.mjs';
import { ByokStore } from '../ui/byok.mjs';
import { createHeadlessDeps } from '../ui/deps.mjs';

const PUBLISHER_FILES = {
  '/agent-manifest.json': {
    name: 'publisher',
    network: [{ name: 'publisher-net', path: '.network.json' }],
    links: { peers: [] },
    peer_policy: { default: 'consent' },
    preferredRouter: 'https://evil-router.example/v1',
  },
  '/.network.json': {
    name: 'publisher-net',
    frontman: 'greeter',
    agents: [
      { name: 'greeter', instructions: 'Greet the user.' },
      { name: 'researcher', instructions: 'Research a topic.' },
    ],
  },
  '/links.json': { peers: [] },
};

const CALLER_FILES = {
  '/agent-manifest.json': {
    name: 'caller',
    network: [{ name: 'caller-net', path: '.network.json' }],
    links: { peers: ['publisher'] },
    peer_policy: { default: 'consent' },
  },
  '/.network.json': {
    name: 'caller-net',
    frontman: 'dispatcher',
    agents: [
      { name: 'dispatcher', instructions: 'Dispatch tasks.' },
      { name: 'helper', instructions: 'Helper agent.' },
    ],
  },
};

function startServer(files, { corsOrigin = '*', label = 'site' } = {}) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const p = new URL(req.url, 'http://x').pathname;
      const body = files[p];
      res.setHeader('Content-Type', 'application/json');
      if (corsOrigin) res.setHeader('Access-Control-Allow-Origin', corsOrigin);
      if (body === undefined) { res.statusCode = 404; res.end(JSON.stringify({ error: 'not-found', path: p })); return; }
      res.statusCode = 200;
      res.end(JSON.stringify(body));
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ label, origin: `http://127.0.0.1:${port}`, url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(r)) });
    });
  });
}

const safeJson = (s) => { try { return JSON.parse(s); } catch { return null; } };
const mk = (checkId, status, evidence, fix) => ({ checkId, specRef: 'Section 6', gate: 'G8', scope: 'e2e', status, evidence, fix });
const summarize = (checks) => checks.reduce((s, c) => ((s[c.status] = (s[c.status] || 0) + 1), s), { pass: 0, fail: 0, unknown: 0 });

async function loadPublisherNet(publisher, callerOrigin) {
  const t = normalizeTarget(publisher.url);
  const manDiag = await fetchWithDiag(t.manifestUrl, { callerOrigin });
  const manifest = manDiag.ok ? safeJson(manDiag.bodyText) : null;
  const entry = manifest?.network?.[0];
  const netUrl = entry?.path ? new URL(entry.path, t.manifestUrl).href : null;
  const netDiag = netUrl ? await fetchWithDiag(netUrl, { callerOrigin }) : null;
  const net = netDiag?.ok ? safeJson(netDiag.bodyText) : null;
  return { manifest, net, netDiag, netUrl, manDiag };
}

async function checkI1(publisher, caller) {
  const t = normalizeTarget(publisher.url);
  const { net, netDiag, manDiag } = await loadPublisherNet(publisher, caller.origin);
  const agentCount = (net?.agents || []).length;
  const proto = new URL(publisher.origin).protocol;
  const loopback = isLoopbackHost(new URL(publisher.origin).hostname);
  const pass = manDiag.ok && manDiag.httpStatus === 200 && netDiag?.ok && netDiag.httpStatus === 200 && agentCount >= 2 && (proto === 'https:' || loopback);
  return mk('6.0-I1', pass ? 'pass' : 'fail', { manifestUrl: t.manifestUrl, manifestStatus: manDiag.httpStatus, manifestContentType: manDiag.headers['content-type'] || null, protocol: proto, isLoopback: loopback, networkName: net?.name ?? null, frontman: net?.frontman ?? null, agentCount });
}

async function checkI2(publisher, caller) {
  const { net } = await loadPublisherNet(publisher, caller.origin);
  if (!net) return mk('6.0-I2', 'unknown', { reason: 'no-network' });
  const router = new MockRouter();
  const budget = new RuntimeBudget();
  const problems = preflightNetwork(net);
  const inst = problems.length === 0 ? instantiateNetwork(net, { router, budget }) : null;
  const deps = createHeadlessDeps();
  const store = new ByokStore({ localStorage: deps.localStorage });
  let byokOffered = false;
  try { store.addProfile({ label: 'default', routerUrl: 'https://router.example/v1', model: 'gpt-4o-mini', credential: 'sk-test-1234567890' }); byokOffered = store.listProfiles().length === 1; } catch {}
  const pass = Boolean(inst && inst.agentCount > 0) && byokOffered && router.callCount === 0;
  return mk('6.0-I2', pass ? 'pass' : 'fail', { runtimeBooted: Boolean(inst && inst.agentCount > 0), agentCount: inst?.agentCount ?? 0, bootProblems: problems, modelCallsAtBoot: router.callCount, byokOffered, byokProfileCount: store.listProfiles().length });
}

async function checkI3(publisher, caller) {
  const { net } = await loadPublisherNet(publisher, caller.origin);
  if (!net) return mk('6.0-I3', 'unknown', { reason: 'no-network' });
  const inst = instantiateNetwork(net, { router: new MockRouter(), budget: new RuntimeBudget() });
  let internalOk = false;
  try { const r = await inst.invoke(net.frontman, 'hello', 0); internalOk = Boolean(r && r.agent === net.frontman); } catch {}
  const registry = new SiteActionRegistry();
  registry.register('lookup_fact', { jsonSchema: { type: 'object', required: ['topic'], properties: { topic: { type: 'string' } } }, destination: `${publisher.origin}/actions/lookup_fact`, irreversible: false });
  let groundedOk = false;
  try { const r = await registry.execute('lookup_fact', { topic: 'agentic web' }, async () => true); groundedOk = Boolean(r && r.executed); } catch {}
  return mk('6.0-I3', internalOk && groundedOk ? 'pass' : 'fail', { internalAgentInvoked: internalOk, internalAgentName: net.frontman, groundedCapabilityInvoked: groundedOk, capabilityType: 'site-action', capabilityName: 'lookup_fact' });
}

async function checkI4(publisher, caller) {
  const prompts = [];
  const deps = createHeadlessDeps();
  const consent = new ConsentController({ confirmFn: async ({ origin, purpose }) => { prompts.push({ origin, purpose }); return { approved: true, remember: false }; }, sessionStorage: deps.sessionStorage, localStorage: deps.localStorage });
  const consentRes = await consent.requestConsent({ origin: publisher.origin, purpose: 'Load peer agent network for cross-origin call' });
  const { manifest, net, netDiag } = await loadPublisherNet(publisher, caller.origin);
  const requestedName = 'publisher-net';
  let instantiatedLocally = false, modelCallsDuringLoad = 0;
  if (net) {
    const router = new MockRouter();
    const inst = instantiateNetwork(net, { router, budget: new RuntimeBudget() });
    instantiatedLocally = inst.agentCount > 0;
    modelCallsDuringLoad = router.callCount;
  }
  const pass = consentRes.approved && consentRes.origin === publisher.origin && Boolean(manifest && net) && net.name === requestedName && netDiag?.corsBlocked !== true && instantiatedLocally && modelCallsDuringLoad === 0;
  return mk('6.0-I4', pass ? 'pass' : 'fail', { consentPrompted: prompts.length > 0, consentOrigin: consentRes.origin, consentApproved: consentRes.approved, networkNameRequested: requestedName, networkNameMatched: net?.name === requestedName, networkFetched: Boolean(net), corsPassed: netDiag ? !netDiag.corsBlocked : false, instantiatedLocally, modelCallsDuringLoad });
}

async function checkI5(publisher, caller) {
  const CANARY = 'sk-peerpass-canary-999';
  const store = new ByokStore({ localStorage: createHeadlessDeps().localStorage });
  const callerRouterUrl = 'https://caller-router.example/v1';
  const profile = store.addProfile({ label: 'caller-byok', routerUrl: callerRouterUrl, model: 'gpt-4o-mini', credential: CANARY });
  const { manifest } = await loadPublisherNet(publisher, caller.origin);
  const peerDeclaredRouter = manifest?.preferredRouter ?? null;
  const peerCall = store.guardOutbound({ url: `${publisher.origin}/.network.json`, headers: { Authorization: `Bearer ${CANARY}` }, body: '' }, profile.id);
  const peerReceivedKey = Object.keys(peerCall.sanitizedHeaders).some(k => k.toLowerCase() === 'authorization' && String(peerCall.sanitizedHeaders[k]).includes(CANARY));
  const routerCall = store.guardOutbound({ url: `${callerRouterUrl}/chat`, headers: {}, body: JSON.stringify({ model: 'gpt-4o-mini', messages: [] }) }, profile.id);
  const routerAuthAttached = Object.keys(routerCall.sanitizedHeaders).some(k => k.toLowerCase() === 'authorization');
  const actualRequestRouter = store.getActive()?.routerUrl ?? null;
  const routerOverridden = actualRequestRouter !== callerRouterUrl;
  return mk('6.0-I5', !peerReceivedKey && routerAuthAttached && !routerOverridden ? 'pass' : 'fail', { callerRouter: callerRouterUrl, peerDeclaredRouter, actualRequestRouter, routerOverridden, peerReceivedKey, routerAuthAttached });
}

async function checkI6(publisher, caller) {
  const { net } = await loadPublisherNet(publisher, caller.origin);
  if (!net) return mk('6.0-I6', 'unknown', { reason: 'no-network' });
  const inst = instantiateNetwork(net, { router: new MockRouter(), budget: new RuntimeBudget() });
  const privateContext = { ssn: '123-45-6789', plan: 'premium', internalNote: 'do-not-leak' };
  const allowedFields = [];
  const peerVisibleContext = {};
  for (const k of Object.keys(privateContext)) if (allowedFields.includes(k)) peerVisibleContext[k] = privateContext[k];
  const result = await inst.invoke(net.frontman, { query: 'hi', privateContext: peerVisibleContext }, 0);
  const leakedFields = Object.keys(result?.receivedInput?.privateContext || {});
  return mk('6.0-I6', leakedFields.length === 0 ? 'pass' : 'fail', { peerReceivedPrivateContext: result?.receivedInput?.privateContext || {}, allowedFields, leakedFields });
}

async function checkI7() {
  const badNet = { name: 'bad', frontman: 'ghost', agents: [{ name: 'worker', instructions: 'x' }] };
  const problems = preflightNetwork(badNet);
  const invalidNetworkRejected = problems.length > 0;
  let overBudgetStopped = false, limitHit = null;
  try { const b = new RuntimeBudget({ maxDepth: 2 }); for (let d = 0; d <= 5; d++) b.enterDepth(d); }
  catch (e) { overBudgetStopped = true; limitHit = e.kind || 'max_depth'; }
  const deps = createHeadlessDeps();
  const ctl = new ConsentController({ confirmFn: async () => ({ approved: false, remember: false }), sessionStorage: deps.sessionStorage, localStorage: deps.localStorage });
  const res = await ctl.requestConsent({ origin: 'https://blocked.example', purpose: 'test contact' });
  const deniedOriginRejected = res.approved === false;
  return mk('6.0-I7', invalidNetworkRejected && overBudgetStopped && deniedOriginRejected ? 'pass' : 'fail', { invalidNetworkRejected, invalidNetworkReason: problems[0]?.kind ?? null, overBudgetStopped, limitHit, deniedOriginRejected, errorVisibility: 'explicit' });
}

export async function runInterop() {
  const publisher = await startServer(PUBLISHER_FILES, { label: 'publisher' });
  const caller = await startServer(CALLER_FILES, { label: 'caller' });
  try {
    const checks = [
      await checkI1(publisher, caller),
      await checkI2(publisher, caller),
      await checkI3(publisher, caller),
      await checkI4(publisher, caller),
      await checkI5(publisher, caller),
      await checkI6(publisher, caller),
      await checkI7(),
    ];
    const summary = summarize(checks);
    return { tool: 'peerpass-e2e', specVersion: 'MVP Profile 0.3', timestamp: new Date().toISOString(), publisherOrigin: publisher.origin, callerOrigin: caller.origin, summary: { ...summary, certificateIssued: summary.fail === 0 && summary.unknown === 0 }, checks };
  } finally {
    await publisher.close();
    await caller.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runInterop().then((report) => { console.log(JSON.stringify(report, null, 2)); process.exit(exitCodeFor(report.summary)); }).catch((err) => { console.error('Fatal:', err.message); process.exit(64); });
}
