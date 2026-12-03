// Only called with the disposable harness's local socket and cluster tools.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import pg from '../../vendor/bnb-continue-store/node_modules/pg/lib/index.js';
import {NATIVE_TABLES,PROPOSED_TABLES,readSharedInventory} from './native-database-audit.mjs';
import {checkObservedOwnerGuards} from './check-observed-owner-guards.mjs';

export async function checkPaymentBackupRestore({config,dir,exe,env,owner,checks}) {
 assert.equal(config.host,dir);assert(dir.startsWith('/tmp/mixed-continue-pg-'));
 const archive=path.join(dir,'financial.dump'),bad=path.join(dir,'truncated.dump');
 const args=['-h',dir,'-p',String(config.port),'-U',config.user];
 const admin=new pg.Pool(config);let restored;
 const tables=[...NATIVE_TABLES.map(t=>'public.'+t),...PROPOSED_TABLES.map(t=>'private.'+t)].sort();
 const snapshot=async db=>{
  const records={};
  for(const table of tables){
   const rows=(await db.query(`select to_jsonb(t)::text as row from ${table} t order by to_jsonb(t)::text`)).rows;
   records[table]=rows.map(r=>r.row);
  }
  const sequences={};
  for(const r of (await db.query("select schemaname,sequencename from pg_sequences where schemaname in ('public','private') order by 1,2")).rows){
   const name=r.schemaname+'.'+r.sequencename;
   assert(/^[a-z_]+\.[a-z_0-9]+$/.test(name));
   sequences[name]=(await db.query(`select last_value::text,is_called from ${name}`)).rows;
  }
  const inventory=await readSharedInventory(db);
  inventory.schemas=(await db.query(`select nspname as name,pg_get_userbyid(nspowner) as owner,coalesce(nspacl,acldefault('n',nspowner))::text as acl from pg_namespace where nspname='private'`)).rows;
  // pg_dump omits ACLs equivalent to built-in defaults; compare expanded values.
  const expanded=(await db.query("select c.relname as name,coalesce(c.relacl,acldefault(case when c.relkind='S' then 's'::\"char\" else 'r'::\"char\" end,c.relowner))::text as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='private' and c.relkind in ('r','S')")).rows;
  for(const row of inventory.relations){const acl=expanded.find(x=>x.name===row.name);if(acl)row.acl=acl.acl;}
  return {records,sequences,inventory};
 };
 const schema=database=>execFileSync(exe('pg_dump'),[...args,'--role=netlifydb_owner','--schema-only',database],{env,encoding:'utf8'}).split('\n').filter(l=>!/^\\(un)?restrict /.test(l)).join('\n');
 try {
  const before=await snapshot(owner),ddl=schema('postgres');
  assert(before.records['private.arcade_continue_payments_v2'].length>0);
  assert(before.records['private.arcade_continue_reservations_v2'].length>0);
  assert(before.records['private.arcade_native_checkpoints_v2'].length>0);
  assert((await owner.query("select 1 from private.arcade_continue_claims_v2 where state='started' limit 1")).rowCount);
  assert((await owner.query('select 1 from private.arcade_continue_reservations_v2 r where not exists(select 1 from private.arcade_continue_resolutions_v2 x where x.account_id=r.account_id and x.request_id=r.request_id) limit 1')).rowCount);
  execFileSync(exe('pg_dump'),[...args,'--role=netlifydb_owner','--format=custom','--file',archive,'postgres'],{env,stdio:'pipe'});
  await admin.query('create database financial_restore owner netlifydb_owner template template0');
  restored=new pg.Pool({...config,database:'financial_restore',options:'-c role=netlifydb_owner'});
  fs.writeFileSync(bad,fs.readFileSync(archive).subarray(0,64));
  assert.throws(()=>execFileSync(exe('pg_restore'),[...args,'--role=netlifydb_owner','--single-transaction','--exit-on-error','-d','financial_restore',bad],{env,stdio:'pipe'}));
  assert.equal((await restored.query("select count(*)::int n from pg_tables where schemaname in ('public','private')")).rows[0].n,0);
  execFileSync(exe('pg_restore'),[...args,'--role=netlifydb_owner','--single-transaction','--exit-on-error','-d','financial_restore',archive],{env,stdio:'pipe'});
  assert.deepEqual(await snapshot(restored),before);
  assert.equal(schema('financial_restore'),ddl);
  checks.push('PG18 custom archive restores all 17 native/shared tables, exact rows, sequence positions, schema definitions, ownership and ACLs');
  checks.push('populated paid/consumed/unresolved records survive restore; truncated archive fails with no installed application tables');
  const ro=new pg.Pool({...config,database:'financial_restore',options:'-c role=netlifydb_readonly'});
  try{await assert.rejects(ro.query('select * from private.arcade_continue_payments_v2'),/permission denied/);}finally{await ro.end();}
  await checkObservedOwnerGuards({owner:restored,checks});
  await assert.rejects(restored.query("update private.arcade_continue_claims_v2 set sequence=sequence+1 where state='started'"),/immutable/);
  checks.push('restored readonly access denied and consumed claims remain immutable');
  assert.deepEqual(await snapshot(owner),before);
  checks.push('backup and restore leave source financial records and sequence positions unchanged');
 }finally{await restored?.end();await admin.query('drop database if exists financial_restore');await admin.end();}
}
