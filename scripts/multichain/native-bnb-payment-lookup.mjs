import {PAYMENT_TERMS_V2} from './shared-continue-delivery.mjs';
// Read-only recovery of an already imported BNB payment. Never imports or restores.
export function createNativeBnbPaymentLookup(options){return createLookup(options,false);}
export function createNativeBnbPaymentDiscovery(options){return createLookup(options,true);}
// Pending discovery is backend-only; the caller cannot select a different wallet/run.
function createLookup({pool,verifyRuntime},discoverPending){
 if(typeof pool?.connect!=='function'||typeof verifyRuntime!=='function')throw Error('lookup-adapters-required');
 return async({sessionHash,checkoutId,txHash})=>{
  if(!/^[a-f0-9]{64}$/.test(sessionHash||'')||(!discoverPending&&(!/^[a-f0-9]{64}$/.test(checkoutId||'')||!/^0x[a-f0-9]{64}$/.test(txHash||'')))||(discoverPending&&(checkoutId!==undefined||txHash!==undefined)))throw Error('lookup-reference-required');
  const db=await pool.connect();try{
   await db.query('begin read only');await db.query("set local statement_timeout='5s'");
   const runtime=await verifyRuntime(db);
   if(runtime?.verified!==true||runtime.origin!=='https://tree-token.xyz'||runtime.network!=='sui:mainnet'||!/^[a-f0-9]{64}$/.test(runtime.databaseIdentity||''))throw Error('lookup-runtime-required');
   const terms=PAYMENT_TERMS_V2['bnb-usdt'];
    const {rows}=await db.query(`select p.id as "paymentId",p.run_id as "runId",p.sequence,m.native_run_id as "nativeRunId",'bnb-usdt' as source,b.id as "checkoutId",r.tx_hash as "txHash",r.payment_key as "receiptId",b.payer
     from private.arcade_continue_payments_v2 p
     join private.arcade_native_sui_runs m on m.id=p.run_id and m.account_id=p.account_id and m.database_identity=$3
     join private.arcade_native_sui_accounts a on a.id=m.account_id and a.database_identity=m.database_identity and a.wallet=p.sui_wallet
     join public.tree_game_sessions auth on auth.session_token_hash=$1 and auth.wallet=p.sui_wallet and auth.expires_at>clock_timestamp()
     join private.arcade_bnb_continue_checkouts b on b.id=p.source_id and b.account_id=p.account_id and b.run_id=p.run_id and b.sequence=p.sequence and b.status in ('paid-review','consumed')
     join private.arcade_bnb_continue_receipts r on r.checkout_id=b.id and r.payment_key=p.receipt_id and r.paid_at>=b.issued_at and r.paid_at<b.expires_at
     join private.arcade_bnb_continue_delivery_pending d on d.checkout_id=b.id and d.state='pending-review'
     where ($2::text is null or b.id=$2) and ($7::text is null or r.tx_hash=$7) and p.source='bnb-usdt' and b.terms->>'suiWallet'=p.sui_wallet
     and b.payment_terms->>'policyVersion'='bnb-usdt-continue-v1'
     and b.payment_terms->>'token'=$4 and b.payment_terms->>'amount'=$5 and b.payment_terms->>'treasury'=$6
     and p.payment->>'network'='eip155:56' and p.payment->>'token'=$4 and p.payment->>'amount'=$5 and p.payment->>'recipient'=$6 and p.payment->>'payer'=b.payer
     and (not $8::boolean or exists(
      select 1 from private.arcade_continue_reservations_v2 pending
      where pending.account_id=p.account_id and pending.run_id=p.run_id
       and pending.sequence=p.sequence and pending.source=p.source
       and not exists(select 1 from private.arcade_continue_resolutions_v2 resolved
        where resolved.account_id=pending.account_id and resolved.request_id=pending.request_id)))
     limit 2`,[sessionHash,checkoutId,runtime.databaseIdentity,terms.token,terms.amount,terms.recipient,txHash,discoverPending]);
   await db.query('commit');
   return rows.length===1?{...rows[0],status:'located',restoreAuthorized:false,requiresPayment:false}:{status:'review-required',restoreAuthorized:false,requiresPayment:false};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
