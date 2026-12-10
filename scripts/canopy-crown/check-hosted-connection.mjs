// Narrow read-only diagnostic: only the two database URLs, never credentials.
import {SITE_ID,ACCOUNT_ID,readToken,readOnlyApi} from '../treeforce-local/capture-production-inventory.mjs';
const get=readOnlyApi(readToken());
for(const key of ['ARCADE_GROWTH_SUPABASE_URL','TREE_KNOWLEDGE_TRIAL_SUPABASE_URL']){
 const item=await get(`accounts/${ACCOUNT_ID}/env/${key}?site_id=${SITE_ID}`);
 console.log(JSON.stringify({key,scopes:item.scopes,values:item.values.map(v=>({context:v.context,contextParameter:v.context_parameter,url:v.value}))}));
}
