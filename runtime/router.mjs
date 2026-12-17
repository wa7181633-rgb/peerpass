// runtime/router.mjs — outbound router with credential boundary enforced.
import { ByokStore } from '../ui/byok.mjs';

export class BYOKRouter {
  constructor({ store, profileId }) {
    this.store = store;
    this.profileId = profileId;
  }
  async chat(messages, opts = {}) {
    const profile = this.store.getActive();
    if (!profile) throw new Error('No active BYOK profile');
    const outbound = this.store.guardOutbound({
      url: profile.routerUrl,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: profile.model, messages, ...opts }),
    }, this.profileId);
    if (!outbound.allowed) throw new Error(`Outbound blocked: ${outbound.reason}`);

    const res = await fetch(profile.routerUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: outbound.sanitizedHeaders,
      body: JSON.stringify({ model: profile.model, messages, ...opts }),
    });
    if (!res.ok) throw new Error(`Router error ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message ?? { role: 'assistant', content: '' };
  }
}
