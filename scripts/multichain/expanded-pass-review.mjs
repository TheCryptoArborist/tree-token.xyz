// Source-only authenticated eligibility boundary. No game session/ticket writer.
import {createHash} from 'node:crypto';
import {BNB_ORIGIN,BNB_IDENTITY_SCOPE} from './bnb-game-access-core.mjs';
const zero='0x'+'0'.repeat(64);
const check=(v)=>{if(!v)throw Error('expanded-review-denied');};
const hex=(v,n)=>typeof v==='string'&&new RegExp(`^0x[0-9a-f]{${n}}$`).test(v)&&!/^0x0+$/.test(v);
const uint=(v)=>typeof v==='string'&&/^[1-9][0-9]*$/.test(v)&&BigInt(v)<=0xffffffffffffffffn;
// Readers are trusted server dependencies: they must bind actual code/security,
// token provenance and same-block/same-checkpoint reads. Caller JSON is NOT proof.
export function createExpandedPassReview({binding,readSession,readBnb,readSui,clock=Date.now,timeoutMs=4500}){
 check(binding&&[readSession,readBnb,readSui,clock].every(f=>typeof f==='function'));
 check(Number.isInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=5000);
 const pin=Object.freeze({...binding});
 for(const k of ['pass','adapter'])check(hex(pin[k],40));
 for(const k of ['registry','collectionHash','original','route','mediaHash','imageHash'])check(hex(pin[k],64));
 check(uint(pin.generation)&&typeof pin.tokenId==='string'&&/^(0|[1-9][0-9]*)$/.test(pin.tokenId)&&BigInt(pin.tokenId)<2n**256n);
 const fields=['pass','adapter','registry','collectionHash','original','route','mediaHash','imageHash','generation','tokenId'];
 const domain=s=>{check(s);for(const k of fields)check(s[k]===pin[k]);};
 const fresh=(at,now)=>check(Number.isSafeInteger(at)&&at<=now&&now-at<=5000);
 async function session(raw,signal){
  check(typeof raw==='string'&&/^bnbtest_[a-f0-9]{64}$/.test(raw));
  const s=await readSession(createHash('sha256').update(raw).digest('hex'),{signal});const now=clock();
  check(s?.authenticated===true&&s.revoked===false&&s.origin===BNB_ORIGIN&&s.scope===BNB_IDENTITY_SCOPE&&s.chainId===56&&hex(s.wallet,40));
  const expiry=Date.parse(s.expiresAt);check(expiry>now&&expiry<=now+3600000);return s.wallet;
 }
 return Object.freeze({async review({sessionToken,origin}){
  const abort=new AbortController();let timer;const begin=clock();
  try{
   check(origin===BNB_ORIGIN&&Number.isSafeInteger(begin));
   return await Promise.race([(async()=>{
    const wallet=await session(sessionToken,abort.signal);
    const args=Object.freeze({...pin,wallet,signal:abort.signal});
    const first=await readBnb(args);const sui=await readSui(args);const last=await readBnb(args);
    const now=clock();check(now>=begin&&now-begin<=timeoutMs&&!abort.signal.aborted);
    for(const b of [first,last]){
     domain(b);fresh(b.observedAt,now);fresh(b.blockTime,now);
     check(b.observedAt>=begin&&b.chainId===56&&uint(b.blockNumber)&&hex(b.blockHash,64));
     check(b.phase===3&&b.paused===false&&b.owner===wallet&&b.request===zero&&b.recipient===zero);
    }
    check(BigInt(last.blockNumber)>=BigInt(first.blockNumber));
    if(last.blockNumber===first.blockNumber)check(last.blockHash===first.blockHash);
    domain(sui);fresh(sui.observedAt,now);fresh(sui.checkpointTime,now);
    check(sui.observedAt>=begin&&sui.chain==='sui:mainnet'&&uint(sui.checkpoint));
    check(sui.destinationEid===30102&&sui.peer==='0x'+pin.adapter.slice(2).padStart(64,'0')&&sui.phase===1&&sui.paused===false&&sui.nftHeld===true&&sui.announced===true&&sui.ackSent===false&&sui.request===zero&&sui.recipient===zero);
    check(await session(sessionToken,abort.signal)===wallet);
    const end=clock();check(end>=now&&end-begin<=timeoutMs&&!abort.signal.aborted);
    for(const at of [first.observedAt,first.blockTime,last.observedAt,last.blockTime,sui.observedAt,sui.checkpointTime])fresh(at,end);
    return Object.freeze({reviewOnly:true,gameplayAuthorized:false,backingEligible:true,wallet,binding:pin,checkedAt:new Date(begin).toISOString(),scope:'expanded-pass-review:v1'});
   })(),new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('timeout'));},timeoutMs);})]);
  }catch{return Object.freeze({reviewOnly:true,gameplayAuthorized:false,backingEligible:false,reason:'expanded-review-denied'});}
  finally{clearTimeout(timer);abort.abort();}
 }});
}
