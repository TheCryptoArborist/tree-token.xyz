// Documented GET only; no database connections or backup mutations.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export const BRANCH='feature/treeforce89-play-integration';
export function projectSnapshots(data){
 assert(Array.isArray(data?.snapshots),'snapshot-list-shape');
 const date=v=>{assert(typeof v==='string'&&Number.isFinite(Date.parse(v)),'invalid-snapshot-date');return v;};
 return {totalSnapshots:data.snapshots.length,branch:BRANCH,snapshots:data.snapshots.filter(s=>s.source_branch_id===BRANCH).map(s=>{
  assert(typeof s.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(s.id),'invalid-snapshot-id');
  assert(typeof s.manual==='boolean','invalid-snapshot-kind');
  return {id:s.id,sourceBranch:BRANCH,manual:s.manual,createdAt:date(s.created_at),expiresAt:s.expires_at==null?null:date(s.expires_at),timestamp:date(s.timestamp)};
 }),coverageVerified:false,restoreVerified:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  assert(process.env.NETLIFY_AUTH_TOKEN,'missing-token');
  const response=await fetch('https://api.netlify.com/api/v1/sites/aa62f324-b880-47d6-85b8-4ba0700ff5bf/database/snapshots',{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+process.env.NETLIFY_AUTH_TOKEN},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('HTTP_'+response.status);
  const report={checkedAt:new Date().toISOString(),readOnly:true,...projectSnapshots(await response.json())};
  fs.mkdirSync('/tmp/native-backup-inventory',{recursive:true});fs.writeFileSync('/tmp/native-backup-inventory/report.json',JSON.stringify(report,null,2)+'\n');
  console.log('NATIVE_BACKUP_INVENTORY '+JSON.stringify(report));
  if(process.env.GITHUB_ACTIONS==='true')console.log('::notice title=Native backup inventory::'+JSON.stringify(report).replaceAll('%','%25').replaceAll('\r','%0D').replaceAll('\n','%0A'));
 }catch(e){console.error(JSON.stringify({completed:false,reason:/^HTTP_\d+$/.test(e.message)?e.message:'snapshot-inventory-failed',mutationsPerformed:false}));process.exitCode=1;}
}
