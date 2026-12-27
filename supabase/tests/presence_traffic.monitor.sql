\set ON_ERROR_STOP 1
with pending as (
    select min(r.runid) as first_failure
    from cron.job_run_details r join cron.job j using(jobid)
    where j.jobname='agendix-presence-traffic-expiry' and j.database=current_database()
        and j.username=current_user and r.status='failed' and r.runid>:'acknowledged_run'::bigint
)
select case
    when first_failure is not null then 'failed'
    when h.ran_at<=now()-interval '90 minutes' then 'overdue'
    when h.run_id is null or not private.presence_cron_ready(h.run_id) then 'unavailable'
    else 'healthy'
end as state, coalesce(first_failure,h.run_id,0) as run
from pending left join private.presence_retention h on h.singleton
\gset retention_
\echo PRESENCE_RETENTION :retention_state :retention_run
