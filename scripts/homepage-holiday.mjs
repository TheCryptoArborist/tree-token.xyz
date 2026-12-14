// Presentation only: never replace content, handle clicks, or touch wallet/market state.
const cutoff=Date.parse('2027-01-01T06:00:00Z'); // Jan 1, 2027, midnight America/Chicago.
const selector='main .simple-hero,main .home-nftree-banner,main .home-earn-panel,main .simple-utility,main .simple-causes,main #home-profile-studio';
if(/^\/(?:index\.html)?$/.test(location.pathname)&&Date.now()<cutoff){
 const panels=new Set();let timer;
 const holly='<svg viewBox="0 0 100 32" focusable="false"><path d="M48 17C27 0 13 8 4 4L12 15 3 21 21 23 25 30 47 20M52 17C73 0 87 8 96 4L88 15 97 21 79 23 75 30 53 20" fill="#137448" stroke="#53ee9a" stroke-width="1.5"/><path d="M10 13 46 19M90 13 54 19" fill="none" stroke="#8ce8ad"/><g fill="#ff405a" stroke="#ff9ba9"><circle cx="46" cy="17" r="5"/><circle cx="54" cy="17" r="5"/><circle cx="50" cy="24" r="5"/></g></svg>';
 function decorate(){
  if(Date.now()>=cutoff){finish();return;}
  for(const panel of document.querySelectorAll(selector)){
   if(panels.has(panel))continue;panels.add(panel);panel.classList.add('home-holiday-panel');
   const frame=document.createElement('div');frame.className='home-holiday-frame';frame.setAttribute('aria-hidden','true');
   for(const edge of ['top','right','bottom','left']){
    const rail=document.createElement('span');rail.className='home-holiday-rail home-holiday-'+edge;
    for(let i=0;i<(['top','bottom'].includes(edge)?24:5);i++){
     const bulb=document.createElement('i');bulb.className='home-holiday-bulb '+(i%2?'home-bulb-green':'home-bulb-red');rail.append(bulb);
    }
    frame.append(rail);
   }
   const ornament=document.createElement('span');ornament.className='home-holiday-holly';ornament.innerHTML=holly;frame.append(ornament);panel.append(frame);
  }
 }
 function finish(){
  clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',schedule);window.removeEventListener('pageshow',schedule);
  for(const panel of panels){panel.querySelector(':scope > .home-holiday-frame')?.remove();panel.classList.remove('home-holiday-panel');}panels.clear();
 }
 function schedule(){clearTimeout(timer);const remaining=cutoff-Date.now();if(remaining<=0){finish();return;}decorate();timer=setTimeout(schedule,Math.min(remaining,3600000));}
 const observer=new MutationObserver(decorate);observer.observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('visibilitychange',schedule);window.addEventListener('pageshow',schedule);schedule();
}
