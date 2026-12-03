import {createNativeCheckpointContext} from './native-checkpoint-context.mjs';
import {createNativeCheckpointWriter,readNativeReviewedCheckpoint} from './native-checkpoint.mjs';
import {createNativeRecoveryContext} from './native-recovery-context.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {createContinuePaymentReservation,createReservedContinueAttempt} from './continue-payment-reservation.mjs';
import {createContinueReservationResolver} from './resolve-continue-reservation.mjs';
import {createNativeBnbPaymentLookup,createNativeBnbPaymentDiscovery} from './native-bnb-payment-lookup.mjs';
// Undeployed host assembly. The caller supplies verified native services, never
// browser configuration. No SDK client, secret lookup or route registration.
import {createNativeBnbCheckout} from './native-bnb-checkout.mjs';
import {createNativePaymentCompletion} from './native-payment-completion.mjs';
import {createNativeSuiSessionAdapter} from './native-sui-session.mjs';
import {createNativeSuiPaymentRecorder} from './native-sui-payment.mjs';
import {createNativePaidRunRecovery} from './native-paid-run-recovery.mjs';
import {createNativeSharedOffer} from './native-shared-offer.mjs';
import {createSharedContinueDelivery} from './shared-continue-delivery.mjs';
import {createRestoreAuthorization} from './continue-restore-authorization.mjs';
import {createNativeContinueComposition} from './native-continue-composition.mjs';
export function createNativeContinueHost({pool,legacyHandler,nativePaidService,verifyRuntime,checkOwnership,readTransaction,readBnbPayment,readReviewedCheckpoint,checkpointEnabled=false,readReleasePolicy,readMode,readCutover=async()=>null,runtimeDigest,databaseIdentity}){
 if(!/^[a-f0-9]{64}$/.test(runtimeDigest||'')||!/^[a-f0-9]{64}$/.test(databaseIdentity||'')||typeof nativePaidService?.offer!=='function'||typeof verifyRuntime!=='function')throw Error('verified-native-host-required');
 if(typeof checkpointEnabled!=='boolean')throw Error('explicit-checkpoint-policy-required');
 const checkpointReader=readReviewedCheckpoint??(checkpointEnabled?readNativeReviewedCheckpoint:undefined);
 const verified=async db=>{
  const proof=await verifyRuntime(db);
  if(proof?.databaseIdentity!==databaseIdentity||proof?.runtimeDigest!==runtimeDigest||proof?.verified!==true)throw Error('native-host-identity-mismatch');
  return proof;
 };
 const sessionAdapter=createNativeSuiSessionAdapter({verifyRuntime:verified,checkOwnership,readReviewedCheckpoint:checkpointReader});
 const reserve=createContinuePaymentReservation({pool,sessionAdapter});
 const resolve=createContinueReservationResolver({pool,sessionAdapter,verifyRuntime:verified});
 const complete=createNativePaymentCompletion({pool,verifyRuntime:verified});
 const reservedNative=createReservedContinueAttempt({reserve,openOffer:input=>nativePaidService.offer(input)});
 const delivery=createSharedContinueDelivery({pool,lockSessionAndFlight:sessionAdapter.lockSessionAndFlight,consumeRun:sessionAdapter.consumeRun});
 const authorization=createRestoreAuthorization({delivery,readReleasePolicy});
 return createNativeContinueComposition({legacyHandler,readMode,authorization,
  checkpointContext:checkpointEnabled?createNativeCheckpointContext({pool,verifyRuntime:verified}):undefined,
  saveCheckpoint:checkpointEnabled?createNativeCheckpointWriter({pool,sessionAdapter}):undefined,
  bnbCheckout:readBnbPayment?createNativeBnbCheckout({pool,verifyRuntime:verified,checkOwnership,readReviewedCheckpoint:checkpointReader,readPayment:readBnbPayment,reserve}):undefined,
  recordBnbPayment:({sessionHash,runId,checkoutId,txHash})=>delivery.importPayment({sessionHash,runId,source:'bnb-usdt',sourceId:checkoutId,txHash}),
  recoveryContext:createNativeRecoveryContext({pool,sessionAdapter}),
  discoverBnbPayment:createNativeBnbPaymentDiscovery({pool,verifyRuntime:verified}),
  lookupBnbPayment:createNativeBnbPaymentLookup({pool,verifyRuntime:verified}),
  completePayment:async input=>{
   const result=await complete(input);
   if(result.archiveAllowed===true)await resolve(input);
   return result;
  },
  recordPayment:createNativeSuiPaymentRecorder({pool,verifyRuntime:verified,readTransaction}),
  recoverPayment:createNativePaidRunRecovery({pool,verifyRuntime:verified,checkOwnership}),
  nativeOffer:createNativeSharedOffer({pool,sessionAdapter,nativeOffer:input=>reservedNative({sessionHash:createHash('sha256').update(input.sessionToken).digest('hex'),nativeRunId:input.runId,source:'sui-native-tree',requestId:randomUUID()},input)}),
  readCutover:async()=>{
   const proof=await readCutover();
   if(proof?.runtimeDigest!==runtimeDigest||proof?.databaseIdentity!==databaseIdentity)return null;
   return proof;
  },
 });
}
