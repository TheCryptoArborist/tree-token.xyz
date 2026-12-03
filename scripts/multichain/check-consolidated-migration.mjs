// Disposable PostgreSQL rehearsal only. Called before installing the proposal.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {readNativeCatalog} from './native-database-audit.mjs';

export async function checkConsolidatedMigration({owner,checks}) {
 const sql=fs.readFileSync('docs/multichain/generation-milestone/netlify-gateway/schema.sql','utf8');
 const db=await owner.connect();
 try {
  await db.query(`insert into public.tree_game_sessions
   (session_id,wallet,run_id,continue_pending,continuation_number,continue_offer_id,continue_snapshot)
   values ('migration-pending','synthetic-wallet','migration-run',true,3,'migration-offer','{"wave":4}')`);
  const snapshot=async()=>({catalog:await readNativeCatalog(db),rows:(await db.query("select * from public.tree_game_sessions where session_id='migration-pending'")).rows});
  const before=await snapshot();
  // Fail after every component has executed, before COMMIT: no partial DDL survives.
  await assert.rejects(db.query(sql.replace(/commit;\s*$/, "select 1/0;\ncommit;")),/division by zero/);
  await db.query('rollback');
  assert.equal((await db.query("select to_regnamespace('private') as id")).rows[0].id,null);
  assert.deepEqual(await snapshot(),before);
  checks.push('late migration failure rolls back all shared DDL and preserves native catalog and pending offer');
  // Rehearse success inside a rolled-back transaction so the main harness can install it.
  await db.query(sql.replace(/commit;\s*$/, ''));
  const after=await snapshot();
  // Proposed-table observations intentionally change, native catalog must not.
  delete before.catalog.proposed;delete after.catalog.proposed;
  assert.deepEqual(after,before);
  const tables=(await db.query("select tablename from pg_tables where schemaname='private' order by tablename")).rows;
  const expected=[...sql.matchAll(/create table\s+private\.(\w+)/gi)].map(m=>m[1]).sort();
  assert.deepEqual(tables.map(t=>t.tablename),expected);
  await db.query('set local role netlifydb_readonly');
  const grants=(await db.query(`select
   exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relkind in ('r','S') and
    (case when c.relkind='S' then has_sequence_privilege(c.oid,'USAGE,SELECT,UPDATE')
     else has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') end)) as data_access,
   exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and has_function_privilege(p.oid,'EXECUTE')) as execution`)).rows[0];
  assert.deepEqual(grants,{data_access:false,execution:false});
  await db.query('rollback');
  checks.push(`complete ${expected.length}-table proposal preserves native pending state and denies readonly table, sequence and function privileges`);
  await db.query("delete from public.tree_game_sessions where session_id='migration-pending'");
 } finally {await db.query('rollback');db.release();}
}
