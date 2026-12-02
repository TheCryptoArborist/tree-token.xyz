// Identity/mapping only. No ownership, checkpoint, offer, claim or payment decision.
export function createNativeRecoveryContext({pool,sessionAdapter}){
 if(!pool?.connect||typeof sessionAdapter?.bind!=='function')throw Error('recovery-context-adapters-required');
 return async({sessionHash})=>{
  if(!/^[a-f0-9]{64}$/.test(sessionHash||''))throw Error('recovery-session-required');
  const db=await pool.connect();try{
   await db.query('begin');await db.query("set local lock_timeout='5s'");await db.query("set local statement_timeout='15s'");
   const row=(await db.query('select run_id from public.tree_game_sessions where session_token_hash=$1',[sessionHash])).rows[0];
   if(!row)throw Error('recovery-session-required');
   // bind validates runtime and fresh native session under lock, persisting only
   // the idempotent account/run mapping. It does not check or grant entitlement.
   const mapping=await sessionAdapter.bind(db,{sessionHash,nativeRunId:row.run_id});
   const auth=(await db.query('select expires_at from public.tree_game_sessions where session_token_hash=$1',[sessionHash])).rows[0];
   await db.query('commit');return {...mapping,expiresAt:auth.expires_at.getTime(),network:'sui:mainnet',restoreAuthorized:false,requiresPayment:false};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
