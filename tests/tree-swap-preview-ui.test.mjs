// DOM data-flow checks use synthetic fixtures only. The preview itself fetches live quotes.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dapp/swap-preview') + path.sep;
const source=fs.readFileSync(base+'app.js','utf8');
const html=fs.readFileSync(base+'index.html','utf8');
const SUI='0x2::sui::SUI';
const TREE='0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS='0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const V3='0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf';
class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.listeners={};this.dataset={};this.style={};this.className='';this.value='';this.disabled=false;this.hidden=false;this._text='';this.classList={toggle:(name,on)=>{let set=new Set(this.className.split(/\s+/).filter(Boolean));on?set.add(name):set.delete(name);this.className=[...set].join(' ');}};}
  set textContent(text){this._text=String(text);this.children=[];}
  get textContent(){return this._text+this.children.map(e=>e.textContent).join('');}
  append(...children){for(const c of children){c.parent=this;this.children.push(c);}}
  replaceChildren(...children){this.children=[];this._text='';this.append(...children);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  removeAttribute(k){delete this.attributes[k];}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
  dispatch(k,target=this){for(const fn of this.listeners[k]??[])fn({target,preventDefault(){}});}
  querySelectorAll(selector){const all=[];const visit=e=>{for(const c of e.children){if(selector==='button'&&c.tagName==='button'||selector==='input[type="radio"]'&&c.tagName==='input'&&c.type==='radio')all.push(c);visit(c);}};visit(this);return all;}
  closest(selector){if(selector.startsWith('button')&&this.tagName==='button'||selector.startsWith('input')&&this.tagName==='input')return this;return this.parent?.closest(selector)||null;}
}
function fixture(raw='10000000000'){
  const amount=BigInt(raw), now=Date.now();
  const timestamps={generatedAt:new Date(now).toISOString(),expiresAt:new Date(now+30000).toISOString()};
  const leg=(venue,input,output,pool)=>({id:venue,type:'direct',venue,venueLabel:venue==='v3'?'SuiDEX V3':'Cetus',executionKind:venue+'-direct',pairId:pool,poolIds:[pool],tokenIn:SUI,tokenOut:TREE,amountIn:String(input),amountOut:String(output),minAmountOut:String(output-output/100n),gasEstimate:null,feePercent:0.25,priceImpactPercent:0.1});
  const plan=(floor,legs)=>({...timestamps,slippageBps:100,id:'plan-'+floor,type:legs.length===1?'direct':'split',tokenIn:SUI,tokenOut:TREE,amountIn:raw,amountOut:String(legs.reduce((t,l)=>t+BigInt(l.amountOut),0n)),minAmountOut:String(legs.reduce((t,l)=>t+BigInt(l.minAmountOut),0n)),legs,minVisibleBps:floor,visibleAmountIn:String(legs.filter(l=>l.venue==='cetus').reduce((t,l)=>t+BigInt(l.amountIn),0n)),outputLossBps:floor?10:0,gasEstimate:null});
  return {schemaVersion:1,status:'ok',tokenIn:SUI,tokenOut:TREE,amountIn:raw,decimalsIn:9,decimalsOut:6,slippageBps:100,...timestamps,baseline:plan(0,[leg('v3',amount,100000000000n,V3)]),policies:[500,1000].map(bps=>({minVisibleBps:bps,plan:plan(bps,[leg('cetus',(amount*BigInt(bps)+9999n)/10000n,5000000000n,CETUS),leg('v3',amount-(amount*BigInt(bps)+9999n)/10000n,94900000000n,V3)])})),coverage:[{id:'cetus',venue:'cetus',label:'Cetus',status:'available',poolIds:[CETUS]}],warnings:[],costPolicy:{previewOnly:true,maxOutputLossBps:50,minVisibleSui:'10000000',gasIncludedInRanking:false}};
}
function boot(fetcher){
  const nodes=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element('div')]));nodes.amountInput.value='10';
  const listeners={};
  const window={setTimeout,clearTimeout,setInterval(){},addEventListener(k,fn){(listeners[k]??=[]).push(fn);},dispatchEvent(event){for(const fn of listeners[event.type]??[])fn(event);}};
  const context=vm.createContext({document:{createElement:tag=>new Element(tag),getElementById:id=>nodes[id]},window,fetch:fetcher,AbortController,URLSearchParams,structuredClone,console,Date,BigInt,Number,Set,Map});
  vm.runInContext(source,context);
  return {nodes,window,context,read:expression=>vm.runInContext(expression,context)};
}
const flush=()=>new Promise(resolve=>setTimeout(resolve,8));
const response=body=>({ok:true,status:200,json:async()=>body});
await test('live response displays exact allocation, quote cost and unknown gas',async()=>{const app=boot(async()=>response(fixture()));await flush();assert.equal(app.read('state.selectedKey'),'500');assert.match(app.nodes.allocationDetails.textContent,/0\.5 SUI/);assert.match(app.nodes.allocationDetails.textContent,/Cetus/);assert.match(app.nodes.comparisonRows.textContent,/Not measured/);assert.match(app.nodes.costPolicyDescription.textContent,/0\.5%/);assert.equal(app.nodes.simulateButton.disabled,true);});
await test('unavailable policy never silently selects the baseline',async()=>{const q=fixture();q.status='unavailable';for(const p of q.policies){p.plan=null;p.reason='No meaningful eligible pool';}const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.selectedKey'),null);assert.match(app.nodes.quoteStatus.textContent,/comparison only/);assert.match(app.nodes.comparisonRows.textContent,/No meaningful eligible pool/);});
await test('expired response cannot enable simulation even with a connected owner',async()=>{const q=fixture();q.generatedAt=new Date(Date.now()-40000).toISOString();q.expiresAt=new Date(Date.now()-10000).toISOString();const app=boot(async()=>response(q));app.window.getWalletConnectionState=()=>({connected:true,address:'0x'+'1'.repeat(64),name:'Wallet'});await flush();assert.equal(app.nodes.simulateButton.disabled,true);assert.match(app.nodes.quoteFreshness.textContent,/expired/);});
await test('exact nine-decimal SUI input is preserved',async()=>{let url='';const app=boot(async u=>{url=u;return response(fixture(new URLSearchParams(u.split('?')[1]).get('amountIn')));});await flush();app.nodes.amountInput.value='1.000000001';app.read('requestQuote()');await flush();assert.equal(new URLSearchParams(url.split('?')[1]).get('amountIn'),'1000000001');assert.match(app.nodes.allocationDetails.textContent,/1\.000000001 SUI/);});
await test('mismatched sums fail closed',async()=>{const q=fixture();q.policies[0].plan.amountOut=String(BigInt(q.policies[0].plan.amountOut)+1n);const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.quote'),null);assert.equal(app.nodes.quoteStatus.dataset.tone,'error');assert.match(app.nodes.quoteStatus.textContent,/amounts do not add up/);});
await test('under-floor route is rejected',async()=>{const q=fixture();q.policies[0].plan.legs[0].amountIn='400000000';q.policies[0].plan.legs[1].amountIn='9600000000';q.policies[0].plan.visibleAmountIn='400000000';const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.quote'),null);assert.match(app.nodes.quoteStatus.textContent,/participation/);});
await test('late response cannot overwrite a changed input quote',async()=>{let resolveFirst;const first=new Promise(resolve=>resolveFirst=resolve);let calls=0;const app=boot(async()=>++calls===1?first:response(fixture('20000000000')));app.nodes.amountInput.value='20';app.nodes.amountInput.dispatch('input');app.read('requestQuote()');await flush();resolveFirst(response(fixture()));await flush();assert.equal(app.read('state.quote.amountIn'),'20000000000');});
await test('API reason is rendered as text, never HTML',async()=>{const q=fixture();q.coverage[0].reason='<img src=x onerror=alert(1)>';q.warnings=['<script>alert(1)</script>'];const app=boot(async()=>response(q));await flush();assert.match(app.nodes.coverageList.textContent,/<img/);assert.match(app.nodes.quoteWarnings.textContent,/<script/);const tags=e=>[e.tagName,...e.children.flatMap(tags)];assert.equal(tags(app.nodes.coverageList).includes('img'),false);assert.equal(tags(app.nodes.quoteWarnings).includes('script'),false);});
await test('server error message stays actionable',async()=>{const app=boot(async()=>({ok:false,status:503,json:async()=>({message:'Pool state could not be refreshed'})}));await flush();assert.equal(app.nodes.quoteStatus.textContent,'Pool state could not be refreshed');assert.equal(app.read('state.quote'),null);});
await test('changed response slippage is rejected',async()=>{const q=fixture();q.slippageBps=200;const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.quote'),null);assert.match(app.nodes.quoteStatus.textContent,/slippage/);});
await test('changed plan slippage is rejected',async()=>{const q=fixture();q.policies[0].plan.slippageBps=200;const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.quote'),null);assert.match(app.nodes.quoteStatus.textContent,/slippage/);});
await test('a looser leg minimum is rejected even when totals match',async()=>{const q=fixture();const plan=q.policies[0].plan;plan.legs[0].minAmountOut=String(BigInt(plan.legs[0].minAmountOut)-1n);plan.minAmountOut=String(BigInt(plan.minAmountOut)-1n);const app=boot(async()=>response(q));await flush();assert.equal(app.read('state.quote'),null);assert.match(app.nodes.quoteStatus.textContent,/minimum.*slippage/);});
const OWNER='0x'+'1'.repeat(64);
function selectPlan(app,key){
  const radio=app.nodes.comparisonRows.querySelectorAll('input[type="radio"]').find(input=>input.value===key);
  assert.ok(radio);app.nodes.comparisonRows.dispatch('change',radio);
}
// These are inspected-result fixtures for UI state checks, not live gas measurements.
function recordMeasurement(app,key,gasCost='1000000'){
  selectPlan(app,key);
  app.read(`{
    const entry=selectedEntry();
    state.simulationOwner=connection().address;
    recordSimulation(entry,{success:true,amountOut:entry.plan.amountOut,minAmountOut:entry.plan.minAmountOut,gasCost:${JSON.stringify(gasCost)},warnings:[]},state.quote,connection().address,state.simulationVersion);
    renderComparison();renderSelectedSimulation();
  }`);
}
await test('gas measurements remain side by side when switching baseline and participation plans',async()=>{
  const app=boot(async()=>response(fixture()));await flush();
  app.window.getWalletConnectionState=()=>({connected:true,address:OWNER,name:'Wallet'});
  recordMeasurement(app,'baseline','1000000');
  recordMeasurement(app,'500','2000000');
  recordMeasurement(app,'1000','3000000');
  selectPlan(app,'baseline');
  assert.equal(app.read('state.simulations.size'),3);
  const rows=app.nodes.comparisonRows.children;
  assert.match(rows.find(row=>row.dataset.planKey==='baseline').textContent,/0\.001 SUI/);
  assert.match(rows.find(row=>row.dataset.planKey==='500').textContent,/0\.002 SUI/);
  assert.match(rows.find(row=>row.dataset.planKey==='1000').textContent,/0\.003 SUI/);
  assert.match(app.nodes.simulationResult.textContent,/Best single route/);
  assert.match(app.nodes.simulationResult.textContent,/0\.001 SUI/);
  selectPlan(app,'500');assert.match(app.nodes.simulationResult.textContent,/0\.002 SUI/);
});
await test('quote refresh, input, direction and wallet changes clear every recorded measurement',async()=>{
  for(const change of ['refresh','input','direction','wallet']){
    const app=boot(async()=>response(fixture()));await flush();
    app.window.getWalletConnectionState=()=>({connected:true,address:OWNER,name:'Wallet'});
    recordMeasurement(app,'baseline');recordMeasurement(app,'500','2000000');
    if(change==='refresh'){app.read('requestQuote()');await flush();}
    if(change==='input'){app.nodes.amountInput.value='20';app.nodes.amountInput.dispatch('input');}
    if(change==='direction')app.read("setDirection('sell')");
    if(change==='wallet')app.window.dispatchEvent({type:'tree:wallet-changed'});
    assert.equal(app.read('state.simulations.size'),0,change);
    assert.equal(app.nodes.simulationResult.hidden,true,change);
    assert.doesNotMatch(app.nodes.comparisonRows.textContent,/0\.00[12] SUI/,change);
  }
});
await test('a pending simulation cannot repopulate measurements after a new quote or wallet change',async()=>{
  const app=boot(async()=>response(fixture()));await flush();
  let owner=OWNER;
  app.window.getWalletConnectionState=()=>({connected:true,address:owner,name:'Wallet'});
  const capture=()=>app.read('globalThis.pending={entry:selectedEntry(),quote:state.quote,owner:connection().address,version:state.simulationVersion}');
  const record=()=>app.read('recordSimulation(pending.entry,{gasCost:"1000000"},pending.quote,pending.owner,pending.version)');
  capture();app.read('requestQuote()');await flush();assert.throws(record,/discarded/);
  capture();owner='0x'+'2'.repeat(64);app.window.dispatchEvent({type:'tree:wallet-changed'});
  owner=OWNER;app.window.dispatchEvent({type:'tree:wallet-changed'});
  assert.throws(record,/discarded/);assert.equal(app.read('state.simulations.size'),0);
});
await test('preview has no transaction signing or submission path',()=>{assert.doesNotMatch(source,/\.signAndExecute|\.executeTransaction\(/);});
