import {REWARDS} from '/scripts/canopy-crown/domain.mjs';
// Static artwork catalog only. This adapter is never imported by the real Studio.
export function createStudioAccess({onChange=()=>{}}={}){
 let tier='contender';
 const state=()=>({wallet:null,signedIn:false,expiresAt:0,monthly:new Set(),nfts:[],message:'Artwork demo — no wallet connected.',crownMessage:'Artwork preview only. These are not earned rewards.',crown:Object.entries(REWARDS).filter(([key])=>key.startsWith(tier)&&key!=='contenderBadge').map(([key,r])=>({id:'demo:'+key,kind:key.endsWith('Frame')?'frame':'badge',asset:key==='contenderFrame'?'/canopy-artwork-demo/contender-title.png':key==='championFrame'?'/canopy-artwork-demo/champion-belt-rim.png':r.asset,label:r.label}))});
 const refresh=async()=>onChange(state());
 return{get state(){return state();},allowed:c=>c?.crownId?state().crown.some(r=>r.id===c.crownId&&r.asset===c.url):!c?.monthKey&&!c?.nftId&&!c?.dashPoints,refresh,async setTier(next){if(!['contender','champion'].includes(next))throw Error('Unknown demo tier');tier=next;await refresh();},wallets:async()=>[],connect:async()=>{throw Error('Demo has no wallet connection');},signIn:async()=>{throw Error('Demo has no sign-in');},destroy(){}};
}
