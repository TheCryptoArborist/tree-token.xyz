import { createStudioAccess as createBaseAccess } from '../profile-studio-access-v4.js';
import { earnedCrownChoices } from './profile-entitlements.mjs';
const KEY = 'tree-arcade:daily-growth:session:v1';
// Additive preview integration. The existing bridge owns all wallet operations.
export function createStudioAccess({ view = window, fetchImpl = fetch, now = () => Date.now(), onChange = () => {}, baseFactory = createBaseAccess, ...options } = {}) {
  let base, state, choices = [], generation = 0, pending = Promise.resolve(), identity = '', note = 'Sign in to check tournament rewards.';
  const session = () => {
    for (const name of ['localStorage', 'sessionStorage']) try {
      const s = JSON.parse(view[name]?.getItem(KEY) || 'null');
      const expiry = typeof s?.expiresAt === 'number' ? s.expiresAt : Date.parse(s?.expiresAt);
      if (s?.version === 1 && typeof s.token === 'string' && s.token.length && s.token.length <= 8192 && expiry > now() && s.wallet === state?.wallet && state?.signedIn) return s;
    } catch {}
    return null;
  };
  const emit = () => onChange({ ...state, crown: choices, crownMessage: note });
  async function load(force = false) {
    const s = session(), key = s ? s.wallet + ':' + s.token : '';
    if (!force && key === identity) return pending;
    const changed = key !== identity;
    identity = key;
    const ticket = ++generation;
    if (changed || !s) choices = [];
    note = s ? 'Checking tournament rewards…' : 'Sign in to check tournament rewards.';
    emit();
    if (!s) return;
    pending = (async () => {
      try {
        const r = await fetchImpl('/.netlify/functions/canopy-crown-rewards', { headers: { Authorization: 'Bearer ' + s.token }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(15000) });
        const data = await r.json();
        if (ticket !== generation || session()?.token !== s.token || session()?.wallet !== s.wallet) return;
        if (!r.ok || data?.me?.wallet !== s.wallet) throw Error('unavailable');
        choices = earnedCrownChoices(data, s.wallet);
        note = choices.length ? 'Your earned Canopy Crown rewards are ready.' : 'No Canopy Crown rewards earned yet.';
      } catch {
        if (ticket !== generation) return;
        choices = [];
        note = 'Tournament rewards are unavailable. Refresh to try again.';
      }
      if (ticket === generation) emit();
    })();
    return pending;
  }
  base = baseFactory({ ...options, view, fetchImpl, now, onChange: next => { state = next; void load(); emit(); } });
  state = base.state;
  return {
    ...base,
    get state() { return { ...state, crown: choices, crownMessage: note }; },
    allowed(choice) { return choice?.crownId ? Boolean(session() && choices.some(c => c.id === choice.crownId && c.asset === choice.url)) : base.allowed(choice); },
    async refresh() { await base.refresh(); await load(true); },
    async signIn() { await base.signIn(); await load(true); },
    destroy() { generation++; choices = []; base.destroy(); },
  };
}
