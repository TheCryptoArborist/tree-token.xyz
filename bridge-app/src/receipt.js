// Keep the latest submission prominent until dismissed or a new swap starts.
// The tracker stays in this tab's history even after the banner closes.
export function submissionNotice($){
  const region=document.createElement('div')
  region.setAttribute('role','status')
  region.setAttribute('aria-atomic','true')
  $('controls').before(region)
  const dismiss=()=>region.replaceChildren()
  $('controls').addEventListener('input',dismiss)
  $('flip').addEventListener('click',dismiss)
  return (hash,description)=>{
    const url='https://explorer.mayan.finance/tx/'+encodeURIComponent(hash)
    const card=document.createElement('section')
    card.className='receipt'
    card.innerHTML=`
      <button type="button" aria-label="Dismiss submission message">×</button>
      <h2><svg width="28" height="28" aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.3"><circle cx="14" cy="14" r="12"/><path d="m8 14 4 4 8-8"/></svg>Swap submitted</h2>
      <strong></strong>
      <p>Delivery is pending. Follow your swap below.</p>
      <a target="_blank" rel="noopener noreferrer">Track on Mayan Explorer <span aria-hidden="true">↗</span></a>`
    card.querySelector('strong').textContent=description
    const link=card.querySelector('a')
    link.href=url
    const saved=link.cloneNode(false)
    saved.textContent=description+' · Mayan Explorer ↗'
    $('history').prepend(saved)
    card.querySelector('button').onclick=()=>{
      dismiss()
      $('amount').focus()
    }
    region.replaceChildren(card)
    card.scrollIntoView?.({block:'center',behavior:'instant'})
  }
}
