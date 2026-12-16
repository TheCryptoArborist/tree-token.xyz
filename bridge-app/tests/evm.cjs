const fs=require('fs'),assert=require('assert/strict'),{JSDOM}=require('jsdom')
const {parseUnits}=require('ethers')
const chains=require('../src/chains.json')
async function test(chain,symbol){
const c=chains[chain],t=c.tokens[symbol],native=BigInt(t.address)===0n
const amt=({ETH:'0.009',WETH:'0.009',POL:'250',BNB:'0.04',AVAX:'2'})[symbol]||'10'
const units=parseUnits(amt,t.decimals)
const {window:w}=new JSDOM(fs.readFileSync('dist/bridge/index.html','utf8'),{url:'https://tree-token.xyz/bridge/?treePair='+chain+'-'+symbol,runScripts:'outside-only'})
Object.assign(w,{fetch,Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,structuredClone})
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.HTMLDialogElement.prototype.close=function(){this.open=false}
const random=n=>'0x'+require('crypto').randomBytes(n).toString('hex'),sender=random(20),dest=random(32)
let calls=[],tx,network='0x1',approved=native
w.ethereum={request:async({method:m,params:p})=>{
 calls.push(m)
 if(['eth_requestAccounts','eth_accounts'].includes(m))return [sender]
 if(m==='eth_chainId')return network
 if(m==='wallet_switchEthereumChain'){network=p[0].chainId;return null}
 if(m==="eth_call"&&p[0].data.startsWith("0xdd62ed3e"))return "0x"+(approved?"f":"0").repeat(64)
 if(m==="eth_getTransactionReceipt"){approved=true;return {status:"0x1"}}
 if(m==="eth_sendTransaction"&&!approved){tx=p[0];return random(32)}
 if(m==='eth_estimateGas')return '0x60000'
 if(m==='eth_sendTransaction'){tx=p[0];throw Object.assign(Error('declined'),{code:4001})}
 throw Error(m)
}}
w.eval(fs.readFileSync('dist/bridge/bridge.js','utf8'))
const $=id=>w.document.querySelector('#tree-swap').shadowRoot.getElementById(id)
async function wait(){
for(let i=0;i<160&&$('note').textContent.includes('Checking');i++)await new Promise(r=>setTimeout(r,100))
assert(!$('action').disabled,$('note').textContent.slice(0,200))
}
try{
assert.equal($('chain').value,chain);assert.equal($('token').value,symbol)
const wallet=w.ethereum
delete w.ethereum
for(const agent of ['iPhone','Android']){
 Object.defineProperty(w.navigator,'userAgent',{configurable:true,value:agent})
 await $('action').onclick()
 assert($('apps').open)
 assert.equal($('metamask').href,'https://link.metamask.io/dapp/'+w.location.host+'/bridge/?treePair='+chain+'-'+symbol)
 assert.equal(new URL($('phantom').href).origin,'https://phantom.com')
 $('closeApps').click()
}
w.ethereum=wallet
await $('action').onclick()
$('recipient').value=dest;$('amount').value='999999';$('amount').oninput();assert($('action').disabled)
$('recipient').value='0x12';$('amount').value=amt;$('amount').oninput();assert($('action').disabled)
$('recipient').value=dest;$('amount').oninput();await wait()
assert.equal($('route').textContent,['bsc','robinhood'].includes(chain)?'Blink':'Fast MCTP')
assert(!$('review'));assert($('tree-fee').textContent.includes('0.1%'));assert($('addresses').textContent.includes(dest))
assert.equal($('action').textContent,'Swap '+symbol+' for SUI')
assert.deepEqual(calls,['eth_requestAccounts'])
let spender
if(!native){
await $('action').onclick()
assert(tx,$('note').textContent.slice(0,180))
assert.equal(tx.to.toLowerCase(),t.address.toLowerCase());assert.equal(Number(tx.chainId),c.id)
assert(!$('controls').getRootNode().querySelector('.receipt'))
assert.equal(tx.data.slice(0,10),'0x095ea7b3');assert.equal(BigInt('0x'+tx.data.slice(-64)),units)
spender='0x'+tx.data.slice(34,74)
assert.equal(calls.filter(x=>x==='eth_sendTransaction').length,1)
await wait()
}
await $('action').onclick()
assert(!$('controls').getRootNode().querySelector('.receipt'))
assert.equal($('note').textContent,'Cancelled in wallet.')
assert.equal(Number(tx.chainId),c.id);assert.equal(BigInt(tx.value),native?units:0n)
if(spender)assert.equal(tx.to.toLowerCase(),spender)
if(!['bsc','robinhood'].includes(chain)){
assert(tx.data.includes(dest.slice(2)));assert(tx.data.includes('6f1020c2fd6c91129f7cb5e0d651295e87f7245f96b7d090715c89b38197e77f'))
}
console.log('PASS',chain,symbol,amt,native?'native':'exact approval',tx.to)
}finally{w.close()}
}
const jobs=Object.keys(chains).filter(k=>k!=="solana").flatMap(k=>Object.keys(chains[k].tokens).map(t=>[k,t]))
async function worker(){
while(jobs.length){
 const j=jobs.shift()
 try{await test(...j)}catch(e){console.log('FAIL',...j,e.message.slice(0,220));process.exitCode=1}
}}
Promise.all(Array.from({length:4},worker))
