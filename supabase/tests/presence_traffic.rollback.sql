begin;
do $$
begin
    if exists (select 1 from pg_catalog.pg_extension where extname='pg_cron') then
        perform cron.unschedule(jobid) from cron.job where jobname='agendix-presence-traffic-expiry' and username=current_user;
    end if;
end $$;
drop function public.presence_traffic(integer),public.presence_summary(),public.record_presence_event(text,uuid,text,text);
drop function private.presence_summary(),private.presence_traffic(integer),private.record_presence_event(text,uuid,text,text),
    private.purge_presence_traffic();
drop table private.presence_retention,private.presence_openings,private.presence_minutes;
commit;
do $$
begin
    assert to_regclass('private.presence_openings') is null;
    assert to_regclass('private.presence_retention') is null;
    assert to_regclass('private.presence_minutes') is null;
    assert to_regclass('public.presence_payment_appointment_idx') is null;
    assert to_regprocedure('public.presence_summary()') is null;
    assert to_regprocedure('public.presence_traffic(integer)') is null;
    assert to_regprocedure('public.record_presence_event(text,uuid,text,text)') is null;
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    set local role authenticated;
    assert presence_results()->>'linked'='1', 'pre-existing results are intact';
end $$;
