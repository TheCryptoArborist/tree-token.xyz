// Offline reference model. No wallet, RPC, token transfers, deployment or real-money settlement.
export const NETWORKS = Object.freeze({
  sui: Object.freeze({ funding: 'USDC', vm: 'Move', randomness: 'Sui native', enabled: false }),
  bnb: Object.freeze({ funding: 'USDT', vm: 'EVM', randomness: 'Chainlink VRF', enabled: false }),
  base: Object.freeze({ funding: 'USDC', vm: 'EVM', randomness: 'Chainlink VRF', enabled: false }),
  robinhood: Object.freeze({ funding: 'USDG', vm: 'EVM', randomness: 'unverified', enabled: false }),
});
// Source-backed historical reference values, expressed in integer cents/basis points.
// NOT an approved production policy. Other historical allocation details are unresolved.
export const REFERENCE = Object.freeze({
  ticketCents: 2500,
  discountMin: 5,
  discountBps: 2000,
  bonusPer: 5,
  bonusCount: 2,
  initialPrizeCents: 337500,
  fundingTargetCents: 877500,
  buybackBps: Object.freeze([1000, 2000]),
  prizeBps: Object.freeze([6000, 1200, 1000, 800, 600, 400]),
});
function integer(n, label, min=0) {
  if (!Number.isSafeInteger(n) || n<min) throw new Error('Invalid '+label);
  return n;
}
export function quoteTickets(quantity, cfg=REFERENCE) {
  integer(quantity,'quantity',1);
  const cost = quantity * cfg.ticketCents;
  integer(cost,'cost');
  const discount = quantity >= cfg.discountMin ? cfg.discountBps : 0;
  return integer(Math.floor(cost*(10000-discount)/10000),'total');
}
export function earnableTickets(purchased, earned, cfg=REFERENCE) {
  integer(purchased,'purchased'); integer(earned,'earned');
  return Math.max(0,Math.floor(purchased/cfg.bonusPer)*cfg.bonusCount-earned);
}
export function fundingPhase(gross, cfg=REFERENCE) {
  integer(gross,'gross');
  if (gross >= cfg.fundingTargetCents) return 'FULL';
  return gross*2 >= cfg.fundingTargetCents ? 'COMMUNITY' : 'INITIAL';
}
// Split the *illustrative* contribution at the midpoint. Exact historical handling
// of a purchase crossing 50% is unknown and must be approved before activation.
export function estimateBuyback(grossBefore, incoming, cfg=REFERENCE) {
  integer(grossBefore,'grossBefore'); integer(incoming,'incoming');
  if(grossBefore+incoming>cfg.fundingTargetCents) throw new Error('Overshoot policy unresolved');
  const first=Math.min(incoming,Math.max(0,Math.ceil(cfg.fundingTargetCents/2)-grossBefore));
  const second=incoming-first;
  return {first,second,buybackCents:Math.floor(first*cfg.buybackBps[0]/10000)+Math.floor(second*cfg.buybackBps[1]/10000)};
}
export function prizeShares(poolCents,cfg=REFERENCE) {
  integer(poolCents,'pool');
  if(cfg.prizeBps.reduce((a,b)=>a+b,0)!==10000) throw new Error('Invalid shares');
  const shares = cfg.prizeBps.map(p=>Math.floor(poolCents*p/10000));
  shares[0]+=poolCents-shares.reduce((a,b)=>a+b,0);
  return shares;
}
export function previewRound(network,{gross=0,purchased=0,earned=0,tradeTickets=0,deadlineReached=false}={}) {
  if(!Object.hasOwn(NETWORKS,network)) throw new Error('Invalid network');
  [gross,purchased,earned,tradeTickets].forEach(n=>integer(n,'round input'));
  const phase=fundingPhase(gross);
  if(phase==='INITIAL'&&tradeTickets>0) throw new Error('Trade tickets unavailable before midpoint');
  if(earned>Math.floor(purchased/REFERENCE.bonusPer)*REFERENCE.bonusCount) throw new Error('Bonus limit exceeded');
  if((purchased===0)!==(gross===0)) throw new Error('Inconsistent gross and purchased count');
  if(gross>REFERENCE.fundingTargetCents) throw new Error('Overshoot policy unresolved');
  return Object.freeze({network,phase,grossCents:gross,ticketCount:purchased+earned+tradeTickets,
    settlementDue:deadlineReached||phase==='FULL',liveEntriesEnabled:false,
    // Prize liquidity is unknown; do not infer distributable funds from gross sales.
    prizeSettlementCents:null,reason:'Historical funding allocations and live approvals unresolved'});
}
