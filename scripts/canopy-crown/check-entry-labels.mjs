import fs from 'node:fs';import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const candidate=process.argv.includes('--candidate'),dir='.netlify/canopy-label-fix';fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const report={date:'2026-12-10',candidate,browserProxyTlsBypass:true,viewports:[]};
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:1000},ignoreHTTPSErrors:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(candidate)await page.route('**/canopy-wallet-review/style.css*',r=>r.fulfill({contentType:'text/css',body:fs.readFileSync('production/canopy-crown-preview/style.css','utf8').replaceAll('/crown/','/canopy-wallet-review/')}));
  await page.goto('https://tree-token.xyz/canopy-wallet-review/',{waitUntil:'networkidle'});
  const labels=await page.locator('.tags span').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,font:getComputedStyle(n).fontSize,weight:getComputedStyle(n).fontWeight,height:n.getBoundingClientRect().height,width:n.getBoundingClientRect().width,clipped:n.scrollWidth>n.clientWidth})));
  assert.equal(labels.length,3);assert(labels.every(l=>l.font==='18px'&&Number(l.weight)>=700&&l.height>=48&&!l.clipped));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
  await page.locator('.event-intro').screenshot({path:`${dir}/${candidate?'candidate':'live'}-${width}.png`});report.viewports.push({width,labels,noOverflow:true,errors});await page.close();
 }
 if(!candidate)fs.writeFileSync('docs/canopy-crown/entry-label-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
