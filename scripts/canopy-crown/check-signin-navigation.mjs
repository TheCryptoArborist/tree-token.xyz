import fs from 'node:fs';import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');const candidate=process.argv.includes('--candidate');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={date:'2026-12-10',candidate,scope:'Direct wallet panel, existing picker, single Daily attendance card; no wallet signatures',viewports:[]};
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:1000},ignoreHTTPSErrors:true});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
  if(candidate){
   for(const [url,file,type] of [['/scripts/arcade-signin-entry.mjs','scripts/arcade-signin-entry.mjs','text/javascript'],['/styles/arcade-signin-entry.css','styles/arcade-signin-entry.css','text/css'],['/canopy-wallet-review/app.mjs','release/canopy-wallet-hosted/app.mjs','text/javascript']])await page.route('https://tree-token.xyz'+url+'*',r=>r.fulfill({contentType:type,body:fs.readFileSync(file,'utf8')}));
  }
  await page.goto('https://tree-token.xyz/play/',{waitUntil:'networkidle'});
  await page.locator('#arcade-signin-entry[data-ready]').waitFor();
  assert(await page.locator('#arcade-signin-entry #growth-connect').isVisible());
  assert.equal(await page.locator('#growth-connect').evaluate(n=>getComputedStyle(n).fontSize),'17px');
  assert.equal(await page.locator('#growth-games-tab').getAttribute('aria-selected'),'true');
  await page.locator('#growth-connect').click();await page.locator('#growth-wallet-picker').waitFor({state:'visible'});
  assert.equal(await page.locator('#growth-games-tab').getAttribute('aria-selected'),'true');
  await page.locator('#growth-wallet-close').click();
  fs.mkdirSync('.netlify/canopy-wallet-panel',{recursive:true});
  await page.screenshot({path:`.netlify/canopy-wallet-panel/${candidate?'candidate':'live'}-games-${width}.png`,fullPage:false});
  await page.locator('#growth-today-tab').click();
  assert(await page.locator('#growth-check-in-task').isVisible());
  assert(await page.locator('.growth-strip').isHidden());
  assert(await page.locator('#growth-check-in').isHidden());
  assert.equal(await page.locator('#growth-connect').count(),1);
  assert(await page.locator('#arcade-signin-entry #growth-connect').isVisible());
  await page.screenshot({path:`.netlify/canopy-wallet-panel/${candidate?'candidate':'live'}-daily-${width}.png`,fullPage:false});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto('https://tree-token.xyz/canopy-wallet-review/',{waitUntil:'networkidle'});
  await page.locator('#crown-signin').click();await page.waitForURL('**/play/?canopy=signin#arcade-signin-entry');
  await page.locator('#arcade-signin-entry[data-ready]').waitFor();
  assert.equal(await page.locator('#growth-games-tab').getAttribute('aria-selected'),'true');
  assert(await page.locator('#growth-connect').isVisible());assert(await page.locator('#growth-today-panel').isHidden());
  await page.locator('#arcade-canopy-return').click();await page.waitForURL('**/canopy-wallet-review/');await page.locator('#crown-signin').waitFor({state:'visible'});
  await page.goto('https://tree-token.xyz/play/?canopy=signin#daily',{waitUntil:'networkidle'});
  assert.equal(await page.locator('#growth-games-tab').getAttribute('aria-selected'),'true');
  assert.deepEqual(errors,[]);report.viewports.push({width,directWalletControls:true,pickerOpenedWithoutDaily:true,singleDailyCard:true,tournamentRoundTrip:true,legacyLinkCorrected:true,noOverflow:true,errors});await page.close();
 }
 if(!candidate)fs.writeFileSync('docs/canopy-crown/direct-wallet-panel-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
