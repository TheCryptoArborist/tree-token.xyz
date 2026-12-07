/** Bounded, read-only production diagnostics. Never connects a wallet or activates a financial action. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { storedPlayHTML } from './release-arcade-cutoff.mjs';

const origin = 'https://tree-token.xyz';
const out = path.resolve(process.env.TREE_DAPP_AUDIT_OUT || '.tree-dapp-audit');
await fs.mkdir(out, { recursive: true });
const expectedHTML = await fs.readFile('production/normal-swap-static/index.html');
const htmlResponse = await fetch(origin + '/dapp/', { redirect:'error', signal:AbortSignal.timeout(30000) });
assert.equal(htmlResponse.status,200);
assert.match(htmlResponse.headers.get('content-type') || '', /text\/html/i);
const deliveredHTML = Buffer.from(await htmlResponse.arrayBuffer());
const storedHTML = storedPlayHTML(deliveredHTML, crypto.createHash('sha1').update(expectedHTML).digest('hex'));
assert(storedHTML.equals(expectedHTML), 'The canonical main HTML differs beyond the exact existing delivery snippet.');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true });
const report = {
  startedAt: new Date().toISOString(), sourceCommit: process.env.GITHUB_SHA || null,
  applicationSource: '76e2bbc1879a71cb950092606c99f3d335b91394',
  expectedDeploy: '6b1631a2c93863bc27049226', origin,
  canonicalHTMLSHA256: crypto.createHash('sha256').update(deliveredHTML).digest('hex'),
  sourceHTMLSHA256: crypto.createHash('sha256').update(storedHTML).digest('hex'),
  deliveryNormalization: 'The same exact known path-guarded Netlify snippet removal used by the publication verifier; all remaining bytes must match source.',
  methodology: 'Cold-cache Chromium diagnostics, one desktop and one mobile context; no CPU or network throttling. Timing is a bounded synthetic observation, not field Core Web Vitals. Request interception disables browser cache. Tab navigation only; no wallet connection, input quotes, user-requested swap simulation, signing, or submission. Existing automatic public read-only simulations, such as the VICTORY APR preview, may run and are recorded.',
  walletsConnected: false, signaturesRequested: false, transactionsSubmitted: false,
  contexts: [], errors: [],
};
const tabs = [['Limit','limit'],['Earn','earn'],['V3','v3'],['Victory','victory'],['Stats','stats'],['Burn','removed'],['Canopy','leaderboard'],['Documents','documents']];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const deadline = setTimeout(() => { report.errors.push('Audit exceeded its eight-minute limit.'); void browser.close(); }, 480000);

async function inspect(page, label, rec) {
  const observation = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource');
    const root = document.querySelector('main') || document.body;
    const visible = e => !!e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
    const outside = Array.from(root.querySelectorAll('*')).filter(e => visible(e) && !e.closest('dialog:not([open])') && e.getBoundingClientRect().width > 0 && (e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().right > innerWidth + 1)).slice(0,20).map(e=>({tag:e.tagName,id:e.id,class:e.className,left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)}));
    return { url:location.href, title:document.title, activePanel:document.body.dataset.activePanel || null,
      width:innerWidth, documentWidth:document.documentElement.scrollWidth, outside,
      headings:Array.from(document.querySelectorAll('h1,h2,h3')).filter(visible).map(e=>e.textContent.trim()),
      visibleText:document.body.innerText.slice(0,24000),
      images:Array.from(document.images).map(e=>{const src=e.currentSrc||e.src;return {src:src.startsWith('data:')?src.slice(0,src.indexOf(',')+1)+'[data omitted]':src,loading:e.loading,visible:visible(e),complete:e.complete,width:e.naturalWidth};}),
      navigation:performance.getEntriesByType('navigation').map(e=>({domContentLoaded:e.domContentLoadedEventEnd,load:e.loadEventEnd,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize})),
      paint:performance.getEntriesByType('paint').map(e=>({name:e.name,start:e.startTime})),
      observedVitals:window.__treeAuditVitals,
      resourceCount:resources.length,
      resources:resources.map(e=>({url:e.name,type:e.initiatorType,start:e.startTime,duration:e.duration,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize})),
      wallet:{connected:Boolean(window.getWalletConnectionState?.().connected),account:Boolean(window.currentAccount),dialog:Boolean(document.querySelector('#treeWalletDialog[open]'))},
    };
  });
  assert(!observation.wallet.connected && !observation.wallet.account && !observation.wallet.dialog, 'No wallet may be connected or opened during an audit.');
  rec.observations.push({label,checkedAt:new Date().toISOString(),...observation});
  await page.screenshot({path:path.join(out,`${rec.width}-${label.toLowerCase().replace(/[^a-z]+/g,'-')}.png`),fullPage:false});
}

try {
  for (const width of [1280,375]) {
    const rec={width,requests:[],failed:[],httpErrors:[],consoleErrors:[],pageErrors:[],observations:[]};
    report.contexts.push(rec);
    const context=await browser.newContext({viewport:{width,height:900},isMobile:width===375,hasTouch:width===375});
    await context.route('**/*', route=> {
      const r=route.request(), url=r.url(), body=r.postData()||'';
      if (/\/ExecuteTransaction(?:$|[?\/])|\/executeTransaction(?:Block)?(?:$|[?\/])/i.test(url) || /"method"\s*:\s*"sui_executeTransactionBlock"/.test(body)) {
        report.transactionsSubmitted=true; report.errors.push('Blocked unexpected broadcast request.'); return route.abort();
      }
      return route.continue();
    });
    const page=await context.newPage();
    let phase='Swap startup';
    const entries=new Map();
    page.on('request',r=>{const x={phase,at:new Date().toISOString(),url:r.url(),method:r.method(),type:r.resourceType()};entries.set(r,x);rec.requests.push(x);});
    page.on('response',r=>{const x=entries.get(r.request());if(x)x.status=r.status();if(r.status()>=400)rec.httpErrors.push({phase,url:r.url(),status:r.status()});});
    page.on('requestfailed',r=>rec.failed.push({phase,url:r.url(),error:r.failure()?.errorText}));
    page.on('pageerror',e=>rec.pageErrors.push({phase,error:e.message}));
    page.on('console',e=>{if(e.type()==='error')rec.consoleErrors.push({phase,text:e.text().slice(0,2000)});});
    await page.addInitScript(()=>{
      performance.setResourceTimingBufferSize(5000);
      window.__treeAuditVitals={longTasks:[],lcp:[],layoutShifts:[]};
      for(const type of ['longtask','largest-contentful-paint','layout-shift'])try{
        new PerformanceObserver(list=>{for(const e of list.getEntries()){
          if(type==='longtask')window.__treeAuditVitals.longTasks.push({start:e.startTime,duration:e.duration});
          if(type==='largest-contentful-paint')window.__treeAuditVitals.lcp.push({start:e.startTime,size:e.size,tag:e.element?.tagName,id:e.element?.id,url:e.url});
          if(type==='layout-shift'&&!e.hadRecentInput)window.__treeAuditVitals.layoutShifts.push({start:e.startTime,value:e.value});
        }}).observe({type,buffered:true});
      }catch{}
    });
    await page.goto(origin+'/dapp/#swap',{waitUntil:'domcontentloaded',timeout:45000});
    await wait(15000);
    await inspect(page,'Swap',rec);
    phase='Swap idle'; await wait(20000); await inspect(page,'Swap idle',rec);
    for(const [label,id] of tabs){
      phase=label; await page.locator('#tree-tab-'+id).click();
      await page.waitForFunction(id=>document.body.dataset.activePanel===id,id);
      await wait(2500); await inspect(page,label,rec);
    }
    phase='Documents idle'; await wait(15000); await inspect(page,'Documents idle',rec);
    phase='Profile Studio';
    await page.locator('a.studio-command-link').click();
    await page.waitForURL(origin+'/play/profile-studio/');
    await wait(7000); await inspect(page,'Profile Studio',rec);
    await context.close();
  }
} catch(error) { report.errors.push(error.stack||String(error)); process.exitCode=1; }
finally {
  clearTimeout(deadline); await browser.close(); report.finishedAt=new Date().toISOString();
  for(const rec of report.contexts){
    rec.summary={requests:rec.requests.length,httpErrors:rec.httpErrors.length,failed:rec.failed.length,pageErrors:rec.pageErrors.length,
      byPhase:Object.fromEntries([...new Set(rec.requests.map(x=>x.phase))].map(p=>[p,rec.requests.filter(x=>x.phase===p).length])),
      repeatedAPI:Object.fromEntries([...new Set(rec.requests.map(x=>x.url).filter(u=>u.startsWith(origin+'/api/')))].map(u=>[u,rec.requests.filter(x=>x.url===u).length]))};
  }
  await fs.writeFile(path.join(out,'audit.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({output:out,errors:report.errors,contexts:report.contexts.map(x=>({width:x.width,summary:x.summary}))},null,2));
}
