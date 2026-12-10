import test from 'node:test';import assert from 'node:assert/strict';
import {createSiteRecordReader} from '../scripts/canopy-crown/site-record-reader.mjs';
test('site reader uses existing server connection and only its isolated read RPC',async()=>{
 let calls=0;
 const values={TREE_KNOWLEDGE_TRIAL_SUPABASE_URL:'https://lehswszuekjqottolmsf.supabase.co',TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY:'existing-server-test-key',CROWN_STAGING_SUPABASE_URL:'ignored',CROWN_STAGING_SUPABASE_SECRET_KEY:'ignored'};
 const read=createSiteRecordReader({env:k=>values[k],fetchImpl:async(url,opts)=>{calls++;assert.equal(url,'https://lehswszuekjqottolmsf.supabase.co/rest/v1/rpc/canopy_crown_site_review_read_v1');assert.equal(opts.method,'POST');assert.equal(opts.body,'{}');assert.equal(opts.headers.Authorization,'Bearer existing-server-test-key');return Response.json(null);}});
 assert.equal(await read(),null);assert.equal(calls,1);
});
test('site reader rejects a different project or missing key before sending credentials',async()=>{
 for(const values of [{TREE_KNOWLEDGE_TRIAL_SUPABASE_URL:'https://charuqbsxmrirpxciljn.supabase.co',TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY:'test'},{TREE_KNOWLEDGE_TRIAL_SUPABASE_URL:'https://lehswszuekjqottolmsf.supabase.co'}]){
  await assert.rejects(createSiteRecordReader({env:k=>values[k],fetchImpl:()=>assert.fail('must not send')})(),/unavailable/);
 }
});
test('site reader does not turn database failure into an empty ledger',async()=>{
 await assert.rejects(createSiteRecordReader({env:k=>k.endsWith('_URL')?'https://lehswszuekjqottolmsf.supabase.co':'test',fetchImpl:async()=>Response.json({error:'private detail'},{status:503})})(),/tournament-records-unavailable/);
});
