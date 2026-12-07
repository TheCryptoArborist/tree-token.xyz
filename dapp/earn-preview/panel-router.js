// Preview-only navigation. Native transaction and wallet modules stay unchanged.
(() => {
  const family = new Set(['earn', 'v2', 'v3', 'victory']);
  const categoryFor = (id) => id === 'earn' ? 'all' : id;
  const reviewPath = location.pathname;
  function showPanel(id = 'earn', options = {}) {
    if (!family.has(id)) {
      location.assign(`/dapp/#${encodeURIComponent(id)}`);
      return id;
    }
    // Native modules use hash-only history URLs. The asset base is /dapp/, so
    // restore this document's canonical review path after those internal calls.
    if (location.pathname !== reviewPath) history.replaceState(history.state, '', `${reviewPath}${location.hash || '#earn'}`);
    document.body.dataset.activePanel = 'earn';
    document.title = 'Earn | TREE Command Center';
    for (const sectionId of ['earn', 'v3', 'victory']) {
      const section = document.getElementById(sectionId);
      if (section) { section.hidden = false; section.removeAttribute('aria-hidden'); }
    }
    window.dispatchEvent(new CustomEvent('tree:earn-category-request', {
      detail: { category: categoryFor(id), scrollTop: options.scrollTop !== false },
    }));
    // Existing native cross-links use this event; ordinary filter changes do not.
    window.dispatchEvent(new CustomEvent('tree:panel-shown', { detail: { panelId: id } }));
    return id;
  }
  const nativeV2Tabs = { routes: 'earnRoutesTab', positions: 'earnPositionsTab' };
  for (const [name, id] of Object.entries(nativeV2Tabs)) {
    document.getElementById(id)?.addEventListener('click', () => {
      for (const [view, tabId] of Object.entries(nativeV2Tabs)) {
        const active = view === name;
        const tab = document.getElementById(tabId);
        tab?.classList.toggle('active', active);
        tab?.setAttribute('aria-selected', String(active));
        const panel = document.getElementById(view === 'routes' ? 'earnRoutesPanel' : 'earnPositionsPanel');
        if (panel) panel.hidden = !active;
      }
    });
  }
  document.querySelector('.app-nav a[href="#earn"]')?.addEventListener('click', (event) => {
    event.preventDefault();
    history.pushState(null, '', `${location.pathname}#earn`);
    showPanel('earn');
  });
  window.TREE_PANEL_ROUTER = Object.freeze({ panels: [...family], showPanel, get activePanelId() { return 'earn'; } });
  document.body.dataset.activePanel = 'earn';
})();
