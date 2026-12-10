// Read-only public page checks; never connects or signs for a wallet.
import fs from 'node:fs';import assert from 'node:assert/strict';
const ignoreHTTPSErrors=process.env.CROWN_BROWSER_PROXY_TLS==='1';
const url=process.argv[2];assert(url==='https://tree-token.xyz/canopy-wallet-review/'||/^https:\/\/[a-f0-9]{24}--tree-token\.netlify\.app\/canopy-wallet-review\/$/.test(url||''));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={date:'2026-12-10',url,scope:'Hosted signed-out UI; no wallet signatures',browserProxyTlsBypass:ignoreHTTPSErrors,viewports:[],errors:[]};
try{
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const page=await browser.newPage({viewport,ignoreHTTPSErrors});page.on('pageerror',e=>report.errors.push(e.message));
  const failed=[];page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(new URL(url).origin)&&!r.url().endsWith('/favicon.ico'))failed.push({url:r.url(),status:r.status()});});
  await page.goto(url,{waitUntil:'networkidle'});await page.getByText(url.startsWith('https://tree-token.xyz/')?'Wallet review ready.':'Hosted preview ready.',{exact:false}).waitFor();
  assert.equal(await page.locator('#phase').textContent(),'Read-only review · tournament not open');
  assert(await page.locator('#identity').isHidden());assert(await page.locator('#admin').isHidden());assert(await page.locator('#register').isHidden());
  assert.deepEqual(await page.locator('.schedule dd').allTextContents(),Array(4).fill('To be confirmed'));
  assert.equal(await page.locator('#crown-signin').getAttribute('href'),'https://tree-token.xyz/play/?canopy=signin#arcade-signin-entry');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(await page.locator('img').evaluateAll(images=>images.filter(i=>i.getAttribute('src')&&(!i.complete||!i.naturalWidth)).map(i=>({src:i.src,loading:i.loading,visible:!!i.getClientRects().length}))),[]);
  assert.deepEqual(failed,[]);fs.mkdirSync('.netlify/canopy-wallet-review',{recursive:true});await page.screenshot({path:`.netlify/canopy-wallet-review/${viewport.width}.png`,fullPage:true});
  report.viewports.push({...viewport,loaded:true,noOverflow:true,imagesLoaded:true,controlsClosed:true});await page.close();
 }
 assert.deepEqual(report.errors,[]);fs.writeFileSync('docs/canopy-crown/canonical-wallet-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
