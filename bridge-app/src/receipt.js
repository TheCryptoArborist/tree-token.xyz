import {logo} from './tokens.js'
const explorer='https://explorer.mayan.finance/tx/'
const api='https://explorer-api.mayan.finance/v3/swap/trx/'
const lifetime=24*60*60*1000

function amount(value,symbol){
  return /^\d{1,30}(\.\d{1,30})?$/.test(String(value)) && /^[A-Za-z0-9._-]{1,18}$/.test(symbol||'')
    ? value+' '+symbol : ''
}

// Mayan documents clientStatus as the cross-chain settlement signal.
// Source confirmation, an estimate, or a missing record cannot confirm delivery.
function watch(hash,started,render,finish){
  let timer,checking=false,errors=0,done=false
  const age=()=>Date.now()-started
  const wake=()=>{
    clearTimeout(timer)
    if(!document.hidden&&!checking&&!done)timer=setTimeout(check,0)
  }
  function stop(){
    done=true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange',wake)
    window.removeEventListener('online',wake)
    finish()
  }
  async function check(){
    if(done||document.hidden||checking)return
    if(age()>=lifetime){
      render('Status unavailable','Automatic tracking ended. Check Mayan before retrying.','warning')
      return stop()
    }
    checking=true
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),10000)
    let delay=age()<120000?2000:age()<900000?10000:60000
    try{
      const response=await fetch(api+encodeURIComponent(hash),{
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
      })
      if(!response.ok){
        if(response.status===429)delay=Math.max(delay,30000,Math.min(300000,Number(response.headers.get('retry-after'))*1000||0))
        throw Error('Status not available')
      }
      const swap=await response.json()
      const matches=swap?.sourceTxHash===hash || (/^0x[\da-f]{64}$/i.test(hash)&&swap?.sourceTxHash?.toLowerCase()===hash.toLowerCase())
      if(!matches)throw Error('Unmatched source')
      if(swap.clientStatus==='COMPLETED'){
        const received=amount(swap.toAmount,swap.toTokenSymbol)
        render('Swap completed',received?'Received '+received+'.':'Mayan confirmed delivery.','complete',swap)
        return stop()
      }
      if(swap.clientStatus==='REFUNDED'){
        const refund=amount(swap.refundAmount,swap.refundTokenSymbol)
        render('Swap refunded',refund?'Refunded '+refund+'.':'Mayan confirmed a refund.','warning',swap)
        return stop()
      }
      if(swap.clientStatus!=='INPROGRESS')throw Error('Unrecognized status')
      errors=0
      render('Swap in progress','Waiting for delivery. This updates automatically.','pending',swap)
    }catch{
      errors++
      if(errors>=3){
        delay=Math.max(delay,Math.min(60000,2000*2**Math.min(errors-2,5)))
        render('Checking status','Delivery is unconfirmed. Retrying automatically. Do not resubmit.','warning')
      }
    }finally{
      clearTimeout(timeout)
      checking=false
      if(!done&&!document.hidden)timer=setTimeout(check,delay)
    }
  }
  document.addEventListener('visibilitychange',wake)
  window.addEventListener('online',wake)
  timer=setTimeout(check,2000)
}

