import fs from 'node:fs';import assert from 'node:assert/strict';
import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const base='https://tree-token.xyz/play/__bnb-recovery-test__/',checks=[];
const modules=['connected-bnb-recovery-mount.mjs','native-bnb-recovery-mount.mjs','bnb-recovery-controls.mjs','native-continue-transport.mjs','bnb-payment-journal.mjs','continue-payment-coordination.mjs'];
try{for(const width of [390,1000]){
 const page=await browser.newPage({viewport:{width,height:850}}),unexpected=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=route.request().url(),name=url.slice(base.length);
  if(url.startsWith(base)&&modules.includes(name))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('scripts/multichain/browser/'+name)});
  if(url===base)return route.fulfill({contentType:'text/html',body:`<!doctype html><main></main><script type="module">
   import {mountNativeBnbRecovery} from './native-bnb-recovery-mount.mjs';
   window.session={wallet:'0x'+'a'.repeat(64),sessionToken:'b'.repeat(64),runId:'11111111-1111-4111-8111-111111111111',nativeRunId:'grove-'+'c'.repeat(32),epoch:'one',expiresAt:Date.now()+3600000};
   window.key='tree-bnb-continue.v2:'+session.wallet;window.calls=[];window.fail=true;window.recovered=0;
   const receipt={source:'bnb-usdt',status:'located',paymentId:'22222222-2222-4222-8222-222222222222',runId:session.runId,nativeRunId:session.nativeRunId,checkoutId:'d'.repeat(64),txHash:'0x'+'e'.repeat(64),receiptId:'56:0x'+'e'.repeat(64)+':0',payer:'0x'+'f'.repeat(40),restoreAuthorized:false,requiresPayment:false,paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};
   window.controls=mountNativeBnbRecovery({root:document.querySelector('main'),getSession:()=>session,storage:localStorage,legacyStorage:sessionStorage,locks:navigator.locks,onRecovered:()=>recovered++,fetch:async(url,options)=>{
    calls.push({url,body:JSON.parse(options.body)});const action=url.split('shared-continue-')[1];
    if(action==='bnb-discover'){await new Promise(r=>window.release=r);if(fail)throw Error('private error');return Response.json(receipt);}
    if(action==='recover')return Response.json({...receipt,status:'review-required'});
    if(action==='complete')return Response.json({...receipt,status:'completed',archiveAllowed:true});
    throw Error('unexpected action');
   }});window.ready=true;
  </script>`});
  unexpected.push(url);return route.abort();
 });
 await page.goto(base);await page.waitForFunction(()=>window.ready);
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 assert.equal(await page.evaluate(()=>calls.length),0);assert.equal(await page.getByRole('button').count(),4);
 await page.evaluate(()=>{localStorage.setItem(key,'broken receipt');controls.refresh();});
 assert.equal(await page.locator('button:not(:disabled)').count(),0);assert((await page.getByRole('status').textContent()).includes('Keep them intact'));
 assert.equal(await page.evaluate(()=>localStorage.getItem(key)),'broken receipt');checks.push(`corrupt journal at ${width}px stays intact; all actions disabled`);
 await page.evaluate(()=>{localStorage.clear();localStorage.setItem('tree-shared-native-checkout.v1:'+session.wallet,'pending');controls.refresh();});
 assert.equal(await page.locator('button:not(:disabled)').count(),0);checks.push(`other-chain pending at ${width}px blocks discovery`);
 await page.evaluate(()=>{localStorage.clear();controls.refresh();});await click('Find existing BNB receipt');await page.waitForFunction(()=>!!window.release);
 assert.equal(await page.locator('button:not(:disabled)').count(),0);assert.equal(await page.locator('section').getAttribute('aria-busy'),'true');assert.equal(await page.evaluate(()=>calls.length),1);
 await page.evaluate(()=>release());await page.getByText(/The check could not finish/).waitFor();assert(!(await page.getByRole('button',{name:'Retry receipt search'}).isDisabled()));assert.equal(await page.getByRole('button',{name:'Recover paid run'}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(key)).status),'discovery-pending');checks.push(`lost search at ${width}px retains uncertainty and enables only safe retry`);
 await page.evaluate(()=>{fail=false;release=null;});await click('Retry receipt search');await page.waitForFunction(()=>typeof window.release==='function');await page.evaluate(()=>release());await page.getByText(/Existing receipt found and saved/).waitFor();
 assert.equal(await page.getByRole('button',{name:'Find existing BNB receipt'}).isDisabled(),true);assert(!(await page.getByRole('button',{name:'Check completion'}).isDisabled()));checks.push(`successful discovery at ${width}px enables receipt recovery without payment controls`);
 await click('Recover paid run');await page.getByText(/This payment still needs review/).waitFor();assert.equal(await page.evaluate(()=>recovered),0);assert.notEqual(await page.evaluate(()=>localStorage.getItem(key)),null);
 await click('Check completion');await page.getByText(/Completed receipt archived/).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem(key)),null);assert.equal(await page.evaluate(()=>localStorage.length),1);checks.push(`unconsumed response at ${width}px retains receipt; verified completion archives only`);
 await page.evaluate(()=>{release=null;});await click('Find existing BNB receipt');await page.waitForFunction(()=>typeof window.release==='function');await page.evaluate(()=>{controls.destroy();release();});await page.evaluate(()=>new Promise(r=>setTimeout(r,50)));
 assert.equal(await page.locator('section').count(),0);assert.equal(await page.evaluate(()=>recovered),0);assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert((await page.evaluate(()=>calls)).every(c=>['bnb-discover','recover','complete'].some(a=>c.url.endsWith('shared-continue-'+a))));
 checks.push(`teardown at ${width}px ignores late UI results with no transaction or live requests`);
 await page.evaluate(async()=>{
  const {mountConnectedBnbRecovery}=await import('./connected-bnb-recovery-mount.mjs');
  const wallet={},account={address:session.wallet};window.offCount=0;
  window.bridge=mountConnectedBnbRecovery({root:document.querySelector('main'),getSession:()=>session,getSui:()=>({wallet,account,network:'sui:mainnet'}),subscribeSui:()=>()=>offCount++,origin:location.origin,fetch:async()=>{await new Promise(r=>window.contextRelease=r);return Response.json({suiWallet:session.wallet,nativeRunId:session.nativeRunId,runId:session.runId,accountId:session.runId,expiresAt:session.expiresAt,network:'sui:mainnet',restoreAuthorized:false,paymentEnabled:false});}});
 });
 await page.waitForFunction(()=>typeof window.contextRelease==='function');await page.evaluate(()=>{bridge.destroy();contextRelease();});
 assert.equal(await page.evaluate(()=>bridge.ready),false);assert.equal(await page.evaluate(()=>offCount),1);assert.equal(await page.locator('section').count(),0);
 checks.push(`late authenticated context at ${width}px cannot remount recovery after close`);
 const immediate=await page.evaluate(async()=>{
  const {mountConnectedBnbRecovery}=await import('./connected-bnb-recovery-mount.mjs');let reads=0,off=0,requests=0;
  const mount=mountConnectedBnbRecovery({root:document.querySelector('main'),getSession:()=>session,getSui:()=>{if(++reads>1)throw Error('wallet changed during subscription');return {wallet:{},account:{address:session.wallet},network:'sui:mainnet'};},subscribeSui:listener=>{listener();return()=>off++;},fetch:async()=>{requests++;throw Error('must not request');},origin:location.origin});
  const ready=await mount.ready;mount.destroy();return {ready,off,requests};
 });
 assert.deepEqual(immediate,{ready:false,off:1,requests:0});checks.push(`immediate subscription change at ${width}px detaches once without a request`);
 const failed=await page.evaluate(async()=>{
  const {mountConnectedBnbRecovery}=await import('./connected-bnb-recovery-mount.mjs');const wallet={},account={address:session.wallet};let off=0;
  const mount=mountConnectedBnbRecovery({root:document.querySelector('main'),getSession:()=>session,getSui:()=>({wallet,account,network:'sui:mainnet'}),subscribeSui:()=>()=>off++,fetch:async()=>Response.json({restoreAuthorized:false,paymentEnabled:false}),origin:location.origin});
  const ready=await mount.ready,message=document.querySelector('[role=status]').textContent;mount.destroy();return {ready,off,message};
 });
 assert.equal(failed.ready,false);assert.equal(failed.off,1);assert.match(failed.message,/unavailable/);checks.push(`invalid context at ${width}px detaches and preserves visible failure status`);await page.close();
 }
 console.log(JSON.stringify({localOnly:true,passed:checks.length,checks,browser:browser.version(),limitations:'Real controls, journal, transport, storage and Web Locks; injected service evidence. No real wallet, payment, game UI mount or publication.'},null,2));
}finally{await browser.close();}
