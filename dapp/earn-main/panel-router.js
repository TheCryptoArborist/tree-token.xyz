// Canonical full-dApp router. Earn's native sections share one outer panel;
// all other panels, shortcuts and ancillary view handlers are preserved.
const PANEL_IDS = ['swap', 'limit', 'earn', 'v3', 'victory', 'stats', 'removed',
  'canopy-draw', 'leaderboard', 'profile-studio', 'documents'];
const PANEL_LABELS = { swap: 'Swap', limit: 'Limit', earn: 'Earn', v3: 'V3', victory: 'VICTORY',
  stats: 'Stats', removed: 'Burn', 'canopy-draw': 'Win Crypto', leaderboard: 'Top 50 Holders',
  'profile-studio': 'Profile Studio', documents: 'Documents' };
const EARN_ROUTES = Object.freeze({ earn: 'all', 'earn-all': 'all', v2: 'v2', 'earn-v2': 'v2',
  v3: 'v3', 'earn-v3': 'v3', victory: 'victory', 'earn-victory': 'victory', 'earn-kelpie': 'kelpie' });
const panels = new Map(PANEL_IDS.filter(id => !['v3', 'victory'].includes(id))
  .map(id => [id, document.getElementById(id === 'earn' ? 'earnWorkspace' : id)]).filter(([, panel]) => panel));
