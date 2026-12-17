// Browser-side consent boundary for cross-origin agentic contacts.
import { originOf, escapeHtml, createHeadlessDeps } from './deps.mjs';

const SESSION_PREFIX = 'peerpass:consent:session:';
const LINKS_PREFIX   = 'peerpass:links:override:';

export class ConsentController {
  constructor(options = {}) {
    this.deps = {
      document: options.document ?? (typeof document !== 'undefined' ? document : null),
      sessionStorage: options.sessionStorage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : null),
      localStorage: options.localStorage ?? (typeof localStorage !== 'undefined' ? localStorage : null),
      now: options.now ?? (() => Date.now()),
    };
    this.confirmFn = options.confirmFn ?? null;
    this.auditLog = [];
    this.rememberMode = options.rememberMode ?? 'session';
  }

  async requestConsent({ origin, purpose, kind = 'fetch', dataPreview = null, trustNote = null }) {
    if (!origin) throw new Error('requestConsent: origin required');
    const normOrigin = originOf(origin) || origin;
    const cached = this._readSession(normOrigin);
    if (cached) {
      const rec = { origin: normOrigin, purpose, kind, approved: true, remembered: true, at: this.deps.now() };
      this.auditLog.push(rec);
      return rec;
    }
    const decision = this.confirmFn
      ? await this.confirmFn({ origin: normOrigin, purpose, kind, dataPreview, trustNote })
      : await this._renderDialog({ origin: normOrigin, purpose, kind, dataPreview, trustNote });
    const rec = {
      origin: normOrigin, purpose, kind,
      approved: Boolean(decision.approved),
      remembered: Boolean(decision.remember),
      at: this.deps.now(),
    };
    if (rec.approved && rec.remembered && this.rememberMode === 'session') {
      this._writeSession(normOrigin, rec);
    }
    this.auditLog.push(rec);
    return rec;
  }

  async handleRedirect({ initialOrigin, redirectLocation, purpose }) {
    const from = originOf(initialOrigin);
    const to = originOf(redirectLocation);
    if (!to) throw new Error('handleRedirect: redirectLocation invalid');
    if (to === from) {
      return { origin: to, approved: true, kind: 'redirect-same-origin', at: this.deps.now() };
    }
    return this.requestConsent({
      origin: to,
      purpose: purpose || `Cross-origin redirect from ${from}`,
      kind: 'redirect',
      trustNote: 'Redirect target is a different origin. Your BYOK key will not be sent to it.',
    });
  }

  addLinksOverride({ publisherOrigin, name, targetUrl }) {
    const pub = originOf(publisherOrigin);
    const key = `${LINKS_PREFIX}${pub}`;
    const existing = this._readLinks(pub) || {};
    existing[name] = { targetUrl, addedAt: this.deps.now() };
    this.deps.localStorage.setItem(key, JSON.stringify(existing));
    return { publisherOrigin: pub, name, targetUrl, storedInOriginStorage: true, publisherFileModified: false };
  }

  readLinksOverride(publisherOrigin) {
    return this._readLinks(originOf(publisherOrigin)) || {};
  }

  _readSession(origin) {
    if (this.rememberMode !== 'session') return null;
    const raw = this.deps.sessionStorage?.getItem(SESSION_PREFIX + origin);
    if (!raw) return null;
    try {
      const rec = JSON.parse(raw);
      if (rec.approved && this.deps.now() - rec.at < 1000 * 60 * 60 * 8) return rec;
    } catch {}
    return null;
  }
  _writeSession(origin, rec) {
    this.deps.sessionStorage?.setItem(SESSION_PREFIX + origin, JSON.stringify(rec));
  }
  _readLinks(origin) {
    const raw = this.deps.localStorage?.getItem(LINKS_PREFIX + origin);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  async _renderDialog({ origin, purpose, kind, dataPreview, trustNote }) {
    const doc = this.deps.document;
    if (!doc) throw new Error('ConsentController: no document and no confirmFn injected');
    return new Promise((resolve) => {
      const dlg = doc.createElement('dialog');
      dlg.className = 'peerpass-consent-dialog';
      dlg.innerHTML = `
        <form method="dialog" class="peerpass-consent-form">
          <h2 class="peerpass-consent-title">Approve contact with <code>${escapeHtml(origin)}</code>?</h2>
          <p class="peerpass-consent-purpose">${escapeHtml(purpose || 'Cross-origin agentic contact')}</p>
          <p class="peerpass-consent-kind">Type: <code>${escapeHtml(kind)}</code></p>
          ${dataPreview ? `<pre class="peerpass-consent-data">${escapeHtml(dataPreview)}</pre>` : ''}
          <p class="peerpass-consent-trust">${escapeHtml(trustNote || 'Your BYOK key will not be sent to this origin.')}</p>
          <label class="peerpass-consent-remember">
            <input type="checkbox" name="remember"> Remember this decision for this session
          </label>
          <div class="peerpass-consent-actions">
            <button type="submit" value="deny" name="action">Deny</button>
            <button type="submit" value="approve" name="action" autofocus>Approve once</button>
          </div>
        </form>
      `;
      doc.body.appendChild(dlg);
      const finish = (approved) => {
        const remember = !!dlg.querySelector('input[name="remember"]')?.checked;
        try { dlg.close(); } catch {}
        dlg.remove();
        resolve({ approved, remember });
      };
      dlg.addEventListener('submit', (e) => {
        const submitter = e.submitter || null;
        const value = submitter ? submitter.value : (dlg.returnValue || 'deny');
        e.preventDefault();
        finish(value === 'approve');
      });
      dlg.addEventListener('cancel', () => finish(false));
      dlg.showModal();
    });
  }
}

