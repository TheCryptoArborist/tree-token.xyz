select jsonb_build_object(
'observed_at',clock_timestamp(),'database',current_database(),'executor',current_user,
'executor_attributes',(select jsonb_build_object('superuser',rolsuper,'create_role',rolcreaterole,'bypass_rls',rolbypassrls) from pg_roles where rolname=current_user),
'expanded_schema_exists',to_regnamespace('expanded_review') is not null,
'runtime_role_exists',exists(select 1 from pg_roles where rolname='expanded_community_runtime'),
'auth_owner',(select pg_get_userbyid(relowner) from pg_class where oid='private.arcade_bnb_test_sessions'::regclass),
'auth_policies',(select coalesce(jsonb_agg(jsonb_build_object('name',polname,'command',polcmd,'roles',polroles::text)), '[]'::jsonb) from pg_policy where polrelid='private.arcade_bnb_test_sessions'::regclass),
'default_acl',(select coalesce(jsonb_agg(jsonb_build_object('owner',pg_get_userbyid(defaclrole),'schema',coalesce(n.nspname,'*'),'type',defaclobjtype,'acl',defaclacl::text)), '[]'::jsonb) from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace where defaclrole=(select oid from pg_roles where rolname=current_user))
) as evidence;