const nav = document.querySelector('.app-nav');
// The game has its own page. Preserve the old #canopy-draw claim history.
if (nav && !nav.querySelector('a[href="/dapp/canopy-dash/"]')) {
  const challenge = document.createElement('a');
  challenge.href = '/dapp/canopy-dash/';
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '🏆';
  const label = document.createElement('b');
  label.textContent = 'Win Crypto';
  challenge.append(icon, label);
  nav.insertBefore(challenge, nav.querySelector('a[href="#leaderboard"]'));
}
// The preserved page shell contains the old shortcuts. Move order access into
// Swap before binding navigation so the header's keyboard order matches its tabs.
for (const link of nav?.querySelectorAll('a[href="#v3"], a[href="#victory"]') || []) link.remove();
const limitShortcut = nav?.querySelector('a[href="#limit"]');
const swapPanel = panels.get('swap');
const limitPanel = panels.get('limit');
if (limitShortcut && swapPanel && limitPanel) {
  limitShortcut.textContent = 'Limit orders';
  limitShortcut.className = 'trade-view-link';
  const swapIntro = swapPanel.querySelector('.main-swap-intro') || swapPanel;
  swapIntro.append(limitShortcut);
  const back = document.createElement('a');
  back.href = '#swap';
  back.textContent = '← Back to Swap';
  back.className = 'trade-view-link';
  limitPanel.prepend(back);
}
const earnHeading = document.querySelector('#earnWorkspace .earn-workspace-heading');
const positionTabs = document.querySelector('#earnWorkspace .earn-category-tabs');
const categoryDescription = document.getElementById('earnCategoryDescription');
if (earnHeading && positionTabs && categoryDescription) {
  earnHeading.after(positionTabs, categoryDescription);
  const guideIntro = document.querySelector('#earnWorkspaceGuide .earn-guide-grid p');
  if (guideIntro) guideIntro.textContent = guideIntro.textContent.replace('The tabs below', 'The position filters');
}
const earnSummary = document.querySelector('#earnWorkspace .earn-summary');
if (earnSummary && !document.getElementById('earnKelpieTitle')) {
  earnSummary.insertAdjacentHTML('afterend', `<aside class="earn-reinvest-entry earn-kelpie-entry" aria-labelledby="earnKelpieTitle">
    <div><h3 id="earnKelpieTitle"><img src="https://kelpie.network/kelpie-on-dark.png" width="32" height="32" alt="" referrerpolicy="no-referrer"> Automated liquidity management with Kelpie</h3>
      <p>Choose the SUI/TREE pool on Kelpie. Once your vault meets the automation minimum, Kelpie adjusts the price range and reinvests trading fees for you.</p></div>
    <a class="button secondary" href="https://kelpie.network/earn?ref=crypto-arborist.sui" target="_blank" rel="noopener noreferrer sponsored">Open Kelpie Earn</a>
  </aside>`);
}
const farmCard = document.querySelector('#earnExplore [data-earn-open="v2"]')?.closest('article');
const rewardFact = [...(farmCard?.querySelectorAll('dt') || [])].find(term => term.textContent.trim() === 'Rewards')?.nextElementSibling;
if (rewardFact) {
  rewardFact.innerHTML = '<a class="victory-farm-brand" href="#victory"><img src="/assets/victory-token.png" width="24" height="24" alt="">Earn VICTORY reward tokens</a><small>Stake your SUI/TREE pool shares to earn VICTORY. After claiming, you can hold it, lock it, sell it, or reinvest it in liquidity.</small>';
}
const victoryBuyUrl = 'https://dex.suidex.org/swap?from=SUI&to=VICTORY';
const buyLink = document.querySelector('#earnWorkspace .victory-heading-actions a[href^="https://dex.suidex.org/swap"]');
if (buyLink) {
  const panel = document.createElement('section');
  panel.id = 'victoryBuyPanel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Buy VICTORY with SUI');
  panel.innerHTML = `<div class="victory-buy-tools"><strong>Buy VICTORY with SUI</strong><a target="_blank" rel="noopener noreferrer">Open on SuiDex ↗</a></div>
    <form><label for="victoryBuySui">Amount in SUI</label>
    <input id="victoryBuySui" name="amount" type="text" inputmode="decimal" placeholder="0.0" autocomplete="off" maxlength="32">
    <button class="button gold" type="submit" disabled>Loading…</button>
    <p role="status" aria-live="polite"></p><a data-receipt hidden target="_blank" rel="noopener noreferrer">View transaction receipt</a></form>`;
  panel.querySelector('a').href = victoryBuyUrl;
  let binding;
  let dependencies;
  function loadDependencies() {
    dependencies ??= Promise.all([
      import('https://esm.run/@mysten/sui@2.23.1/transactions'),
      import('https://esm.run/@mysten/sui@2.23.1/grpc'),
      import('../transaction-review.js'),
    ]).then(([{ Transaction }, { SuiGrpcClient }, { confirmTransaction }]) => ({
      Transaction, confirmTransaction,
      client: new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' }),
    })).catch(error => { dependencies = null; throw error; });
    return dependencies;
  }
  buyLink.closest('.victory-center-heading').after(panel);
  let openButton = null;

  function collapseBuy() {
    if (!openButton) return;
    openButton.setAttribute('aria-expanded', 'false');
    openButton.textContent = 'Buy VICTORY';
    panel.hidden = true;
    panel.dispatchEvent(new Event('victory-buy-close'));
    openButton = null;
  }

  function buyButton(anchor) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button secondary victory-buy-toggle';
    button.textContent = 'Buy VICTORY';
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', () => {
      const wasOpen = openButton === button;
      collapseBuy();
      if (wasOpen) return;
      anchor.after(panel);
      binding ??= import('../victory-buy.js').then(({ bindVictoryBuy }) => {
        bindVictoryBuy(panel, { loadDependencies });
      }).catch(() => {
        binding = null;
        panel.querySelector('[role="status"]').textContent = 'Could not load the purchase form. Close it and try again.';
      });
      panel.hidden = false;
      openButton = button;
      button.textContent = 'Hide purchase';
      button.setAttribute('aria-expanded', 'true');
    });
    return button;
  }

  const overviewActions = document.querySelector('#earnWorkspace [data-earn-category="victory"] .earn-group-actions');
  if (overviewActions) overviewActions.prepend(buyButton(overviewActions.closest('.earn-group-heading')));
  const lockAction = document.querySelector('#earnExplore article [data-earn-open="victory"]');
  if (lockAction) {
    const button = buyButton(lockAction.parentElement.querySelector('small') || lockAction);
    lockAction.after(button);
  }
  buyLink.replaceWith(buyButton(buyLink.closest('.victory-center-heading')));
  window.addEventListener('tree:panel-shown', event => {
    if (event.detail?.workspacePanelId !== 'earn') collapseBuy();
  });
  new MutationObserver(() => {
    if (openButton && !openButton.getClientRects().length) collapseBuy();
  }).observe(document.body, { attributes: true, attributeFilter: ['data-earn-view', 'data-earn-category', 'data-earn-wallet'] });
}
// The native claim receipt is revealed only after a positive, finalized wallet balance change.
const claimReceipt = document.getElementById('earnClaimSuccess');
if (claimReceipt?.closest('#earnWorkspace')) {
  const actions = document.createElement('div');
  actions.className = 'victory-claim-actions';
  actions.innerHTML = '<button type="button" data-earn-open="victory">Lock VICTORY</button><button type="button" data-earn-open="reinvest">Reinvest in SUI/TREE</button><button type="button" data-dismiss>Done</button>';
  claimReceipt.after(actions);
  actions.querySelector('[data-dismiss]').addEventListener('click', () => {
    claimReceipt.hidden = true;
    document.getElementById('earnV2PositionRefresh')?.focus();
  });
  window.addEventListener('tree:wallet-changed', () => { claimReceipt.hidden = true; });
}
// The published shell predates the holder leaderboard's descriptive labels.
const holdersLabel = nav?.querySelector('a[href="#leaderboard"] b');
if (holdersLabel) holdersLabel.textContent = PANEL_LABELS.leaderboard;
const holdersTitle = document.getElementById('leaderboard-title');
if (holdersTitle) {
  holdersTitle.textContent = 'Top 50 TREE Holders';
  const description = holdersTitle.nextElementSibling;
  if (description?.tagName === 'P') {
    description.textContent = 'Wallets are ranked by the TREE they hold directly plus their share of TREE in supported liquidity pools.';
    description.classList.add('holders-description');
  }
}
const navLinks = [...(nav?.querySelectorAll('a[href^="#"]') || [])];
let activePanelId = null;
let activeEarnCategory = 'all';
panels.forEach(panel => panel.classList.add('app-panel'));

