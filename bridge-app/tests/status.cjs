const {JSDOM}=require('jsdom')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const source=fs.readFileSync('src/receipt.js','utf8').replace('export function','function')
const hash='0x'+'a'.repeat(64)
const other='0x'+'b'.repeat(64)
const key='tree.bridge.pending.in'
const dom=new JSDOM('<fieldset id="controls"><input id="amount"><button id="flip"></button></fieldset><div id="history"></div>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://tree.test'})
const w=dom.window
const $=id=>w.document.getElementById(id)
let tasks=new Map(),seq=0,answer
w.setTimeout=(fn,delay)=>{tasks.set(++seq,{fn,delay});return seq}
w.clearTimeout=id=>tasks.delete(id)
w.fetch=async(url,opts)=>{
 assert.equal(opts.cache,'no-store')
 assert(url.endsWith(hash)||url.endsWith(other))
 return {ok:!!answer,json:async()=>answer,status:404}
}
const start=()=>w.eval(source+'; submissionNotice')( $ )
const show=start()
const card=()=>w.document.querySelector('.receipt')
async function tick(data){
 answer=data
 const [id,t]=tasks.entries().next().value
 tasks.delete(id)
 await t.fn()
}
;(async()=>{
 show(hash,'5 USDC on Solana → SUI')
 assert.match(card().textContent,/Swap submitted/)
 await tick(null)
 await tick({clientStatus:'COMPLETED',sourceTxHash:other})
 await tick(null)
 assert.match(card().textContent,/unconfirmed/)
 await tick({clientStatus:'INPROGRESS',sourceTxHash:hash})
 assert.match(card().textContent,/Swap in progress/)
 assert.equal([...tasks.values()][0].delay,2000)
 show(other,'Second swap')
 await tick({clientStatus:'COMPLETED',sourceTxHash:hash,toAmount:'9.123456789',toTokenSymbol:'SUI'})
 assert.match($('history').textContent,/Received 9.123456789 SUI/)
 assert.match(card().textContent,/Second swap/)
 assert(!card().textContent.includes('completed'))
 await tick({clientStatus:'REFUNDED',sourceTxHash:other,refundAmount:'4.98',refundTokenSymbol:'USDC'})
 assert.match(card().textContent,/Refunded 4.98 USDC/)
 assert.equal(tasks.size,0)
 assert.equal(w.sessionStorage.getItem(key),null)
 w.sessionStorage.setItem(key,JSON.stringify([[hash,Date.now()]]))
 card().remove()
 start()
 assert.match(card().textContent,/Checking status/)
 await tick({clientStatus:'COMPLETED',sourceTxHash:hash,toAmount:'1.2345',toTokenSymbol:'USDC'})
 assert.match(card().textContent,/Swap completed/)
 assert.match(card().textContent,/Received 1.2345 USDC/)
 assert.equal(tasks.size,0)
 assert.equal(w.sessionStorage.getItem(key),null)
 console.log('PASS indexing delay, wrong hash, retry, progress, concurrent swaps, refund, reload, final amount and polling stop')
})().finally(()=>w.close())
