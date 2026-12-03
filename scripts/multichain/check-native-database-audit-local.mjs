// Disposable database only. Builds the reference catalog from pinned native SQL.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import pg from '../../vendor/bnb-continue-store/node_modules/pg/lib/index.js';import {readNativeCatalog,auditNativeDatabase,compareNativeCatalog,nativeDatabaseIdentity,assertNativeAuditReadPath,PROPOSED_TABLES} from './native-database-audit.mjs';
const bin=process.env.BNB_PG_BIN;assert(bin);const dir=fs.mkdtempSync(path.join(os.tmpdir(),'native-audit-')),data=path.join(dir,'data'),exe=n=>path.join(bin,n);let started=false,pool;const checks=[];
try{
 const args=['-D',data,'-A','trust','--no-locale','--encoding=UTF8'];if(process.env.BNB_PG_SHARE)args.push('-L',process.env.BNB_PG_SHARE);
 execFileSync(exe('initdb'),args,{stdio:'pipe'});execFileSync(exe('pg_ctl'),['-D',data,'-l',path.join(dir,'log'),'-o',`-k "${dir}" -h "" -p 5432`,'-w','start'],{stdio:'pipe'});started=true;
 pool=new pg.Pool({host:dir,port:5432,user:os.userInfo().username,database:'postgres',ssl:false});
 const db=await pool.connect();try{
  for(const file of ['20261016030500_tree_authentication.sql','20261031045000_tree_paid_continue.sql'])await db.query(fs.readFileSync('docs/multichain/generation-milestone/native-sui-session/upstream/'+file,'utf8'));
  const expected=await readNativeCatalog(db),file='docs/multichain/generation-milestone/native-database-audit/expected-catalog.json';
  if(process.argv.includes('--write-reference'))fs.writeFileSync(file,JSON.stringify(expected,null,2)+'\n');else assert.deepEqual(expected,JSON.parse(fs.readFileSync(file)));
  checks.push('reference matches exact pinned native SQL');
  const result=await auditNativeDatabase(db,expected);assert(result.nativeSchemaMatches&&result.readOnly);assert.equal(result.applicationRowsRead,0);assert.equal(result.missingProposedTables.length,13);checks.push('actual catalog verifies native structure and thirteen absent proposed tables');
  const generated=fs.readFileSync('docs/multichain/generation-milestone/netlify-gateway/schema.sql','utf8');
  assert.deepEqual([...generated.matchAll(/create table\s+private\.(\w+)/gi)].map(m=>m[1]).sort(),[...PROPOSED_TABLES].sort());
  checks.push('audit table inventory matches all thirteen generated migration tables');
  await db.query('create role netlifydb_owner;create role netlifydb_readonly;create schema private');
  await db.query("create table private.unexpected_table(id integer);create sequence private.unexpected_sequence;create function private.unexpected_function() returns integer language sql as 'select 1';grant select on private.unexpected_table to netlifydb_readonly;alter default privileges in schema private grant select on tables to netlifydb_readonly;grant netlifydb_readonly to netlifydb_owner");
  const inventory=(await auditNativeDatabase(db,expected)).sharedInventory;
  assert(inventory.relations.some(r=>r.name==='unexpected_table'&&r.acl.includes('netlifydb_readonly=r')));
  assert(inventory.relations.some(r=>r.name==='unexpected_sequence'&&r.kind==='S'));
  assert(inventory.functions.some(f=>f.name==='unexpected_function'&&f.acl===null));
  assert(inventory.defaults.some(d=>d.schema==='private'&&d.acl.includes('netlifydb_readonly=r')));
  assert(inventory.memberships.some(m=>m.member==='netlifydb_owner'&&m.granted_role==='netlifydb_readonly'));
  assert.equal(inventory.roles.length,2);assert.equal(inventory.migrationAuthorized,false);
  checks.push('unexpected private objects, function default ACL, explicit grants, default privileges and role membership are visible without row reads');
  await db.query('BEGIN READ ONLY');await assert.rejects(db.query("insert into tree_wallet_logins values('x','x',now(),null,now())"),e=>e.code==='25006');await db.query('ROLLBACK');checks.push('PostgreSQL enforces read-only writes denial');
  for(const [name,sql] of [
   ['column','alter table tree_game_sessions alter column wallet drop not null'],
   ['constraint','alter table tree_game_sessions drop constraint tree_game_sessions_run_id_key'],
   ['index','drop index tree_game_sessions_wallet_idx'],
   ['RLS','alter table tree_game_sessions enable row level security'],
  ]){await db.query('BEGIN');await db.query(sql);assert.equal(compareNativeCatalog(await readNativeCatalog(db),expected).nativeSchemaMatches,false);await db.query('ROLLBACK');checks.push(name+' drift denied');}
  const newer=structuredClone(expected);
  newer.constraints.push({table_name:'tree_game_sessions',name:'wallet_not_null',type:'n',validated:true,enforced:true,definition:'NOT NULL wallet'});
  assert(compareNativeCatalog(newer,expected).nativeSchemaMatches);checks.push('PG18 redundant NOT NULL catalog entry matches checked column');
  newer.constraints.at(-1).definition='NOT NULL session_token_hash';assert.equal(compareNativeCatalog(newer,expected).nativeSchemaMatches,false);checks.push('NOT NULL on nullable column is not normalized away');
  newer.constraints.at(-1).definition='NOT NULL unknown_column';assert.equal(compareNativeCatalog(newer,expected).nativeSchemaMatches,false);checks.push('unknown NOT NULL constraint is rejected');
  newer.constraints.at(-1).definition='NOT NULL wallet';newer.constraints.at(-1).validated=false;assert.equal(compareNativeCatalog(newer,expected).nativeSchemaMatches,false);checks.push('unvalidated NOT NULL is rejected');
  newer.constraints.at(-1).validated=true;newer.constraints.at(-1).enforced=false;assert.equal(compareNativeCatalog(newer,expected).nativeSchemaMatches,false);checks.push('unenforced NOT NULL is rejected');
  const broken={query:async sql=>{if(sql==='ROLLBACK')return {rows:[]};if(sql.startsWith('BEGIN'))return {rows:[]};return {rows:[{read_only:'off'}]};}};await assert.rejects(auditNativeDatabase(broken,expected),/read-only/);checks.push('read-only mode must be independently observed');
  for(const url of ['postgres://user:secret@other.example/netlifydb','postgres://user:secret@wrong.db.netlify.com/netlifydb','postgres://user:secret@wrong.db.netlify.com/other'])assert.throws(()=>nativeDatabaseIdentity(url));checks.push('wrong provider path and database identity denied');
  let rollback=false;await assert.rejects(auditNativeDatabase({query:async sql=>{if(sql==='ROLLBACK'){rollback=true;return;}if(sql.startsWith('BEGIN'))return {};if(sql.includes('current_setting'))return {rows:[{read_only:'on'}]};throw Error('catalog unavailable');}},expected));assert(rollback);checks.push('catalog failure always rolls back');
  assertNativeAuditReadPath('sites/aa62f324-b880-47d6-85b8-4ba0700ff5bf/database/branch/feature%2Ftreeforce89-play-integration?role=netlifydb_readonly');
  for(const p of ['accounts/69800888d1a3d0483003ae9e/env?site_id=aa62f324-b880-47d6-85b8-4ba0700ff5bf','sites/other','deploys/../env','accounts/69800888d1a3d0483003ae9e/env/OTHER','sites/aa62f324-b880-47d6-85b8-4ba0700ff5bf/database/branches','sites/aa62f324-b880-47d6-85b8-4ba0700ff5bf/database/branch/feature%2Ftreeforce89-play-integration?role=netlifydb_owner'])assert.throws(()=>assertNativeAuditReadPath(p));checks.push('environment listing and unrelated binding paths are denied');
  console.log(JSON.stringify({localOnly:true,passed:checks.length,checks},null,2));
 }finally{db.release();}
}finally{await pool?.end();if(started)execFileSync(exe('pg_ctl'),['-D',data,'-m','immediate','-w','stop'],{stdio:'pipe'});fs.rmSync(dir,{recursive:true,force:true});}
