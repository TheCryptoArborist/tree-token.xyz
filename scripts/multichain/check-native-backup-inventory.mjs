// Documented GET only; no database connections or backup mutations.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {inspectNativeDatabaseIdentity,EXPECTED_IDENTITY} from './native-database-audit.mjs';
export const BRANCH='feature/treeforce89-play-integration';
export function projectSnapshots(data,sourceIds=[BRANCH]){
 assert(Array.isArray(data?.snapshots),'snapshot-list-shape');
 const date=v=>{assert(typeof v==='string'&&Number.isFinite(Date.parse(v)),'invalid-snapshot-date');return v;};
 return {totalSnapshots:data.snapshots.length,branch:BRANCH,snapshots:data.snapshots.filter(s=>sourceIds.includes(s.source_branch_id)).map(s=>{
  assert(typeof s.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(s.id),'invalid-snapshot-id');
  assert(typeof s.manual==='boolean','invalid-snapshot-kind');
  return {id:s.id,sourceBranch:s.source_branch_id,manual:s.manual,createdAt:date(s.created_at),expiresAt:s.expires_at==null?null:date(s.expires_at),timestamp:date(s.timestamp)};
 }),coverageVerified:false,restoreVerified:false};
}
export function projectBranchMapping(data,binding,expectedIdentity=EXPECTED_IDENTITY){
 assert(Array.isArray(data?.branches),'branch-list-shape');
 const identity=value=>inspectNativeDatabaseIdentity(value).identity;
 assert(identity(binding?.connection_string)===expectedIdentity,'native-binding-identity-mismatch');
 assert(new URL(binding.connection_string).username==='netlifydb_readonly','readonly-binding-required');
 const matches=data.branches.filter(b=>identity(b.connection_string)===expectedIdentity);
 assert(matches.length===1,'ambiguous-or-missing-native-branch');
 const b=matches[0];
 assert(typeof b.branch_id==='string'&&/^[a-zA-Z0-9_./-]{1,200}$/.test(b.branch_id),'invalid-native-branch-id');
 return {databaseIdentity:expectedIdentity,logicalBranch:BRANCH,listedBranchId:b.branch_id,identityMatched:true,
  sourceIds:[...new Set([BRANCH,b.branch_id])],physicalProviderIdVerified:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  assert(process.env.NETLIFY_AUTH_TOKEN,'missing-token');
  const base='https://api.netlify.com/api/v1/sites/aa62f324-b880-47d6-85b8-4ba0700ff5bf/database';
  const get=async suffix=>{
   assert(['/snapshots','/branches','/branch/'+encodeURIComponent(BRANCH)+'?role=netlifydb_readonly'].includes(suffix),'read-path-denied');
   const response=await fetch(base+suffix,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+process.env.NETLIFY_AUTH_TOKEN},signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('HTTP_'+response.status);return response.json();
  };
  const binding=await get('/branch/'+encodeURIComponent(BRANCH)+'?role=netlifydb_readonly');
  const mapping=projectBranchMapping(await get('/branches'),binding);
  const report={checkedAt:new Date().toISOString(),readOnly:true,mapping,...projectSnapshots(await get('/snapshots'),mapping.sourceIds)};
  fs.mkdirSync('/tmp/native-backup-inventory',{recursive:true});fs.writeFileSync('/tmp/native-backup-inventory/report.json',JSON.stringify(report,null,2)+'\n');
  console.log('NATIVE_BACKUP_INVENTORY '+JSON.stringify(report));
  if(process.env.GITHUB_ACTIONS==='true')console.log('::notice title=Native backup inventory::'+JSON.stringify(report).replaceAll('%','%25').replaceAll('\r','%0D').replaceAll('\n','%0A'));
 }catch(e){console.error(JSON.stringify({completed:false,reason:/^HTTP_\d+$/.test(e.message)?e.message:'snapshot-inventory-failed',mutationsPerformed:false}));process.exitCode=1;}
}
