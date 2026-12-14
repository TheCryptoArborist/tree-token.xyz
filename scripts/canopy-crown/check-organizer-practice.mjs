import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
import {chromium} from '/tmp/npm-cache/_npx/d537ee5ee2a13f03/node_modules/playwright/index.mjs';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']}),results=[];
try{for(const width of [1440,390]){const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',async route=>{const r=route.request(),p=new URL(r.url()).pathname;assert.equal(r.method(),'GET');assert(!p.includes('/api/')&&!p.includes('/.netlify/')&&!p.includes('wallet'));let file=p.startsWith('/canopy-organizer-rehearsal/')?'production'+p:p.slice(1);if(file.endsWith('/'))file+='index.html';const data=await fs.readFile(file);await route.fulfill({body:data,contentType:({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});});
await page.goto('http://localhost/canopy-organizer-rehearsal/');
assert(await page.getByRole('button',{name:'Approve Cedar',exact:true}).isDisabled());
await page.click('#finalize');await page.getByText('Review every sample run before finalizing.',{exact:true}).waitFor();
for(const n of ['Avery','Birch','Cedar']){await page.getByLabel(n+' review reason').fill('Sample evidence reviewed');await page.getByRole('button',{name:(n==='Cedar'?'Reject ':'Approve ')+n,exact:true}).click();}
await page.click('#finalize');await page.getByText('Sample results locked: 1. Avery · 2. Birch',{exact:true}).waitFor();
await page.getByRole('button',{name:'Check Avery sample transfer'}).click();await page.getByText('Blocked: the sample transfer amount does not match this obligation.',{exact:true}).waitFor();
await page.getByLabel('Avery transfer scenario').selectOption('valid');await page.getByRole('button',{name:'Check Avery sample transfer'}).click();
await page.getByLabel('Birch transfer scenario').selectOption('duplicate');await page.getByRole('button',{name:'Check Birch sample transfer'}).click();await page.getByText('Blocked: that sample transaction is already recorded for another payout.',{exact:true}).waitFor();
await page.getByLabel('Birch transfer scenario').selectOption('valid');await page.getByRole('button',{name:'Check Birch sample transfer'}).click();
await page.reload();await page.getByRole('heading',{name:'Avery · 75 USDC · paid',exact:true}).waitFor();await page.getByRole('heading',{name:'Birch · 25 USDC · paid',exact:true}).waitFor();
assert(await page.locator('#finalize').isDisabled());assert.equal(await page.evaluate(()=>localStorage.length),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
await page.screenshot({path:'/tmp/crown-organizer-practice-'+width+'.png',fullPage:true});results.push({width,reviewAndTieOrdering:true,wrongAmountRejected:true,duplicateRejected:true,paidRecordsSurviveRefresh:true,oneIsolatedStorageKey:true,noApiOrWalletCalls:true,noPageErrors:true});await context.close();}}
finally{await browser.close();}
await fs.writeFile('docs/canopy-crown/organizer-practice-checks-20261211.json',JSON.stringify({scope:'Browser-only practice, not hosted SQL acceptance',results},null,2)+'\n');console.log(JSON.stringify(results));
