export const badges = [
  { name: 'Starting Blocks', points: 30, art: 'dash-starter.webp', color: '#e6a16c' },
  { name: 'Grove Sprinter', points: 100, art: 'dash-sprinter-medal.webp', color: '#bbd0df' },
  { name: 'Canopy Finisher', points: 200, art: 'dash-finisher.webp', color: '#f4cf78' },
];

export async function loadBest(wallet, fetchImpl = fetch) {
  const response = await fetchImpl('/api/canopy-dash?action=record&wallet=' + encodeURIComponent(wallet), { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Error('Score unavailable.');
  const record = await response.json();
  if (record.wallet !== wallet || (record.best !== null && !(Number.isInteger(record.best) && record.best >= 0)))
    throw Error('Invalid score.');
  return record.best;
}

// Clear synchronously on account changes. An older request can never unlock the next wallet's badges.
export function trackBest(render, read = loadBest) {
  let current, revision = 0, checked = 0, pending = false;
  return async (wallet, force = false) => {
    const changed = wallet !== current;
    if (!changed && (!wallet || pending || (!force && Date.now() - checked < 15000))) return;
    const ticket = ++revision;
    current = wallet;
    pending = Boolean(wallet);
    checked = Date.now();
    if (changed) render(wallet, null, wallet ? 'loading' : 'guest');
    if (!wallet) return;
    try {
      const best = await read(wallet);
      if (revision === ticket) render(wallet, best, 'ready');
    } catch {
      if (revision === ticket) render(wallet, null, 'error');
    } finally {
      if (revision === ticket) pending = false;
    }
  };
}

export function badgeShelf(host) {
  const document = host.ownerDocument;
  const note = document.createElement('p'), list = document.createElement('ul');
  list.className = 'dash-badge-list';
  const labels = badges.map(badge => {
    const item = document.createElement('li'), image = document.createElement('img');
    const name = document.createElement('strong'), state = document.createElement('span');
    image.src = '/dapp/canopy-dash/' + badge.art;
    image.alt = '';
    item.style.setProperty('--tier-color', badge.color);
    name.textContent = badge.name;
    item.append(image, name, state);
    list.append(item);
    return { item, state };
  });
  host.append(note, list);
  const render = (wallet, best, status) => {
    note.textContent = status === 'error' ? 'Your saved score is temporarily unavailable.' :
      status === 'loading' ? 'Loading your ranked best…' :
      status === 'guest' ? 'Sign in with your Arcade wallet to see earned badges.' :
      best === null ? 'Finish a ranked run to set your personal best.' : 'Ranked personal best · ' + best + ' points';
    badges.forEach(({ points }, i) => {
      const earned = status === 'ready' && best !== null && best >= points;
      labels[i].item.classList.toggle('earned', earned);
      labels[i].state.textContent = (earned ? 'Earned · ' : '') + points + ' pts';
    });
  };
  render(null, null, 'guest');
  return trackBest(render);
}
