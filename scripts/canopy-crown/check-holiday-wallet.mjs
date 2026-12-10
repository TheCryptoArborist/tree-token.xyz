import fs from 'node:fs';import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const candidate=process.argv.includes('--candidate');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={candidate,cutoff:'2027-01-01T00:00:00-06:00',viewports:[]};
async function pageFor(width,reducedMotion='no-preference',date='2026-12-10T18:00:00Z'){
 const page=await browser.newPage({viewport:{width,height:1000},ignoreHTTPSErrors:true,reducedMotion});
 await page.clock.install({time:new Date(date)});
 if(candidate)for(const [url,type] of [['scripts/arcade-signin-entry.mjs','text/javascript'],['styles/arcade-signin-entry.css','text/css']])await page.route('https://tree-token.xyz/'+url,r=>r.fulfill({contentType:type,body:fs.readFileSync(url,'utf8')}));
 await page.goto('https://tree-token.xyz/play/',{waitUntil:'networkidle'});
 await page.locator('#arcade-signin-entry[data-ready]').waitFor();return page;
}
try{
 for(const width of [390,1440]){
  const page=await pageFor(width);assert.equal(await page.locator('.arcade-holiday-lights').count(),1);
  assert.equal(await page.locator('.arcade-holiday-lights').getAttribute('aria-hidden'),'true');
  assert.equal(await page.locator('.arcade-holiday-lights').evaluate(n=>getComputedStyle(n).pointerEvents),'none');
  assert.equal(await page.locator('.holiday-bulb').first().evaluate(n=>getComputedStyle(n).animationName),'arcade-holiday-glow');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  fs.mkdirSync('.netlify/canopy-holiday-lights',{recursive:true});await page.locator('#arcade-signin-entry').screenshot({path:`.netlify/canopy-holiday-lights/${candidate?'candidate':'live'}-${width}.png`});
  await page.locator('#growth-connect').click();await page.locator('#growth-wallet-picker').waitFor({state:'visible'});
  assert.equal(await page.locator('#growth-games-tab').getAttribute('aria-selected'),'true');
  report.viewports.push({width,decorativeLights:true,animation:true,walletPickerWorks:true,noOverflow:true});await page.close();
 }
 const reduced=await pageFor(390,'reduce');assert.equal(await reduced.locator('.holiday-bulb').first().evaluate(n=>getComputedStyle(n).animationName),'none');await reduced.close();report.reducedMotion=true;
 const midnight=await pageFor(1440,'no-preference','2027-01-01T05:59:50Z');
 assert.equal(await midnight.locator('.arcade-holiday-lights').count(),1);
 await midnight.clock.runFor(11000);assert.equal(await midnight.locator('.arcade-holiday-lights').count(),0);
 assert(await midnight.locator('#growth-connect').isVisible());await midnight.close();report.removedOnOpenPageAtMidnight=true;
 const after=await pageFor(390,'no-preference','2027-01-01T06:00:00Z');assert.equal(await after.locator('.arcade-holiday-lights').count(),0);await after.close();report.absentOnPostCutoffLoad=true;
 if(!candidate)fs.writeFileSync('docs/canopy-crown/holiday-lights-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