function decodedHash(hash = location.hash) {
  try { return decodeURIComponent(String(hash || '').replace(/^#/, '')); }
  catch { return ''; }
}
function earnCategoryForTarget(id) {
  if (Object.hasOwn(EARN_ROUTES, id)) return EARN_ROUTES[id];
  const target = id ? document.getElementById(id) : null;
  if (!target?.closest('#earnWorkspace')) return null;
  if (target.closest('#v3')) return 'v3';
  if (target.closest('#victory')) return 'victory';
  if (target.closest('#earn')) return 'v2';
  return 'all';
}
function panelIdForTarget(target) {
  let node = target instanceof Element ? target : null;
  while (node) {
    if (node.id === 'earnWorkspace') return 'earn';
    if (node.id && panels.has(node.id)) return node.id;
    node = node.parentElement;
  }
  return null;
}
function resolvePanelId(hash = location.hash) {
  const id = decodedHash(hash);
  if (earnCategoryForTarget(id) !== null) return 'earn';
  if (panels.has(id)) return id;
  return panelIdForTarget(id ? document.getElementById(id) : null) || 'swap';
}
function headerTab(panelId) {
  if (panelId === 'limit') return 'swap';
  return panelId;
}
function updateNav(panelId) {
  const activeShortcut = headerTab(panelId);
  navLinks.forEach((link, index) => {
    const targetId = link.getAttribute('href')?.slice(1);
    const selected = targetId === activeShortcut;
    if (link.classList.contains('active') !== selected) link.classList.toggle('active', selected);
    link.setAttribute('aria-selected', String(selected));
    link.setAttribute('tabindex', selected ? '0' : '-1');
    link.setAttribute('role', 'tab');
    if (!link.id) link.id = `tree-tab-${targetId || index}`;
    if (targetId && earnCategoryForTarget(targetId) !== null) link.setAttribute('aria-controls', 'earnWorkspace');
    else if (targetId && panels.has(targetId)) link.setAttribute('aria-controls', targetId === 'swap' && panelId === 'limit' ? 'limit' : targetId);
  });
}
function showPanel(panelId, options = {}) {
  const category = options.earnCategory ?? earnCategoryForTarget(panelId);
  const selectedId = category !== null ? 'earn' : panels.has(panelId) ? panelId : 'swap';
  if (selectedId === 'earn') activeEarnCategory = category || 'all';
  panels.forEach((panel, id) => {
    const selected = id === selectedId;
    panel.hidden = !selected;
    panel.classList.toggle('active-panel', selected);
    panel.setAttribute('aria-hidden', selected ? 'false' : 'true');
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('tabindex', '-1');
    if (id === 'earn') panel.setAttribute('aria-labelledby', 'earnWorkspaceTitle');
    else {
      const controllingTab = navLinks.find(link => link.getAttribute('href') === `#${headerTab(id)}`);
      if (controllingTab?.id) panel.setAttribute('aria-labelledby', controllingTab.id);
    }
  });
  activePanelId = selectedId;
  document.body.dataset.activePanel = selectedId;
  if (selectedId === 'earn') {
    document.body.dataset.earnCategory = activeEarnCategory;
    for (const nativeId of ['earn', 'v3', 'victory']) {
      const native = document.getElementById(nativeId);
      if (native) { native.hidden = false; native.removeAttribute('aria-hidden'); }
    }
    window.dispatchEvent(new CustomEvent('tree:earn-category-request', { detail: { category: activeEarnCategory } }));
  }
  updateNav(selectedId);
  document.title = `TREE Command Center | ${PANEL_LABELS[selectedId] || 'TREE'}`;
  if (options.scrollTop !== false) {
    const resetScroll = () => window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    resetScroll(); requestAnimationFrame(resetScroll);
  }
  const nativePanelId = selectedId === 'earn' && ['v3', 'victory'].includes(activeEarnCategory)
    ? activeEarnCategory : selectedId;
  window.dispatchEvent(new CustomEvent('tree:panel-shown', { detail: { panelId: nativePanelId, workspacePanelId: selectedId } }));
  window.dispatchEvent(new Event('resize'));
  if (selectedId === 'stats') {
    import('../victory-activity.js').then(module => module.showVictoryActivity()).catch(() => {});
  }
  return selectedId;
}
function activateFromLocation() {
  const rawId = decodedHash();
  const category = earnCategoryForTarget(rawId);
  const panelId = showPanel(resolvePanelId(location.hash), {
    earnCategory: category, scrollTop: PANEL_IDS.includes(rawId) || Object.hasOwn(EARN_ROUTES, rawId) || !rawId,
  });
  if (rawId && rawId !== panelId && !Object.hasOwn(EARN_ROUTES, rawId)) {
    requestAnimationFrame(() => document.getElementById(rawId)?.scrollIntoView({ block: 'start' }));
  }
}
nav?.setAttribute('role', 'tablist');
nav?.setAttribute('aria-label', 'TREE utility navigation');
navLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    const targetId = link.getAttribute('href')?.slice(1);
    if (!targetId || (!panels.has(targetId) && earnCategoryForTarget(targetId) === null)) return;
    event.preventDefault();
    if (location.hash !== `#${targetId}`) history.pushState({ panelId: targetId }, '', `#${targetId}`);
    showPanel(targetId);
  });
  link.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % navLinks.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + navLinks.length) % navLinks.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = navLinks.length - 1;
    navLinks[nextIndex]?.focus(); navLinks[nextIndex]?.click();
  });
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || nav?.contains(link)) return;
  const rawId = link.getAttribute('href')?.slice(1);
  if (!rawId) return;
  const target = document.getElementById(rawId);
  const category = earnCategoryForTarget(rawId);
  const targetPanel = category !== null ? 'earn' : panels.has(rawId) ? rawId : panelIdForTarget(target);
  if (!targetPanel || !panels.has(targetPanel)) return;
  if (targetPanel === activePanelId && (category === null || category === activeEarnCategory)) return;
  event.preventDefault();
  history.pushState({ panelId: targetPanel }, '', `#${rawId}`);
  showPanel(targetPanel, { earnCategory: category });
  if (link.classList.contains('trade-view-link')) panels.get(targetPanel)?.focus({ preventScroll: true });
  if (!Object.hasOwn(EARN_ROUTES, rawId)) requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
});
window.addEventListener('tree:earn-category-selected', event => {
  if (activePanelId !== 'earn' || !Object.values(EARN_ROUTES).includes(event.detail?.category)) return;
  activeEarnCategory = event.detail.category;
  updateNav('earn');
});

