with expected(signature, source_fingerprint, anonymous, signed_in) as (
    values
    ('public.get_public_establishment_site(text)', 'd29e11b303a2b703243d91fbf0682ab1', true, true),
    ('public.get_customer_review_invite(uuid)', '83869e40de1c3ed703748e4a52eb3610', true, true),
    ('public.submit_customer_review(uuid,integer,text)', 'aafbb3dad6de9f94b1fca39256925600', true, true),
    ('public.create_appointment_review_invite(uuid)', 'db3186bf822b6d5306a6c64d1dfd87db', false, true),
    ('private.customer_review_token_hash(uuid)', '90b8ab4b022dde7470c31cd0d719b95c', false, false),
    ('private.customer_review_visit_is_complete(text,uuid,uuid)', 'c38a9888f6740fa36486b061f21cdbab', false, false)
), contracts as (
    select coalesce(md5(p.prosrc)=e.source_fingerprint
        and has_function_privilege('anon',p.oid,'execute')=e.anonymous
        and has_function_privilege('authenticated',p.oid,'execute')=e.signed_in
        and has_function_privilege('service_role',p.oid,'execute')=e.signed_in, false) as matches
    from expected e left join pg_catalog.pg_proc p on p.oid=to_regprocedure(e.signature)
)
select
    not exists(select from supabase_migrations.schema_migrations where version >= '20261222120000') as versions_clear,
    not exists(select from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
        where n.nspname='private' and c.relname in ('presence_visits','presence_minutes','presence_openings','presence_retention'))
    and not exists(select from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
        where n.nspname in ('public','private') and p.proname in (
            'get_presence_site','get_presence_invite','presence_site','presence_invite','presence_review_url',
            'presence_staff_visit','presence_can_record','record_presence_visit','presence_results',
            'preserve_presence_settings','presence_cron_ready','purge_presence_traffic','record_presence_event',
            'presence_traffic','presence_summary'))
    and not exists(select from pg_catalog.pg_trigger where tgrelid='public.establishment_sites'::regclass
        and tgname='preserve_presence_settings') as names_clear,
    (select bool_and(matches) from contracts) as core_matches,
    exists(select from pg_catalog.pg_index i join pg_catalog.pg_attribute a
        on a.attrelid=i.indrelid and a.attnum=i.indkey[0]
        where i.indrelid='public.finance_records'::regclass and i.indisvalid and i.indisready
          and i.indpred is null and a.attname='appointment_id') as payment_index,
    exists(select from pg_catalog.pg_extension where extname='pg_cron')
        and current_setting('cron.log_run',true) is not distinct from 'on'
        and current_setting('cron.launch_active_jobs',true) is not distinct from 'on' as cron_prerequisites;
