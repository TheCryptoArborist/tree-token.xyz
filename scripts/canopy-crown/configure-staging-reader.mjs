// Check only the two dedicated settings. Never list or read shared credentials.
// Netlify redacts secret values; verification here is metadata only. Real access
// must be checked from the deployed organizer session after the redeploy.
import assert from 'node:assert/strict';
import {SITE_ID,ACCOUNT_ID,readToken} from '../treeforce-local/capture-production-inventory.mjs';
const token=readToken(),base=`https://api.netlify.com/api/v1/accounts/${ACCOUNT_ID}/env`,query=`?site_id=${SITE_ID}`;
const read=async key=>{const r=await fetch(base+'/'+key+query,{headers:{Authorization:'Bearer '+token}});if(r.status===404)return null;assert(r.ok,'Exact setting unavailable');return r.json();};
for(const name of ['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY']){
 const item=await read(name);const value=item?.values?.find(v=>v.context==='production')||item?.values?.find(v=>v.context==='all');
 assert(item?.scopes?.includes('functions')&&value,'Dedicated staging setting missing: '+name);
 if(name.endsWith('_URL'))assert(value.value==='https://charuqbsxmrirpxciljn.supabase.co','Staging URL mismatch');
}
console.log(JSON.stringify({dedicatedProductionSettingsPresent:true,credentialValueNotRead:true,existingSharedSettingsUnchanged:true,databaseWrites:false,hostedOrganizerVerificationStillRequired:true}));