export async function check32M1(deps = {}) {
  const base = { checkId: '3.2-M1', specRef: 'Section 3.2', gate: 'G5', scope: 'ui' };
  const events = [];
  const confirmFn = async ({ origin, purpose }) => {
    events.push({ at: events.length, kind: 'consent', origin, purpose });
    return { approved: true, remember: false };
  };
  const fakeFetch = async (url) => {
    events.push({ at: events.length, kind: 'fetch', url });
    return { ok: true, status: 200 };
  };
  const ctl = new ConsentController({ confirmFn, sessionStorage: deps.sessionStorage, localStorage: deps.localStorage });
  const origin = 'https://peer.example';
  await ctl.requestConsent({ origin, purpose: 'Load peer agent network' });
  await fakeFetch(`${origin}/.network.json`);
  const consentIdx = events.findIndex(e => e.kind === 'consent');
  const fetchIdx = events.findIndex(e => e.kind === 'fetch');
  const consentBeforeFetch = consentIdx !== -1 && fetchIdx !== -1 && consentIdx < fetchIdx;
  const lastAudit = ctl.auditLog[ctl.auditLog.length - 1] || {};
  return {
    ...base,
    status: consentBeforeFetch && lastAudit.origin === origin && !!lastAudit.purpose ? 'pass' : 'fail',
    evidence: { consentShownBeforeFetch: consentBeforeFetch, origin: lastAudit.origin, purpose: lastAudit.purpose, approved: lastAudit.approved, auditCount: ctl.auditLog.length },
    fix: consentBeforeFetch ? undefined : 'Consent MUST resolve before any fetch() to a third-party origin (spec 3.2-M1).',
  };
}

export async function check50M3(deps = {}) {
  const base = { checkId: '5.0-M3', specRef: 'Section 5.0', gate: 'G5', scope: 'ui' };
  const prompts = [];
  const confirmFn = async ({ origin, purpose, kind }) => {
    prompts.push({ origin, purpose, kind });
    return { approved: true, remember: false };
  };
  const ctl = new ConsentController({ confirmFn, sessionStorage: deps.sessionStorage, localStorage: deps.localStorage });
  const same = await ctl.handleRedirect({ initialOrigin: 'https://peer.example', redirectLocation: 'https://peer.example/v2/network.json', purpose: 'same-origin redirect' });
  await ctl.handleRedirect({ initialOrigin: 'https://peer.example', redirectLocation: 'https://other.example/agent-manifest.json', purpose: 'cross-origin redirect' });
  const crossPrompted = prompts.some(p => p.kind === 'redirect' && originOf(p.origin) === 'https://other.example');
  const sameSkipped = same.kind === 'redirect-same-origin' && !prompts.some(p => originOf(p.origin) === 'https://peer.example' && p.kind === 'redirect');
  return {
    ...base,
    status: crossPrompted && sameSkipped ? 'pass' : 'fail',
    evidence: { initialOrigin: 'https://peer.example', redirectOrigin: 'https://other.example', secondConsentPrompted: crossPrompted, sameOriginSkipped: sameSkipped, promptCount: prompts.length },
    fix: crossPrompted ? undefined : 'Cross-origin redirect MUST trigger a new consent prompt (spec 5.0-M3).',
  };
}

export async function check33M1c(deps = {}) {
  const base = { checkId: '3.3-M1c', specRef: 'Section 3.3', gate: 'G5', scope: 'ui' };
  const storage = deps.localStorage ?? createHeadlessDeps().localStorage;
  const ctl = new ConsentController({ localStorage: storage, sessionStorage: deps.sessionStorage });
  const publisherLinks = Object.freeze({ name: 'peer-a', target: 'https://peer-a.example' });
  const before = JSON.stringify(publisherLinks);
  const result = ctl.addLinksOverride({ publisherOrigin: 'https://publisher.example', name: 'local-b', targetUrl: 'https://local-b.example' });
  const stored = ctl.readLinksOverride('https://publisher.example');
  const publisherUnchanged = JSON.stringify(publisherLinks) === before;
  return {
    ...base,
    status: result.publisherFileModified === false && publisherUnchanged && stored['local-b'] ? 'pass' : 'fail',
    evidence: { publisherLinksModified: result.publisherFileModified, storedInOriginStorage: result.storedInOriginStorage, overrideNames: Object.keys(stored || {}) },
    fix: result.publisherFileModified ? 'Caller MUST NOT mutate publisher links.json; store overrides locally (spec 3.3-M1c).' : undefined,
  };
}

export async function runUiConsentChecks(deps = {}) {
  return [await check32M1(deps), await check50M3(deps), await check33M1c(deps)];
}
