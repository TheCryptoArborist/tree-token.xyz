// Offline preserved-runtime review regression: every request is fulfilled locally or aborted.
// Never forwards wallet signatures, payments, or API calls to production.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';

export async function checkPreservedBnbDatabase({root,createCase}){
if(!root)throw Error('candidate-directory-required');const receipt=JSON.parse(fs.readFileSync(path.join(root,'provenance.json'))),checks=[];
for(const f of receipt.captured){const b=fs.readFileSync(path.join(root,'captured'+f.path));assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);if(f.path.startsWith('/play/treeforce89/assets/')&&!f.path.endsWith('/index-review-r19.js'))assert.deepEqual(fs.readFileSync(path.join(root,'candidate'+receipt.prefix+'/assets/'+path.basename(f.path))),b);}checks.push('captured files and every unchanged copied module retain exact hashes');
assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'candidate'+receipt.prefix+'/assets/index-review-r19.js'))).digest('hex'),receipt.entryCandidateSha256);
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});

function fixture({wallet,pending,payer}) {
 const listeners=new Set(); const account=address=>({address,publicKey:new Uint8Array(32),chains:['sui:mainnet'],features:['sui:signPersonalMessage','sui:signTransaction','sui:signAndExecuteTransaction']});
 let accounts=[]; window.fixtureAudit={signatures:0,transactions:0};
 const change=()=>listeners.forEach(fn=>fn({accounts}));
 const forbidden=async()=>{window.fixtureAudit.transactions++;throw Error('Transactions forbidden in fixture');};
 const w={version:'1.0.0',name:'Local Test Wallet',icon:'data:image/svg+xml;base64,PHN2Zy8+',chains:['sui:mainnet'],get accounts(){return accounts;},features:{
  'standard:connect':{version:'1.0.0',connect:async()=>{accounts=[account(wallet)];change();return {accounts};}},
  'standard:disconnect':{version:'1.0.0',disconnect:async()=>{accounts=[];change();}},
  'standard:events':{version:'1.0.0',on:(_event,fn)=>{listeners.add(fn);return()=>listeners.delete(fn);}},
  'sui:signPersonalMessage':{version:'1.1.0',signPersonalMessage:async({message})=>{window.fixtureAudit.signatures++;if(window.holdSignature)await new Promise(r=>window.releaseSignature=r);return {bytes:btoa(String.fromCharCode(...message)),signature:window.fixtureAudit.signatures===1?'local-fixture-only':await window.signSui(Array.from(message))};}},
  'sui:signTransaction':{version:'2.0.0',signTransaction:forbidden},
  'sui:signAndExecuteTransaction':{version:'2.0.0',signAndExecuteTransaction:forbidden}
 }};
 window.fixtureSwitch=()=>{accounts=[account('0x'+'c'.repeat(64))];change();};
 window.addEventListener('wallet-standard:app-ready',e=>e.detail.register(w));
 window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet',{detail:({register})=>register(w)}));
 const evmListeners=new Map();window.evmCalls=[];

 const provider={on:(event,fn)=>{if(!evmListeners.has(event))evmListeners.set(event,new Set());evmListeners.get(event).add(fn);},removeListener:(event,fn)=>evmListeners.get(event)?.delete(fn),request:async({method,params})=>{
 window.evmCalls.push(method);if(method==='eth_accounts'||method==='eth_requestAccounts')return [payer];if(method==='eth_chainId')return '0x38';if(method==='personal_sign'){if(window.holdEvm)await new Promise(r=>window.releaseSignature=r);return window.signEvm(params[0]);}return forbidden();}};
 window.evmListenerCount=()=>[...evmListeners.values()].reduce((n,s)=>n+s.size,0);
 window.evmSwitch=()=>{for(const fn of [...evmListeners.get('accountsChanged')||[]])fn([]);};
 window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{uuid:'11111111-1111-4111-8111-111111111111',name:'Local BNB Wallet'},provider}})));
 if(pending)sessionStorage.setItem('treeforce89-pending-continue:'+wallet,JSON.stringify({wallet,offerId:'d'.repeat(48),digest:'1'.repeat(44),startedAt:Date.now()}));
}
// Instrument only the intercepted response, never the candidate on disk.
function testEntry(bytes){
 let text=bytes.toString();
 const flag='pending:()=>Mh(p.session.wallet),enabled:false';
 const hook='};return r&&r.wallet===';
 assert.equal(text.split(flag).length,2);assert.equal(text.split(hook).length,2);
 if(process.env.RECOVERY_ENTRY_CHECK==='1'){const entry='session:r,kit:t,blocked:!!_,enabled:false';assert.equal(text.split(entry).length,2);text=text.replace(entry,'session:r,kit:t,blocked:!!_,enabled:true');}
 return text.replace(flag,flag.replace('false',process.env.RECOVERY_CONTROLS_CHECK==='1'?'true,recoveryEnabled:true':'true')).replace(hook,'};window.__openReview=()=>{b(undefined);v(true)};return r&&r.wallet===');
}
try {
 for(const width of [390,1000]) for(const scenario of ['complete','close-sui','switch-sui','switch-bnb','lost-open','lost-open-fresh',...(process.env.RECOVERY_ENTRY_CHECK==='1'?['entry-switch']:[])]) {
 const page=await browser.newPage({viewport:{width,height:850}}),errors=[],unexpected=[],calls=[];
 const testCase=await createCase(),{wallet,payer}=testCase;
 let {token,nativeRunId,expiresAt}=testCase;const lost=scenario.startsWith('lost-open');let dropped=false;
 await page.exposeFunction('signSui',testCase.signSui);await page.exposeFunction('signEvm',testCase.signEvm);
 await page.addInitScript(fixture,{wallet,payer,pending:false});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());let p=u.pathname;if(p.endsWith('/'))p+='index.html';
 const file=path.join(root,p.startsWith(receipt.prefix+'/')?'candidate'+p:'captured'+p);
 const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(u.origin==='https://tree-token.xyz'&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({body:p===receipt.prefix+'/assets/index-review-r19.js'?testEntry(fs.readFileSync(file)):fs.readFileSync(file),contentType:p.endsWith('.html')?'text/html':/\.m?js$/.test(p)?'application/javascript':p.endsWith('.css')?'text/css':'application/octet-stream'});
 if(u.origin==='https://tree-token.xyz'&&p==='/api/treeforce89-leaderboard'&&req.method()==='GET')return json({entries:[]});
 if(u.origin==='https://tree-token.xyz'&&req.method()==='POST') {
 const now=await page.evaluate(()=>Date.now());
 if(p==='/play/treeforce89/api/tree-challenge') {
 assert.deepEqual(req.postDataJSON(),{wallet});calls.push('challenge');const nonce='e'.repeat(64),expiresAt=now+300000;
 return json({nonce,expiresAt,message:["TREE FORCE '89 wallet login",'Origin: https://tree-token.xyz','Network: sui:mainnet','Wallet: '+wallet,'Nonce: '+nonce,'Expires: '+new Date(expiresAt).toISOString(),'This signature does not authorize a token transfer.'].join('\n')});
 }
 if(p==='/play/treeforce89/api/tree-session') {assert.equal(req.postDataJSON().signature,'local-fixture-only');calls.push('session');return json({sessionToken:token,runId:nativeRunId,expiresAt});}
 if(p==='/play/treeforce89/api/tree-logout') {assert.equal(req.headers().authorization,'Bearer '+token);calls.push('logout');return json({loggedOut:true});}
 if(p.startsWith('/play/treeforce89/api/shared-continue-')) {
 assert.equal(req.headers().authorization,'Bearer '+token);
 const action=p.split('/').pop();calls.push(action);
 const response=await testCase.gateway(new Request(u.href,{method:'POST',headers:req.headers(),body:req.postData()}));
 const body=await response.text();testCase.responses.push({action,status:response.status,body:JSON.parse(body),request:req.postDataJSON()});
 if(lost&&!dropped&&action==='shared-continue-bnb-open'&&response.status===200){dropped=true;return route.abort('failed');}
 return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body});

 }

 }
 if(['image','font'].includes(req.resourceType()) || (u.origin==='https://tree-token.xyz'&&p.startsWith('/play/treeforce89/assets/')&&/\.(png|jpe?g|webp)$/.test(p)))return route.fulfill({status:204});unexpected.push(p);return route.abort();
 });
 await page.goto('https://tree-token.xyz'+receipt.prefix+'/');
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await click('Connect Sui wallet');await page.getByRole('button',{name:/Local Test Wallet/}).click();await click('Verify NFTree & Play');
 await page.locator('.nftree-wallet-bar').waitFor();await page.locator('.nftree-game-shell canvas').first().waitFor({state:'attached'});
 if(process.env.RECOVERY_ENTRY_CHECK==='1'){
  assert.equal(calls.filter(x=>x.startsWith('shared-continue-')).length,0);
  await click('Recover BNB payment');await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Verify link and review terms',exact:true}).count(),0);
  assert.deepEqual(calls.filter(x=>x.startsWith('shared-continue-')),['shared-continue-bnb-recovery-context']);
  if(scenario==='entry-switch'){
   await page.evaluate(()=>window.fixtureSwitch());
   await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).waitFor({state:'detached'});
   assert.equal(await page.getByRole('button',{name:'Recover BNB payment',exact:true}).count(),0);
   assert.equal(await page.evaluate(()=>window.fixtureAudit.transactions),0);assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
   await testCase.verify(scenario);checks.push(`independent recovery entry at ${width}px closes on Sui account change without checkout or transaction`);await page.close();continue;
  }
  await click('Close receipt recovery');assert.equal(await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).count(),0);
  calls.length=0;
 }

 await page.evaluate(()=>window.__openReview());
 if(process.env.RECOVERY_CONTROLS_CHECK==='1')await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).waitFor();
 if(process.env.RECOVERY_ENTRY_CHECK==='1')assert(await page.getByRole('button',{name:'Recover BNB payment',exact:true}).isDisabled());
 await click('Connect Local BNB Wallet');
 await click('Review wallet-link message');
 await page.getByRole('button',{name:'Sign link in Sui wallet',exact:true}).waitFor();
 if(!lost&&scenario!=='complete'&&scenario!=='switch-bnb')await page.evaluate(()=>window.holdSignature=true);
 await click('Sign link in Sui wallet');
 if(lost||scenario==='complete'||scenario==='switch-bnb') {
 if(scenario==='switch-bnb')await page.evaluate(()=>window.holdEvm=true);
 await click('Sign link in BNB wallet');
 }
 if(lost){
 await click('Verify link and review terms');await page.getByText(/Review could not finish/).waitFor();
 assert.equal(dropped,true);assert.equal(await page.getByRole('button',{name:'Verify link and review terms',exact:true}).isDisabled(),true);
 assert.equal(await page.getByRole('button',{name:'Review wallet-link message',exact:true}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>window.fixtureAudit.transactions),0);
 // Remove browser state and simulate a reload; only the server reservation survives.
 await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
 if(scenario==='lost-open-fresh')({token,nativeRunId,expiresAt}=await testCase.freshLogin());
 await page.reload();
 await click('Connect Sui wallet');await page.getByRole('button',{name:/Local Test Wallet/}).click();await click('Verify NFTree & Play');
 await page.locator('.nftree-wallet-bar').waitFor();await page.evaluate(()=>window.__openReview());
 if(process.env.RECOVERY_CONTROLS_CHECK==='1')await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).waitFor();
 await click('Connect Local BNB Wallet');await click('Review wallet-link message');
 await click('Sign link in Sui wallet');await click('Sign link in BNB wallet');await click('Verify link and review terms');
 await page.getByText(/Review could not finish/).waitFor();
 assert.equal(testCase.responses.filter(r=>r.action==='shared-continue-bnb-open'&&r.status===200).length,1);
 assert.equal(testCase.responses.filter(r=>r.action==='shared-continue-bnb-open'&&r.status===503).length,1);
 await click('Close review');
 }else if(scenario==='complete'){
 await click('Verify link and review terms');await page.getByText(/Review verified: 1 USDT/).waitFor();
 assert.equal(calls.filter(x=>x==='shared-continue-bnb-open').length,1);
 if(process.env.RECOVERY_CONTROLS_CHECK==='1'){
  await click('Find existing BNB receipt');await page.getByText(/The check could not finish/).waitFor();
  assert(!(await page.getByRole('button',{name:'Retry receipt search',exact:true}).isDisabled()));
 }
 await click('Close review');
 }else{
 await page.waitForFunction(()=>!!window.releaseSignature);
 if(scenario==='close-sui')await click('Close review');
 if(scenario==='switch-sui')await page.evaluate(()=>window.fixtureSwitch());
 if(scenario==='switch-bnb')await page.evaluate(()=>window.evmSwitch());
 await page.waitForFunction(()=>window.evmListenerCount()===0);
 await page.evaluate(()=>window.releaseSignature());
 // Give the resolved signature and React cleanup a full task turn to settle.
 await page.evaluate(()=>new Promise(r=>setTimeout(r,50)));
 assert.equal(calls.filter(x=>x==='shared-continue-bnb-open').length,0);
 assert.equal(await page.getByRole('button',{name:'Verify link and review terms',exact:true}).count(),0);
 }
 if(process.env.RECOVERY_ENTRY_CHECK==='1'&&scenario==='switch-sui')assert.equal(await page.getByRole('button',{name:'Recover BNB payment',exact:true}).count(),0);
 assert.equal(await page.evaluate(()=>window.evmListenerCount()),0);
 assert.equal(await page.evaluate(()=>window.fixtureAudit.transactions),0);
 assert((await page.evaluate(()=>window.evmCalls)).every(m=>['eth_accounts','eth_chainId','eth_requestAccounts','personal_sign'].includes(m)));
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 const cycle=['shared-continue-bnb-context','shared-continue-bnb-challenge',...((lost||scenario==='complete')?['shared-continue-bnb-open']:[])];
 const actual=calls.filter(x=>x.startsWith('shared-continue-'));
 if(process.env.RECOVERY_CONTROLS_CHECK==='1'){
  assert.equal(actual.filter(x=>x==='shared-continue-bnb-context').length,lost?2:1);
  assert.equal(actual.filter(x=>x==='shared-continue-bnb-recovery-context').length,lost?2:1);
  assert.equal(actual.filter(x=>x==='shared-continue-bnb-discover').length,scenario==='complete'?1:0);
  assert.deepEqual(actual.filter(x=>!['shared-continue-bnb-context','shared-continue-bnb-recovery-context','shared-continue-bnb-discover'].includes(x)),(lost?[...cycle,...cycle]:cycle).filter(x=>x!=='shared-continue-bnb-context'));
  if(scenario==='switch-bnb'){assert.equal(await page.getByRole('button',{name:'Find existing BNB receipt',exact:true}).count(),1);await click('Close review');}
  assert.equal(await page.getByRole('button',{name:/existing BNB receipt|Retry receipt search/}).count(),0);
 }else assert.deepEqual(actual,lost?[...cycle,...cycle]:cycle);
 await testCase.verify(scenario);
 checks.push(`${scenario} at ${width}px: review lifecycle in preserved runtime, no transaction or unexpected request`);
 await page.close();
 }
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'candidate'+receipt.prefix+'/assets/index-review-r19.js'))).digest('hex'),receipt.entryCandidateSha256);
 return {localOnly:true,testOnlyResponseInstrumentation:true,passed:checks.length,checks,browser:browser.version(),limitations:['Disposable-key wallet signatures and real host/database review; native login, ownership, checkpoint and runtime/cutover proofs are fixtures. No chain RPC or payment.','Checkout opened with a test-only callback and enabled in intercepted bytes only; candidate stays disabled on disk.','Media stubbed; game-over mechanics and successful paid restoration are not covered.']};
}finally{await browser.close();}

}
