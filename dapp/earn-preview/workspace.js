// Additive presentation adapter: no SDK imports, signing, transaction construction,
// token balance reads, or route/quote requests. Original native nodes and listeners
// remain in place; summaries read the same rendered results as the position cards.
export const CATEGORIES = Object.freeze(['all', 'v2', 'v3', 'victory']);
const CATEGORY_COPY = Object.freeze({
  all: ['All positions', 'Your supported liquidity positions and VICTORY locks. Tab counts show positions you own.'],
  v2: ['Classic liquidity · V2', 'Provide SUI/TREE liquidity and stake your pool-share tokens for farm rewards. Your farm position and available VICTORY appear here.'],
  v3: ['Price-range liquidity · V3', 'Provide SUI/TREE liquidity within a price range you choose. Check each position’s range, fees and available rewards here.'],
  victory: ['VICTORY locks', 'Track your locked VICTORY, available rewards and each lock’s exact unlock date.'],
});

export function categoryFromHash(hash) {
  const value = String(hash || '').replace(/^#/, '').toLowerCase();
  if (value === 'earn' || value === 'earn-all' || !value) return 'all';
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
  const groups = [...root.querySelectorAll('.earn-category-group')];
  const views = byId('earnPositionViews');
  const categoryPanel = byId('earnCategoryPanel');
  const body = doc.body;
  let category = categoryFromHash(win.location.hash);
  let mode = 'positions';
  let returnCategory = category;
  let returnFocus = null;
  let nativeCompoundOrigin = null;
  let nativeReady = false;
  let scheduled = false;
  let reloadScheduled = false;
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
    clickView('#victoryLocksTab');
  }

  function updateVisibility() {
    body.dataset.earnView = mode;
    body.dataset.earnCategory = category;
    byId('earnExplore').hidden = mode !== 'explore';
    byId('earnManageBar').hidden = mode !== 'manage';
    categoryPanel.hidden = mode === 'explore';
    text('earnCategoryDescription', CATEGORY_COPY[category][1]);
    const description = byId('earnCategoryDescription');
    if (description) description.hidden = mode !== 'positions';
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
    if (!CATEGORIES.includes(next) || ownerBoundary.pending) return;
    rememberScroll();
    const wasManage = mode === 'manage';
    category = next;
    mode = 'positions';
    if (wasManage) showNativePositions();
    updateVisibility();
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
    const copy = {
      v2: ['Add classic liquidity · V2', 'Choose SUI or TREE to create SUI/TREE pool shares, then stake those shares for farm rewards.'],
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
      else clickView(kind === 'reinvest' ? '#victoryReinvestTab' : '#victoryLockerTab');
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
    const victoryError = byId('victoryStatus')?.classList.contains('error');
    const v2 = connected && !loadingV2 && !v2Error && v2Ready ? (v2Owned ? 1 : 0) : null;
    const v3 = connected && v3Ok ? root.querySelectorAll('#v3PositionList > .v3-position-card').length : null;
    const rawLocks = value('victoryMyLockCount').replace(/,/g, '');
    const victory = connected && !loadingVictory && !victoryError && /^\d+$/.test(rawLocks) ? Number(rawLocks) : null;
    const counts = { v2, v3, victory };
    const summary = countSummary(counts);
    for (const node of root.querySelectorAll('[data-earn-count]')) {
      const key = node.dataset.earnCount;
      node.textContent = key === 'all' ? summary.total : counts[key] === null ? '—' : String(counts[key]);
    }
    text('earnTotalPositions', summary.total);
    text('earnTotalDetail', !connected ? 'Connect to see your positions' : summary.complete ? 'Your liquidity positions and locks' : 'Some positions are still unavailable');
    text('earnFarmRewards', connected && !loadingV2 && !v2Error && v2Ready ? value('earnV2ClaimableVictory').replace(/\s*VICTORY$/i, '') : '—');
    text('earnLockRewards', connected && !loadingVictory && !victoryError ? value('victoryClaimableTotal') : '—');
    text('earnLockSuiRewards', connected && !loadingVictory && !victoryError ? `${value('victorySuiClaimableTotal')} weekly rewards` : 'VICTORY and weekly SUI');
    byId('earnWalletNote').hidden = connected;
    byId('earnRefreshAll').disabled = !connected || Boolean(loadingV2 || loadingVictory);
    for (const node of root.querySelectorAll('.earn-category-placeholder')) node.hidden = connected;
    const address = String(win.playerAddress || '');
    const walletName = win.currentWallet?.name || win.currentWalletName || 'Wallet';
    text('dappWallet', address ? `${walletName} · ${address.slice(0, 6)}…${address.slice(-4)}` : 'Connect Wallet');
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

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectCategory(tab.dataset.earnTab));
    tab.addEventListener('keydown', (event) => {
      const target = keyboardTabIndex(event.key, index);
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
  win.addEventListener('tree:earn-category-request', (event) => selectCategory(event.detail?.category || 'all', { history: false }));
  const fromLocation = () => selectCategory(categoryFromHash(win.location.hash), { history: false });
  win.addEventListener('hashchange', fromLocation);
  win.addEventListener('popstate', fromLocation);

  function initializeNativeViews() {
    if (nativeReady || !doc.querySelector('[data-v3-tab="positions"]')) return;
    nativeReady = true;
    showNativePositions();
    mode = 'positions';
    updateVisibility();
    decoratePositions();
    renderSummary();
  }
  doc.addEventListener('tree:v3-workspace-ready', initializeNativeViews);
  const observer = new win.MutationObserver(scheduleSummary);
  for (const id of ['earn', 'v3', 'victory']) {
    const node = byId(id);
    if (node) observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled', 'hidden'] });
  }
  initializeNativeViews();
  updateVisibility();
  renderSummary();
  root.dataset.ready = 'true';
  return Object.freeze({ selectCategory, openExplore, openManage, backToPositions });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountEarnWorkspace(), { once: true });
  else mountEarnWorkspace();
}
