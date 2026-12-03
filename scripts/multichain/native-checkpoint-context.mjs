// Read-only sequence bootstrap. No mapping insertion, ownership grant or checkpoint save.
export function createNativeCheckpointContext({pool,verifyRuntime}){
 if(typeof pool?.connect!=='function'||typeof verifyRuntime!=='function')throw Error('checkpoint-context-adapters-required');
 return async({sessionHash})=>{
  if(!/^[a-f0-9]{64}$/.test(sessionHash||''))throw Error('native-session-required');
  const db=await pool.connect();
  try{
   await db.query('begin read only');await db.query("set local statement_timeout='15s'");
   const runtime=await verifyRuntime(db);
   if(runtime?.verified!==true||runtime.origin!=='https://tree-token.xyz'||runtime.network!=='sui:mainnet'||!/^[a-f0-9]{64}$/.test(runtime.databaseIdentity||''))throw Error('unverified-native-runtime');
   const row=(await db.query(`select wallet,run_id,continuation_number,expires_at from public.tree_game_sessions
    where session_token_hash=$1 and created_at<expires_at and expires_at>clock_timestamp()
    and cleared=false and continue_pending=false`,[sessionHash])).rows[0];
   if(!row||!/^0x[a-f0-9]{64}$/.test(row.wallet)||!/^grove-[a-f0-9]{32}$/.test(row.run_id)||!Number.isSafeInteger(row.continuation_number)||row.continuation_number<0||row.continuation_number>=2147483647)throw Error('native-session-required');
   await db.query('commit');
   return {suiWallet:row.wallet,nativeRunId:row.run_id,sequence:row.continuation_number+1,expiresAt:row.expires_at.getTime(),network:'sui:mainnet'};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
