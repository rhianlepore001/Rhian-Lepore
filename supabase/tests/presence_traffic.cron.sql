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
    values('40000000-0000-4000-8000-000000000004',now()-interval '31 days',3),
          ('10000000-0000-4000-8000-000000000001',now()-interval '29 days',7);
insert into private.presence_openings(company_id,view_hash,opened_at,source)
    values('40000000-0000-4000-8000-000000000004',decode('1234','hex'),now()-interval '66 minutes','google'),
          ('10000000-0000-4000-8000-000000000001',decode('5678','hex'),now()-interval '54 minutes','google');

select cron.alter_job(jobid,schedule:='2 seconds') from cron.job where jobname='agendix-presence-traffic-expiry';
select pg_sleep(6);
do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    assert (select count(*)>=2 from cron.job_run_details where jobid=job and status='succeeded');
    assert (select count(*)=1 and min(google)=7 from private.presence_minutes);
    assert (select count(*)=1 and bool_and(view_hash=decode('5678','hex')) from private.presence_openings);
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
\echo PASS real scheduled cleanup removed only expired rows, wrong schedule, pause with fresh receipt, Core intact, wrong command

do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    for i in 1..80 loop
        exit when exists(select from cron.job_run_details where jobid=job and status='failed');
        perform pg_sleep(0.1);
    end loop;
    perform cron.alter_job(job,schedule:='7 * * * *',command:='select private.purge_presence_traffic()');
end $$;
\set acknowledged_run 0
create function pg_temp.check_monitor(actual text, expected text, observed_id bigint) returns void language plpgsql as $$
begin
    assert actual=expected, format('expected alert state %s, got %s',expected,actual);
    if expected='failed' then
        assert observed_id=(select min(r.runid) from cron.job_run_details r join cron.job j using(jobid)
            where j.jobname='agendix-presence-traffic-expiry' and r.status='failed'), 'first failure';
    end if;
end $$;
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','failed',:retention_run);
\echo PASS first recorded failure selected
do $$
declare
    job bigint := (select jobid from cron.job where jobname='agendix-presence-traffic-expiry');
begin
    assert exists(select from cron.job_run_details where jobid=job and status='failed');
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
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','failed',:retention_run);
\set acknowledged_run :retention_run
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','healthy',:retention_run);
\echo PASS pending failure survives recovery until acknowledged

begin;
create function pg_temp.simulate_silence(age interval) returns void language plpgsql as $$
begin
    update private.presence_retention set ran_at=now()-age;
    update cron.job_run_details set start_time=now()-age,end_time=now()-age
        where runid=(select run_id from private.presence_retention);
end $$;
select pg_temp.simulate_silence(interval '89 minutes 59 seconds');
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','healthy',:retention_run);
select pg_temp.simulate_silence(interval '90 minutes');
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','overdue',:retention_run);
select pg_temp.simulate_silence(interval '119 minutes 59 seconds');
do $$
begin
    set local role anon;
    assert record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'open before two hours';
end $$;
reset role;
select pg_temp.simulate_silence(interval '2 hours');
do $$
begin
    set local role anon;
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'silent stop at two hours';
    set local role authenticated;
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    assert presence_summary() is null and presence_traffic(7) is null;
    assert presence_results()->>'linked'='1', 'Core unaffected by silent stop';
end $$;
rollback;
\echo PASS simulated silence at 89:59, 90:00, 119:59 and 120:00 without later failure

begin;
delete from cron.job_run_details where runid=(select run_id from private.presence_retention);
\ir presence_traffic.monitor.sql
select pg_temp.check_monitor(:'retention_state','unavailable',:retention_run);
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
