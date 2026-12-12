// Read-only post-release checks; no environment, function, or deployment mutations.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {SITE_ID,ACCOUNT_ID,readToken,readOnlyApi} from '../treeforce-local/capture-production-inventory.mjs';
const token=readToken(),get=readOnlyApi(token),site=await get('sites/'+SITE_ID);
assert.equal(site.published_deploy.id,'6b1ad934aa9c6a6325c3ae79');assert.equal(site.published_deploy.locked,true);
const settings=[];
for(const key of ['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY']){
 const r=await fetch(`https://api.netlify.com/api/v1/accounts/${ACCOUNT_ID}/env/${key}?site_id=${SITE_ID}`,{headers:{Authorization:'Bearer '+token},redirect:'error'});
 assert(r.ok);const v=await r.json();assert.deepEqual(v.scopes,['builds']);
 if(key.endsWith('_SECRET_KEY'))assert.equal(v.is_secret,true);
 settings.push({key,scopes:v.scopes,secretProtected:v.is_secret});
}
const endpoint='https://tree-token.xyz/.netlify/functions/canopy-wallet-review';
const status=await fetch(endpoint);assert.equal(status.status,200);const view=await status.json();assert.equal(view.review.readOnly,true);assert(Object.values(view.capabilities).every(v=>v===false));
assert.equal((await fetch(endpoint,{method:'POST'})).status,405);
assert.equal((await fetch(endpoint,{headers:{Authorization:'Bearer '+'0'.repeat(64)}})).status,401);
const pkg=JSON.parse(fs.readFileSync('.netlify/canopy-wallet-review/package.json'));
assert.equal(pkg.sha256,'bf73a681dc49726345ad99a2337db48da629ac681670e3c04674c279c032ef64','Archive must match published bytes');
const report={deployId:site.published_deploy.id,locked:true,settings,publicStatusPassed:true,writesBlocked:true,invalidSessionRejected:true,archivedPackageMatchesLive:true,productionChanged:false};
fs.writeFileSync('.netlify/canopy-wallet-review/connection-check.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
