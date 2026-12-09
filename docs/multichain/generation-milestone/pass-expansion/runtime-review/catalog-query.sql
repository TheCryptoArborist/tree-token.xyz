select jsonb_build_object(
 'observed_at',clock_timestamp(),
 'database',current_database(),
 'server_version',current_setting('server_version'),
 'expanded_schema_exists',exists(select 1 from pg_namespace where nspname='expanded_review'),
 'auth_table',to_regclass('private.arcade_bnb_test_sessions')::text,
 'auth_columns',(select jsonb_agg(jsonb_build_object('name',column_name,'type',data_type,'nullable',is_nullable) order by ordinal_position) from information_schema.columns where table_schema='private' and table_name='arcade_bnb_test_sessions'),
 'auth_rpcs',(select jsonb_agg(jsonb_build_object('name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'definition_md5',md5(pg_get_functiondef(p.oid)),'security_definer',p.prosecdef,'acl',p.proacl::text) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'arcade_bnb_test_%'),
 'auth_table_security',(select jsonb_build_object('rls',c.relrowsecurity,'acl',c.relacl::text) from pg_class c where c.oid=to_regclass('private.arcade_bnb_test_sessions')),
 'service_role',(select jsonb_build_object('login',rolcanlogin,'bypass_rls',rolbypassrls) from pg_roles where rolname='service_role')
) as evidence;
