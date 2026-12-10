import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from '/tmp/npm-cache/_npx/d537ee5ee2a13f03/node_modules/playwright/index.mjs';

const root=process.cwd(),wallet='0x'+'a'.repeat(64),id='canopy-crown-89-2026-12';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const results=[];
try{for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});

 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));let fail=false;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  assert(!url.pathname.startsWith('/api/')&&!url.pathname.startsWith('/.netlify/functions/')&&!url.pathname.includes('arcade-growth-wallet'), 'Demo must not access authentication or grant APIs');
  assert.equal(route.request().method(),'GET');
  let file=path.join(root,url.pathname.startsWith('/canopy-artwork-demo/')?'production'+url.pathname:url.pathname);
  if(url.pathname==='/canopy-artwork-demo/')file+='index.html';
  if(url.pathname.startsWith('/crown/'))file=path.join(root,'production/canopy-crown-preview',path.basename(url.pathname));
  try{const body=await fs.readFile(file);const ext=path.extname(file);await route.fulfill({body,contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[ext]||'application/octet-stream'});}catch{try{const body=execFileSync('curl',['-fsSL','--max-time','15','https://tree-token.xyz'+url.pathname],{maxBuffer:20*1024*1024});await route.fulfill({body,contentType:({'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'})[path.extname(url.pathname)]||'application/octet-stream'});}catch{await route.fulfill({status:404,body:'Unavailable fixture asset'});}}
 });
 await page.goto('http://crown.test/canopy-artwork-demo/');
 await page.getByText('Artwork preview only. These are not earned rewards.').waitFor();
 for(const tier of ['contender','champion']){
  await page.click('[data-demo-tier="'+tier+'"]');
  await page.waitForFunction(tier=>document.querySelector('#border-theme').value==='demo:'+tier+'Frame'&&!document.querySelector('#download-frame').disabled,tier);
  assert.equal(await page.locator('#studio-crown-rewards button').count(),tier==='contender'?0:1);
  assert.equal(await page.locator('#demo-show-badge').isChecked(),false);
  if(tier==='champion'){await page.check('#demo-show-badge');
  await page.waitForFunction(()=>!document.querySelector('#badge-size').disabled);
  assert.equal(await page.locator('#badge-size').inputValue(),'180');
  await page.uncheck('#demo-show-badge');
  await page.waitForFunction(()=>document.querySelector('#badge-size').disabled);}
  else assert.equal(await page.locator('#demo-badge-option').isVisible(),false);
  const download=page.waitForEvent('download');await page.click('#download-frame');assert.equal((await download).suggestedFilename(),'canopy-artwork-demo-frame.png');
 }
 await page.setInputFiles('#profile-photo',{name:'sample.webp',mimeType:'image/webp',buffer:await fs.readFile('assets/tree-token-logo-official.webp')});
 await page.waitForFunction(()=>!document.querySelector('#download-profile').disabled);
 await page.click('[data-demo-tier=contender]');
 await page.click('#edit-ribbon');await page.selectOption('#ribbon-design','website');
 assert.equal(await page.locator('#ribbon-bottom').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#ribbon-size').inputValue(),'820');
 assert.equal(await page.locator('#ribbon-design option[value=thanksgiving]').count(),0);
 for (const style of ['christmas','new-year','holidays','website','buy-tree','nftrees']) {
  await page.selectOption('#ribbon-design',style);
  await page.locator('#profile-canvas').screenshot({path:'/tmp/crown-ribbon-'+style+'-'+width+'.png'});
 }
 await page.selectOption('#ribbon-design','website');
 await page.locator('#profile-canvas').screenshot({path:'/tmp/crown-contender-ribbon-'+width+'.png'});
 await page.click('[data-demo-tier=champion]');
 await page.waitForFunction(()=>document.querySelector('#border-theme').value==='demo:championFrame'&&!document.querySelector('#download-frame').disabled);
 assert.equal(await page.locator('#edit-ribbon').isVisible(),false);
 assert.equal(await page.locator('#ribbon-tools').isVisible(),false);
 assert.equal(await page.locator('#ribbon-design').inputValue(),'none');
 await page.locator('#profile-canvas').screenshot({path:'/tmp/crown-champion-clear-'+width+'.png'});
 await page.click('[data-demo-tier=contender]');
 await page.waitForFunction(()=>document.querySelector('#border-theme').value==='demo:contenderFrame'&&!document.querySelector('#download-frame').disabled);
 assert.equal(await page.locator('#edit-ribbon').isVisible(),true);
 const download=page.waitForEvent('download');await page.click('#download-profile');assert.equal((await download).suggestedFilename(),'canopy-artwork-demo-picture.png');
 assert.equal(await page.evaluate(()=>localStorage.length),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.locator('h1').scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/crown-artwork-demo-'+width+'.png',fullPage:true});
 assert.deepEqual(errors,[]);
 results.push({width,tierSwitching:true,contenderBottomRibbon:true,allSixRibbonStyles:true,championRibbonCleared:true,photoAndFrameExport:true,noWalletOrGrantRequests:true,noStorageWrites:true,noOverflow:true});await context.close();
}}finally{await browser.close();}
console.log(JSON.stringify({staticDemo:true,liveDelivery:false,results},null,2));
