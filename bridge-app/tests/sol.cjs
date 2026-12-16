const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom')
const {PublicKey,Keypair,VersionedTransaction}=require('@solana/web3.js')
async function check(symbol,provider,submitted=false){
const signature=require('bs58').default.encode(require('crypto').randomBytes(64))
const url='https://tree-token.xyz/bridge/?treePair=solana-'+symbol
const {window:w}=new JSDOM(fs.readFileSync('dist/bridge/index.html','utf8'),{url,runScripts:'outside-only'})
const rpc=async (u,o)=>{
 if(String(u).includes('publicnode')){const body=JSON.parse(o.body);assert(!/send/i.test(body.method));o.headers={...o.headers,Origin:w.location.origin}}
 return fetch(u,o)
}
Object.assign(w,{fetch:rpc,Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,structuredClone})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
const key=(symbol==='SOL'|| (symbol==='USDC' && process.env.SIMULATE_USDC && provider==='metamask'))?new PublicKey(process.env.TREE_SIMULATION_PAYER):Keypair.generate().publicKey,dest='0x'+require('crypto').randomBytes(32).toString('hex')
const $=id=>w.document.querySelector('#tree-swap').shadowRoot.getElementById(id)
try{
w.eval(fs.readFileSync('dist/bridge/bridge.js','utf8'))
assert.equal($('token').value,symbol);assert(!$('solWallet').hidden)
Object.defineProperty(w.navigator,'userAgent',{value:provider==='phantom'?'iPhone':'Android'})
$('solWallet').value=provider
await $('action').onclick();assert($('apps').open);assert(!$('metamask').hidden)
if(provider==='metamask')assert.equal($('metamask').href,'https://link.metamask.io/dapp/'+url.slice(8)+'&treeWallet=metamask')
else assert(decodeURIComponent($(provider).href).includes(url));$('closeApps').click()
let prepared,requests=0
const capture=async tx=>{requests++;assert.equal($('action').textContent,'Waiting for wallet…');prepared=VersionedTransaction.deserialize(tx.serialize());if(submitted)return {signature};throw Object.assign(Error('declined'),{code:4001})}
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
$('amount').value=submitted?'5':symbol==='SOL'?'0.1':'10';$('recipient').value=dest;$('amount').oninput()
assert.equal($('action').textContent,'Getting quote…')
assert($('action').disabled)
assert($('addresses').textContent.includes(dest))
for(let i=0;i<180&&$('note').textContent.includes('Checking');i++)await new Promise(r=>setTimeout(r,100))
assert(!$('action').disabled,$('note').textContent)
assert.equal($('route').textContent,'Fast MCTP')
assert(!$('review'));assert($('tree-fee').textContent.includes('0.1%'));assert($('addresses').textContent.includes(dest))
assert.equal($('action').textContent,'Swap '+symbol+' for SUI')
assert(!prepared)
const swap=$('action').onclick()
assert($('action').disabled)
assert.equal($('action').textContent,'Preparing swap…')
await $('action').onclick()
await swap
assert.equal(requests,1,$('note').textContent)
assert(prepared,$('note').textContent)
assert(prepared.signatures[0].every(b=>b===0))
if(symbol==='USDC'){
 assert.equal(prepared.signatures.length,2)
 const crypto=require('node:crypto')
 const pubkey=crypto.createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),prepared.message.staticAccountKeys[1].toBuffer()]),type:'spki',format:'der'})
 assert(crypto.verify(null,prepared.message.serialize(),pubkey,prepared.signatures[1]))
 if(process.env.SIMULATE_USDC && provider==='metamask'){
  const res=await fetch('https://solana-rpc.publicnode.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'simulateTransaction',params:[Buffer.from(prepared.serialize()).toString('base64'),{encoding:'base64',sigVerify:false,replaceRecentBlockhash:true}]})})
  const data=await res.json()
  console.log('RPC simulation',data.error||data.result.value.err,data.result?.value.logs?.slice(-3))
  assert.equal(data.result.value.err,null)
 }
}
assert.equal(prepared.message.staticAccountKeys[0].toString(),key.toString())
{
 const fee='6f1020c2fd6c91129f7cb5e0d651295e87f7245f96b7d090715c89b38197e77f0a'
 assert(prepared.message.compiledInstructions.some(ix=>{
  const data=Buffer.from(ix.data).toString('hex')
  return data.includes(dest.slice(2)) && data.includes(fee)
 }),'Missing Fast MCTP Sui recipient or 10 bps referral')
}
const panel=$('controls').getRootNode()
const card=panel.querySelector('.receipt')
if(submitted){
 assert.equal(card.querySelector('h2 span:last-child').textContent,'Swap submitted')
 assert.match(card.textContent,/5 USDC on Solana → SUI/)
 const track=card.querySelector('a')
 assert.equal(track.href,'https://explorer.mayan.finance/tx/'+signature)
 assert.equal(track.target,'_blank')
 assert.equal(card.parentNode.nextElementSibling,$('controls'))
 card.querySelector('button').click()
 assert(!panel.querySelector('.receipt'))
 assert.equal($('history').querySelector('a').href,track.href)
 console.log('PASS MetaMask 5 USDC submission notice and tracker')
 return
}
assert(!card)
assert.equal($('note').textContent,'Cancelled in wallet.')
if(change){change();assert($('disconnect').hidden)}
$('chain').value='base';$('chain').onchange();assert($('disconnect').hidden)
console.log('PASS',provider,symbol,prepared.serialize().length,'bytes')
}finally{w.close()}
}
async function run(p){for(const s of ['SOL','USDC','USDT'])try{await check(s,p)}catch(e){console.log('FAIL',p,s,e.stack.slice(0,320));process.exitCode=1}}
Promise.all(['metamask','phantom','solflare'].map(run)).then(()=>check('USDC','metamask',true))
