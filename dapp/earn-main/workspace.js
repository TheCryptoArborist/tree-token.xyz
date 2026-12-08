// Canonical Earn presentation adapter: no SDK imports, signing, transaction construction,
// token balance reads, or route/quote requests. Original native nodes and listeners
// remain in place. VICTORY summaries consume the native owner's read-only snapshot.
export const CATEGORIES = Object.freeze(['all', 'v2', 'v3', 'victory']);
const CATEGORY_COPY = Object.freeze({
  kelpie: ['Kelpie vault', 'Automated management for SUI/TREE liquidity.'],
  all: ['All positions', 'Your supported liquidity positions and VICTORY locks. Tab counts show positions you own.'],
  v2: ['Classic liquidity · V2', 'Provide SUI/TREE liquidity and stake your pool-share tokens for farm rewards. Your farm position and available VICTORY appear here.'],
  v3: ['Price-range liquidity · V3', 'Provide SUI/TREE liquidity within a price range you choose. Check each position’s range, fees and available rewards here.'],
  victory: ['VICTORY locks', 'Track your locked VICTORY, available rewards and each lock’s exact unlock date.'],
});

export function categoryFromHash(hash) {
  const value = String(hash || '').replace(/^#/, '').toLowerCase();
  if (value === 'earn' || value === 'earn-all' || !value) return 'all';
  if (value === 'earn-kelpie') return 'kelpie';
  return CATEGORIES.includes(value.replace(/^earn-/, '')) ? value.replace(/^earn-/, '') : 'all';
}

export function keyboardTabIndex(key, index, count = CATEGORIES.length) {
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index + count - 1) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

export function countSummary(counts) {
  const known = Object.values(counts).filter((value) => Number.isInteger(value) && value >= 0);
  const total = known.reduce((sum, value) => sum + value, 0);
  return { total: known.length === 3 ? String(total) : known.length ? `${total}+` : '—', complete: known.length === 3 };
}

function atomicValue(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) throw new Error('An exact atomic amount is required.');
  return BigInt(value);
}

