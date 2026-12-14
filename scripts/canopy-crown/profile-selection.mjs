import { earnedCrownChoices } from './profile-entitlements.mjs';
// Preferences never confer ownership. Revalidate both slots against fresh grants.
export function resolveCrownSelection(view, wallet, preference = {}) {
  const choices = earnedCrownChoices(view, wallet);
  const selected = {};
  for (const kind of ['frame', 'badge']) {
    selected[kind] = choices.find(c => c.kind === kind && c.id === preference?.[kind]) || null;
  }
  return { choices, ...selected };
}
export function createCrownSelectionStore(storage) {
  const key = (event, wallet) => `crown-equipment:v1:${event}:${wallet}`;
  return {
    read(view, wallet) {
      let preference = {};
      try { preference = JSON.parse(storage.getItem(key(view.id, wallet))) || {}; } catch {}
      return resolveCrownSelection(view, wallet, preference);
    },
    save(view, wallet, preference) {
      const selection = resolveCrownSelection(view, wallet, preference);
      // Persist IDs only, never entitlement records or user-supplied asset URLs.
      try { storage.setItem(key(view.id, wallet), JSON.stringify({frame: selection.frame?.id || null, badge: selection.badge?.id || null})); }
      catch { return { ...selection, saved: false }; }
      return { ...selection, saved: true };
    },
  };
}
