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

  // Do not set a public start or entry URL until the launch is approved.
  const arboretumRelease = Object.freeze({ state: 'coming', startsAt: null, entryUrl: null });

  function addArboretum(banner) {
    const actions = banner.querySelector('.home-nftree-actions');
    const copy = banner.querySelector('.home-nftree-copy');
    if (!actions || !copy) return;

    banner.insertAdjacentHTML('beforeend', `<section id="arboretum-home" aria-labelledby="arboretum-home-title" hidden>
<div class="arb-row"><img class="arb-emblem" src="/assets/arboretum-home/emblem.webp" loading="lazy" alt="Official Arboretum emblem"><div><p class="arb-kicker">Arboretum · Monthly growth cycles</p><h2 id="arboretum-home-title">Put your NFTree to work.</h2>
<p class="arb-description">An eligible NFTree unlocks a garden slot. Plant a Seed and water daily to earn Growth Points. Use optional arborist tools to boost points or protect your progress, and compete for a share of the Monthly Growth Pool in SUI.</p></div>
<div class="arb-end"><p class="arb-status" id="arboretum-launch-status">First growth cycle date to be announced.</p></div></div>
<details class="arb-more"><summary>Preview the Item Shop &amp; Arborist Tools</summary><section class="shop" aria-labelledby="arb-shop"><div class="shop-head"><div><p class="shop-kicker">A look inside Arboretum</p><h4 id="arb-shop">Item Shop preview</h4><p class="shop-desc">Crates and chests offer optional tools. The edge comes from knowing when to use them.</p></div></div><div class="shop-grid"><figure class="shop-item"><img src="/assets/arboretum-home/seedling.webp" loading="lazy" width="430" height="430" alt=""><figcaption><strong>Seedling Crate</strong><span>Starter tools</span></figcaption></figure><figure class="shop-item"><img src="/assets/arboretum-home/boom.webp" loading="lazy" width="430" height="430" alt=""><figcaption><strong>$BOOM Chest</strong><span>Growth Point boosts</span></figcaption></figure><figure class="shop-item"><img src="/assets/arboretum-home/victory.webp" loading="lazy" width="430" height="430" alt=""><figcaption><strong>Victory Chest</strong><span>Progress protection</span></figcaption></figure></div></section><section class="tools-panel" aria-labelledby="arb-tools"><p class="shop-kicker">Your monthly strategy</p><h4 class="tool-heading" id="arb-tools">Arborist Tool Collection</h4><p class="tool-intro">Water daily to earn Growth Points. Use optional tools to make a watering count for more, build your streak, or get a struggling Seed back on track.</p><ul class="tool-spotlist"><li><span class="tool-game-icon" aria-hidden="true">🌻</span><div class="tool-card-text"><span class="tool-purpose">Boost points</span><strong>Fertilizer</strong><span class="tool-effect">Boosts your next three waterings by 50%.</span></div></li><li><span class="tool-game-icon" aria-hidden="true">🌍</span><div class="tool-card-text"><span class="tool-purpose">Build a streak</span><strong>Super Soil</strong><span class="tool-effect">Moves a Seed’s watering streak up by three.</span></div></li><li><span class="tool-game-icon" aria-hidden="true">🛡️</span><div class="tool-card-text"><span class="tool-purpose">Protect a Seed</span><strong>Drought Shield</strong><span class="tool-effect">Protects one Seed through a longer dry spell.</span></div></li><li><span class="tool-game-icon" aria-hidden="true">💫</span><div class="tool-card-text"><span class="tool-purpose">Recover a Seed</span><strong>Revival Kit</strong><span class="tool-effect">Revives a dead Seed from the current season so it can earn points again.</span></div></li></ul><details class="tool-open"><summary>Show all 20 tools</summary><div class="tool-index"><section><h5>Boost Growth Points</h5><ul><li><strong>Fertilizer</strong><span>Boosts your next three waterings by 50%.</span></li><li><strong>Watering Boost</strong><span>Adds 50% to the next watering.</span></li><li><strong>Growth Tonic</strong><span>Gives a live Seed 20 Growth Points right away.</span></li><li><strong>Miracle Grow</strong><span>Doubles points on the next watering.</span></li><li><strong>Sunstone</strong><span>Gives a live Seed 30 Growth Points right away.</span></li><li><strong>Double Dose</strong><span>Loads one double-point watering and two 50% boosts.</span></li><li><strong>Ancient Bark</strong><span>Gives a live Seed 50 Growth Points right away.</span></li><li><strong>Moon Water</strong><span>Loads five future 50% watering boosts.</span></li><li><strong>Earth Core</strong><span>Loads five future 50% watering boosts.</span></li><li><strong>Philosopher’s Soil</strong><span>Loads ten future 50% watering boosts.</span></li><li><strong>Crystal Water</strong><span>Loads one double-point watering and nine 50% boosts.</span></li><li><strong>Forest Heart</strong><span>Adds five base points to future valid waterings on that Seed.</span></li></ul></section><section><h5>Build a streak</h5><ul><li><strong>Compost</strong><span>Moves a Seed’s watering streak up by one.</span></li><li><strong>Super Soil</strong><span>Moves a Seed’s watering streak up by three.</span></li><li><strong>Timeless Seed</strong><span>Adds five to the streak and refreshes the watering timer.</span></li></ul></section><section><h5>Protect a Seed</h5><ul><li><strong>Mulch</strong><span>Gives one Seed a short protection window.</span></li><li><strong>Rain Barrel</strong><span>Resets a live Seed’s time since last watered.</span></li><li><strong>Drought Shield</strong><span>Protects one Seed through a longer dry spell.</span></li><li><strong>Bottomless Can</strong><span>Gives one selected Seed timed protection.</span></li></ul></section><section><h5>Recover a Seed</h5><ul><li><strong>Revival Kit</strong><span>Revives a dead Seed from the current season so it can earn points again.</span></li></ul></section></div></details><p class="tool-fineprint">Tool effects shown are from the the current game design and may change before launch.</p></section></details>
</section>`);
    const panel = banner.querySelector('#arboretum-home');
    const toggle = document.createElement('button');
    toggle.className = 'arb-nftree-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', panel.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span></span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m4 6 4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    const status = document.createElement('p');
    status.className = 'arb-launch-status';
    status.innerHTML = '<strong class="arb-launch-badge"></strong><span></span>';
    copy.append(status);
    const clock = document.createElement('div');
    clock.className = 'arb-launch-countdown';
    clock.innerHTML = '<strong>First growth cycle</strong><time></time>';
    panel.before(clock);

    let entryUrl = null;
    try {
      const url = new URL(arboretumRelease.entryUrl);
      if (url.protocol === 'https:' && !url.username && !url.password) entryUrl = url.href;
    } catch { /* A missing or invalid URL keeps public entry disabled. */ }
    const isLive = arboretumRelease.state === 'live' && Boolean(entryUrl);
    const startsAt = typeof arboretumRelease.startsAt === 'string' && /Z$/.test(arboretumRelease.startsAt)
      ? Date.parse(arboretumRelease.startsAt) : NaN;
    const hasCountdown = arboretumRelease.state === 'countdown' && startsAt > Date.now();
    const detailStatus = panel.querySelector('.arb-status');
    status.dataset.state = isLive ? 'live' : hasCountdown ? 'countdown' : 'coming';
    status.firstElementChild.textContent = isLive ? 'Live' : hasCountdown ? 'Launch countdown' : 'Coming soon';
    status.lastElementChild.textContent = isLive ? 'Arboretum · Monthly growth cycles · SUI rewards' : 'Arboretum · NFTree utility';
    detailStatus.hidden = isLive;
    clock.hidden = !hasCountdown;
    const updateToggle = () => {
      toggle.firstElementChild.textContent = !panel.hidden ? 'Hide Arboretum' : isLive ? 'How it works' : 'Learn about Arboretum';
    };
    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      updateToggle();
    });
    updateToggle();

    if (isLive) {
      const entry = document.createElement('a');
      entry.className = 'arb-enter';
      entry.href = entryUrl;
      entry.innerHTML = 'Enter Arboretum <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="M2.5 9.5l7-7m-5 0h5v5"/></svg>';
      actions.append(entry);
    }
    actions.append(toggle);
    if (hasCountdown) {
      const time = clock.querySelector('time');
      time.dateTime = new Date(startsAt).toISOString();
      detailStatus.textContent = 'Countdown to the first growth cycle.';
      const tick = () => {
        const left = startsAt - Date.now();
        if (left <= 0) {
          clock.hidden = true;
          status.dataset.state = 'coming';
          status.firstElementChild.textContent = 'Coming soon';
          detailStatus.textContent = 'Awaiting public opening.';
          clearInterval(timer);
          return;
        }
        const seconds = Math.ceil(left / 1000);
        time.textContent = `${Math.floor(seconds / 86400)}d ${Math.floor(seconds / 3600) % 24}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`;
      };
      const timer = setInterval(tick, 1000);
      tick();
    }
  }

  function refreshHome() {
    const hero = document.querySelector('.simple-hero');
    const nav = document.getElementById('simple-site-nav');
    if (!hero || !nav || hero.dataset.refreshed) return false;
    hero.dataset.refreshed = 'true';
    document.documentElement.classList.add('home-refreshed');
    document.getElementById('simple-hero-title').textContent = 'Play. Collect. Grow.';
    hero.querySelector('.simple-tagline').innerHTML = 'Play games, <a href="https://nftree.net/mint#mint" style="color:#72ffcf;text-decoration:underline;text-underline-offset:3px">buy an NFTree</a> and meet the people behind TREE on Sui.';
    hero.querySelector('.simple-lead').innerHTML = 'One TREE profile connects your artwork, daily check-ins and Arcade achievements.';
    nav.innerHTML = `
      <a class="active" href="/" aria-current="page">Home</a>
      <a href="/dapp/">App</a><a href="/play/">Arcade</a>
      <a href="https://nftree.net/mint#mint">Buy NFTrees</a><a href="/rewards/">NFTree Rewards</a>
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
      <a class="tree-challenge-invite" href="/community/#dashboard">
        <img src="/assets/arcade-growth/nftree-scout.webp" alt="" width="54" height="54">
        <span><strong>Join the TREE Community</strong><small>My TREE Dashboard · Daily check-in</small></span>
        <b aria-hidden="true">→</b>
      </a>
      <a class="simple-button arcade-button simple-destination-button" href="/play/">
        <span class="simple-arcade-pixel" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="simple-destination-copy"><strong>Play the Arcade</strong><small>Choose your game</small></span></a>
      <a class="simple-button secondary simple-destination-button" href="https://nftree.net/mint#mint">
        <span class="simple-destination-icon"><img src="/assets/arcade-growth/nftree-scout.webp" alt=""></span>
        <span class="simple-destination-copy"><strong>Buy a surprise NFTree</strong><small>Sales pool · Next available</small></span></a>
      <a class="simple-button primary simple-launch-app simple-destination-button" href="/dapp/#swap">
        <span class="simple-destination-icon"><img src="/assets/tree-token-logo-official.webp" alt=""></span>
        <span class="simple-destination-copy"><strong>Explore TREE Token</strong><small>Buy or swap TREE</small></span></a>
      <a class="simple-button secondary home-hero-earn simple-destination-button" href="https://www.tradeport.xyz/sui/collection/0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT?tab=items" target="_blank" rel="noopener noreferrer">
        <span class="simple-destination-icon"><img src="/assets/profile-nftree-art.jpg" alt=""></span>
        <span class="simple-destination-copy"><strong>Choose your NFTree ↗</strong><small>TradePort · See art &amp; price</small></span></a>
      <div class="tree-fast-links"><a href="/dapp/#earn">Earn Rewards</a><a href="https://nftree.net/grove">My NFTrees</a><a href="/community/#challenges">Challenges</a><a href="/dapp/canopy-dash/">Daily prizes</a></div>`;
    // Show both purchase paths side by side.
    const tokenLink=heroActions.querySelector('.simple-launch-app');
    heroActions.querySelector('.arcade-button').after(tokenLink);
    const inviteStyle=document.createElement('style');
    inviteStyle.textContent=`
      .tree-fast-links{grid-column:1/-1;display:flex;justify-content:center;flex-wrap:wrap;gap:8px 18px}
      .tree-fast-links a{font-size:14px;color:#a3f6df;text-decoration:underline;text-underline-offset:4px;padding:6px 0}
      .simple-hero .tree-challenge-invite{display:flex;align-items:center;gap:12px;grid-column:1/-1;margin-top:0;border:1px solid #ba974d;border-radius:16px;padding:10px 14px;background:radial-gradient(circle at 8% 50%,#11745877,transparent 27%),linear-gradient(105deg,#072620,#201231);color:#ffe481;text-decoration:none;text-align:left;box-shadow:0 0 20px #00df9721}
      .tree-challenge-invite img{flex:none;object-fit:contain;filter:drop-shadow(0 0 6px #59f89c50)}
      .tree-challenge-invite strong,.tree-challenge-invite small{display:block;line-height:1.3}
      .tree-challenge-invite small{color:#d1e7df;font-size:14px;margin-top:3px;font-weight:500}
      .tree-challenge-invite b{margin-left:auto;color:#51ffc4;font-size:22px}
      .simple-hero .tree-challenge-invite:is(:hover,:focus-visible){border-color:#66fccc}
      @media(max-width:520px){.simple-hero .tree-challenge-invite{gap:8px;padding:9px;font-size:14px}.tree-challenge-invite img{width:40px;height:40px}.tree-challenge-invite small{font-size:12px}}`;
    document.head.append(inviteStyle);
    const nftreeBanner = document.createElement('section');
    nftreeBanner.className = 'home-nftree-banner';
    nftreeBanner.setAttribute('aria-labelledby', 'home-nftree-title');
    nftreeBanner.innerHTML = `
      <img src="/assets/profile-nftree-art.jpg" width="44" height="44" loading="lazy" alt="">
      <div class="home-nftree-copy"><h2 id="home-nftree-title">Unlock more with an NFTree</h2>
        <p>The sales pool reveals your artwork after purchase. On TradePort, see the art and listed price before you choose.</p></div>
      <div class="home-nftree-actions">
        <a href="https://nftree.net/grove" target="_blank" rel="noopener noreferrer" class="home-nftrees-gallery-link"><span class="home-nftrees-new"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true" focusable="false"><path d="M16.5 3.5C8 2 3 5 4.5 11.5c5 4 11-1 12-8Z" fill="currentColor" opacity=".85"/><path d="M3 17 12 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>NEW</span><span>View My NFTrees</span></a>
        <a href="https://nftree.net/mint#mint">Buy from sales pool</a>
        <a href="https://www.tradeport.xyz/sui/collection/0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT?tab=items" target="_blank" rel="noopener noreferrer">Choose on TradePort ↗</a>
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
    addArboretum(nftreeBanner);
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
    cards[1].href = 'https://nftree.net/mint#mint';
    cards[1].querySelector('strong').textContent = 'Buy an NFTree';
    cards[1].querySelector('small').textContent = 'The sales pool delivers the next available NFTree. Artwork is revealed after purchase.';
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
