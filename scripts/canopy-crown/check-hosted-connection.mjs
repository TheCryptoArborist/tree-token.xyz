// Narrow read-only diagnostic: only the two database URLs, never credentials.
import {SITE_ID,ACCOUNT_ID,readToken,readOnlyApi} from '../treeforce-local/capture-production-inventory.mjs';
const token=readToken();
for(const key of ['ARCADE_GROWTH_SUPABASE_URL','TREE_KNOWLEDGE_TRIAL_SUPABASE_URL']){
 const response=await fetch(`https://api.netlify.com/api/v1/accounts/${ACCOUNT_ID}/env/${key}?site_id=${SITE_ID}`,{headers:{Authorization:'Bearer '+token}});if(response.status===404){console.log(JSON.stringify({key,missing:true}));continue;}if(!response.ok)throw Error('URL setting read HTTP '+response.status);const item=await response.json();
 console.log(JSON.stringify({key,scopes:item.scopes,values:item.values.map(v=>({context:v.context,contextParameter:v.context_parameter,url:v.value}))}));
}
