const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom')
const chains=require('../src/chains.json')
const address=process.env.TREE_SUI_SIMULATION_PAYER
assert.match(address||'',/^0x[0-9a-f]{64}$/i,'Set TREE_SUI_SIMULATION_PAYER to a public Sui address with 10 SUI plus gas')
const html=fs.readFileSync('dist/bridge/index.html','utf8'),js=fs.readFileSync('dist/bridge/bridge.js','utf8')
const feature='sui:signAndExecuteTransaction',account={address,chains:['sui:mainnet'],features:[feature]}
async function run(chain,symbol){
 const {window:w}=new JSDOM(html,{url:'https://tree-token.xyz/bridge/',runScripts:'outside-only'})
 try{
 Object.assign(w,{fetch,Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,structuredClone,AbortController,AbortSignal})
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.eval(js)
 const $=id=>w.document.querySelector('#reverse').shadowRoot.getElementById(id)
 let prepared
 const wallet={name:'Mock Sui',chains:account.chains,accounts:[account],features:{
 'standard:connect':{connect:async()=>({accounts:[account]})},
 [feature]:{signAndExecuteTransaction:async x=>{prepared=x;throw Object.assign(Error('declined'),{code:4001})}}
 }}
 w.dispatchEvent(new w.CustomEvent('wallet-standard:register-wallet',{detail:api=>api.register(wallet)}))
 const from=id=>w.document.querySelector('#tree-swap').shadowRoot.getElementById(id)
 from('chain').value='solana';from('chain').onchange()
 assert(from('flip').disabled)
 from('chain').value=chain;from('chain').onchange()
 from('token').value=symbol
 from('flip').click()
 assert.equal($('toChain').value,chain)
 assert.equal($('toToken').value,symbol)
 assert.equal($('toChain').options.length,8)
 $('toChain').value=chain;$('toChain').onchange()
 $('toToken').value=symbol;$('toToken').onchange()
 await $('action').onclick()
 assert.match($('sender').textContent,/Mock Sui/)
 $('amount').value='101';$('amount').oninput();assert($('action').disabled)
 $('amount').value='10';$('recipient').value='0x'+'0'.repeat(40);$('recipient').oninput()
 assert.match($('note').textContent,/nonzero/)
 const dest='0x'+require('crypto').randomBytes(20).toString('hex')
 $('recipient').value=dest;$('recipient').oninput()
 for(let i=0;i<300&&$('action').disabled&&$('note').textContent.startsWith('Checking');i++)await new Promise(r=>setTimeout(r,100))
 assert(!$('action').disabled,$('note').textContent)
 const route=$('route').textContent
 assert.equal(route,['bsc','robinhood'].includes(chain)?'Blink':'Fast MCTP')
 assert(!$('review'))
 assert.equal($('action').textContent,'Swap SUI for '+symbol)
 assert($('addresses').textContent.toLowerCase().includes(dest))
 await $('action').onclick()
 assert(prepared,$('note').textContent)
 assert.equal(prepared.account.address,address)
 assert.equal(prepared.chain,'sui:mainnet')
 assert.equal(prepared.transaction.getData().sender,address)
 assert(!$('controls').getRootNode().querySelector('.receipt'))
assert.equal($('note').textContent,'Cancelled in wallet.')
 $('flip').click()
 assert.equal(from('chain').value,chain)
 assert.equal(from('token').value,symbol)
 assert.equal($('recipient').value,'')
 assert.equal(w.document.querySelector('#tree-swap').hidden,false)
 console.log('PASS',chain,symbol,route,'10 bps simulated')
 }catch(e){console.log('FAIL',chain,symbol,e.stack.slice(0,370));process.exitCode=1}
 finally{w.close()}
}
;(async()=>{
 const pairs=Object.entries(chains).flatMap(([c,v])=>c==='solana'?[]:Object.keys(v.tokens).map(t=>[c,t]))
 assert.equal(pairs.length,18)
 for(let i=0;i<pairs.length;i+=3)await Promise.all(pairs.slice(i,i+3).map(p=>run(...p)))
})()
