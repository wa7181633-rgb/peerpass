// runtime/index.mjs — browser runtime bootstrapper for the PeerPass site.
// Thin wrapper around instantiateNetwork() from scripts/checks/runtime.mjs.
import { instantiateNetwork, RuntimeBudget } from '../scripts/checks/runtime.mjs';
import { BYOKRouter } from './router.mjs';
import { ByokStore } from '../ui/byok.mjs';
import { ConsentController } from '../ui/consent.mjs';

export async function boot({ siteUrl, byokStore, consent } = {}) {
  const store = byokStore ?? new ByokStore();
  const profile = store.getActive();
  const router = profile ? new BYOKRouter({ store, profileId: profile.id }) : null;
  const budget = new RuntimeBudget();

  const manifestUrl = new URL('agent-manifest.json', siteUrl).href;
  const manifest = await (await fetch(manifestUrl, { credentials: 'omit' })).json();
  const entry = manifest.network?.[0];
  if (!entry) throw new Error('No network declared in manifest');
  const netUrl = new URL(entry.path, manifestUrl).href;
  const network = await (await fetch(netUrl, { credentials: 'omit' })).json();

  const inst = instantiateNetwork(network, { router, budget });
  return { manifest, network, instance: inst, store, consent };
}
