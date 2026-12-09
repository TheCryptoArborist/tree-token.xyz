select jsonb_build_object(
'auth_rpcs',(select jsonb_agg(jsonb_build_object('name',p.proname,'definition_sha256',encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex')) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'arcade_bnb_test_%'),
'constraints',(select jsonb_agg(jsonb_build_object('name',conname,'definition',pg_get_constraintdef(oid)) order by conname) from pg_constraint where conrelid=to_regclass('private.arcade_bnb_test_sessions')),
'triggers',(select jsonb_agg(jsonb_build_object('name',tgname,'enabled',tgenabled,'definition',pg_get_triggerdef(oid)) order by tgname) from pg_trigger where tgrelid=to_regclass('private.arcade_bnb_test_sessions') and not tgisinternal)
) as evidence;
