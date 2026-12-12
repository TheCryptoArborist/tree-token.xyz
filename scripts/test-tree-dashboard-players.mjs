import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({headless:true});
try{
const p=await b.newPage({viewport:{width:390,height:844}});
p.setDefaultTimeout(12000);
p.on('pageerror',e=>console.log(e.message));
const owner='0x'+'a'.repeat(64);
if(!process.env.LIVE)for(const name of ['arcade-end-share-prompt','breaker-player'])await p.route('**/scripts/'+name+'.js',r=>r.fulfill({path:'production/tree-community-static/scripts/'+name+'.js'}));
await p.route('**/.netlify/functions/tree-members?player=*',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{member:{owner,nickname:'Fir',founding:true,rarity:'Mythic'}}}));
await p.route('**/phase-game-test',r=>r.fulfill({contentType:'text/html',body:'<div id="gate-status"></div><div id="end"></div>'}));
await p.goto('https://tree-token.xyz/phase-game-test');
await p.evaluate(async owner=>{
 const {mountEndSharePrompt}=await import('/scripts/arcade-end-share-prompt.js');
 window.cleanup=mountEndSharePrompt(document.querySelector('#end'),{gameId:'treeforce89',wallet:owner,runId:'test',ready:false});
 window.breakerSession={account:{address:owner,expiresAt:Date.now()+30000},subscribe:f=>{window.onaccount=f}};
 await import('/scripts/breaker-player.js');
},owner);
await p.waitForFunction(()=>document.querySelectorAll('a[href*="community/?member="]').length===2);
assert.equal(await p.locator('.tree-avatar').count(),2);
await p.evaluate(()=>{window.cleanup();window.breakerSession.account=null;window.onaccount()});
assert.equal(await p.locator('.tree-avatar').count(),0);
console.log('Verified both player links and cleanup');
}finally{await b.close()}
