// Offline journal/transport harness, not the production game UI or a wallet test.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';
export async function checkBnbJournalDatabaseBrowser({gateway,session,checkoutId,payer,txHash,consume,freshSession,verify}){
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const origin='https://tree-token.xyz',prefix='/play/journal-local-test/',checks=[];
 const modules=['bnb-payment-journal.mjs','continue-payment-coordination.mjs','native-continue-transport.mjs','bnb-recovery-controls.mjs'];
 let consumed=false;
 try{
  for(const width of [390,1000])for(const login of ['same','fresh']){
   const context=await browser.newContext({viewport:{width,height:800}}),page=await context.newPage();
   let current=session,drop=false,dropped=0;
   const calls=[],unexpected=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin){unexpected.push(req.url());return route.abort();}
    if(url.pathname===prefix)return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline journal test</title><p>Local recovery harness</p>'});
    const module=url.pathname.slice(prefix.length);
    if(url.pathname.startsWith(prefix)&&modules.includes(module))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('scripts/multichain/browser/'+module)});
    const action=url.pathname.replace('/play/treeforce89/api/shared-continue-','');
    if(req.method()==='POST'&&['bnb-discover','bnb-lookup','complete'].includes(action)){
     assert.equal(req.headers().authorization,'Bearer '+current.sessionToken);
     const response=await gateway(new Request(url.href,{method:'POST',headers:req.headers(),body:req.postData()}));
     const body=await response.text(),result=JSON.parse(body);calls.push({action,status:response.status,result});
     assert.equal(result.restoreAuthorized,false);assert.equal(result.requiresPayment,false);
     if(drop&&action==='complete'&&result.archiveAllowed===true){drop=false;dropped++;return route.abort('failed');}
     return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});
    }
    unexpected.push(req.url());return route.abort();
   });
   const mount=async()=>{
    await page.evaluate(async s=>{
     const {createBnbPaymentJournal}=await import('/play/journal-local-test/bnb-payment-journal.mjs');
     const {createNativeContinueTransport}=await import('/play/journal-local-test/native-continue-transport.mjs');
     const getSession=()=>s;
     const {mountBnbRecoveryControls}=await import('/play/journal-local-test/bnb-recovery-controls.mjs');
     window.journal=createBnbPaymentJournal({getSession,transport:createNativeContinueTransport({getSession}),storage:localStorage,legacyStorage:sessionStorage,locks:navigator.locks});
     window.controls=mountBnbRecoveryControls({root:document.body,journal:window.journal});
    },current);
   };
   await page.goto(origin+prefix);await mount();
   if(!consumed){
    await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).click();
    await page.getByText(/Existing receipt found and saved/).waitFor();
    const found=await page.evaluate(wallet=>JSON.parse(localStorage.getItem('tree-bnb-continue.v2:'+wallet)),session.wallet);
    assert.equal(found.checkoutId,checkoutId);assert.equal(found.txHash,txHash);assert.equal(found.runId,session.runId);
   }else await page.evaluate(async input=>{await journal.begin(input);await journal.locate({txHash:input.txHash});},{checkoutId,payer,txHash});
   const stored=await page.evaluate(()=>JSON.stringify({...localStorage}));
   if(!consumed){
    assert.equal(await page.evaluate(async()=>{try{await journal.archive();return 'unsafe';}catch{return 'blocked';}}),'blocked');
    assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),stored);
    await consume();consumed=true;
   }
   drop=true;
   assert.equal(await page.evaluate(async()=>{try{await journal.archive();return 'unsafe';}catch{return 'uncertain';}}),'uncertain');
   assert.equal(dropped,1);assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),stored);
   assert.equal((await page.evaluate(()=>journal.pending())).canPay,false);
   await verify(); // Resolution committed despite the lost response.
   if(login==='fresh')current=await freshSession();
   await page.reload();await mount();
   const located=await page.evaluate(txHash=>journal.locate({txHash}),txHash);
   assert.equal(located.runId,session.runId);assert.equal(located.nativeRunId,session.nativeRunId);
   // Real Web Locks serialize duplicate browser completion requests.
   const results=await page.evaluate(async()=>Promise.allSettled([journal.archive(),journal.archive()]));
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
   assert.equal(results.find(r=>r.status==='fulfilled').value.status,'archived');
   assert.equal((await page.evaluate(()=>journal.pending())).canPay,true);
   const records=await page.evaluate(()=>Object.entries(localStorage).map(([key,value])=>({key,value:JSON.parse(value)})));
   assert.equal(records.length,1);assert(records[0].key.includes(':completed:'));assert.equal(records[0].value.status,'completed');
   assert.equal(records[0].value.runId,session.runId);
   assert.equal(calls.filter(c=>c.action==='complete'&&c.result.archiveAllowed===true).length,2);
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);await verify();
   checks.push(`${login} login at ${width}px: lost completion keeps journal; reload archives original receipt once with one consumed continue and one resolution`);
   await context.close();
  }
  return {localOnly:true,passed:checks.length,checks,browser:browser.version(),limitations:['Standalone browser journal/transport harness; not the preserved game UI.','Payment ledger, native identity, ownership and checkpoint evidence are fixtures. Real host, PostgreSQL consumption/resolution, browser storage and Web Locks. No wallet transaction or chain RPC.']};
 }finally{await browser.close();}
}
