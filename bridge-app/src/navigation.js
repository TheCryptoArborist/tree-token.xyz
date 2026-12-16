// Homepage navigation adapted from /scripts/tree-navigation-b67077af9cba.js and /assets/landing/home-public.mjs.
// Use canonical destinations on the separate test origin. Keep the Community header as a no-script fallback.
(() => {
 const path='/bridge/'
 const host=document.createElement('tree-navigation')
 const root=host.attachShadow({mode:'open'})
 const community=[
  ['/community/','Community home'],['/community/#dashboard','My Dashboard'],
  ['https://nftree.net/grove','My Collection'],['/play/profile-studio/','Profile Studio'],
  ['/community/#showcase','Community Showcase'],['/community/#members','Member Directory']
 ]
 const resources=[['/sui-guide/','Getting Started'],['/branding/','Branding Kit'],['/about/','About TREE'],
  ['/market-insights/','Market Insights'],['/tokenomics/','Tokenomics'],['/roadmap/','Roadmap'],
  ['/faq/','FAQ'],['/documents/','Docs'],['https://nftree.net/mint#mint','Buy NFTrees'],
  ['https://suins.io/communities/treeonsui','SuiNS'],['https://x.com/thickquidity','TREE on X'],
  ['https://t.me/thickquidity','Telegram'],['https://www.youtube.com/@thecryptoarborist','YouTube'],
  ['https://www.coingecko.com/en/coins/thickquidity','CoinGecko']]
 function links(items){
  return items.map(([href,name])=>'<a href="'+href+'"'+(href===path+location.hash&&!location.search?' aria-current="page"':'')+(href.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':'')+'>'+name+(href.startsWith('https:')?' ↗':'')+'</a>').join('')
 }
 root.innerHTML=`<style>
 :host{--daily-art:url('https://tree-token.xyz/dapp/canopy-dash/crest.webp'),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Cdefs%3E%3ClinearGradient id='g'%3E%3Cstop stop-color='%23ad5710'/%3E%3Cstop offset='.35' stop-color='%23fff093'/%3E%3Cstop offset='.7' stop-color='%23ffc333'/%3E%3Cstop offset='1' stop-color='%23ba6508'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M18 11Q4 10 8 4Q13 0 18 11Q24 0 28 4Q32 10 18 11' fill='%23ad2134' stroke='%23ffd665' stroke-width='2'/%3E%3Cg fill='url(%23g)' stroke='%23713913'%3E%3Crect x='4' y='14' width='28' height='20' rx='3'/%3E%3Crect x='2' y='10' width='32' height='7' rx='2'/%3E%3C/g%3E%3Cpath fill='%23ad2134' d='M15 10h6v24h-6z'/%3E%3C/svg%3E");display:block;position:sticky;top:0;z-index:1200;background:#030a0efd;border-bottom:1px solid #15302e;color:#c8d5df;font:700 14px/1.25 system-ui;text-align:left;letter-spacing:normal;text-transform:none}
 *{box-sizing:border-box}
 .bar,nav,a,summary,button{display:flex;align-items:center}
 .bar{max-width:1490px;margin:auto;padding:11px clamp(12px,3vw,46px);gap:14px;justify-content:space-between}
 nav{gap:clamp(0px,.65vw,12px)}
 a,summary,button{color:inherit;background:none;border:0;text-decoration:none;padding:0 10px;min-height:44px;border-radius:10px;white-space:nowrap;font:inherit;cursor:pointer}
 summary{list-style:none;gap:9px}summary::-webkit-details-marker{display:none}
 summary:after{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}
 details[open]>summary:after{transform:rotate(225deg)}
 a:hover,summary:hover,button:hover,details[open]>summary{background:#122b32;color:white}
 :focus-visible{outline:2px solid #80ffdc;outline-offset:1px}
 .brand{padding:0;color:#ffdc64;gap:10px;font-size:15px;letter-spacing:.65px}
 .brand img{border-radius:11px;box-shadow:0 0 20px #45f2bb26}
 small{display:block;color:#adc0cb;font-size:10px;letter-spacing:1.2px;margin-top:3px}
 details{position:relative}
 .panel{position:absolute;top:calc(100% + 7px);right:0;background:#091721;border:1px solid #33505a;padding:7px;border-radius:14px;min-width:225px;box-shadow:0 16px 42px #0009;max-height:calc(100dvh - 90px);overflow:auto}
 .panel a{font-size:14px;font-weight:650}
 .panel a:hover{color:#82ffda}
 .people a:nth-child(2),.people a:nth-child(5){border-top:1px solid #21403f;border-radius:0}
 [href$="/play/"],.people summary{color:#87efcf}
 [aria-current],details:has([aria-current]) summary{color:#ffdf77}
 .daily{gap:6px;background:#392d19;border:1px solid #c49749;color:#ffe399}
 .daily:before{content:'';width:23px;height:23px;background:var(--daily-art);background-position:50% 76%,center;background-size:48% 48%,contain;background-repeat:no-repeat}
 .buy{background:#44e3b2;color:#04181a;padding:0 17px;font-weight:850}
 .social{display:flex;gap:4px}.social a{padding:7px;border:1px solid #184047;min-height:36px}
 .social :is(img,svg){width:19px;height:19px;fill:currentColor}
 @media(max-width:1340px){.social{display:none}}
 button,.mobile{display:none}
 @media(max-width:1110px){
 .bar{padding:8px 14px;gap:6px}
 .brand{margin-right:auto}.mobile,button{display:flex}
 button{font-size:21px;justify-content:center;width:44px;border:1px solid #304752}
 nav,.buy,nav .daily,nav>a[href$="/play/"]{display:none}
 nav.open{display:block;position:absolute;right:10px;top:100%;width:min(350px,calc(100% - 20px));max-height:calc(100dvh - 78px);overflow:auto;padding:8px;background:#08141e;border:1px solid #31535c;box-shadow:0 18px 40px #000a;border-radius:14px}
 summary{justify-content:space-between}.panel{position:static;box-shadow:none;background:#10232d;padding:2px 10px;max-height:none}
 }
 @media(max-width:540px){.brand span{display:none}.bar{padding:8px 10px}.mobile{padding:0 7px;font-size:13px}.brand img{width:37px;height:37px}}
 </style>
 <div class="bar">
 <a href="/" class="brand" aria-label="THICKQUIDITY home"><img src="https://tree-token.xyz/assets/thick-dwqrmagk-dwqrmagk.png" width="44" height="44" alt=""><span>THICKQUIDITY<small>TREE ON SUI</small></span></a>
 <a class="mobile" href="/play/">TREE Arcade</a><a class="mobile daily" href="/play/#daily">Daily</a>
 <button type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="main">☰</button>
 <nav id="main" aria-label="Main navigation">
 ${links([['/','Home'],['/dapp/','Trade'],['/play/','TREE Arcade']])}
 <a class="daily" href="/play/#daily">Daily</a>
 <details class="people"><summary>TREE Community</summary><div class="panel">${links(community)}</div></details>
 ${links([['/rewards/','NFTree Rewards']])}
 <details><summary>Resources</summary><div class="panel">${links(resources)}</div></details>
 </nav><div class="social" aria-label="TREE social media and market links">
          <a class="social-x" href="https://x.com/thickquidity" target="_blank" rel="noopener noreferrer" aria-label="TREE on X" title="X">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"/></svg>
          </a>
          <a class="social-telegram" href="https://t.me/thickquidity" target="_blank" rel="noopener noreferrer" aria-label="TREE on Telegram" title="Telegram">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.94 4.66c.3-1.4-.52-1.94-1.74-1.48L2.6 9.98c-1.2.47-1.18 1.14-.22 1.44l4.51 1.41L17.35 6.2c.49-.3.94-.14.57.19l-8.47 7.65-.32 4.65c.47 0 .68-.2.92-.44l2.22-2.12 4.6 3.39c.84.46 1.44.22 1.67-.78l3.4-14.08Z"/></svg>
          </a>
          <a class="social-youtube" href="https://www.youtube.com/@thecryptoarborist" target="_blank" rel="noopener noreferrer" aria-label="The Crypto Arborist on YouTube" title="YouTube">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.13C19.55 3.56 12 3.56 12 3.56s-7.55 0-9.4.51A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.13c1.85.51 9.4.51 9.4.51s7.55 0 9.4-.51a3 3 0 0 0 2.1-2.13A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8Z"/><path class="youtube-play" d="m9.6 15.6 6.27-3.6L9.6 8.4v7.2Z"/></svg>
          </a>
          <a class="social-coingecko" href="https://www.coingecko.com/en/coins/thickquidity" target="_blank" rel="noopener noreferrer" aria-label="TREE on CoinGecko" title="CoinGecko">
            <img src="https://tree-token.xyz/assets/CG.png" alt="">
          </a>
        </div><a class="buy" href="/dapp/#swap">Buy TREE</a></div>`
 const nav=root.querySelector('nav'),button=root.querySelector('button'),groups=[...root.querySelectorAll('details')]
 function toggle(open){
  nav.classList.toggle('open',open)
  button.setAttribute('aria-expanded',String(open))
  button.setAttribute('aria-label',open?'Close navigation':'Open navigation')
  button.textContent=open?'×':'☰'
  if(!open)groups.forEach(d=>d.open=false)
 }
 button.onclick=()=>toggle(!nav.classList.contains('open'))
 root.addEventListener('click',e=>{
  const a=e.target.closest('a')
  if(a)toggle(false)
  else if(e.target.closest('summary'))groups.forEach(d=>{if(!d.contains(e.target))d.open=false})
 })
 document.addEventListener('click',e=>{if(!e.composedPath().includes(host))toggle(false)})
 document.addEventListener('focusin',e=>{if(e.target!==host)toggle(false)})
 host.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return
  const group=groups.find(d=>d.open)
  if(group){group.open=false;group.querySelector('summary').focus()}
  else if(nav.classList.contains('open')){toggle(false);button.focus()}
 })
 window.matchMedia?.('(max-width:1110px)').addEventListener('change',()=>toggle(false))
 for(const link of root.querySelectorAll('a[href^="/"]'))link.href=new URL(link.getAttribute('href'),'https://tree-token.xyz').href
 document.querySelector('[data-bridge-header]').replaceWith(host)
})()
