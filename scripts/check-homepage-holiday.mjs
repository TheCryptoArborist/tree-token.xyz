import fs from 'node:fs';import assert from 'node:assert/strict';import {addHomepageHoliday} from './add-homepage-holiday.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');const candidate=process.argv.includes('--candidate');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={candidate,cutoff:'2027-01-01T00:00:00-06:00',viewports:[]};
async function open(width,date='2026-12-10T18:00:00Z',reducedMotion='no-preference'){
 const p=await browser.newPage({viewport:{width,height:1000},ignoreHTTPSErrors:true,reducedMotion});
 await p.clock.install({time:new Date(date)});
 if(candidate){
  await p.route('https://tree-token.xyz/',r=>r.fulfill({contentType:'text/html',body:addHomepageHoliday(fs.readFileSync('/tmp/home-current.html','utf8'))}));
  for(const [file,type] of [['scripts/homepage-holiday.mjs','text/javascript'],['styles/homepage-holiday.css','text/css']])await p.route('https://tree-token.xyz/'+file,r=>r.fulfill({contentType:type,body:fs.readFileSync(file,'utf8')}));
 }
 await p.goto('https://tree-token.xyz/',{waitUntil:'domcontentloaded'});await p.locator('.home-earn-panel').waitFor({state:'attached'});await p.locator('.arb-nftree-toggle').waitFor({state:'attached'});await p.locator('#home-profile-studio').waitFor({state:'attached'});return p;
}
try{
 for(const width of [390,1440]){
  const p=await open(width);await p.locator('.simple-hero > .home-holiday-frame').waitFor();
  assert.equal(await p.locator('.home-holiday-frame').count(),7);
  assert.equal(await p.locator('[data-home-market]').count(),5);
  assert.equal(await p.locator('.simple-hero-actions a[href="/play/"]').count(),1);
  assert.equal(await p.locator('.simple-hero-actions a[href="/dapp/#swap"]').count(),1);
  assert(await p.locator('.home-holiday-frame').evaluateAll(ns=>ns.every(n=>n.getAttribute('aria-hidden')==='true'&&getComputedStyle(n).pointerEvents==='none')));
  const video=p.locator('.simple-hero-video');const before=await video.evaluate(n=>n.paused);await p.locator('.simple-video-toggle').click();assert.notEqual(await video.evaluate(n=>n.paused),before);
  await p.locator('.arb-nftree-toggle').click();assert(await p.locator('#arboretum-home').isVisible());await p.locator('.arb-nftree-toggle').click();assert(await p.locator('#arboretum-home').isHidden());
  if(width===390){await p.locator('.simple-menu-button').click();assert.equal(await p.locator('.simple-menu-button').getAttribute('aria-expanded'),'true');await p.locator('.simple-menu-button').click();}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));fs.mkdirSync('.netlify/homepage-holiday',{recursive:true});await p.screenshot({path:`.netlify/homepage-holiday/${candidate?'candidate':'live'}-${width}.png`});
  await p.locator('.home-featured').screenshot({path:`.netlify/homepage-holiday/${candidate?'candidate':'live'}-featured-${width}.png`});
  // Verify cleanup retains the exact original controls and live market nodes.
  await p.evaluate(()=>window.holidayPreservedNodes=[...document.querySelectorAll('main a,main button,[data-home-market],video')] );
  await p.clock.setSystemTime(new Date('2027-01-01T05:59:59Z'));await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.clock.runFor(1100);
  assert.equal(await p.locator('.home-holiday-frame').count(),0);assert.equal(await p.locator('.home-holiday-panel').count(),0);
  assert(await p.evaluate(()=>window.holidayPreservedNodes.every(n=>n.isConnected)));
  report.viewports.push({width,panels:7,videoControls:true,arboretumDisclosure:true,mobileMenu:width===390,linksAndMarketNodes:true,noOverflow:true,midnightRemovalPreservesControls:true});await p.close();
 }
 const reduced=await open(390,'2026-12-10T18:00:00Z','reduce');assert.equal(await reduced.locator('.home-holiday-bulb').first().evaluate(n=>getComputedStyle(n).animationName),'none');await reduced.close();
 const after=await open(390,'2027-01-01T06:00:00Z');assert.equal(await after.locator('.home-holiday-frame').count(),0);await after.close();report.reducedMotion=true;report.absentAfterCutoff=true;
 if(!candidate)fs.writeFileSync('docs/homepage-holiday-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
