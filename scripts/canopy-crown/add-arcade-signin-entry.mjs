import assert from 'node:assert/strict';
export function addArcadeSignIn(html){
 assert(!html.includes('id="arcade-signin-entry"'),'Sign-in entry already exists');
 const anchor='    <section id="nftree-mint-panel"';assert(html.includes(anchor),'Arcade anchor changed');
 const section=`<section class="arcade-signin-entry" id="arcade-signin-entry" aria-labelledby="arcade-signin-title">
 <div><h2 id="arcade-signin-title">Your wallet. Your Arcade.</h2><p>Sign in with your Sui wallet for saved progress and tournaments. Connecting and signing in are free.</p></div>
 <div class="arcade-signin-actions"><button type="button" id="arcade-signin-open" aria-controls="growth-today-panel">Wallet sign-in →</button><a class="arcade-canopy-return" id="arcade-canopy-return" href="/canopy-wallet-review/" hidden>Return to Canopy Crown ’89 →</a></div>
</section>\n`;
 return html.replace(anchor,section+anchor).replace('</head>','<link rel="stylesheet" href="/styles/arcade-signin-entry.css"></head>').replace('</body>','<script type="module" src="/scripts/arcade-signin-entry.mjs"></script></body>');
}
