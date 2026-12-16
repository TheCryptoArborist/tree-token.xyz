const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom')
const {PublicKey,Keypair,VersionedTransaction}=require('@solana/web3.js')
async function check(symbol,provider){
const url='https://tree-token.xyz/bridge/?treePair=solana-'+symbol
const {window:w}=new JSDOM(fs.readFileSync('dist/bridge/index.html','utf8'),{url,runScripts:'outside-only'})
const rpc=async (u,o)=>{
 if(String(u).includes('publicnode')){const body=JSON.parse(o.body);assert(!/send/i.test(body.method));o.headers={...o.headers,Origin:w.location.origin}}
 return fetch(u,o)
}
Object.assign(w,{fetch:rpc,Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,structuredClone})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
const key=symbol==='SOL'?new PublicKey(process.env.TREE_SIMULATION_PAYER):Keypair.generate().publicKey,dest='0x'+require('crypto').randomBytes(32).toString('hex')
const $=id=>w.document.querySelector('#tree-swap').shadowRoot.getElementById(id)
try{
w.eval(fs.readFileSync('dist/bridge/bridge.js','utf8'))
assert.equal($('token').value,symbol);assert(!$('solWallet').hidden)
Object.defineProperty(w.navigator,'userAgent',{value:provider==='phantom'?'iPhone':'Android'})
$('solWallet').value=provider
await $('action').onclick();assert($('apps').open);assert(!$('metamask').hidden)
if(provider==='metamask')assert.equal($('metamask').href,'https://link.metamask.io/dapp/'+url.slice(8)+'&treeWallet=metamask')
else assert(decodeURIComponent($(provider).href).includes(url));$('closeApps').click()
let prepared
const capture=async tx=>{prepared=VersionedTransaction.deserialize(tx.serialize());throw Object.assign(Error('declined'),{code:4001})}
const wallet={publicKey:key,connect:async()=>({publicKey:key})}
let change
if(provider==='metamask'){
 const scope='solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'
 const session=k=>({sessionScopes:{[scope]:{accounts:[scope+':'+k.toString()]}}})
 const standard=require('@metamask/solana-wallet-standard').getWalletStandard({client:{
  getSession:async()=>session(key),onNotification:()=>()=>{},
  invokeMethod:async req=>{
    assert.equal(req.scope,scope)
    assert.equal(req.request.method,'signAndSendTransaction')
    assert.equal(req.request.params.account.address,key.toString())
    return capture(VersionedTransaction.deserialize(Buffer.from(req.request.params.transaction,'base64')))
  }
 }})
 change=()=>standard.updateSession(session(Keypair.generate().publicKey))
 w.dispatchEvent(new w.CustomEvent('wallet-standard:register-wallet',{detail:api=>api.register(standard)}))
}else if(provider==='phantom'){wallet.signAndSendTransaction=capture;w.phantom={solana:wallet}}
else {wallet.signTransaction=capture;w.solflare=wallet}
w.ethereum={request:async()=>{throw Error('EVM request')}}
await $('action').onclick();assert($('disconnect').textContent.includes(key.toString().slice(0,6)))
$('amount').value=symbol==='SOL'?'0.1':'10';$('recipient').value=dest;$('amount').oninput()
for(let i=0;i<180&&$('note').textContent.includes('Checking');i++)await new Promise(r=>setTimeout(r,100))
assert(!$('action').disabled,$('note').textContent)
assert.equal($('route').textContent,symbol==='USDC'?'Blink':'Fast MCTP')
await $('action').onclick();assert($('review').open);assert($('terms').textContent.includes('0.1%'));assert(!$('warning').textContent.includes('first approve'))
$('cancel').click();assert(!prepared)
await $('action').onclick();await $('confirm').onclick()
assert(prepared,$('note').textContent);assert.equal(prepared.message.staticAccountKeys[0].toString(),key.toString())
if(symbol!=='USDC'){
 const fee='6f1020c2fd6c91129f7cb5e0d651295e87f7245f96b7d090715c89b38197e77f0a'
 assert(prepared.message.compiledInstructions.some(ix=>{
  const data=Buffer.from(ix.data).toString('hex')
  return data.includes(dest.slice(2)) && data.includes(fee)
 }),'Missing Fast MCTP Sui recipient or 10 bps referral')
}
assert.equal($('note').textContent,'Cancelled in wallet.')
if(change){change();assert($('disconnect').hidden)}
$('chain').value='base';$('chain').onchange();assert($('disconnect').hidden)
console.log('PASS',provider,symbol,prepared.serialize().length,'bytes')
}finally{w.close()}
}
async function run(p){for(const s of ['SOL','USDC','USDT'])try{await check(s,p)}catch(e){console.log('FAIL',p,s,e.stack.slice(0,320));process.exitCode=1}}
Promise.all(['metamask','phantom','solflare'].map(run))
