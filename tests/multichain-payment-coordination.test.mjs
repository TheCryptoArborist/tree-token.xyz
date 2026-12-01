import test from 'node:test';import assert from 'node:assert/strict';
import {createBnbPaymentJournal} from '../scripts/multichain/browser/bnb-payment-journal.mjs';
import {createSharedNativeCheckout} from '../scripts/multichain/browser/shared-native-checkout.mjs';
import {TREE_COIN_TYPE,TREE_RECIPIENT} from '../docs/multichain/generation-milestone/native-sui-payments/upstream/contract.mjs';
function fixture(){
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const queues=new Map(),locks={request:(key,options,fn)=>{const next=(queues.get(key)||Promise.resolve()).then(fn);queues.set(key,next.catch(()=>{}));return next;}};
 const session={wallet:'0x'+'a'.repeat(64),runId:'11111111-1111-4111-8111-111111111111',nativeRunId:'grove-'+'b'.repeat(32),sessionToken:'c'.repeat(64),epoch:'one'};
 const common={getSession:()=>session,storage,legacyStorage:storage,locks};let signs=0;
 class Transaction{pure={address:v=>v};coin(v){return v;}transferObjects(){}}
 const native=createSharedNativeCheckout({...common,Transaction,signAndExecute:async()=>{signs++;throw Error('unknown signing outcome');},transport:{}});
 const bnb=createBnbPaymentJournal({...common,transport:{}});
 const offer={enabled:true,recipientConfirmed:true,wallet:session.wallet,runId:session.nativeRunId,network:'sui:mainnet',coinType:TREE_COIN_TYPE,recipient:TREE_RECIPIENT,price:'20000',decimals:6,amountBaseUnits:'20000000000',lives:3,offerId:'d'.repeat(48),expiresAt:Date.now()+60000};
 const input={checkoutId:'e'.repeat(64),payer:'0x'+'f'.repeat(40)};
 return {native,bnb,offer,input,storage,values,session,signs:()=>signs,common};
}
for(const first of ['native','bnb'])test(`concurrent ${first}-first admission blocks the other chain across adapter instances`,async()=>{
 const f=fixture(),native=()=>f.native.pay(f.offer),bnb=()=>f.bnb.begin(f.input);
 const results=await Promise.allSettled(first==='native'?[native(),bnb()]:[bnb(),native()]);
 assert.equal(results[1].status,'rejected');assert.match(results[1].reason.message,/recover-existing/);
 assert.equal(f.signs(),first==='native'?1:0);assert.equal(f.values.size,1);
 const reloaded=createBnbPaymentJournal({...f.common,transport:{}});assert.equal(reloaded.pending().canPay,false);assert.equal(f.native.pending().canPay,false);
 await assert.rejects(f.native.pay(f.offer),/recover-existing/);await assert.rejects(reloaded.begin(f.input),/recover-existing/);
});
for(const prefix of ['treeforce89-pending-continue:','tree-shared-native-checkout.v1:','tree-bnb-continue.v2:'])test(`malformed ${prefix} is never treated as permission to pay`,async()=>{
 const f=fixture();f.values.set(prefix+f.session.wallet,'not json');
 await assert.rejects(f.bnb.begin(f.input));await assert.rejects(f.native.pay(f.offer));assert.equal(f.signs(),0);assert.equal(f.values.size,1);
});
test('unreadable cross-chain storage fails closed before signature or reservation',async()=>{
 const f=fixture();f.storage.getItem=()=>{throw Error('storage unavailable');};
 assert.equal(f.native.pending().canPay,false);assert.equal(f.bnb.pending().canPay,false);
 await assert.rejects(f.native.pay(f.offer));await assert.rejects(f.bnb.begin(f.input));assert.equal(f.signs(),0);assert.equal(f.values.size,0);
});
test('BNB setup requires explicit legacy-session storage',()=>{const f=fixture();assert.throws(()=>createBnbPaymentJournal({...f.common,legacyStorage:undefined}),/durable/);});
