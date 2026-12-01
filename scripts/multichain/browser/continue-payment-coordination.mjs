// Cooperating browser adapters only; not a server reservation or payment authority.
export function continuePaymentLock(wallet){return 'tree-continue-payment:'+wallet;}
export function hasOtherPendingPayment({wallet,source,storage,legacyStorage}){
 if(!storage?.getItem||!legacyStorage?.getItem)throw Error('pending-payment-storage-required');
 const legacy='treeforce89-pending-continue:'+wallet;
 // Presence, including malformed data, blocks admission. Never discard uncertainty.
 return legacyStorage.getItem(legacy)!==null||storage.getItem(legacy)!==null||
  storage.getItem((source==='bnb-usdt'?'tree-shared-native-checkout.v1:':'tree-bnb-continue.v2:')+wallet)!==null;
}
