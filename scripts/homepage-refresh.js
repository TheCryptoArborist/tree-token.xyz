// Presentation-only enhancement. Keep the existing video controls, market nodes,
// market requests, wallet integrations and contribution dialog intact.
(() => {
  const money = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
  });
  const tokenAmount = new Intl.NumberFormat('en-US', {
    notation: 'compact', maximumFractionDigits: 2,
  });

  async function showMarketMetric(node, url, read, format) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8500),
      });
      if (!response.ok) throw new Error('Metric unavailable');
      const metric = read(await response.json());
      const raw = metric?.value;
      const value = (typeof raw === 'number' || (typeof raw === 'string' && raw.trim())) ? Number(raw) : NaN;
      if (!Number.isFinite(value) || value < 0) throw new Error('Invalid metric');
      node.textContent = format(value);
      if (metric.verifiedAt) {
        const note = document.createElement('small');
        note.className = 'home-market-source';
        note.textContent = 'Last verified';
        note.title = 'Verified at ' + new Date(metric.verifiedAt).toISOString();
        node.after(note);
      }
    } catch {
      node.textContent = '—';
      node.title = 'Temporarily unavailable';
    }
  }

  function linkMarketSummary(strip) {
    const owners = strip?.querySelector('[data-home-market="holderCount"]')?.closest('article');
    const price = strip?.querySelector('[data-home-market="price"]')?.closest('article');
    const change = strip?.querySelector('[data-home-market="priceChange24h"]')?.closest('article');
    if (!owners || !price || !change) return;

    const title = document.createElement('h2');
    title.className = 'home-market-heading';
    title.textContent = 'TREE Market & Supply';

    const stats = document.createElement('a');
    stats.href = '/dapp/#stats';
    stats.className = 'stats-group';
    stats.innerHTML = '<div class="stat-values"></div><em>View TREE Stats</em>';
    const holders = document.createElement('a');
    holders.href = '/dapp/#leaderboard';
    holders.className = 'owners-group';
    holders.innerHTML = '<em>Top 50 Holders</em>';
    const supply = document.createElement('a');
    supply.href = '/dapp/#removed';
    supply.className = 'burn-group';
    supply.innerHTML = '<article><span>Burned TREE</span><strong data-home-extra="burned">—</strong></article><em>Burn Tracker</em>';
    const volume = document.createElement('article');
    volume.innerHTML = '<span>24h Volume</span><strong data-home-extra="volume">—</strong>';

    // Move, rather than recreate, the existing anchors for the original live data code.
    owners.querySelector('span').textContent = 'Holders';
    holders.prepend(owners);
    const priceChange = document.createElement('div');
    priceChange.className = 'home-price-change';
    priceChange.append(change.querySelector('strong'), change.querySelector('span'));
    price.append(priceChange);
    change.remove();
    stats.firstElementChild.append(...strip.querySelectorAll('article'), volume);
    strip.replaceChildren(title, stats, holders, supply);
    strip.classList.add('homepage-market-links');

    void showMarketMetric(volume.querySelector('strong'), '/api/tree-dashboard',
      payload => {
        const live = payload?.live;
        if (live?.status === 'ok') return { value: live.data?.volume24h };
        if (live?.status === 'fallback' && Number.isFinite(Date.parse(live.verifiedAt))) {
          return { value: live.data?.volume24h, verifiedAt: live.verifiedAt };
        }
        return null;
      },
      value => money.format(value));
    void showMarketMetric(supply.querySelector('strong'), '/api/tree-burn-overview',
      payload => payload?.status === 'ok' && payload.network === 'sui-mainnet' ? { value: payload.zeroAddressBalance } : null,
      value => tokenAmount.format(value));
  }

  function refreshHome() {
    const hero = document.querySelector('.simple-hero');
    const nav = document.getElementById('simple-site-nav');
    if (!hero || !nav || hero.dataset.refreshed) return false;
    hero.dataset.refreshed = 'true';
    document.documentElement.classList.add('home-refreshed');
    document.getElementById('simple-hero-title').textContent = 'Earn. Play. Grow.';
    hero.querySelector('.simple-tagline').textContent = 'More than a token. Explore decentralized finance, blockchain gaming, and digital collectibles built around TREE.';
    hero.querySelector('.simple-lead').innerHTML = 'Provide SUI/TREE liquidity to earn a share of trading fees. Stake classic pool shares to earn <strong>VICTORY reward tokens</strong>.';
    nav.innerHTML = `
      <a class="active" href="/" aria-current="page">Home</a>
      <a href="/dapp/">App</a><a href="/play/">Arcade</a>
      <a href="https://nftree.net/">NFTrees</a><a href="/rewards/">NFTree Rewards</a>
      <a href="/about/">About</a>
      <details class="home-resources"><summary>Resources</summary><div>
        <a href="/sui-guide/">Getting Started</a><a href="/market-insights/">Market Insights</a><a href="/tokenomics/">Tokenomics</a>
        <a href="/roadmap/">Roadmap</a><a href="/faq/">FAQ</a><a href="/documents/">Docs</a>
      </div></details>`;
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      nav.classList.remove('open');
      const button = document.querySelector('.simple-menu-button');
      button?.setAttribute('aria-expanded', 'false');
      button?.setAttribute('aria-label', 'Open navigation');
      nav.querySelector('details').open = false;
    }));
    const resources = nav.querySelector('details');
    document.addEventListener('click', event => { if (!resources.contains(event.target)) resources.open = false; });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && resources.open) { resources.open = false; resources.querySelector('summary').focus(); } });
    const heroActions = hero.querySelector('.simple-hero-actions');
    heroActions.innerHTML = `
      <a class="simple-button primary simple-launch-app simple-destination-button" href="/dapp/#swap">
        <span class="simple-destination-icon"><img src="/assets/tree-token-logo-official.webp" alt=""></span>
        <span class="simple-destination-copy"><strong>Buy / Swap TREE</strong><small>Become a TREE holder</small></span></a>
      <a class="simple-button secondary home-hero-earn simple-destination-button" href="/dapp/#earn">
        <span class="simple-destination-icon home-hero-earn-icon"><img src="/assets/victory-token.png" alt=""></span>
        <span class="simple-destination-copy"><strong>Earn Rewards</strong><small>Liquidity fees &amp; VICTORY reward tokens</small></span></a>
      <a class="simple-button arcade-button simple-destination-button" href="/play/">
        <span class="simple-arcade-pixel" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="simple-destination-copy"><strong>TREE Arcade</strong><small>Explore blockchain games</small></span></a>
      <a class="simple-button secondary home-hero-win simple-destination-button" href="/dapp/canopy-dash/">
        <span class="simple-destination-icon home-hero-trophy"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8m-4-4v4M7 4h10v6a5 5 0 0 1-10 0V4Zm0 2H4v2a4 4 0 0 0 3 4m10-6h3v2a4 4 0 0 1-3 4"/></svg></span>
        <span class="simple-destination-copy"><strong>Win Crypto</strong><small>Compete for daily prizes</small></span></a>`;
    const nftreeBanner = document.createElement('section');
    nftreeBanner.className = 'home-nftree-banner';
    nftreeBanner.setAttribute('aria-labelledby', 'home-nftree-title');
    nftreeBanner.innerHTML = `
      <img src="/assets/profile-nftree-art.jpg" width="44" height="44" loading="lazy" alt="">
      <div class="home-nftree-copy"><h2 id="home-nftree-title">Unlock more with an NFTree</h2>
        <p>Access supported arcade games and explore NFTree holder benefits.</p></div>
      <div class="home-nftree-actions">
        <a href="https://nftree.net/">Explore NFTrees</a>
        <a href="/rewards/">NFTree Rewards</a>
      </div>`;
    const featured = document.createElement('section');
    featured.className = 'home-featured simple-utility';
    featured.setAttribute('aria-labelledby', 'home-featured-title');
    featured.innerHTML = `
      <div class="simple-utility-heading"><div><p class="simple-impact-kicker">YOUR NEXT ADVENTURE IS LIVE</p><h2 id="home-featured-title">Step into the TREE Arcade.</h2></div><a class="home-section-link" href="/play/">Explore all games <span aria-hidden="true">→</span></a></div>
      <div class="home-game-grid">
        <a class="home-game" href="/play/treeforce89/"><div class="home-game-art force"><img src="/assets/arcade/tree-force-89-poster.webp" alt="TREE Force ’89: Canopy Command" loading="lazy" width="512" height="512"><span class="home-game-status">LIVE</span></div><div class="home-game-copy"><small>ARCADE SHOOTER</small><h3>TREE Force ’89</h3><p>Pilot the Arborwing. Blast through enemy waves and defend the canopy.</p><strong>Play TREE Force ’89 <span aria-hidden="true">→</span></strong></div></a>
        <a class="home-game" href="/play/canopy-defense/"><div class="home-game-art defense"><img src="/play/canopy-defense/checkout-test/assets/brand/canopy-home-scene.webp" alt="Oak Guardian and Archer Watchtower defend the Tree of Life" loading="lazy" width="1254" height="1254"><span class="home-game-status">LIVE</span></div><div class="home-game-copy"><small>TOWER DEFENSE</small><h3>Canopy Defense</h3><p>Build your defenses, earn Sap, and protect the Tree of Life from invaders.</p><strong>Play Canopy Defense <span aria-hidden="true">→</span></strong></div></a>
        <a class="home-game" href="/play/canopy-breaker/"><div class="home-game-art breaker"><img src="/assets/arcade/canopy-breaker-game.webp" alt="Canopy Breaker inside the glowing TREE Arcade gateway" loading="lazy" width="800" height="900"><span class="home-game-status">LIVE</span></div><div class="home-game-copy"><small>BRICK BREAKER</small><h3>Canopy Breaker</h3><p>Break through 30 levels across five worlds. Catch power-ups and face the Hollow Harvester.</p><strong>Play Canopy Breaker <span aria-hidden="true">→</span></strong></div></a>
      </div><p class="home-game-note">NFTree access · Entry requirements and optional TREE purchases are shown in each game.</p>`;
    const earn = document.createElement('section');
    earn.className = 'home-earn-panel';
    earn.setAttribute('aria-labelledby', 'earn-panel-title');
    earn.innerHTML = `
      <div class="earn-panel-heading">
        <div><p class="earn-venue"><img src="https://dex.suidex.org/apple-touch-icon.png" width="32" height="32" alt="">SuiDex liquidity pools</p>
          <h2 id="earn-panel-title">How can your TREE earn rewards?</h2></div>
        <a href="/dapp/#earn">Earn with TREE</a>
      </div>
      <div class="home-earn-methods">
        <div><h3 class="earn-token-title"><img src="/assets/victory-token.png" width="32" height="32" alt="">Earn VICTORY reward tokens</h3>
          <p>Add SUI/TREE liquidity to the classic pool, then stake your pool shares in the V2 farm. Once you claim your VICTORY reward tokens, you can restake them or sell them.</p></div>
        <div><h3>Earn trading fees</h3>
          <p>Choose a price range for your V3 position. You earn a share of swap fees while trades take place in your range.</p></div>
      </div>
      <div class="kelpie-earn-option">
        <div class="kelpie-earn-copy"><h3><img src="/assets/profile-studio/kelpie-official.png" width="40" height="40" alt="">Automated liquidity management with Kelpie</h3>
          <p>Choose the SUI/TREE pool on Kelpie. Once your vault meets the automation minimum, Kelpie adjusts the price range and reinvests trading fees for you.</p></div>
        <a href="https://kelpie.network/earn?ref=crypto-arborist.sui" target="_blank" rel="noopener noreferrer sponsored">Open Kelpie Earn</a>
      </div>`;
    hero.after(nftreeBanner, earn, featured);
    linkMarketSummary(hero.querySelector('.simple-stat-strip'));
    const utility = document.querySelector('.simple-utility:not(.home-featured)');
    utility.querySelector('h2').textContent = 'Find your place in the ecosystem.';
    utility.querySelector('.simple-impact-kicker').textContent = 'HOW TREE & NFTREE WORK TOGETHER';
    utility.querySelector('.simple-utility-heading > p').textContent = 'An NFTree for access and benefits. TREE for token tools and supported game purchases.';
    const cards = utility.querySelectorAll('.simple-utility-card');
    cards[0].querySelector('strong').textContent = 'Use TREE';
    cards[0].href = '/dapp/#earn';
    const earnCopy = cards[0].querySelector('small');
    earnCopy.textContent = 'Provide liquidity, manage positions, and explore VICTORY locks.';
    earnCopy.insertAdjacentHTML('afterend', '<span class="home-earn-link">Earn</span>');
    cards[1].href = 'https://nftree.net/';
    cards[1].querySelector('strong').textContent = 'Hold an NFTree';
    cards[1].querySelector('small').textContent = 'Your access pass to supported arcade games and NFTree holder benefits. Continues and optional purchases are separate.';
    cards[2].href = '/rewards/';
    cards[2].querySelector('strong').textContent = 'Collect available rewards';
    cards[2].querySelector('small').textContent = 'Connect the wallet holding your NFTrees. Eligible rewards are checked automatically, ready for you to collect.';
    utility.querySelector('.simple-live-now p').innerHTML = 'TREE App <i>·</i> TREE Arcade <i>·</i> NFTree Rewards <i>·</i> Victory Center';
    return true;
  }
  if (refreshHome()) return;
  const observer = new MutationObserver(() => { if (refreshHome()) observer.disconnect(); });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
})();
