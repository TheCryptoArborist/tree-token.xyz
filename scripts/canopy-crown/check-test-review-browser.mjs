// UI-only fixture checks; no live sign-in, database changes or gameplay.
import fs from 'node:fs';import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='b'.repeat(64);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{const report=[];for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let runs=[{id:'old',status:'received',startedAt:'2026-12-10T17:39:36Z',completedAt:'2026-12-10T17:41:36Z',evidenceHash:'a'.repeat(64),winnerCheck:{status:'rejected',checkedAt:'2026-12-10T17:41:57Z'}},{id:'latest',status:'received',startedAt:'2026-12-10T18:18:44Z',completedAt:'2026-12-10T18:21:20Z',evidenceHash:'b'.repeat(64),winnerCheck:{status:'matched',computedScore:43099,checkedAt:'2026-12-10T18:21:38Z'}}];
 const view=()=>({id:'test',version:3,build:{engine:'test'},windows:{competition:true},endsAt:'2026-12-11T17:33:10Z',me:{runs,wallet}});
 await page.addInitScript(({wallet,token})=>{if(top!==window)return;localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet,token,expiresAt:new Date(Date.now()+3600000).toISOString()}));},{wallet,token});
 await page.route('**/*',async r=>{const url=new URL(r.request().url());
  if(url.pathname==='/assets/arcade/arcade-growth-wallet.js')return r.fulfill({contentType:'text/javascript',body:`export const getWalletState=()=>({connected:true,address:'${wallet}'});export const getAvailableWallets=()=>[];export const getAvailableAccounts=()=>[];export function subscribeWalletState(){}export function subscribeWallets(){}`});
  if(url.pathname==='/.netlify/functions/canopy-score-test'){
   const action=url.searchParams.get('action');if(action==='start'){runs.push({id:'fresh',status:'started',startedAt:'2026-12-10T18:30:00Z'});return r.fulfill({json:{view:view(),runId:'fresh',capability:'c'.repeat(64)}});}
   if(action==='review-test'){const b=r.request().postDataJSON(),run=runs.find(x=>x.id===b.runId);run.testReview={decision:b.decision,reason:b.reason,reviewedAt:'2026-12-10T18:40:00Z',reviewedBy:wallet,testOnly:true};run.testReviewHistory=[...(run.testReviewHistory||[]),run.testReview];}
   if(action==='evidence'){runs.at(-1).status='received';runs.at(-1).completedAt='2026-12-10T18:31:00Z';runs.at(-1).evidenceHash='c'.repeat(64);}
   return r.fulfill({json:action==='status'?view():{view:view()}});
  }
  if(url.pathname.endsWith('/game.html'))return r.fulfill({contentType:'text/html',body:`<script>parent.postMessage({type:'crown:ready'},location.origin);addEventListener('message',e=>{if(e.data.type==='crown:hello')parent.postMessage({type:'crown:ready'},location.origin);if(e.data.type==='crown:play'){window.ticket=e.data;}})</script>`});
  const local='release'+url.pathname+(url.pathname.endsWith('/')?'index.html':'');if(!fs.existsSync(local))return r.abort();return r.fulfill({body:fs.readFileSync(local),contentType:local.endsWith('.mjs')?'text/javascript':local.endsWith('.css')?'text/css':local.endsWith('.html')?'text/html':'image/webp'});
 });
 await page.goto(origin+'/canopy-score-test/');await page.getByText('Score matched: 43,099 points. Test only.',{exact:true}).waitFor();
 assert.equal(await page.locator('#runs > article h3').textContent(),'Attempt 2 · Latest attempt');assert.equal(await page.locator('#attempt-history').getAttribute('open'),null);
 assert((await page.locator('#storage-status').textContent()).includes('2 saved test attempts'));
 await page.locator('#runs > article details summary').first().click();assert((await page.locator('#runs > article').textContent()).includes('Input recording receipt:'));
 await page.locator('#attempt-history summary').first().click();assert(await page.getByText('Attempt 1 · Earlier attempt',{exact:true}).isVisible());
 await page.reload();await page.getByText('Score matched: 43,099 points. Test only.',{exact:true}).waitFor();
 const latest=page.locator('[data-run-id="latest"]');
 await latest.getByRole('button',{name:'Approve test run',exact:true}).click();await page.getByText('Enter a review reason of at least 5 characters.',{exact:true}).waitFor();
 await latest.getByLabel('Review reason for Attempt 2').fill('Matching replay confirmed');await latest.getByRole('button',{name:'Approve test run',exact:true}).click();await latest.getByText(/Test decision: Approved/).waitFor();
 await page.reload();await page.getByText(/Test decision: Approved/).waitFor();
 await page.locator('#attempt-history > summary').click();const earlier=page.locator('[data-run-id="old"]');assert(await earlier.getByRole('button',{name:'Approve test run',exact:true}).isDisabled());
 await earlier.getByLabel('Review reason for Attempt 1').fill('Missing Auto Fire recording');await earlier.getByRole('button',{name:'Reject test run',exact:true}).click();
 await page.locator('#attempt-history > summary').click();await earlier.getByText(/Test decision: Rejected/).waitFor();assert((await earlier.textContent()).includes('Missing Auto Fire recording'));
 await page.locator('#play').click();const frame=page.frameLocator('#game');await page.waitForTimeout(250);
 await (await (await page.locator('#game').elementHandle()).contentFrame()).evaluate(()=>parent.postMessage({type:'crown:result',requestId:window.ticket.requestId,result:{score:123},evidence:{}},location.origin));
 await page.getByText('Attempt saved. Ready to verify.',{exact:true}).waitFor();assert(await page.getByRole('button',{name:'Verify score',exact:true}).evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}));
 assert(await page.evaluate(()=>scrollY>0));assert.equal(await page.evaluate(()=>document.activeElement.id),'results');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);report.push({width,latestFirst:true,earlierMismatchSeparated:true,recordReceiptVisible:true,persistsOnRefresh:true,completionScrollsToVerification:true,approvalPersistsOnReload:true,rejectionReasonSaved:true,unmatchedApprovalDisabled:true,errors});await page.screenshot({path:'/tmp/crown-results-'+width+'.png',fullPage:true});await page.close();
 }fs.writeFileSync('docs/canopy-crown/test-review-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();}
