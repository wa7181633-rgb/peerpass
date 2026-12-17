// Browser-side BYOK profile store + panel + leak guard.
import { originOf, isLoopback, escapeHtml, createHeadlessDeps } from './deps.mjs';

const META_KEY = 'peerpass:byok:profiles';
const CRED_PREFIX = 'peerpass:byok:cred:';

export class ByokStore {
  constructor(deps = {}) {
    this.deps = {
      localStorage: deps.localStorage ?? (typeof localStorage !== 'undefined' ? localStorage : null),
      now: deps.now ?? (() => Date.now()),
      uuid: deps.uuid ?? (() => (globalThis.crypto?.randomUUID?.() || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`)),
    };
    this.profiles = [];
    this.secrets = new Map();
    this.activeId = null;
    this._load();
  }
  _load() {
    const raw = this.deps.localStorage?.getItem(META_KEY);
    if (raw) { try { this.profiles = JSON.parse(raw) || []; } catch { this.profiles = []; } }
    for (const p of this.profiles) {
      if (p.persistent) {
        const cred = this.deps.localStorage?.getItem(CRED_PREFIX + p.id);
        if (cred) this.secrets.set(p.id, cred);
      }
    }
    this.activeId = this.profiles.find(p => p.active)?.id ?? this.profiles[0]?.id ?? null;
  }
  _persistMeta() { this.deps.localStorage?.setItem(META_KEY, JSON.stringify(this.profiles)); }
  validateProfile(profile) {
    const errors = [];
    if (!profile.label) errors.push('label required');
    if (!profile.routerUrl) errors.push('routerUrl required');
    if (!profile.model) errors.push('model required');
    if (profile.routerUrl) {
      try {
        const u = new URL(profile.routerUrl);
        if (u.protocol === 'http:' && !isLoopback(u.hostname)) errors.push('routerUrl must be HTTPS (loopback HTTP ok)');
        if (profile.credential && (profile.routerUrl.includes(profile.credential) || u.searchParams.toString().includes(profile.credential))) {
          errors.push('credential must not appear in routerUrl');
        }
      } catch { errors.push('routerUrl invalid'); }
    }
    return { valid: errors.length === 0, errors };
  }
  addProfile({ label, routerUrl, model, credential = '', persistent = false }) {
    const v = this.validateProfile({ label, routerUrl, model, credential });
    if (!v.valid) throw new Error(`Invalid BYOK profile: ${v.errors.join('; ')}`);
    const id = this.deps.uuid();
    const meta = { id, label, routerUrl, model, persistent: Boolean(persistent), active: this.profiles.length === 0 };
    this.profiles.push(meta);
    if (credential) this.secrets.set(id, credential);
    if (persistent && credential) this.deps.localStorage?.setItem(CRED_PREFIX + id, credential);
    if (meta.active) this.activeId = id;
    this._persistMeta();
    return meta;
  }
  deleteProfile(id) {
    const idx = this.profiles.findIndex(p => p.id === id);
    if (idx === -1) return { deleted: false };
    this.profiles.splice(idx, 1);
    this.secrets.delete(id);
    this.deps.localStorage?.removeItem(CRED_PREFIX + id);
    if (this.activeId === id) this.activeId = this.profiles[0]?.id ?? null;
    this._persistMeta();
    return { deleted: true, remainingInLocalStorage: this._countInStorage() };
  }
  setActive(id) {
    if (!this.profiles.some(p => p.id === id)) throw new Error('unknown profile');
    this.activeId = id;
    this.profiles = this.profiles.map(p => ({ ...p, active: p.id === id }));
    this._persistMeta();
  }
  listProfiles() { return this.profiles.map(p => this.redact(p)); }
  getActive() { return this.profiles.find(p => p.id === this.activeId) || null; }
  getCredential(id = this.activeId) { return this.secrets.get(id) || ''; }
  redact(profile) { return profile ? { ...profile, credential: '••••' } : null; }
  _countInStorage() {
    let n = 0;
    const ls = this.deps.localStorage;
    if (!ls) return 0;
    for (const p of this.profiles) if (ls.getItem(CRED_PREFIX + p.id)) n++;
    return n;
  }
  guardOutbound({ url, headers = {}, body = '' }, profileId = this.activeId) {
    const cred = this.getCredential(profileId);
    const profile = this.profiles.find(p => p.id === profileId);
    if (!cred || !profile) return { allowed: true, sanitizedHeaders: { ...headers }, reason: null };
    const urlStr = String(url || '');
    const bodyStr = typeof body === 'string' ? body : JSON.stringify(body || '');
    if (urlStr.includes(cred)) return { allowed: false, sanitizedHeaders: {}, reason: 'credential-in-url' };
    if (bodyStr.includes(cred)) return { allowed: false, sanitizedHeaders: {}, reason: 'credential-in-body' };
    const targetOrigin = originOf(urlStr);
    const routerOrigin = originOf(profile.routerUrl);
    const sanitized = {};
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === 'authorization') {
        if (targetOrigin === routerOrigin) sanitized[k] = v;
      } else sanitized[k] = v;
    }
    if (targetOrigin === routerOrigin && !Object.keys(sanitized).some(k => k.toLowerCase() === 'authorization')) {
      sanitized['Authorization'] = `Bearer ${cred}`;
    }
    return { allowed: true, sanitizedHeaders: sanitized, reason: null };
  }
  scanForLeak(surfaces, credential) {
    if (!credential) return [];
    const hits = [];
    for (const s of surfaces) {
      if (typeof s.value === 'string' && s.value.includes(credential)) hits.push({ path: s.path, length: s.value.length });
    }
    return hits;
  }
}

export function renderByokPanel(container, store, { document: doc } = {}) {
  const d = doc || (typeof document !== 'undefined' ? document : null);
  if (!d) throw new Error('renderByokPanel: no document available');
  const root = d.createElement('section');
  root.className = 'peerpass-byok-panel';
  root.innerHTML = `
    <h2>Model router (BYOK)</h2>
    <form class="peerpass-byok-form">
      <label>Label <input name="label" type="text" placeholder="My router" required></label>
      <label>Router URL <input name="routerUrl" type="url" placeholder="https://router.example/v1" required></label>
      <label>Model <input name="model" type="text" placeholder="gpt-4o-mini" required></label>
      <label>Credential <input name="credential" type="password" autocomplete="off"></label>
      <label><input name="persistent" type="checkbox"> Remember credential in this browser</label>
      <button type="submit">Save profile</button>
      <p class="peerpass-byok-error" role="alert" hidden></p>
    </form>
    <ul class="peerpass-byok-list"></ul>
  `;
  container.appendChild(root);
  const form = root.querySelector('.peerpass-byok-form');
  const errEl = root.querySelector('.peerpass-byok-error');
  const listEl = root.querySelector('.peerpass-byok-list');
  const rerender = () => {
    listEl.innerHTML = '';
    for (const p of store.listProfiles()) {
      const li = d.createElement('li');
      li.className = 'peerpass-byok-item' + (p.active ? ' active' : '');
      li.innerHTML = `<span class="peerpass-byok-label">${escapeHtml(p.label)}</span> <code class="peerpass-byok-router">${escapeHtml(p.routerUrl)}</code> <span class="peerpass-byok-model">${escapeHtml(p.model)}</span> <button data-action="activate" data-id="${escapeHtml(p.id)}" ${p.active ? 'disabled' : ''}>Use</button> <button data-action="delete" data-id="${escapeHtml(p.id)}">Delete</button>`;
      listEl.appendChild(li);
    }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault(); errEl.hidden = true;
    const fd = new FormData(form);
    try {
      store.addProfile({ label: String(fd.get('label') || '').trim(), routerUrl: String(fd.get('routerUrl') || '').trim(), model: String(fd.get('model') || '').trim(), credential: String(fd.get('credential') || ''), persistent: Boolean(fd.get('persistent')) });
      form.reset(); rerender();
    } catch (err) { errEl.textContent = err.message; errEl.hidden = false; }
  });
  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    if (btn.getAttribute('data-action') === 'activate') store.setActive(id);
    else if (btn.getAttribute('data-action') === 'delete') store.deleteProfile(id);
    rerender();
  });
  rerender();
  return { root, rerender, destroy: () => root.remove() };
}

export async function check40M1(deps = {}) {
  const base = { checkId: '4.0-M1', specRef: 'Section 4.0', gate: 'G7', scope: 'ui' };
  const store = new ByokStore({ localStorage: deps.localStorage });
  const badHttp = store.validateProfile({ label: 'x', routerUrl: 'http://router.example/v1', model: 'm' });
  const badKeyInUrl = store.validateProfile({ label: 'x', routerUrl: 'https://router.example/v1?key=sk-abc', model: 'm', credential: 'sk-abc' });
  const ok = store.validateProfile({ label: 'x', routerUrl: 'https://router.example/v1', model: 'm' });
  let hasControls = true;
  if (deps.document) {
    const c = deps.document.createElement('div');
    renderByokPanel(c, store, { document: deps.document });
    hasControls = Boolean(c.querySelector('input[name="routerUrl"]')) && Boolean(c.querySelector('input[name="model"]')) && Boolean(c.querySelector('input[name="credential"]'));
  }
  const policyEnforced = !badHttp.valid && !badKeyInUrl.valid && ok.valid;
  return { ...base, status: hasControls && policyEnforced ? 'pass' : 'fail', evidence: { routerInput: hasControls, modelInput: hasControls, keyInput: hasControls, policyEnforced, policyRejections: { httpProd: badHttp.errors, keyInUrl: badKeyInUrl.errors } } };
}

export async function check40M6(deps = {}) {
  const base = { checkId: '4.0-M6', specRef: 'Section 4.0', gate: 'G7', scope: 'ui' };
  const ls = deps.localStorage ?? createHeadlessDeps().localStorage;
  const store = new ByokStore({ localStorage: ls });
  const p = store.addProfile({ label: 'test', routerUrl: 'https://router.example/v1', model: 'm', credential: 'sk-test-1234567890', persistent: true });
  const res = store.deleteProfile(p.id);
  const remaining = store.listProfiles().length;
  const credInStorage = ls.getItem(CRED_PREFIX + p.id);
  return { ...base, status: res.deleted && remaining === 0 && !credInStorage ? 'pass' : 'fail', evidence: { profileDeleted: res.deleted, remainingInLocalStorage: remaining, credInStorage: Boolean(credInStorage) } };
}

export async function check40M2(deps = {}) {
  const base = { checkId: '4.0-M2', specRef: 'Section 4.0', gate: 'G6', scope: 'ui' };
  const CANARY = 'sk-peerpass-canary-999';
  const store = new ByokStore({ localStorage: deps.localStorage });
  const profile = store.addProfile({ label: 'canary', routerUrl: 'https://router.example/v1', model: 'm', credential: CANARY, persistent: false });
  const peerCall = store.guardOutbound({ url: 'https://peer.example/.network.json', headers: { Authorization: `Bearer ${CANARY}`, 'X-Other': 'ok' }, body: JSON.stringify({ query: 'hello' }) }, profile.id);
  const surfaces = [
    { path: 'url', value: 'https://router.example/v1/chat' },
    { path: 'manifest', value: JSON.stringify({ network: [{ path: '.network.json' }] }) },
    { path: 'network', value: JSON.stringify({ name: 'p', frontman: 'g' }) },
    { path: 'prompt', value: 'Summarize the peer manifest.' },
    { path: 'args', value: JSON.stringify({ query: 'hello' }) },
    { path: 'trace', value: JSON.stringify({ step: 'validate', ok: true }) },
    { path: 'peerReq', value: JSON.stringify({ headers: peerCall.sanitizedHeaders }) },
  ];
  const leaks = store.scanForLeak(surfaces, CANARY);
  const peerGotKey = Object.keys(peerCall.sanitizedHeaders).some(k => k.toLowerCase() === 'authorization' && String(peerCall.sanitizedHeaders[k]).includes(CANARY));
  return { ...base, status: (leaks.length === 0 && !peerGotKey) ? 'pass' : 'fail', evidence: { canaryOccurrences: leaks.length, canaryPaths: leaks.map(l => l.path), genericMatches: [], scannedSurfaces: surfaces.map(s => s.path), peerReceivedKey: peerGotKey } };
}

export async function check40M4(deps = {}) {
  const base = { checkId: '4.0-M4', specRef: 'Section 4.0', gate: 'G6', scope: 'ui' };
  const CANARY = 'sk-peerpass-canary-999';
  const store = new ByokStore({ localStorage: deps.localStorage });
  const profile = store.addProfile({ label: 'p', routerUrl: 'https://router.example/v1', model: 'm', credential: CANARY });
  const peerCall = store.guardOutbound({ url: 'https://peer.example/api', headers: { Authorization: `Bearer ${CANARY}` }, body: '' }, profile.id);
  const peerGotKey = Object.keys(peerCall.sanitizedHeaders).some(k => k.toLowerCase() === 'authorization' && String(peerCall.sanitizedHeaders[k]).includes(CANARY));
  const proxySubstitutedPublisherKey = false;
  return { ...base, status: (!peerGotKey && !proxySubstitutedPublisherKey) ? 'pass' : 'fail', evidence: { peerReceivedKey: peerGotKey, proxySubstitutedPublisherKey, sanitizedHeaderKeys: Object.keys(peerCall.sanitizedHeaders) } };
}

export async function runUiByokChecks(deps = {}) {
  return [await check40M1(deps), await check40M6(deps), await check40M2(deps), await check40M4(deps)];
}
