import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const directory='.netlify/tree-dashboard';
const state=JSON.parse(await fs.readFile(`${directory}/state.json`,'utf8'));
const origin=process.env.GROVE_CHECK_ORIGIN || `https://${state.id}--tree-token.netlify.app`;
const browser=await chromium.launch({headless:true});
const checks={homepageLink:false,commandLink:false,directory:false,arcade:false,mobileLayout:false,destination:false,newBadge:false,reducedMotion:false};
try {
 for(const width of [320,390,1280]) {
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('a[data-tree-community-link]',{state:'attached'});
  assert.equal(await page.locator('a[data-tree-community-link]').getAttribute('href'),'/community/');
  assert.equal(await page.locator('#home-profile-studio').count(),0);
  const invite=page.locator('.tree-challenge-invite');
  await invite.waitFor();
  assert.equal(await invite.getAttribute('href'),'/community/#dashboard');
  assert(await invite.evaluate(a=>a.getBoundingClientRect().bottom<=innerHeight && a.getBoundingClientRect().right<=innerWidth+1));
  assert.equal(await page.locator('.home-nftree-actions a[href*="/mint"]').innerText().then(t=>t.toLowerCase()),'buy from sales pool');
  assert.equal(await page.locator('.simple-hero-actions a[href*="tradeport.xyz"]').count(),1);
  assert.match(await page.innerText('.simple-hero-actions'),/next available/i);
  await page.screenshot({path:directory+'/hero-'+width+'.png'});
  checks.homepageLink=true;
  await page.goto(origin+'/dapp/',{waitUntil:'domcontentloaded'});
  const link=page.locator('.app-nav a[href="/community/"]');
  await link.waitFor({state:'visible'});
  await link.scrollIntoViewIfNeeded();const box=await link.boundingBox();assert(box.x>=0 && box.x+box.width<=width+1);
  assert.equal(await link.locator('.command-nftrees-new').innerText(),'NEW');
  assert.equal(await link.evaluate(e=>e.previousElementSibling.href),'https://nftree.net/grove');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await link.locator('.command-nftrees-new').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.screenshot({path:directory+'/command-'+width+'.png'});
  checks.commandLink=checks.newBadge=checks.reducedMotion=true;
  await page.goto(origin+'/play/',{waitUntil:'domcontentloaded'});
  await page.locator('#arcade-signin-entry a[href="/community/"]').waitFor({state:'attached'});
  await page.locator('.suite-header nav a[href="/community/"]').waitFor();
  await page.locator('#arcade-signin-entry a[href="/community/#challenges"]').waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  checks.arcade=true;
  await page.goto(origin+'/community/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('public profile'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.cover,.brand img,.avatar')].map(img=>img.decode())));
  assert.equal(await page.locator('.cover').getAttribute('src'),'/community/tree-cover.jpg?v=b542ea4c');
  assert(await page.locator('.cover').evaluate(img=>{
   const box=img.getBoundingClientRect();
   return img.naturalWidth===1500 && img.naturalHeight===500 && Math.abs(box.width-3*box.height)<1
    && document.querySelector('.avatar').getBoundingClientRect().top>=box.bottom;
  }));
  assert.equal(await page.locator('.brand img').getAttribute('src'),'/assets/tree-token-logo-official.webp');
  assert.equal(await page.locator('.avatar').getAttribute('src'),'/community/tree-avatar.jpg');
  assert(await page.locator('header nav').isVisible());
  checks.branding=true;
  assert.equal(await page.locator('#connect').textContent(),'Join or edit profile');
  await page.click('#connect');
  await page.waitForSelector('#picker[open]');
  await page.locator('#walletHelp').waitFor();
  assert.equal(await page.locator('#openSlush').getAttribute('href'),'https://my.slush.app/browse/https://tree-token.xyz/community/');
  assert.equal(await page.locator('#communityURL').inputValue(),'https://tree-token.xyz/community/');
  assert(await page.locator('#picker').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.click('#copyCommunity');
  await page.waitForFunction(()=>document.getElementById('copyFeedback').textContent.length>0);
  await page.click('#retryWallet');
  await page.waitForFunction(()=>document.getElementById('copyFeedback').textContent.includes('Still'));
  checks.walletHelp=true;
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#nickname').count(),1);
  checks.membership=true;
  await page.fill('#search','missing-name-no-match');
  assert.equal(await page.locator('#people > *').count(),0);
  await page.fill('#search','');
  await page.screenshot({path:directory+'/community-'+width+'.png',fullPage:true});
  checks.directory=checks.mobileLayout=true;
  const owner='0x'+'a'.repeat(64),id='0x'+'c'.repeat(64);
  const member={owner,showcaseMonth:new Date().toISOString().slice(0,7),nickname:'Test Collector',arcade:['seedling','sapling','deep-roots','full-canopy','arcade-passport','unknown','seedling'],highlight:{id,name:'Sample',rarity:'Epic'},founding:true,avatar:id,count:1,holder:true,tiers:[['Epic',1]],featured:[{name:'Sample',id,rarity:'Epic'}]};
  await page.route('**/.netlify/functions/tree-members*',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{games:[{owner,mode:"bot",day:"2026-12-12"}],milestone:10,members:[{owner:'0x'+'b'.repeat(64),nickname:'Acorn'},member],latest:[owner],member}}));
  await page.route('**/api/nftree-artwork?*',async r=>r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'image/jpeg',body:await fs.readFile('production/tree-community-static/community/tree-avatar.jpg')}));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('#exhibit strong');
  assert.equal(await page.locator('#exhibit strong').innerText().then(x=>x.toLowerCase()),'epic');
  assert.equal(await page.locator('#steps .reached').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#feed .games').waitFor();
  for(const type of ['members','games']){
   const avatar=page.locator('#feed .'+type+' .tree-avatar');
   await page.waitForFunction(({type,id})=>document.querySelector('#feed .'+type+' .tree-avatar')?.src.endsWith(id),{type,id});
   assert.equal(await avatar.evaluate(img=>getComputedStyle(img).borderRadius),'50%');
  }
  assert(await page.locator('#feed .art .portrait').evaluate(img=>img.width===img.height&&getComputedStyle(img).borderRadius!=='50%'));
  assert(await page.evaluate(async id=>{
   const {memberAvatar}=await import('/scripts/tree-avatar.js');
   const auto={highlight:{id},avatar:''};
   const choice='0x'+'e'.repeat(64);
   return memberAvatar(auto,44).src.endsWith(id)&&memberAvatar({...auto,avatar:choice},44).src.endsWith(choice)
    &&memberAvatar({},44).src.endsWith('/community/tree-avatar.jpg');
  },id));
  checks.avatars=true;
  assert.equal(await page.locator('#feed .members').count(),1);
  assert.equal(await page.locator('#feed .art>a').getAttribute('href'),'https://nftree.net/grove/'+owner+'?art='+id);
  assert.equal(await page.locator('#shareGames').isChecked(),false);
  await page.click('[data-feed=games]');
  assert.equal(await page.locator('#feed li').count(),1);
  await page.click('[data-feed=all]');
  assert.equal(await page.locator('#feed li').count(),3);
  await page.locator('#entries a').first().waitFor();
  assert.equal(await page.locator('#enterArt').isChecked(),false);
  await page.click('#checkProgress');
  await page.waitForFunction(()=>document.querySelector('#challengeProgress').textContent.includes('Sign in'));
  checks.challenges=checks.activity=true;
  await page.click('button[data-list=latest]');
  await page.waitForSelector('#people .founder');
  assert.equal(await page.locator('#people a').count(),1);
  await page.click('button[data-list=founding]');
  assert.equal(await page.locator('#people a').count(),1);
  await page.click('button[data-list=all]');
  assert.equal(await page.locator('#people a').count(),2);
  for(const id of ['inviteX','inviteTelegram'])assert.equal(new URL(await page.locator('#'+id).getAttribute('href')).searchParams.get('url'),'https://tree-token.xyz/community/');
  await page.click('#people a[data-owner="'+owner+'"]');
  await page.locator('.folio').waitFor();
  assert.equal(await page.locator('.folio figure a').getAttribute('href'),'https://nftree.net/grove/'+owner+'?art='+id);
  await page.getByText('Create member card',{exact:true}).click();
  await page.waitForSelector('canvas');
  assert.equal(await page.locator('canvas').evaluate(c=>c.width),1200);
  assert((await page.locator('a[download]').getAttribute('href')).startsWith('data:image/png'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:directory+'/profile-'+width+'.png',fullPage:true});
  await page.waitForSelector('.folio .founder');
  await page.getByText('★ TREE Spark',{exact:true}).waitFor();
  assert.equal(await page.locator('#trophies .trophy').count(),8);
  assert.equal(await page.locator('#trophies a.curatorAward').getAttribute('href'),'https://nftree.net/grove/'+owner+'?art='+id);
  assert.equal(await page.locator('#earnedPanel').isVisible(),false);
  assert.equal(await page.locator('#memberBody .folio + #trophies').count(),1);
  checks.trophies=checks.spotlight=checks.memberCard=checks.founders=true;
  assert.equal(await page.locator('#playerIdentity').isChecked(),false);
  await page.route('**/.netlify/functions/tree-members?player=*',r=>{
   assert(!r.request().headers().authorization);
   return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{member:{owner,nickname:'Oak',founding:true,rarity:'Epic',suinsName:'oak.sui',avatar:id}}});
  });
  await page.evaluate(async owner=>{
   const {showPlayer}=await import('/play/grove-chess/tree-player.js');
   const host=document.createElement('div');host.id='test-player';document.body.append(host);
   window.stopPlayer=showPlayer(host,owner);
  },owner);
  const profile=page.locator('#test-player a[href*="member="]');
  await profile.waitFor();
  assert.match(await profile.innerText(),/Epic collector.*oak.sui/);
  assert.equal(await profile.getAttribute('href'),'https://tree-token.xyz/community/?member='+owner);
  await page.evaluate(()=>window.stopPlayer());
  assert.equal(await profile.count(),0);
  assert.equal(await page.locator('#standings').isChecked(),false);
  assert.match(await page.locator('#standingsOption').textContent(),/Garden Battles leaderboards/);
  checks.standings=checks.player=true;
  if(width===320){
   await page.route('**/assets/arcade/arcade-growth-wallet.js',r=>r.fulfill({contentType:'application/javascript',body:`
    export const subscribeWalletState=f=>window.changed=f,getAvailableWallets=()=>[{id:'test',name:'Demo wallet'}],
     connectWallet=()=>{window.connected=true;window.changed()},restoreWallet=()=>{window.connected=true;window.changed()},
     getWalletState=()=>({walletId:'test',connected:!!window.connected,address:'${owner}'}),
     signPersonalMessage=async()=>({signature:'demo'});
   `}));
   let saves=0,signatures=0;
   await page.route('**/api/arcade-growth?*',r=>{
    const action=new URL(r.request().url()).searchParams.get('action');
    const expiresAt=new Date(Date.now()+60000).toISOString(),dateKey=new Date().toISOString().slice(0,10),monthKey=dateKey.slice(0,7);
    const session={wallet:owner,token:'a'.repeat(64),expiresAt};
    const progress={wallet:owner,dateKey,monthKey,today:{checkedIn:true},checkedInDays:1,calendar:[{dateKey,checkedIn:true}],badges:[{id:'seedling'}],passport:{monthKey,enabledGames:[{id:'bot'}],completedGameIds:['bot']}};
    if(action==='challenge')return r.fulfill({json:{status:'ok',challenge:{wallet:owner,challengeId:'test',message:'demo',expiresAt}}});
    if(action==='session'){signatures++;return r.fulfill({json:{status:'ok',session,progress}})}
    assert.equal(r.request().headers().authorization,'Bearer '+session.token);
    if(action==='check-in'){assert.equal(r.request().method(),'POST');saves++}
    return r.fulfill({json:{status:'ok',authenticated:true,progress}});
   });
   await page.goto(origin+'/community/#dashboard',{waitUntil:'domcontentloaded'});
   await page.click('#daily');await page.click('#wallets button');
   await page.waitForFunction(()=>document.querySelector('#daily').textContent.includes('Checked in'));
   assert(await page.locator('#daily').isDisabled());
   assert.match(await page.innerText('#dashAwards'),/TREE Spark/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#daily').textContent.includes('Checked in'));
   assert.equal(saves,1);assert.equal(signatures,1);
   await page.evaluate(()=>{window.connected=false;window.changed()});
   assert.equal(await page.innerText('#dashWho'),'');
   checks.dashboard=true;
   await page.evaluate(()=>{
    const key='tree-arcade:daily-growth:session:v1';
    const stale=JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key,JSON.stringify({...stale,wallet:'0x'+'b'.repeat(64),token:'b'.repeat(64)}));
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
     if(this===localStorage)throw new DOMException('Full','QuotaExceededError');
     set.call(this,k,v);
    };
   });
   await page.click('#daily');await page.click('#wallets button');
   await page.waitForFunction(()=>document.querySelector('#daily').textContent.includes('Checked in'));
   await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Unavailable')}}));
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#daily').textContent.includes('Checked in'));
   assert.equal(saves,2);assert.equal(signatures,2);
   checks.storageFallback=true;
  }

  if(width===390){
   await page.route('**/assets/arcade/arcade-growth-wallet.js',r=>r.fulfill({contentType:'application/javascript',body:`
    export const subscribeWalletState=()=>{},getAvailableWallets=()=>[],getWalletState=()=>({connected:true,address:'0x'+'b'.repeat(64)});
   `}));
   let sent=false;
   await page.route('**/api/arcade-growth?action=status',r=>{sent=true;return r.abort()});
   await page.goto(origin+'/community/',{waitUntil:'domcontentloaded'});
   await page.click('#connect');
   await page.waitForSelector('#picker[open]');
   await page.keyboard.press('Escape');
   await page.evaluate(wallet=>localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet,token:'a'.repeat(64),expiresAt:new Date(Date.now()+60000)})),owner);
   await page.click('#checkProgress');
   await page.waitForFunction(()=>document.querySelector('#challengeProgress').textContent.includes('wallets differ'));
   assert(!sent);
   checks.walletMatch=true;
  }
  await page.close();
 }
 const response=await fetch('https://nftree.net/grove');assert(response.ok);assert((await response.text()).includes('grove-title-art'));checks.destination=true;
 const review={validated:true,candidateId:state.id,sourceCommit:state.sourceCommit,origin,checkedAt:new Date().toISOString(),viewportWidths:[320,390,1280],checks};
 await fs.writeFile(`${directory}/${process.env.GROVE_CHECK_ORIGIN ? 'canonical-review' : 'browser-review'}.json`,JSON.stringify(review,null,2));console.log(JSON.stringify(review));
} finally {await browser.close();}
