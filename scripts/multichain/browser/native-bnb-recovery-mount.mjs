import {createNativeContinueTransport} from './native-continue-transport.mjs';
import {createBnbPaymentJournal} from './bnb-payment-journal.mjs';
import {mountBnbRecoveryControls} from './bnb-recovery-controls.mjs';
// The candidate host supplies its authenticated shared session. No auto-mount.
export function mountNativeBnbRecovery({root,getSession,storage,legacyStorage,locks,fetch,origin,clock,onRecovered}){
 const transport=createNativeContinueTransport({getSession,fetch,origin,clock});
 const journal=createBnbPaymentJournal({getSession,transport,storage,legacyStorage,locks});
 return mountBnbRecoveryControls({root,journal,onRecovered});
}
