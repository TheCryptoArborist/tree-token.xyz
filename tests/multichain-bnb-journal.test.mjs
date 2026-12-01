import test from 'node:test';import assert from 'node:assert/strict';import {createBnbPaymentJournal} from '../scripts/multichain/browser/bnb-payment-journal.mjs';
function fixture(){
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let session={wallet:'0x'+'a'.repeat(64),runId:'11111111-1111-4111-8111-111111111111',nativeRunId:'grove-'+'b'.repeat(32),sessionToken:'c'.repeat(64),epoch:'one'};
 const checkoutId='d'.repeat(64),payer='0x'+'e'.repeat(40),txHash='0x'+'f'.repeat(64),paymentId='22222222-2222-4222-8222-222222222222';let override={},fail=false;let queue=Promise.resolve();
 const receipt={source:'bnb-usdt',checkoutId,payer,txHash,paymentId,receiptId:'56:'+txHash+':0',runId:session.runId,nativeRunId:session.nativeRunId,restoreAuthorized:false,requiresPayment:false};
 const options={getSession:()=>session,storage,legacyStorage:storage,locks:{request:(k,o,fn)=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;}},transport:{'bnb-record':async()=>{if(fail)throw Error('lost response');return {...receipt,status:'recorded',...override};},recover:async()=>({...receipt,status:'recovered',...override}),complete:async()=>({...receipt,status:'completed',archiveAllowed:true,...override})}};
 return {journal:createBnbPaymentJournal(options),options,values,storage,checkoutId,payer,txHash,override:v=>override=v,fail:v=>fail=v,switch:()=>session={...session,epoch:'two'}};
}
test('pending receipt records idempotently, recovers and archives without payment callbacks',async()=>{const f=fixture();await f.journal.begin(f);await f.journal.record(f);await f.journal.record();assert.equal((await f.journal.recover()).status,'recovered');assert.equal(f.journal.pending().canPay,false);await f.journal.archive();assert.equal(f.journal.pending().canPay,true);assert.equal(f.values.size,1);});
test('second begin is blocked and uncertain receipt remains recoverable',async()=>{const f=fixture();await f.journal.begin(f);await assert.rejects(f.journal.begin(f));f.fail(true);await assert.rejects(f.journal.record(f));assert.equal(f.journal.pending().canPay,false);f.fail(false);await f.journal.record(f);});
test('receipt payer, source and transaction mismatches never save a payment',async()=>{for(const override of [{payer:'0x'+'1'.repeat(40)},{source:'sui-native-tree'},{txHash:'0x'+'1'.repeat(64)},{receiptId:'56:wrong:0'},{restoreAuthorized:true}]){const f=fixture();await f.journal.begin(f);f.override(override);await assert.rejects(f.journal.record(f));assert.equal(f.journal.pending().canRecover,false);}});
test('unconsumed or mismatched completion retains marker',async()=>{for(const override of [{archiveAllowed:false},{status:'review-required'},{source:'sui-native-tree'},{runId:'other'},{txHash:'other'}]){const f=fixture();await f.journal.begin(f);await f.journal.record(f);f.override(override);await assert.rejects(f.journal.archive());assert.equal(f.journal.pending().canPay,false);}});
test('archive write failure does not clear pending state',async()=>{const f=fixture();await f.journal.begin(f);await f.journal.record(f);f.storage.setItem=()=>{};await assert.rejects(f.journal.archive());assert.equal(f.journal.pending().canPay,false);});
test('session change during verification retains pending marker',async()=>{const f=fixture();const j=createBnbPaymentJournal({...f.options,transport:{...f.options.transport,'bnb-record':async()=>{f.switch();return {};}}});await j.begin(f);await assert.rejects(j.record(f),/session-changed/);assert.equal(j.pending().canPay,false);});
test('known hash cannot be replaced during recovery',async()=>{const f=fixture();await f.journal.begin(f);await f.journal.record(f);await assert.rejects(f.journal.record({txHash:'0x'+'1'.repeat(64)}));});
test('lost import response can locate saved checkout without reimport or repayment',async()=>{
 const f=fixture();let lookups=0;const j=createBnbPaymentJournal({...f.options,transport:{...f.options.transport,'bnb-lookup':async input=>{lookups++;assert.deepEqual(input,{checkoutId:f.checkoutId,txHash:f.txHash});return {...await f.options.transport['bnb-record'](),status:'located'};}}});
 await j.begin(f);assert.equal(j.pending().canRecover,false);await j.locate(f);assert.equal(j.pending().canRecover,true);assert.equal(j.pending().canPay,false);assert.equal(lookups,1);
});
test('failed lookup or foreign result retains pending marker and allows correction',async()=>{
 const f=fixture();const j=createBnbPaymentJournal({...f.options,transport:{'bnb-lookup':async()=>({status:'review-required',restoreAuthorized:false,requiresPayment:false})}});await j.begin(f);
 const before=[...f.values];await assert.rejects(j.locate(f));assert.deepEqual([...f.values],before);assert.equal(j.pending().canPay,false);
});
test('fresh login locates the old run without overwriting its saved identity',async()=>{
 const f=fixture();await f.journal.begin(f);const fresh={...f.options.getSession(),runId:'33333333-3333-4333-8333-333333333333',nativeRunId:'grove-'+'9'.repeat(32),sessionToken:'8'.repeat(64),epoch:'new-login'};
 const j=createBnbPaymentJournal({...f.options,getSession:()=>fresh,transport:{'bnb-lookup':async()=>({...await f.options.transport['bnb-record'](),status:'located'})}});
 const found=await j.locate(f);assert.notEqual(found.runId,fresh.runId);assert.equal(j.pending().canRecover,true);assert.equal(j.pending().canPay,false);
});