export function formatEarnAtomicAmount(value, decimals) {
  const raw = atomicValue(value);
  if (![6, 9].includes(decimals)) throw new Error('Unsupported token precision.');
  const scale = 10n ** BigInt(decimals);
  const whole = (raw / scale).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction = (raw % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  return `${whole}${fraction ? `.${fraction}` : ''}`;
}

export function deriveVictorySummary(snapshot, owner) {
  const normalizedOwner = String(owner || '').toLowerCase();
  const connected = /^0x[0-9a-f]{64}$/.test(normalizedOwner);
  const status = connected ? 'loading' : 'disconnected';
  const emptyReward = () => ({ status, amountRaw: null, display: '—' });
  const result = { owner: normalizedOwner, locksStatus: status, count: null, principalRaw: null,
    principalDisplay: '—', victory: emptyReward(), sui: emptyReward() };
  if (!connected || !snapshot || String(snapshot.owner || '').toLowerCase() !== normalizedOwner) return result;
  if (snapshot.version !== 1 || snapshot.chain !== 'sui:mainnet' || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) {
    result.locksStatus = result.victory.status = result.sui.status = 'error';
    return result;
  }
  const readStatus = (value) => ['ready', 'loading', 'error'].includes(value) ? value : 'error';
  result.locksStatus = readStatus(snapshot.locks?.status);
  if (result.locksStatus === 'ready') {
    try {
      if (!Array.isArray(snapshot.locks.records)) throw new Error('Missing lock records.');
      const ids = new Set(); let principal = 0n;
      for (const lock of snapshot.locks.records) {
        const id = atomicValue(lock.id), amount = atomicValue(lock.amountRaw);
        if (id > 18_446_744_073_709_551_615n || amount <= 0n || amount > 18_446_744_073_709_551_615n
          || ![7, 90, 365, 1095].includes(lock.lockPeriod) || ids.has(id.toString())) throw new Error('Invalid or duplicate lock.');
        ids.add(id.toString()); principal += amount;
      }
      result.count = ids.size; result.principalRaw = principal.toString();
      result.principalDisplay = formatEarnAtomicAmount(result.principalRaw, 6);
    } catch { result.locksStatus = 'error'; }
  }
  for (const [key, decimals] of [['victory', 6], ['sui', 9]]) {
    const reward = snapshot.rewards?.[key];
    result[key].status = result.locksStatus === 'ready' ? readStatus(reward?.status) : result.locksStatus;
    if (result[key].status === 'ready') {
      try {
        atomicValue(reward.amountRaw);
        result[key].amountRaw = reward.amountRaw;
        result[key].display = formatEarnAtomicAmount(reward.amountRaw, decimals);
      } catch { result[key].status = 'error'; }
    }
  }
  return result;
}

export function createOwnerBoundary(initialOwner = '') {
  let previous = String(initialOwner || '').toLowerCase();
  let reloadPending = false;
  return {
    update(owner) {
      const next = String(owner || '').toLowerCase();
      if (previous && next !== previous) reloadPending = true;
      previous = next;
      return reloadPending;
    },
    get pending() { return reloadPending; },
  };
}

export function mountEarnWorkspace(doc = document, win = window) {
  const root = doc.getElementById('earnWorkspace');
  if (!root || root.dataset.mounted === 'true') return;
  root.dataset.mounted = 'true';
  const byId = (id) => doc.getElementById(id);
  const tabs = [...root.querySelectorAll('[data-earn-tab]')];
  const phone = win.matchMedia?.('(max-width: 760px)');
  const vault = root.querySelector('.earn-kelpie-entry');
  if (phone && vault) {
    vault.id = 'earnKelpieVault';
    const tab = doc.createElement('button');
    tab.type = 'button';
    tab.id = 'earnTabKelpie';
    tab.dataset.earnTab = 'kelpie';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', vault.id);
    tab.innerHTML = '<span class="earn-tab-label"><strong>Kelpie</strong><small>vault</small></span>';
    tabs[0].parentElement.append(tab);
    tabs.push(tab);
  }
  const groups = [...root.querySelectorAll('.earn-category-group')];
  const views = byId('earnPositionViews');
  const categoryPanel = byId('earnCategoryPanel');
  const body = doc.body;
  function availableCategory(next) {
    return next === 'kelpie' && !(phone?.matches && vault) ? 'all' : next;
  }
  let category = availableCategory(categoryFromHash(win.location.hash));
  let mode = 'positions';
  let manageKind = null;
  let returnCategory = category;
  let returnFocus = null;
  let nativeCompoundOrigin = null;
  let nativeReady = false;
  let scheduled = false;
  let reloadScheduled = false;
  let victorySnapshot = null;
  let pendingLockFocus = null;
  const scrollPositions = new Map();
  const detailsState = new Map();
  const ownerBoundary = createOwnerBoundary(win.playerAddress);

  const text = (id, value) => {
    const node = byId(id);
    if (node && node.textContent !== value) node.textContent = value;
  };
  const value = (id) => byId(id)?.textContent.trim() || '—';
  const clickView = (selector) => {
    const tab = doc.querySelector(selector);
    if (tab?.getAttribute('aria-selected') !== 'true') tab?.click();
  };
  function showNativePositions() {
    clickView('#earnPositionsTab');
    clickView('[data-v3-tab="positions"]');
    if (win.TREE_VICTORY_WORKSPACE_READY === true) clickView('#victoryLocksTab');
  }

  function updateVisibility() {
    body.dataset.earnView = mode;
    body.dataset.earnCategory = category;
    byId('earnExplore').hidden = mode !== 'explore';
    byId('earnManageBar').hidden = mode !== 'manage';
    const showVault = category === 'kelpie' && mode === 'positions';
    categoryPanel.hidden = mode === 'explore' || showVault;
    if (vault && phone) {
      vault.hidden = phone.matches && !showVault;
      if (phone.matches) vault.setAttribute('role', 'tabpanel');
      else vault.removeAttribute('role');
      vault.setAttribute('aria-labelledby', phone.matches ? 'earnTabKelpie' : 'earnKelpieTitle');
    }
    text('earnCategoryDescription', CATEGORY_COPY[category][1]);
    const description = byId('earnCategoryDescription');
    if (description) description.hidden = mode !== 'positions' || showVault;
    groups.forEach((group) => { group.hidden = category !== 'all' && category !== group.dataset.earnCategory; });
    tabs.forEach((tab) => {
      const selected = tab.dataset.earnTab === category;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) categoryPanel.setAttribute('aria-labelledby', tab.id);
    });
    if (ownerBoundary.pending) { views.hidden = true; root.inert = true; }
  }

  function rememberScroll() {
    if (mode === 'positions') scrollPositions.set(category, win.scrollY || 0);
  }
  function selectCategory(next, { history = true, restore = true } = {}) {
    next = availableCategory(next);
    if (!(CATEGORIES.includes(next) || next === 'kelpie') || ownerBoundary.pending) return;
    rememberScroll();
    const wasManage = mode === 'manage';
    category = next;
    mode = 'positions';
    manageKind = null;
    if (wasManage) showNativePositions();
    updateVisibility();
    win.dispatchEvent(new win.CustomEvent('tree:earn-category-selected', { detail: { category: next } }));
    text('earnViewStatus', `Showing ${CATEGORY_COPY[next][0].toLowerCase()}.`);
    if (history) win.history.pushState({ earnCategory: next }, '', `${win.location.pathname}#${next === 'all' ? 'earn' : `earn-${next}`}`);
    if (restore) win.requestAnimationFrame(() => {
      if (!ownerBoundary.pending) win.scrollTo({ top: scrollPositions.get(next) ?? Math.min(win.scrollY, root.offsetTop), behavior: 'auto' });
    });
  }

  function openExplore() {
    if (ownerBoundary.pending) return;
    rememberScroll();
    returnCategory = category;
    returnFocus = doc.activeElement;
    mode = 'explore';
    manageKind = null;
    updateVisibility();
    byId('earnExploreTitle').setAttribute('tabindex', '-1');
    byId('earnExploreTitle').focus({ preventScroll: true });
    byId('earnExplore').scrollIntoView?.({ block: 'start', behavior: 'auto' });
  }
  function openManage(kind, { nativeClick = true } = {}) {
    if (ownerBoundary.pending) return;
    if (mode === 'positions') { rememberScroll(); returnCategory = category; returnFocus = doc.activeElement; }
    category = kind === 'reinvest' ? 'victory' : kind;
    if (!CATEGORIES.includes(category) || category === 'all') return;
    mode = 'manage';
    manageKind = kind;
    const copy = {
      v2: ['Add classic liquidity · V2', 'Add SUI and TREE from your wallet, or choose Zap to start with one token. You can stake the resulting pool shares for farm rewards.'],
      v3: ['Add price-range liquidity · V3', 'Choose a price range for a new SUI/TREE position, or add liquidity to one you already hold.'],
      victory: ['Create a VICTORY lock', 'Choose how much VICTORY to lock and review the exact unlock date for your selected term.'],
      reinvest: ['Reinvest wallet VICTORY', 'Use a selected amount already in your wallet to add liquidity, with an optional lock allocation. Claim pending rewards first if you want to use them.'],
    }[kind];
    text('earnManageTitle', copy[0]);
    text('earnManageDescription', copy[1]);
    if (nativeClick) {
      if (kind === 'v2') {
        clickView('#earnRoutesTab');
        const button = byId('earnV2ZapOpen');
        if (button?.getAttribute('aria-expanded') !== 'true') button?.click();
      } else if (kind === 'v3') clickView('[data-v3-tab="zap"]');
      else if (win.TREE_VICTORY_WORKSPACE_READY === true) clickView(kind === 'reinvest' ? '#victoryReinvestTab' : '#victoryLockerTab');
    }
    updateVisibility();
    byId('earnBackToPositions').focus({ preventScroll: true });
    byId('earnManageBar').scrollIntoView?.({ block: 'start', behavior: 'auto' });
  }
  function backToPositions() {
    selectCategory(returnCategory, { history: false });
    if (returnFocus?.isConnected && !returnFocus.closest('[hidden]')) returnFocus.focus({ preventScroll: true });
    else tabs.find((tab) => tab.dataset.earnTab === category)?.focus({ preventScroll: true });
  }

  function wrapDetails(nodes, parent, key, title) {
    if (!nodes.length || !parent || parent.querySelector(':scope > .earn-technical-details')) return;
    const details = doc.createElement('details');
    details.className = 'earn-technical-details';
    details.dataset.earnDetails = key;
    details.open = detailsState.get(key) || false;
    const summary = doc.createElement('summary');
    summary.textContent = title;
    details.append(summary, ...nodes);
    parent.append(details);
  }
  function decoratePositions() {
    const v2Object = root.querySelector('.earn-v2-position-object');
    if (v2Object && !v2Object.closest('.earn-technical-details')) wrapDetails([v2Object], v2Object.parentElement, 'v2-object', 'Position details');
    for (const card of root.querySelectorAll('#v3PositionList > .v3-position-card')) {
      const key = card.querySelector('code')?.title || card.querySelector('code')?.textContent || '';
      const nodes = [...card.querySelectorAll(':scope > .v3-range-visual, :scope > .v3-position-technical')];
      wrapDetails(nodes, card, `v3-${key}`, 'Range and technical details');
    }
    for (const card of root.querySelectorAll('#victoryLockList > .victory-user-lock')) {
      const grid = card.querySelector('.victory-user-lock-grid');
      const extras = grid ? [...grid.children].slice(5) : [];
      wrapDetails(extras, card, `lock-${card.querySelector('strong')?.textContent}`, 'Claim history and epochs');
    }
    if (pendingLockFocus) {
      const saved = pendingLockFocus; pendingLockFocus = null;
      if (!ownerBoundary.pending && (!doc.activeElement || doc.activeElement === doc.body || doc.activeElement === saved.node)) {
        const card = [...root.querySelectorAll('[data-victory-lock-id]')].find((node) => node.dataset.victoryLockId === saved.lockId);
        const target = saved.detailsKey
          ? [...(card?.querySelectorAll('[data-earn-details]') || [])].find((node) => node.dataset.earnDetails === saved.detailsKey)?.querySelector('summary')
          : card?.querySelector('.victory-unlock-action');
        if (target && !target.disabled) target.focus({ preventScroll: true });
        else byId('earnVictoryLocksDisclosure')?.querySelector('summary')?.focus({ preventScroll: true });
      }
    }
  }

  function renderVictorySummary(connected) {
    const model = deriveVictorySummary(victorySnapshot, connected ? win.playerAddress : '');
    const count = model.locksStatus === 'ready' ? model.count.toLocaleString() : '—';
    text('victoryMyLockCount', count);
    text('earnVictoryPrincipal', model.locksStatus === 'ready' ? `${model.principalDisplay} VICTORY` : '—');
    text('earnVictoryListLabel', model.locksStatus === 'ready' ? `View ${count} lock${model.count === 1 ? '' : 's'}` : 'View locks');
    text('earnVictoryLocksStatus', model.locksStatus === 'ready'
      ? model.count === 0 ? 'No current VICTORY locks were found for this wallet.' : 'Principal excludes unclaimed rewards and includes positions that are ready to unlock.'
      : model.locksStatus === 'loading' ? 'Loading your VICTORY locks…'
        : model.locksStatus === 'error' ? 'Your lock summary is unavailable. Refresh to try again.' : 'Connect your wallet to see your locks.');
    const list = byId('victoryLockList');
    if (list && list.hidden !== (model.locksStatus !== 'ready')) list.hidden = model.locksStatus !== 'ready';
    const disclosure = byId('earnVictoryLocksDisclosure');
    if (disclosure) disclosure.dataset.status = model.locksStatus;
    for (const [key, symbol, amountId, statusId] of [
      ['victory', 'VICTORY', 'victoryClaimableTotal', 'earnVictoryRewardStatus'],
      ['sui', 'SUI', 'victorySuiClaimableTotal', 'earnVictorySuiStatus'],
    ]) {
      const reward = model[key];
      text(amountId, reward.status === 'ready' ? `${reward.display} ${symbol}` : reward.status === 'loading' ? 'Checking…' : '—');
      const subject = key === 'sui' ? 'weekly SUI' : 'VICTORY rewards';
      const message = reward.status === 'disconnected' ? `Connect your wallet to check ${subject}.`
        : reward.status === 'loading' ? `Checking ${subject}…`
          : reward.status === 'error' ? `${key === 'sui' ? 'Weekly SUI' : 'VICTORY rewards'} unavailable. Refresh to try again.`
            : key === 'sui' ? reward.amountRaw === '0' ? 'No SUI is currently claimable from completed weekly allocations.' : 'Available from completed, finalized weekly allocations.'
              : reward.amountRaw === '0' ? 'No VICTORY rewards are currently claimable.' : 'VICTORY emissions from your current locks.';
      text(statusId, message);
      const statusNode = byId(statusId);
      if (statusNode) statusNode.dataset.status = reward.status;
    }
    text('earnLockRewards', model.victory.status === 'ready' ? `${model.victory.display} VICTORY` : '—');
    text('earnLockSuiRewards', model.sui.status === 'ready' ? `Claimable weekly SUI: ${model.sui.display} SUI`
      : model.sui.status === 'error' ? 'Weekly SUI unavailable' : model.sui.status === 'loading' ? 'Checking weekly SUI…' : 'VICTORY and weekly SUI');
    const refresh = byId('earnVictoryRefresh');
    const refreshing = !connected || Boolean(byId('victoryRefresh')?.disabled);
    if (refresh && refresh.disabled !== refreshing) refresh.disabled = refreshing;
    return model;
  }

  function renderSummary() {
    scheduled = false;
    const connected = Boolean(win.playerAddress) && !ownerBoundary.pending;
    body.dataset.earnWallet = connected ? 'connected' : 'disconnected';
    const loadingV2 = byId('earnV2PositionRefresh')?.disabled;
    const loadingVictory = byId('victoryRefresh')?.disabled;
    const v2Status = byId('earnV2PositionStatus');
    const v2Error = v2Status?.classList.contains('error');
    const v2Empty = v2Status?.textContent.trim() === 'No staked SUI/TREE V2 farm position was found for this wallet.';
    const v2Owned = v2Status?.classList.contains('success') && byId('earnV2PositionLink')?.hidden === false
      && /^https:\/\/suiscan\.xyz\/mainnet\/object\/0x[0-9a-f]+$/i.test(byId('earnV2PositionLink')?.href || '');
    const v2Ready = v2Empty || v2Owned;
    const v3Ok = byId('v3PositionStatus')?.classList.contains('ok');
    const v2 = connected && !loadingV2 && !v2Error && v2Ready ? (v2Owned ? 1 : 0) : null;
    const v3 = connected && v3Ok ? root.querySelectorAll('#v3PositionList > .v3-position-card').length : null;
    const victoryModel = renderVictorySummary(connected);
    const victory = victoryModel.locksStatus === 'ready' ? victoryModel.count : null;
    const counts = { v2, v3, victory };
    const summary = countSummary(counts);
    for (const node of root.querySelectorAll('[data-earn-count]')) {
      const key = node.dataset.earnCount;
      node.textContent = key === 'all' ? summary.total : counts[key] === null ? '—' : String(counts[key]);
    }
    text('earnTotalPositions', summary.total);
    text('earnTotalDetail', !connected ? 'Connect to see your positions' : summary.complete ? 'Your liquidity positions and locks' : 'Some positions are still unavailable');
    text('earnFarmRewards', connected && !loadingV2 && !v2Error && v2Ready ? value('earnV2ClaimableVictory').replace(/\s*VICTORY$/i, '') : '—');
    byId('earnWalletNote').hidden = connected;
    byId('earnRefreshAll').disabled = !connected || Boolean(loadingV2 || loadingVictory);
    for (const node of root.querySelectorAll('.earn-category-placeholder')) node.hidden = connected;
    // The full dApp's shared wallet manager owns the header label.
    if (ownerBoundary.pending) {
      views.hidden = true;
      root.inert = true;
      byId('earnWalletNote').hidden = false;
      text('earnWalletMessage', 'Wallet changed. Reloading your positions…');
    }
  }
  function scheduleSummary() {
    if (scheduled || ownerBoundary.pending) return;
    scheduled = true;
    win.requestAnimationFrame(() => { decoratePositions(); renderSummary(); });
  }

  function acceptVictorySnapshot(snapshot) {
    if (ownerBoundary.pending || !snapshot || String(snapshot.owner || '').toLowerCase() !== String(win.playerAddress || '').toLowerCase()) return;
    if (victorySnapshot?.owner === snapshot.owner && Number.isSafeInteger(snapshot.revision) && snapshot.revision < victorySnapshot.revision) return;
    victorySnapshot = snapshot;
    scheduleSummary();
  }
  win.addEventListener('tree:victory-read-state', (event) => acceptVictorySnapshot(event.detail));
  win.addEventListener('tree:victory-locks-rendering', () => {
    const focused = doc.activeElement;
    const card = focused?.closest('[data-victory-lock-id]');
    if (!ownerBoundary.pending && card?.closest('#victoryLockList')) {
      pendingLockFocus = { node: focused, lockId: card.dataset.victoryLockId, detailsKey: focused.closest('[data-earn-details]')?.dataset.earnDetails || null };
    }
  });
  if (typeof win.TREE_VICTORY_READ_STATE === 'function') acceptVictorySnapshot(win.TREE_VICTORY_READ_STATE());

  // The preserved V3 renderer has no response owner marker. A new account gets a
  // fresh document, rather than accepting any late result from the old account.
  // Once armed, this boundary can never be undone by a late render in this page.
  win.addEventListener('tree:wallet-changed', () => {
    if (ownerBoundary.update(win.playerAddress)) {
      renderSummary();
      if (!reloadScheduled) { reloadScheduled = true; win.location.reload(); }
      return;
    }
    renderSummary();
  }, true);

  function updatePhoneTabs() {
    for (const [id, compact, full] of [['earnTabV2', ['V2', 'classic'], ['Classic', 'liquidity · V2']],
      ['earnTabV3', ['V3', 'range'], ['Price-range', 'liquidity · V3']]]) {
      const label = byId(id)?.querySelector('.earn-tab-label');
      if (!label) continue;
      const [name, detail] = phone.matches ? compact : full;
      label.querySelector('strong').textContent = name;
      label.querySelector('small').textContent = detail;
    }
    if (!phone.matches && category === 'kelpie') {
      const hadFocus = doc.activeElement === byId('earnTabKelpie') || vault?.contains(doc.activeElement);
      if (win.location.hash === '#earn-kelpie') win.history.replaceState({ earnCategory: 'all' }, '', '#earn');
      selectCategory('all', { history: false, restore: false });
      if (hadFocus) byId('earnTabAll')?.focus({ preventScroll: true });
    } else updateVisibility();
  }
  if (phone && vault) {
    updatePhoneTabs();
    phone.addEventListener('change', updatePhoneTabs);
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectCategory(tab.dataset.earnTab));
    tab.addEventListener('keydown', (event) => {
      const count = phone?.matches ? tabs.length : CATEGORIES.length;
      const target = keyboardTabIndex(event.key, index, count);
      if (target === null) return;
      event.preventDefault();
      tabs[target].focus({ preventScroll: true });
      selectCategory(tabs[target].dataset.earnTab, { restore: false });
    });
  });
  byId('earnAddPosition').addEventListener('click', openExplore);
  byId('earnCloseExplore').addEventListener('click', backToPositions);
  byId('earnBackToPositions').addEventListener('click', backToPositions);
  byId('earnConnectWallet').addEventListener('click', () => byId('dappWallet')?.click());
  byId('earnRefreshAll').addEventListener('click', () => {
    if (!win.playerAddress || ownerBoundary.pending) return;
    const refresh = { v2: 'earnV2PositionRefresh', v3: 'v3RefreshPositions', victory: 'victoryRefresh' };
    for (const [key, id] of Object.entries(refresh)) {
      if (category !== 'all' && key !== category) continue;
      const button = byId(id);
      if (button && !button.disabled) button.click();
    }
  });
  root.addEventListener('click', (event) => {
    const compound = event.target.closest('[data-v3-compound-position]');
    if (compound && !ownerBoundary.pending) {
      rememberScroll();
      nativeCompoundOrigin = { category, focus: compound };
    }
  }, true);
  root.addEventListener('click', (event) => {
    const refreshLink = event.target.closest('[data-earn-refresh]');
    if (refreshLink?.dataset.earnRefresh === 'victory' && win.playerAddress && !ownerBoundary.pending) {
      const refresh = byId('victoryRefresh');
      if (refresh && !refresh.disabled) refresh.click();
      return;
    }
    const positionLink = event.target.closest('[data-earn-show]');
    if (positionLink && CATEGORIES.includes(positionLink.dataset.earnShow) && !ownerBoundary.pending) {
      selectCategory(positionLink.dataset.earnShow, { restore: false });
      categoryPanel.focus({ preventScroll: true });
      categoryPanel.scrollIntoView?.({ block: 'start', behavior: 'auto' });
      return;
    }
    const action = event.target.closest('[data-earn-open]');
    if (action) openManage(action.dataset.earnOpen);
    // Native cross-links can also open these forms. Mirror their view without
    // invoking their handler a second time.
    if (event.target.closest('#victoryReinvestTab')) openManage('reinvest', { nativeClick: false });
    if (event.target.closest('#victoryLockerTab')) openManage('victory', { nativeClick: false });
    if (nativeCompoundOrigin && event.target.closest('[data-v3-compound-position]')) {
      const origin = nativeCompoundOrigin;
      nativeCompoundOrigin = null;
      openManage('reinvest', { nativeClick: false });
      returnCategory = origin.category;
      returnFocus = origin.focus;
    }
  });
  root.addEventListener('toggle', (event) => {
    const key = event.target.dataset?.earnDetails;
    if (key) detailsState.set(key, event.target.open);
  }, true);
  win.addEventListener('tree:earn-category-request', (event) => selectCategory(event.detail?.category || 'all', { history: false, restore: false }));
  const fromLocation = () => {
    // The main router owns non-Earn hashes, focus and scroll. Its location
    // handler dispatches category requests for Earn aliases and nested targets.
    if (win.TREE_PANEL_ROUTER?.activePanelId !== 'earn') return;
    const hash = String(win.location.hash || '').toLowerCase();
    if (/^#(?:earn(?:-(?:all|v2|v3|victory|kelpie))?|v2|v3|victory)$/.test(hash)) {
      selectCategory(categoryFromHash(hash), { history: false, restore: false });
    }
  };
  win.addEventListener('hashchange', fromLocation);
  win.addEventListener('popstate', fromLocation);

  function initializeNativeViews() {
    if (nativeReady || ownerBoundary.pending || !doc.querySelector('[data-v3-tab="positions"]') || win.TREE_VICTORY_WORKSPACE_READY !== true) return;
    nativeReady = true;
    if (mode === 'manage') openManage(manageKind);
    else showNativePositions();
    updateVisibility();
    decoratePositions();
    renderSummary();
    root.dataset.nativeReady = 'true';
  }
  function victoryReady() {
    if (win.TREE_VICTORY_WORKSPACE_READY !== true || ownerBoundary.pending) return;
    const selectedView = mode === 'manage' && category === 'victory'
      ? manageKind === 'reinvest' ? '#victoryReinvestTab' : '#victoryLockerTab' : '#victoryLocksTab';
    clickView(selectedView);
    initializeNativeViews();
  }
  doc.addEventListener('tree:v3-workspace-ready', initializeNativeViews);
  doc.addEventListener('tree:victory-workspace-ready', victoryReady);
  const observer = new win.MutationObserver(scheduleSummary);
  for (const id of ['earn', 'v3', 'victory']) {
    const node = byId(id);
    if (node) observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled', 'hidden'] });
  }
  victoryReady();
  updateVisibility();
  renderSummary();
  root.dataset.ready = 'true';
  return Object.freeze({ selectCategory, openExplore, openManage, backToPositions });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountEarnWorkspace(), { once: true });
  else mountEarnWorkspace();
}
