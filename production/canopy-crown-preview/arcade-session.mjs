// Read-only reuse of the established Arcade login; never edits its storage.
export const ARCADE_SESSION_KEY='tree-arcade:daily-growth:session:v1';
export function createArcadeSessionClient({bridge,storage,legacyStorage,fetchImpl=fetch,now=Date.now,endpoint='/api/canopy-crown'}){
 let generation=0;
 const wallet=()=>{const w=bridge.getWalletState();return w?.connected&&typeof w.address==='string'?w.address.toLowerCase():null;};
 function session(){
  const address=wallet();if(!address)return null;
  for(const source of [storage,legacyStorage])try{
   const raw=source?.getItem(ARCADE_SESSION_KEY);if(!raw||raw.length>12000)continue;
   const s=JSON.parse(raw);
   if(s.version===1&&/^[a-f0-9]{64}$/.test(s.token||'')&&s.wallet?.toLowerCase()===address&&Number.isFinite(Date.parse(s.expiresAt))&&Date.parse(s.expiresAt)>now())return {...s,wallet:address};
  }catch{}
  return null;
 }
 return {invalidate(){generation++;},session,
  async request(action,body){
   const expectedWallet=wallet(),s=session(),before=generation;
   // A completed attempt retains its own limited submission capability after login expiry.
   if(!s&&action!=='status'&&action!=='evidence')throw Error('Sign in on the Tree Arcade page with this wallet, then return here.');
   const response=await fetchImpl(endpoint+'?action='+encodeURIComponent(action),{method:body?'POST':'GET',headers:{...(s?{Authorization:'Bearer '+s.token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const data=await response.json();
   if(before!==generation||wallet()!==expectedWallet)return null;
   if(!response.ok)throw Error(response.status===401?'Your Arcade sign-in expired. Sign in again on the Arcade page.':data.message||data.error||'Request failed');
   return data;
  }
 };
}
