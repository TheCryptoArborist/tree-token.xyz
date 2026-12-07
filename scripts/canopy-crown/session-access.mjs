// Server-side shared Arcade session binding. Never trusts a browser wallet/role.
import {createHash} from 'node:crypto';
import {CrownError} from './domain.mjs';
export function createSessionAccess({rpc,clock=Date.now}){
 const validate=(s,origin)=>{
  if(!s||s.revoked!==false||s.origin!==origin||!/^0x[0-9a-f]{64}$/.test(s.wallet||'')||!Number.isFinite(Date.parse(s.expiresAt))||Date.parse(s.expiresAt)<=clock())throw new CrownError('invalid-session',401);
  return s;
 };
 return {
  async authenticate(req,origin){
   const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'');if(!m)throw new CrownError('invalid-session',401);
   const base={p_token_sha256:createHash('sha256').update(m[1]).digest('hex'),p_origin:origin};
   const session=validate(await rpc('arcade_growth_read_session_v1',base),origin);
   return {...session,base};
  },
  async isOrganizer(auth,origin){
   validate(auth,origin);
   // SQL revalidates the session and consults the existing organizer allowlist.
   const allowed=await rpc('canopy_crown_organizer_v1',auth.base);
   validate(auth,origin);return allowed===true;
  },
 };
}