function discoveryFixture(reply){
 const f=fixture();let calls=0;
 const j=createBnbPaymentJournal({...f.options,transport:{...f.options.transport,'bnb-discover':async input=>{calls++;assert.deepEqual(input,{});return reply?reply(f):{...await f.options.transport['bnb-record'](),status:'located',paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};}}});
 return {...f,j,calls:()=>calls};
}
test('discovery reconstructs missing journal and concurrent attempts cannot overwrite it',async()=>{
 const f=discoveryFixture();const result=await Promise.allSettled([f.j.discover(),f.j.discover()]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(f.calls(),1);assert.equal(f.j.pending().canRecover,true);assert.equal(f.j.pending().canPay,false);
});
test('uncertain discovery durably blocks payment and can retry without identifiers',async()=>{
 let fail=true;const f=discoveryFixture(async f=>{if(fail)throw Error('lost response');return {...await f.options.transport['bnb-record'](),status:'located',paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};});
 await assert.rejects(f.j.discover());assert.equal(f.j.pending().canPay,false);await assert.rejects(f.j.begin(f));fail=false;await f.j.discover();assert.equal(f.j.pending().canRecover,true);
});
test('missing or malformed discovery evidence never clears uncertainty',async()=>{
 for(const patch of [{status:'review-required'},{paymentId:'bad'},{nativeRunId:'bad'},{receiptId:'bad'},{paymentEnabled:true},{restoreAuthorized:true},{requiresPayment:true},{continueAuthorized:true},{gameplayAuthorized:true}]){
  const f=discoveryFixture(async f=>({...await f.options.transport['bnb-record'](),status:'located',paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false,...patch}));
  await assert.rejects(f.j.discover());assert.equal(f.j.pending().canPay,false);assert.equal(f.values.size,1);
 }
});
test('discovery refuses existing or corrupt local journal before lookup',async()=>{
 for(const stored of ['bad json',JSON.stringify({source:'bnb-usdt',status:'pending'})]){
  const f=discoveryFixture();f.storage.setItem('tree-bnb-continue.v2:'+'0x'+'a'.repeat(64),stored);
  await assert.rejects(f.j.discover());assert.equal(f.calls(),0);assert.equal([...f.values.values()][0],stored);
 }
});
test('session or storage changes during discovery cannot overwrite evidence',async()=>{
 for(const change of ['session','storage','other-chain']){
  const f=discoveryFixture(async f=>{if(change==='session')f.switch();else if(change==='other-chain')f.storage.setItem('tree-shared-native-checkout.v1:'+'0x'+'a'.repeat(64),'native pending');else f.storage.setItem('tree-bnb-continue.v2:'+'0x'+'a'.repeat(64),'other evidence');return {...await f.options.transport['bnb-record'](),status:'located',paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};});
  await assert.rejects(f.j.discover());assert.equal(f.j.pending().canPay,false);if(change==='storage')assert.equal([...f.values.values()][0],'other evidence');
 }
});
test('discovery cannot resurrect an already archived payment',async()=>{
 const f=discoveryFixture();await f.j.discover();await f.j.archive();await assert.rejects(f.j.discover());assert.equal(f.j.pending().canPay,false);assert.equal(f.values.size,2);
});
