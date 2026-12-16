const assert=require('node:assert/strict')
const fs=require('fs')
const {JSDOM}=require('jsdom')
const w=new JSDOM(fs.readFileSync('dist/bridge/index.html','utf8'),{url:'https://tree.test/bridge/',runScripts:'outside-only'}).window
Object.assign(w,{fetch,Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,structuredClone})
w.HTMLDialogElement.prototype.close=function(){this.open=false}
try{
 w.eval(fs.readFileSync('dist/bridge/bridge.js','utf8'))
 const doc=w.document,header=doc.querySelector('tree-navigation').shadowRoot
 const menu=header.querySelector('button'),nav=header.querySelector('nav')
 assert.equal(header.querySelector('.brand').href,'https://tree-token.xyz/')
 assert.equal(header.querySelector('.buy').href,'https://tree-token.xyz/dapp/#swap')
 assert.equal(header.querySelectorAll('.social a').length,4)
 menu.click()
 assert(nav.classList.contains('open'))
 header.querySelector('.people summary').click()
 assert(header.querySelector('.people').open)
 menu.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true}))
 assert(!header.querySelector('.people').open)
 menu.click()
 assert(!nav.classList.contains('open'))
 function check(out){
  const banner=doc.querySelector('.livingBanner')
  assert.equal(banner.querySelector('figcaption').textContent,'Many Chains. One Ecosystem. Grow with TREE.')
  const scene=banner.querySelector('.livingScene')
  assert.equal(scene.querySelectorAll('svg path').length,2)
  if(out)assert.equal(scene.dataset.direction,'out')
  for(const file of ['living-mobile.webp','living-bridge.webp']){
    assert(scene.innerHTML.includes(file))
    assert(fs.statSync('dist/bridge/'+file).size>1000)
  }
  const chips=[...doc.querySelectorAll('#bridgeTokens li')]
  const symbols=Object.entries(require('../src/chains.json')).filter(([id])=>!out||id!=='solana').flatMap(([,c])=>Object.keys(c.tokens))
  assert.deepEqual(new Set(chips.map(e=>e.textContent)),new Set(symbols))
  for(const chip of chips)assert(chip.querySelector('img').src.startsWith('data:image/png;base64,'))
  assert.equal(doc.querySelector('#treeNext').hidden,out)
  assert.equal(doc.querySelector('#treeNext b').textContent,'Ready to swap SUI for TREE?')
  assert.equal(doc.querySelector('#treeNext').href,'https://tree-token.xyz/dapp/#swap')
 }
 check(false)
 doc.querySelector('#tree-swap').shadowRoot.getElementById('flip').click()
 check(true)
 doc.querySelector('#reverse').shadowRoot.getElementById('flip').click()
 check(false)
 console.log('PASS homepage navigation, menu and Escape, both token lists and optional TREE link')
}finally{w.close()}
