// Presentation-only enhancement. Keep the existing video controls, market nodes,
// market requests, wallet integrations and contribution dialog intact.
(() => {
  function linkMarketSummary(strip) {
    const owners = strip?.querySelector('[data-home-market="holderCount"]')?.closest('article');
    if (!owners) return;

    const stats = document.createElement('a');
    stats.href = '/dapp/#stats';
    stats.className = 'stats-group';
    stats.innerHTML = '<div class="stat-values"></div><em>View TREE Stats</em>';
    const holders = document.createElement('a');
    holders.href = '/dapp/#leaderboard';
    holders.className = 'owners-group';
    holders.innerHTML = '<em>Top 50 Holders</em>';

    // Move the existing metric nodes so live updates continue after the links are added.
    holders.prepend(owners);
    stats.firstElementChild.append(...strip.querySelectorAll('article'));
    strip.replaceChildren(stats, holders);
    strip.classList.add('homepage-market-links');
  }

  function refreshHome() {
    const hero = document.querySelector('.simple-hero');
    const nav = document.getElementById('simple-site-nav');
    if (!hero || !nav || hero.dataset.refreshed) return false;
    hero.dataset.refreshed = 'true';
    document.documentElement.classList.add('home-refreshed');
    document.getElementById('simple-hero-title').textContent = 'Play. Collect. Grow.';
    hero.querySelector('.simple-tagline').textContent = 'Put your TREE to work in the SUI/TREE pool, or take your NFTree into the arcade.';
    hero.querySelector('.simple-lead').innerHTML = '<strong>Earn a share of trading fees</strong> by providing liquidity. Prefer farm rewards? Stake your classic pool shares to earn VICTORY reward tokens.';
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
    hero.querySelector('.simple-hero-actions').innerHTML = `
      <a class="simple-button primary simple-launch-app simple-destination-button" href="/dapp/#swap">
        <span class="simple-destination-icon"><img src="/assets/tree-token-logo-official.webp" alt=""></span>
        <span class="simple-destination-copy"><strong>Swap TREE</strong><small>Trade SUI and TREE</small></span><b aria-hidden="true">→</b></a>
      <a class="simple-button arcade-button simple-destination-button" href="/play/">
        <span class="simple-arcade-pixel" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="simple-destination-copy"><strong>Enter TREE Arcade</strong><small>Find your next adventure</small></span><b aria-hidden="true">→</b></a>
      <a class="simple-button secondary simple-destination-button" href="https://nftree.net/">
        <span class="simple-destination-icon"><img src="/assets/profile-nftree-art.jpg" alt=""></span>
        <span class="simple-destination-copy"><strong>Get an NFTree</strong><small>Access · Collect · Grow</small></span><b aria-hidden="true">↗</b></a>
      <a class="simple-button secondary simple-destination-button home-rewards-destination" href="/rewards/">
        <span class="simple-destination-icon home-reward-icon" aria-hidden="true">◆</span>
        <span class="simple-destination-copy"><strong>NFTree Rewards</strong><small>Connect · Check · Collect</small></span><b aria-hidden="true">→</b></a>`;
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
    hero.after(earn, featured);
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
