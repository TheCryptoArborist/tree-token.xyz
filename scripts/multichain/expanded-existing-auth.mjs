// Trusted server adapter. No credential import, minting or authentication writes.
import {BNB_ORIGIN,BNB_IDENTITY_SCOPE} from './bnb-game-access-core.mjs';
function normalize(s){
 if(!s||s.origin!==BNB_ORIGIN||s.scope!==BNB_IDENTITY_SCOPE||s.chain_id!==56)return null;
 return {wallet:s.wallet,expires_at:s.expires_at,revoked:s.revoked_at!==null};
}
export function createExpandedExistingAuth(pool){
 return Object.freeze({
  async readSession(hash){
   if(!/^[0-9a-f]{64}$/.test(hash))return null;
   const s=normalize((await pool.query('select * from private.arcade_bnb_test_sessions where token_sha256=$1',[hash])).rows[0]);
   return s&&{authenticated:true,wallet:s.wallet,expiresAt:s.expires_at.toISOString(),revoked:s.revoked,origin:BNB_ORIGIN,scope:BNB_IDENTITY_SCOPE,chainId:56};
  },
  async lockCredential(db,hash){
   // Same row updated by arcade_bnb_test_revoke_session_v1. Lock held through commit.
   return normalize((await db.query('select * from private.arcade_bnb_test_sessions where token_sha256=$1 for update',[hash])).rows[0]);
  }
 });
}
