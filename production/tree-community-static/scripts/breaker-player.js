import {showPlayer} from '/play/grove-chess/tree-player.js';

// Use only a verified player, never a public leaderboard alias.
const host=document.createElement('div');
document.getElementById('gate-status')?.after(host);
let stop,expiry,unsubscribe;
function update(){
 clearTimeout(expiry);
 stop?.();
 host.replaceChildren();
 const player=window.breakerSession?.account;
 if(!player?.address||!(player.expiresAt>Date.now()))return;
 stop=showPlayer(host,player.address);
 expiry=setTimeout(update,player.expiresAt-Date.now()+1);
}
function ready(){
 unsubscribe?.();
 unsubscribe=window.breakerSession?.subscribe(update);
 update();
}
window.addEventListener('breaker-ready',ready);
window.addEventListener('pageshow',update);
ready();
