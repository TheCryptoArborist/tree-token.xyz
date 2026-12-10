// Source-only server wrapper. No published route and no activation switch.
// Policy is server-owned configuration, never request input.
export function expandedPoolOptions(config,policy){
 const valid=s=>typeof s==='string'&&s.length>0;
 if(!config||!policy||!valid(policy.host)||!valid(policy.user)||!valid(policy.database)||!valid(policy.projectRef)||
    !/^[a-z0-9]{20}$/.test(policy.projectRef)||!Number.isInteger(policy.port)||![5432,6543].includes(policy.port)||
    config.host!==policy.host||config.port!==policy.port||config.user!==policy.user||config.database!==policy.database||config.projectRef!==policy.projectRef||
    !/^[a-z0-9.-]+$/.test(config.host)||!valid(config.password)||!valid(config.ca)||
    Object.keys(config).some(k=>!['host','port','user','database','projectRef','password','ca'].includes(k)))throw Error('expanded-configuration-unavailable');
 return {host:config.host,port:config.port,user:config.user,database:config.database,password:config.password,
  ssl:{ca:config.ca,rejectUnauthorized:true},max:2,connectionTimeoutMillis:2000,idleTimeoutMillis:10000,
  query_timeout:3000,statement_timeout:3000,application_name:'tree-expanded-review-disabled'};
}
export const EXPANDED_DATABASE_PROBE=`select
 current_database() as database, session_user as login, current_user as effective_role,
 exists(select 1 from pg_roles r where pg_has_role(current_user,r.oid,'MEMBER') and
  (r.rolsuper or r.rolbypassrls or r.rolcreaterole or r.rolcreatedb or r.rolreplication)) as privileged,
 pg_has_role(current_user,'expanded_community_runtime','MEMBER') as runtime_member,
 exists(select 1 from pg_roles r where r.rolname in ('service_role','anon','authenticated') and pg_has_role(current_user,r.oid,'MEMBER')) as shared_role,
 exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where
  n.nspname in ('private','expanded_review') and pg_has_role(current_user,c.relowner,'MEMBER')) as owns_tables,
 exists(select 1 from pg_namespace n where n.nspname in ('private','expanded_review','public') and
  (pg_has_role(current_user,n.nspowner,'MEMBER') or has_schema_privilege(current_user,n.oid,'CREATE'))) as schema_writer,
 has_table_privilege(current_user,'private.arcade_bnb_test_sessions','SELECT') as auth_read,
 has_column_privilege(current_user,'private.arcade_bnb_test_sessions','token_sha256','UPDATE') as auth_lock,
 has_column_privilege(current_user,'private.arcade_bnb_test_sessions','revoked_at','UPDATE') as auth_revoke,
 has_column_privilege(current_user,'private.arcade_bnb_test_sessions','expires_at','UPDATE') as auth_extend,
 has_table_privilege(current_user,'private.arcade_bnb_test_sessions','INSERT,DELETE,TRUNCATE') as auth_write,
 exists(select 1 from pg_attribute where attrelid='private.arcade_bnb_test_sessions'::regclass
  and attnum>0 and not attisdropped and attname<>'token_sha256' and
  has_column_privilege(current_user,attrelid,attname,'UPDATE')) as other_auth_update,
 exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where
  n.nspname='public' and p.proname like 'arcade_bnb_test_%' and has_function_privilege(current_user,p.oid,'EXECUTE')) as auth_rpc,
 (select count(*)=1 and bool_and(pg_get_expr(polwithcheck,polrelid)='false') from pg_policy where
  polrelid='private.arcade_bnb_test_sessions'::regclass and polcmd in ('*','w') and
  exists(select 1 from unnest(polroles) roleid where roleid=0 or pg_has_role(current_user,roleid,'MEMBER'))) as auth_policy_restricted,
 has_table_privilege(current_user,'expanded_review.sessions','SELECT') and
 has_table_privilege(current_user,'expanded_review.sessions','INSERT') and
 has_table_privilege(current_user,'expanded_review.sessions','UPDATE') as session_access,
 has_table_privilege(current_user,'expanded_review.sessions','DELETE,TRUNCATE') as session_delete,
 has_table_privilege(current_user,'expanded_review.community_results','SELECT') and
 has_table_privilege(current_user,'expanded_review.community_results','INSERT') as result_access,
 has_table_privilege(current_user,'expanded_review.community_results','UPDATE,DELETE,TRUNCATE') as result_write,
 (select count(*)=3 and bool_and(relrowsecurity) from pg_class where oid in
  (to_regclass('private.arcade_bnb_test_sessions'),to_regclass('expanded_review.sessions'),to_regclass('expanded_review.community_results'))) as rls,
 exists(select 1 from pg_policy where polrelid='private.arcade_bnb_test_sessions'::regclass and
  polname='expanded_auth_lock' and pg_get_expr(polwithcheck,polrelid)='false') as auth_update_denied`;
// No HTTP exposure. Reads catalog metadata only, inside one bounded read-only transaction.
export async function inspectExpandedDatabase(pool,expected){
 let client;
 try{
  if(!expected?.database||!expected?.login)throw Error();
  client=await pool.connect();await client.query('begin read only');
  await client.query("set local lock_timeout='1s'; set local statement_timeout='2s'");
  const r=(await client.query(EXPANDED_DATABASE_PROBE)).rows[0];
  if(!r||r.database!==expected.database||r.login!==expected.login||r.effective_role!==expected.login||
    ['privileged','shared_role','owns_tables','schema_writer','auth_revoke','auth_extend','auth_write','other_auth_update','auth_rpc','session_delete','result_write'].some(k=>r[k]!==false)||
    ['runtime_member','auth_read','auth_lock','session_access','result_access','rls','auth_update_denied','auth_policy_restricted'].some(k=>r[k]!==true))throw Error();
  await client.query('commit');
  return {ready:true,diagnosticOnly:true,gameplayAuthorized:false};
 }catch{if(client)await client.query('rollback').catch(()=>{});return {ready:false,diagnosticOnly:true,gameplayAuthorized:false};}
 finally{client?.release();}
}
export function createDisabledExpandedServer({config,policy,Pool}={}){
 const handler=async()=>Response.json({accepted:false,reviewOnly:true,gameplayAuthorized:false,prizeEligible:false},
  {status:503,headers:{'Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return Object.freeze({handler,async inspect(){
  let pool;
  try{const options=expandedPoolOptions(config,policy);if(typeof Pool!=='function')throw Error();
   pool=new Pool(options);pool.on('error',()=>{});
   return await inspectExpandedDatabase(pool,{database:policy.database,login:policy.login??policy.user});
  }catch{return {ready:false,diagnosticOnly:true,gameplayAuthorized:false};}
  finally{await pool?.end().catch(()=>{});}
 }});
}
