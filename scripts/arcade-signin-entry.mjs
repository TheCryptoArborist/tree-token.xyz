// Navigation only: reuse existing wallet controls. Never signs, checks in, or reads/writes session storage.
const byId=id=>document.getElementById(id);
const entry=byId('arcade-signin-entry');
if(entry){
 const fromCanopy=new URL(location.href).searchParams.get('canopy')==='signin';
 const returnLink=byId('arcade-canopy-return');returnLink.hidden=!fromCanopy;
 function showSignIn(){
  byId('growth-today-tab')?.click();
  requestAnimationFrame(()=>{
   const strip=document.querySelector('#arcade-daily-growth .growth-strip');
   strip?.scrollIntoView({block:'center',behavior:'auto'});
   const control=['growth-sign-in','growth-connect','growth-sign-out'].map(byId).find(n=>n&&!n.hidden&&!n.disabled&&n.getClientRects().length);
   control?.focus({preventScroll:true});
  });
 }
 byId('arcade-signin-open').addEventListener('click',showSignIn);
 if(fromCanopy){
  const back=returnLink.cloneNode(true);back.removeAttribute('id');back.hidden=false;
  document.querySelector('.growth-strip-actions')?.append(back);
  if(document.readyState==='complete')showSignIn();else window.addEventListener('load',showSignIn,{once:true});
 }
}
