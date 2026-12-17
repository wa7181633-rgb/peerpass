// Shared browser-deps stub for headless Node runs.
export function createHeadlessDeps(overrides = {}) {
  const mkStorage = () => {
    const m = new Map();
    return {
      getItem: k => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: k => { m.delete(k); },
      clear: () => { m.clear(); },
      key: i => [...m.keys()][i] ?? null,
      get length() { return m.size; },
      _dump: () => Object.fromEntries(m),
    };
  };
  return {
    localStorage: mkStorage(),
    sessionStorage: mkStorage(),
    document: null,
    fetch: async () => { throw new Error('fetch not stubbed'); },
    now: () => Date.now(),
    ...overrides,
  };
}

export function originOf(url) {
  try { return new URL(url, 'https://x.invalid').origin; } catch { return ''; }
}

export function isLoopback(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h.endsWith('.localhost');
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
