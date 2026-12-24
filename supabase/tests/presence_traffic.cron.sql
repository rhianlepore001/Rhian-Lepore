\set ON_ERROR_STOP 1
do $$
begin
    if current_setting('listen_addresses')<>'' or current_setting('plpgsql.check_asserts')<>'on' then
        raise exception 'requires isolated socket-only harness with assertions';
    end if;
    assert not has_function_privilege('anon','private.presence_cron_ready(bigint)','EXECUTE');
    assert not has_function_privilege('authenticated','private.presence_cron_ready(bigint)','EXECUTE');
    assert not has_function_privilege('service_role','private.presence_cron_ready(bigint)','EXECUTE');
    assert (select count(*)=1 from cron.job where jobname='agendix-presence-traffic-expiry'
        and active and schedule='7 * * * *' and command='select private.purge_presence_traffic()'
        and database=current_database() and username=current_user);
    perform cron.alter_job(jobid,active:=false) from cron.job where jobname='agendix-presence-traffic-expiry';
    perform private.purge_presence_traffic();
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'manual purge with paused job';
    perform cron.alter_job(jobid,active:=true) from cron.job where jobname='agendix-presence-traffic-expiry';
    perform private.purge_presence_traffic();
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'manual purge before any scheduled cleanup';
end $$;
\echo PASS installed, paused, manual purge, no successful job

insert into private.presence_minutes(company_id,bucket,google)
    values('40000000-0000-4000-8000-000000000004',now()-interval '31 days',3);
insert into private.presence_openings(company_id,view_hash,opened_at,source)
    values('40000000-0000-4000-8000-000000000004',decode('1234','hex'),now()-interval '66 minutes','google');

select cron.alter_job(jobid,schedule:='2 seconds') from cron.job where jobname='agendix-presence-traffic-expiry';
select pg_sleep(6);
do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    assert (select count(*)>=2 from cron.job_run_details where jobid=job and status='succeeded');
    assert not exists(select from private.presence_minutes);
    assert not exists(select from private.presence_openings);
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'schedule drift';
    perform cron.alter_job(job,schedule:='7 * * * *');
    assert record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'real scheduled cleanup';
    perform cron.alter_job(job,active:=false);
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'paused job with recent receipt';
    perform private.purge_presence_traffic();
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'paused after manual cleanup';
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    assert presence_summary() is null and presence_traffic(7) is null;
    assert presence_results()->>'linked'='1', 'Core unaffected by pause';
    perform set_config('request.jwt.claim.sub','',true);
    perform cron.alter_job(job,active:=true,command:='select 1/0');
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'wrong command';
    perform cron.alter_job(job,schedule:='2 seconds');
end $$;
\echo PASS real scheduled cleanup, wrong schedule, pause with fresh receipt, Core intact, wrong command

select pg_sleep(4);
do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    assert exists(select from cron.job_run_details where jobid=job and status='failed');
    perform cron.alter_job(job,schedule:='7 * * * *',command:='select private.purge_presence_traffic()');
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'failed run overrides fresh receipt';
    update private.presence_retention set ran_at=now()-interval '2 hours';
    perform private.purge_presence_traffic();
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'manual retry cannot refresh expired receipt';
    perform cron.alter_job(job,schedule:='2 seconds');
end $$;
\echo PASS failed runs, simulated two hours since last success, manual retry ignored

select pg_sleep(5);
do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    perform cron.alter_job(job,schedule:='7 * * * *');
    set local role anon;
    assert record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'resumed job';
    set local role authenticated;
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    assert presence_summary()->>'views'='2', 'only allowed views';
    assert presence_traffic(30)->>'views'='2';
end $$;
select status,count(*) from cron.job_run_details group by status;
\echo PASS scheduled recovery and restored original frequency

begin;
delete from cron.job_run_details where runid=(select run_id from private.presence_retention);
do $$
begin
    set local role anon;
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'missing success receipt';
end $$;
rollback;
\echo PASS missing receipt blocks anonymous capture

begin;
select cron.unschedule(jobid) from cron.job where jobname='agendix-presence-traffic-expiry';
do $$
begin
    perform private.purge_presence_traffic();
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'absent job';
    perform cron.schedule('agendix-presence-traffic-expiry','7 * * * *','select private.purge_presence_traffic()');
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'replacement job without successful run';
end $$;
rollback;
\echo PASS removed and replaced jobs fail closed
