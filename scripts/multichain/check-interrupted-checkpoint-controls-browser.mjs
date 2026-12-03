import fs from 'node:fs';import assert from 'node:assert/strict';
import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const base='https://tree-token.xyz/play/__checkpoint-controls-test__/',checks=[];
const modules=['connected-checkpoint-review.mjs','interrupted-bnb-checkpoint-controls.mjs','interrupted-bnb-checkpoint-controller.mjs','native-continue-transport.mjs'];
try{for(const width of [390,1000]){
 const page=await browser.newPage({viewport:{width,height:850}}),errors=[],unexpected=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const url=route.request().url(),name=url.slice(base.length);
  if(url.startsWith(base)&&modules.includes(name))return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('scripts/multichain/browser/'+name)});
  if(url===base)return route.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width"><main></main><script type="module">
   import {mountInterruptedBnbCheckpointControls as mount} from './interrupted-bnb-checkpoint-controls.mjs';
   window.calls=[];window.off=0;window.mode='save-fail';window.release=null;window.listener=()=>{};
   const wallet={};window.session={sessionToken:'a'.repeat(64),nativeRunId:'grove-'+'b'.repeat(32),epoch:'1',expiresAt:Date.now()+3600000};
   window.selected={wallet,network:'sui:mainnet',account:{address:'0x'+'c'.repeat(64)}};
   const run={nativeRunId:session.nativeRunId,continuesUsed:0,lives:0,snapshot:{runId:session.nativeRunId,seed:1,score:0,wave:1,kills:0,perfect:0,maxStage:1,shotsFired:0,shotsHit:0,start:1,mode:'ARCADE'}};
   const flags={restoreAuthorized:false,requiresPayment:false,paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};
   const saved={...flags,status:'saved',runId:'11111111-1111-4111-8111-111111111111',sequence:1,checkpointHash:'d'.repeat(64)};
   const context={...flags,suiWallet:selected.account.address,accountId:saved.runId,runId:saved.runId,nativeRunId:session.nativeRunId,sequence:1,expiresAt:session.expiresAt,network:'sui:mainnet'};
   window.mount=(enabled=true,sync=false)=>{
    window.controls?.destroy();window.controls=mount({root:document.querySelector('main'),enabled,origin:location.origin,getSession:()=>session,getInterruptedRun:()=>run,getSui:()=>selected,
    subscribeChanges:fn=>{listener=fn;if(sync){session.epoch+='x';fn();}return()=>{off++;};},fetch:async(url,init)=>{
     const action=url.split('shared-continue-')[1];calls.push({action,body:JSON.parse(init.body)});
     if((mode==='save-fail'&&action==='checkpoint')||(mode==='hold-save'&&action==='checkpoint')||(mode==='hold-context'&&action==='bnb-context'))await new Promise(r=>release=r);
     if(mode==='save-fail'||(mode==='context-fail'&&action==='bnb-context'))throw Error('private-provider-secret');
     if(!['checkpoint','bnb-context'].includes(action))throw Error('unexpected action');
     return Response.json(action==='checkpoint'?saved:context);
    }});
   };mount(false);window.ready=true;
  </script>`});
  unexpected.push(url);return route.abort();
 });
 await page.goto(base);await page.waitForFunction(()=>window.ready);
 const button=name=>page.getByRole('button',{name,exact:true});
 assert.equal(await page.locator('section').count(),0);assert.equal(await page.evaluate(()=>calls.length),0);
 checks.push(`default off at ${width}px renders nothing and sends nothing`);
 await page.evaluate(()=>mount());assert.equal(await page.getByRole('button').count(),3);assert.equal(await button('Retry review').isDisabled(),true);
 await button('Save run for review').click();await page.waitForFunction(()=>typeof release==='function');
 assert.equal(await button('Save run for review').isDisabled(),true);assert.equal(await button('Retry review').isDisabled(),true);assert.equal(await page.locator('section').getAttribute('aria-busy'),'true');
 await page.evaluate(()=>release());await page.getByText(/The review could not finish/).waitFor();assert.equal(await button('Retry review').isDisabled(),false);assert.equal(await page.evaluate(()=>calls.length),1);assert(!(await page.locator('main').textContent()).includes('private-provider-secret'));
 checks.push(`lost save at ${width}px offers explicit retry without duplicate clicks or sensitive errors`);
 await page.evaluate(()=>{mode='success';});await button('Retry review').click();await page.getByText(/Run saved and review access checked/).waitFor();
 assert.deepEqual(await page.evaluate(()=>calls.map(x=>x.action)),['checkpoint','checkpoint','bnb-context']);assert.equal(await button('Retry review').isDisabled(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 checks.push(`retry at ${width}px reaches review-only ready status without payment controls or overflow`);
 await page.evaluate(()=>{mode='context-fail';calls=[];mount();});await button('Save run for review').click();await page.getByText(/The review could not finish/).waitFor();
 await page.evaluate(()=>{mode='success';});await button('Retry review').click();await page.getByText(/Run saved and review access checked/).waitFor();assert.deepEqual(await page.evaluate(()=>calls.map(x=>x.action)),['checkpoint','bnb-context','bnb-context']);
 checks.push(`lost context at ${width}px retries context without resaving`);
 await page.evaluate(()=>{mode='hold-save';release=null;calls=[];mount();});await button('Save run for review').click();await page.waitForFunction(()=>typeof release==='function');await button('Cancel review').click();await page.getByText(/Review cancelled/).waitFor();await page.evaluate(()=>release());
 assert.equal(await page.locator('button:not(:disabled)').count(),0);assert.equal(await page.evaluate(()=>calls.length),1);
 checks.push(`cancel during save at ${width}px blocks late context and does not promise rollback`);
 await page.evaluate(()=>{mode='hold-save';release=null;calls=[];mount();});await button('Save run for review').click();await page.waitForFunction(()=>typeof release==='function');await page.evaluate(()=>{session.epoch+='changed';listener();release();});await page.getByText(/Review cancelled/).waitFor();assert.equal(await page.locator('button:not(:disabled)').count(),0);
 checks.push(`session change at ${width}px immediately cancels visible controls`);
 await page.evaluate(()=>{mode='hold-context';release=null;calls=[];mount();});await button('Save run for review').click();await page.waitForFunction(()=>typeof release==='function');await page.evaluate(()=>{controls.destroy();release();});await page.evaluate(()=>new Promise(r=>setTimeout(r,30)));assert.equal(await page.locator('section').count(),0);
 checks.push(`teardown at ${width}px cannot remount after late context`);
 await page.evaluate(()=>{mode='success';calls=[];mount();});await button('Save run for review').click();await page.getByText(/Run saved and review access checked/).waitFor();
 await page.evaluate(()=>{const old=selected.account;selected.account={address:'0x'+'e'.repeat(64)};listener();selected.account=old;listener();});await page.getByText(/Review cancelled/).waitFor();assert.equal(await page.locator('button:not(:disabled)').count(),0);
 checks.push(`wallet away-and-back at ${width}px cannot reuse a ready review`);
 await page.evaluate(()=>{calls=[];mount();session.expiresAt=0;controls.refresh();});await page.getByText(/Review cancelled/).waitFor();assert.equal(await page.evaluate(()=>calls.length),0);
 checks.push(`expiry refresh at ${width}px cancels without a request`);
 await page.evaluate(()=>{session.expiresAt=Date.now()+3600000;});
 const immediate=await page.evaluate(()=>{const before=off;calls=[];mount(true,true);return {detached:off-before,calls:calls.length};});assert.deepEqual(immediate,{detached:1,calls:0});await page.getByText(/Review cancelled/).waitFor();
 checks.push(`synchronous cancellation at ${width}px detaches exactly once without a request`);
 const bridge=await page.evaluate(async()=>{
  controls.destroy();const {mountConnectedCheckpointReview}=await import('./connected-checkpoint-review.mjs');
  const root=document.querySelector('main'),s={sessionToken:'a'.repeat(64),nativeRunId:'grove-'+'b'.repeat(32),epoch:'one',expiresAt:Date.now()+60000},wallet={},account={address:'0x'+'c'.repeat(64)};
  const options={root,origin:location.origin,getSession:()=>s,getSnapshot:()=>({runId:s.nativeRunId}),getSui:()=>({wallet,account,network:'sui:mainnet'})};
  let detach=0,release;const pending=mountConnectedCheckpointReview({...options,subscribeSui:()=>()=>detach++,fetch:async()=>{await new Promise(r=>release=r);return Response.json({});}});
  pending.destroy();release();const ready=await pending.ready;
  return {ready,detach,children:root.children.length};
 });assert.deepEqual(bridge,{ready:false,detach:1,children:0});checks.push(`bootstrap teardown at ${width}px suppresses delayed response and detaches`);
 const sync=await page.evaluate(async()=>{
  const {mountConnectedCheckpointReview}=await import('./connected-checkpoint-review.mjs');let off=0,calls=0;
  const s={epoch:'one',expiresAt:Date.now()+60000},wallet={},account={address:'0x'+'c'.repeat(64)};
  const mount=mountConnectedCheckpointReview({root:document.querySelector('main'),getSession:()=>s,getSnapshot:()=>({}),getSui:()=>({wallet,account,network:'sui:mainnet'}),subscribeSui:fn=>{s.epoch='two';fn();return()=>off++;},fetch:()=>{calls++;},origin:location.origin});
  const ready=await mount.ready;mount.destroy();return {ready,off,calls};
 });assert.deepEqual(sync,{ready:false,off:1,calls:0});checks.push(`bootstrap synchronous account change at ${width}px prevents request`);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);await page.close();
 }
 console.log(JSON.stringify({localOnly:true,passed:checks.length,checks,browser:browser.version(),limitations:'Real DOM/controller/transport, intercepted canonical test page and injected service evidence. No live request, wallet, payment, game mount or publication.'},null,2));
}finally{await browser.close();}