export function submissionNotice($){
  const region=document.createElement('div')
  region.setAttribute('role','status')
  region.setAttribute('aria-atomic','true')
  $('controls').before(region)
  const banner=document.querySelector('.livingBanner .livingScene')
  const host=region.getRootNode().host
  function light(state){
    if(!banner||host?.hidden)return
    banner.dataset.direction=reverse?'out':'in'
    banner.dataset.state=state
  }
  const dismiss=()=>{
    region.replaceChildren()
    light('idle')
  }
  $('controls').addEventListener('input',dismiss)
  $('flip').addEventListener('click',dismiss)
  // Keep only pending public IDs and timestamps in this tab, separately per direction.
  const reverse=!!$('toChain')
  const key='tree.bridge.pending.'+(reverse?'out':'in')
  const valid=reverse?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/:/^(0x[\da-fA-F]{64}|[1-9A-HJ-NP-Za-km-z]{64,88})$/
  const pending=new Map()
  function save(){
    try{
      if(pending.size)sessionStorage.setItem(key,JSON.stringify([...pending].slice(-10)))
      else sessionStorage.removeItem(key)
    }catch{}
  }
  function show(hash,description,pair,started=Date.now(),restored=false){
    if(pending.has(hash))return
    pending.set(hash,started)
    if(!restored)save()
    const card=document.createElement('section')
    card.className='receipt'
    card.innerHTML=`
      <button class="dismiss" type="button" aria-label="Dismiss swap status">×</button>
      <h2><span aria-hidden="true"></span><span></span></h2>
      <div class="journey" hidden>
        <div class="origin"></div>
        <svg width="32" height="18" viewBox="0 0 32 18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 9h29m-8-8 8 8-8 8"/></svg>
        <div class="destination"></div>
      </div>
      <strong></strong>
      <p></p>
      <a class="explorer" target="_blank" rel="noopener noreferrer">Track on Mayan Explorer ↗</a>
      <a class="getTree" hidden href="https://tree-token.xyz/dapp/#swap" target="_blank" rel="noopener noreferrer">
        <b>Ready to swap SUI for TREE?</b><small>Keep some SUI for gas.</small><span>Get TREE ↗</span>
      </a>
      <button class="done" type="button" hidden>Done</button>`
    const scene=banner?.cloneNode(true)
    if(scene){
      scene.setAttribute('aria-hidden','true')
      scene.dataset.direction=reverse?'out':'in'
      card.querySelector('h2').after(scene)
    }
    const journey=card.querySelector('.journey')
    const summary=card.querySelector('strong')
    summary.textContent=description
    function route(from,to,source,target){
      const left=logo(from),right=logo(to)
      if(!left||!right)return
      for(const [selector,icon,symbol,name] of [['.origin',left,from,source],['.destination',right,to,target]]){
        const network=document.createElement('small')
        network.textContent=name
        card.querySelector(selector).replaceChildren(icon,symbol,network)
      }
      journey.hidden=false
    }
    if(pair)route(pair.from,pair.to,pair.source,pair.target)
    const link=card.querySelector('a')
    link.href=explorer+encodeURIComponent(hash)
    const saved=link.cloneNode(false)
    $('history').prepend(saved)
    card.querySelector('button').onclick=()=>{
      dismiss()
      $('amount').focus()
    }
    card.querySelector('.done').onclick=()=>{
      dismiss()
      $('controls').focus({preventScroll:true})
    }
    function render(title,message,state,swap){
      if(!pair&&swap){
        route(swap.fromTokenSymbol,swap.toTokenSymbol,'From','To')
      }
      if(card.querySelector('p').textContent===message)return
      const terminal=state==='complete'||title==='Swap refunded'
      card.dataset.state=state
      if(scene)scene.dataset.state=state
      if(region.firstChild===card)light(state)
      card.querySelector('.done').hidden=!terminal
      card.querySelector('.getTree').hidden=!(state==='complete'&&!reverse&&swap?.toTokenSymbol==='SUI')
      link.textContent=terminal?'View on Mayan Explorer ↗':'Track on Mayan Explorer ↗'
      card.querySelector('h2 span').textContent=state==='complete'?'✓':state==='warning'?'!':'⇅'
      card.querySelector('h2 span:last-child').textContent=title
      card.querySelector('p').textContent=message
      saved.textContent=title+' · '+description+(state==='complete'||title==='Swap refunded'?' · '+message:'')+' · Mayan Explorer ↗'
    }
    render(restored?'Checking status':'Swap submitted','Waiting for Mayan. This updates automatically.','pending')
    region.replaceChildren(card)
    light(card.dataset.state)
    if(!restored)card.scrollIntoView?.({block:'center',behavior:'instant'})
    watch(hash,started,render,()=>{pending.delete(hash);save()})
  }
  try{
    const entries=JSON.parse(sessionStorage.getItem(key)||'[]')
    for(const [hash,time] of entries.slice(-10)){
      if(typeof hash==='string'&&valid.test(hash)&&Number.isFinite(time)&&time<=Date.now()&&Date.now()-time<lifetime)
        show(hash,'Swap '+hash.slice(0,7)+'…'+hash.slice(-5),null,time,true)
    }
    save()
  }catch{}
  return show
}