// The preserved dashboard also highlights native sections with its legacy
// scroll observers and startup hash handling. Those sections now live inside
// Earn, so the canonical router remains the owner of the top navigation state.
// Observe only link classes and write only actual mismatches to avoid loops.
const navHighlightObserver = new window.MutationObserver(() => {
  if (!activePanelId) return;
  const shortcut = headerTab(activePanelId);
  if (navLinks.some(link => link.classList.contains('active') !== (link.getAttribute('href') === `#${shortcut}`))) {
    updateNav(activePanelId);
  }
});
for (const link of navLinks) navHighlightObserver.observe(link, { attributes: true, attributeFilter: ['class'] });

const documentGrid = document.querySelector('#documents .document-grid');
if (documentGrid && !documentGrid.querySelector('[data-profile-studio-card]')) {
  const article = document.createElement('article');
  article.className = 'card document-tile';
  article.dataset.profileStudioCard = 'true';
  article.innerHTML = '<span class="card-icon">◎</span><h3>Profile Studio</h3><p>Create a TREE profile image locally in your browser.</p><a class="button secondary" href="#profile-studio">Open Profile Studio</a>';
  documentGrid.append(article);
}

const earnViews = ['routes', 'positions'];
const earnTabs = { routes: document.getElementById('earnRoutesTab'), positions: document.getElementById('earnPositionsTab') };
const earnPanels = { routes: document.getElementById('earnRoutesPanel'), positions: document.getElementById('earnPositionsPanel') };
function showEarnView(view) {
  const selected = earnViews.includes(view) ? view : 'routes';
  Object.entries(earnPanels).forEach(([name, panel]) => { if (panel) panel.hidden = name !== selected; });
  Object.entries(earnTabs).forEach(([name, tab]) => {
    if (!tab) return;
    const active = name === selected;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
}
earnTabs.routes?.addEventListener('click', () => showEarnView('routes'));
earnTabs.positions?.addEventListener('click', () => showEarnView('positions'));

const statsViews = ['market', 'supply', 'liquidity', 'nftree'];
const statsTabs = Object.fromEntries(statsViews.map((view) => [view, document.getElementById(`stats${view[0].toUpperCase()}${view.slice(1)}Tab`)]));
const statsPanels = Object.fromEntries(statsViews.map((view) => [view, document.getElementById(`stats${view[0].toUpperCase()}${view.slice(1)}Panel`)]));
function showStatsView(view) {
  const selected = statsViews.includes(view) ? view : 'market';
  Object.entries(statsPanels).forEach(([name, panel]) => { if (panel) panel.hidden = name !== selected; });
  Object.entries(statsTabs).forEach(([name, tab]) => {
    if (!tab) return;
    const active = name === selected;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('tabindex', active ? '0' : '-1');
  });
}
Object.entries(statsTabs).forEach(([view, tab]) => tab?.addEventListener('click', () => showStatsView(view)));
document.querySelectorAll('[data-open-tree-chart]').forEach((link) => link.addEventListener('click', () => showStatsView('market')));

const raffleViews = ['daily', 'weekly', 'entries'];
const raffleTabs = Object.fromEntries(raffleViews.map((view) => [view, document.getElementById(`raffle${view[0].toUpperCase()}${view.slice(1)}Tab`)]));
const rafflePanels = Object.fromEntries(raffleViews.map((view) => [view, document.getElementById(`raffle${view[0].toUpperCase()}${view.slice(1)}Panel`)]));
function showRaffleView(view) {
  const selected = raffleViews.includes(view) ? view : 'daily';
  Object.entries(rafflePanels).forEach(([name, panel]) => { if (panel) panel.hidden = name !== selected; });
  Object.entries(raffleTabs).forEach(([name, tab]) => {
    if (!tab) return;
    const active = name === selected;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('tabindex', active ? '0' : '-1');
  });
}
Object.entries(raffleTabs).forEach(([view, tab]) => tab?.addEventListener('click', () => showRaffleView(view)));


window.addEventListener('hashchange', activateFromLocation);
window.addEventListener('popstate', activateFromLocation);
document.documentElement.classList.add('app-tabbed');
activateFromLocation();
window.TREE_PANEL_ROUTER = Object.freeze({
  panels: [...new Set([...panels.keys(), ...Object.keys(EARN_ROUTES)])],
  showPanel,
  get activePanelId() { return activePanelId; },
});
