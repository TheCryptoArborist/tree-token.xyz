import fs from 'node:fs';import assert from 'node:assert/strict';import {addArcadeSignIn} from './add-arcade-signin-entry.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');const candidate=process.argv.includes('--candidate');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={date:'2026-12-10',candidate,scope:'Navigation and visual checks only; no wallet signatures',viewports:[]};
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:1000},ignoreHTTPSErrors:true});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(candidate){
   await page.route('https://tree-token.xyz/play/**',r=>r.fulfill({contentType:'text/html',body:addArcadeSignIn(fs.readFileSync('/tmp/arcade-current.html','utf8'))}));
   for(const [url,file,type] of [['/scripts/arcade-signin-entry.mjs','scripts/arcade-signin-entry.mjs','text/javascript'],['/styles/arcade-signin-entry.css','styles/arcade-signin-entry.css','text/css'],['/canopy-wallet-review/app.mjs','release/canopy-wallet-hosted/app.mjs','text/javascript'],['/canopy-wallet-review/style.css','release/canopy-wallet-hosted/style.css','text/css']])await page.route('https://tree-token.xyz'+url+'*',r=>r.fulfill({contentType:type,body:fs.readFileSync(file,'utf8')}));
  }
  await page.goto('https://tree-token.xyz/play/',{waitUntil:'networkidle'});
  await page.locator('#arcade-signin-open').waitFor();assert(await page.locator('#arcade-signin-open').isVisible());
  fs.mkdirSync('.netlify/canopy-signin-fix',{recursive:true});await page.locator('#arcade-signin-entry').screenshot({path:`.netlify/canopy-signin-fix/${candidate?'candidate':'live'}-arcade-${width}.png`});
  await page.locator('#arcade-signin-open').click();assert.equal(await page.locator('#growth-today-tab').getAttribute('aria-selected'),'true');assert(await page.locator('#growth-connect').isVisible());
  await page.goto('https://tree-token.xyz/canopy-wallet-review/',{waitUntil:'networkidle'});
  const link=page.locator('#crown-signin');assert.equal(await link.evaluate(n=>getComputedStyle(n).fontSize),'18px');assert((await link.boundingBox()).height>=52);
  await page.locator('#enter').screenshot({path:`.netlify/canopy-signin-fix/${candidate?'candidate':'live'}-crown-${width}.png`});
  await link.click();await page.waitForURL('**/play/?canopy=signin#daily');await page.locator('#growth-connect').waitFor({state:'visible'});
  assert.equal(await page.locator('#growth-today-tab').getAttribute('aria-selected'),'true');
  const back=page.locator('.growth-strip-actions .arcade-canopy-return');assert(await back.isVisible());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await back.click();await page.waitForURL('**/canopy-wallet-review/');await page.locator('#crown-signin').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);report.viewports.push({width,homepageSignInVisible:true,existingControlsReached:true,tournamentRoundTrip:true,noOverflow:true,errors});await page.close();
 }
 if(!candidate)fs.writeFileSync('docs/canopy-crown/signin-navigation-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
