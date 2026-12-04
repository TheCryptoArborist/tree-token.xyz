// Undeployed evidence adapter. Does not fence writers or attest provider truth.
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function createNativeCutoverEvidence({readObservation,runtimeDigest,databaseIdentity,inventoryDigest,fenceGeneration,clock=Date.now,timeoutMs=4500}){
 if(typeof readObservation!=='function'||typeof clock!=='function'||![runtimeDigest,databaseIdentity,inventoryDigest].every(hash)||!Number.isSafeInteger(fenceGeneration)||fenceGeneration<1||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000)throw Error('cutover-evidence-config-required');
 return async()=>{
  const started=clock();if(!Number.isSafeInteger(started)||started<0)throw Error('cutover-clock-invalid');
  const abort=new AbortController();let timer;
  try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('cutover-observation-timeout'));},timeoutMs);});
   const raw=await Promise.race([Promise.resolve().then(()=>readObservation({signal:abort.signal,runtimeDigest,databaseIdentity,inventoryDigest,fenceGeneration})),timeout]);
   // Detach from provider-owned mutable data; do not retain a shared proof object.
   const o=structuredClone(raw),now=clock();
   if(!Number.isSafeInteger(now)||now<started||now-started>timeoutMs)throw Error('cutover-observation-stale');
   if(o?.runtimeDigest!==runtimeDigest||o?.databaseIdentity!==databaseIdentity||o?.inventoryDigest!==inventoryDigest||o?.fenceGeneration!==fenceGeneration)throw Error('cutover-binding-mismatch');
   if(o?.consistentSnapshot!==true||o?.allEntryPointsFenced!==true||o?.paymentsPaused!==true||o?.fenceState!=='closed'||o?.activeWriters!==0||o?.unknownWriters!==0||o?.unresolvedPayments!==0||o?.reconciliationGeneration!==fenceGeneration)throw Error('cutover-not-drained');
   if(!Number.isSafeInteger(o.observedAt)||o.observedAt<0||o.observedAt>started||now-o.observedAt>=5000||!Number.isSafeInteger(o.validUntil)||o.validUntil<=now||o.validUntil-o.observedAt>60000)throw Error('cutover-evidence-expired');
   // Never restamp provider time or extend validity. Downstream checks age again.
   return Object.freeze({legacyWritersDrained:true,paymentsPaused:true,runtimeDigest,databaseIdentity,checkedAt:o.observedAt,expiresAt:Math.min(o.validUntil,o.observedAt+5000)});
  }finally{clearTimeout(timer);abort.abort();}
 };
}
