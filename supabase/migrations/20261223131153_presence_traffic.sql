begin;
set local lock_timeout = '5s';

create table private.presence_openings (
    company_id text not null references public.establishment_sites(company_id) on delete cascade,
    view_hash bytea not null,
    opened_at timestamptz not null default now(),
    source text not null check (source in ('google','instagram','qr','other','unknown')),
    actions text[] not null default '{}' check (actions <@ array['booking','whatsapp','directions']),
    primary key (company_id,view_hash)
);
create index presence_openings_expiry_idx on private.presence_openings(opened_at);

create table private.presence_minutes (
    company_id text not null references public.establishment_sites(company_id) on delete cascade,
    bucket timestamptz not null,
    google smallint not null default 0,
    instagram smallint not null default 0,
    qr smallint not null default 0,
    other smallint not null default 0,
    unknown smallint not null default 0,
    booking smallint not null default 0,
    whatsapp smallint not null default 0,
    directions smallint not null default 0,
    limited boolean not null default false,
    check (google + instagram + qr + other + unknown + booking + whatsapp + directions <= 120),
    primary key (company_id,bucket)
);
create index presence_minutes_expiry_idx on private.presence_minutes(bucket);
alter table private.presence_openings enable row level security;
alter table private.presence_minutes enable row level security;
revoke all on private.presence_openings,private.presence_minutes from public,anon,authenticated,service_role;

create table private.presence_retention (
    singleton boolean primary key default true check (singleton),
    run_id bigint not null,
    ran_at timestamptz not null
);
alter table private.presence_retention enable row level security;
revoke all on private.presence_retention from public,anon,authenticated,service_role;

create function private.purge_presence_traffic() returns void
language plpgsql security invoker set search_path = '' as $$
begin
    delete from private.presence_openings where opened_at<=now()-interval '1 hour';
    delete from private.presence_minutes where bucket<date_trunc('minute',now())-interval '720 hours';
    if exists (select from pg_catalog.pg_extension where extname='pg_cron') then
        insert into private.presence_retention(run_id,ran_at)
            select runid,now() from cron.job_run_details
            where job_pid=pg_backend_pid() and status='running' and database=current_database()
              and username=current_user and command='select private.purge_presence_traffic()'
            order by runid desc limit 1
        on conflict(singleton) do update set run_id=excluded.run_id,ran_at=excluded.ran_at;
    end if;
end $$;
revoke all on function private.purge_presence_traffic() from public,anon,authenticated,service_role;

create function private.presence_cron_ready(p_run_id bigint)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
begin
    if not exists (select from pg_catalog.pg_extension where extname='pg_cron')
       or current_setting('cron.launch_active_jobs',true) is distinct from 'on'
       or current_setting('cron.log_run',true) is distinct from 'on' then
        return false;
    end if;
    return exists (
        select from cron.job_run_details r join cron.job j on j.jobid=r.jobid
        where r.runid=p_run_id and r.status='succeeded' and r.end_time>now()-interval '2 hours'
          and j.jobname='agendix-presence-traffic-expiry' and j.active and j.schedule='7 * * * *'
          and j.command='select private.purge_presence_traffic()' and r.command=j.command
          and j.database=current_database() and r.database=j.database
          and j.username=current_user and r.username=j.username
          and not exists (select from cron.job_run_details later
              where later.runid>r.runid and later.jobid=j.jobid and later.status='failed')
    );
exception when insufficient_privilege or undefined_table or invalid_schema_name or undefined_column then
    return false;
end $$;
revoke all on function private.presence_cron_ready(bigint) from public,anon,authenticated,service_role;

do $$
begin
    if exists (select 1 from pg_catalog.pg_extension where extname='pg_cron') then
        if exists (select from cron.job where jobname='agendix-presence-traffic-expiry' and username=current_user) then
            raise exception 'presence_cron_name_conflict';
        end if;
        perform cron.schedule('agendix-presence-traffic-expiry','7 * * * *','select private.purge_presence_traffic()');
    end if;
end $$;

create function private.record_presence_event(p_slug text,p_view uuid,p_kind text,p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
    tenant text;
    digest bytea;
    opening private.presence_openings%rowtype;
    stamp timestamptz := date_trunc('minute',now());
    usage private.presence_minutes%rowtype;
begin
    if p_view is null or p_view::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab]'
        or p_kind is null or p_kind not in ('view','booking','whatsapp','directions')
        or p_source is null or p_source not in ('google','instagram','qr','other','unknown')
        or p_slug is null or octet_length(p_slug) not between 1 and 256 then
        return false;
    end if;
    if not exists (select from private.presence_retention
        where ran_at>now()-interval '2 hours' and private.presence_cron_ready(run_id)) then
        return false;
    end if;
    select min(s.company_id) into tenant
    from public.profiles p join public.establishment_sites s on s.company_id=p.id
    where p.business_slug=p_slug and s.presence_enabled and s.published
    having count(*)=1;
    if tenant is null or (auth.uid() is not null and public.get_auth_company_id()=tenant) then
        return false;
    end if;

    perform pg_advisory_xact_lock(hashtextextended('agendix:presence:' || tenant,0));
    digest := sha256(convert_to(tenant || ':' || p_view::text,'UTF8'));
    select * into opening from private.presence_openings where company_id=tenant and view_hash=digest;
    if found then
        if opening.source<>p_source or opening.opened_at<=now()-interval '1 hour' then return false; end if;
        if p_kind='view' or p_kind=any(opening.actions) then return true; end if;
    elsif p_kind<>'view' then
        return false;
    end if;

    select * into usage from private.presence_minutes where company_id=tenant and bucket=stamp;
    if not found then
        delete from private.presence_openings where company_id=tenant and opened_at<=now()-interval '1 hour';
        delete from private.presence_minutes where company_id=tenant and bucket<stamp-interval '720 hours';
        insert into private.presence_minutes(company_id,bucket) values (tenant,stamp);
    elsif usage.limited then
        return false;
    elsif usage.google+usage.instagram+usage.qr+usage.other+usage.unknown+
          usage.booking+usage.whatsapp+usage.directions >= 120 then
        update private.presence_minutes set limited=true where company_id=tenant and bucket=stamp;
        return false;
    end if;

    if p_kind='view' then
        insert into private.presence_openings(company_id,view_hash,source) values(tenant,digest,p_source);
    else
        update private.presence_openings set actions=array_append(actions,p_kind)
        where company_id=tenant and view_hash=digest;
    end if;
    update private.presence_minutes set
        google=google+(p_kind='view' and p_source='google')::int,
        instagram=instagram+(p_kind='view' and p_source='instagram')::int,
        qr=qr+(p_kind='view' and p_source='qr')::int,
        other=other+(p_kind='view' and p_source='other')::int,
        unknown=unknown+(p_kind='view' and p_source='unknown')::int,
        booking=booking+(p_kind='booking')::int,
        whatsapp=whatsapp+(p_kind='whatsapp')::int,
        directions=directions+(p_kind='directions')::int
    where company_id=tenant and bucket=stamp;
    return true;
end $$;

create function private.presence_traffic(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    tenant text := public.get_auth_company_id();
    since timestamptz;
begin
    if auth.uid() is null or tenant is null or public.get_auth_role() is distinct from 'owner' then
        raise insufficient_privilege;
    end if;
    if p_days is null or p_days not in (7,30) then
        raise invalid_parameter_value using message='invalid_window';
    end if;
    if not exists (select 1 from public.establishment_sites s where s.company_id=tenant and s.presence_enabled and s.published) then
        return null;
    end if;
    if not exists (select from private.presence_retention
        where ran_at>now()-interval '2 hours' and private.presence_cron_ready(run_id)) then
        return null;
    end if;
    since := date_trunc('minute',now())-p_days*interval '24 hours';
    return (
        select jsonb_build_object('as_of',now(),'since',since,'limited',coalesce(bool_or(limited),false),
            'views',coalesce(sum(google+instagram+qr+other+unknown),0),
            'booking',coalesce(sum(booking),0),'whatsapp',coalesce(sum(whatsapp),0),'directions',coalesce(sum(directions),0),
            'sources',jsonb_build_object('google',coalesce(sum(google),0),'instagram',coalesce(sum(instagram),0),
                'qr',coalesce(sum(qr),0),'other',coalesce(sum(other),0),'unknown',coalesce(sum(unknown),0)))
        from private.presence_minutes where company_id=tenant and bucket between since and now()
    );
end $$;

create function private.presence_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    traffic jsonb := private.presence_traffic(30);
    tenant text := public.get_auth_company_id();
    linked bigint;
begin
    if traffic is null then return null; end if;
    with recent as materialized (
        select distinct a.public_booking_id as bid from public.appointments a
        where a.user_id=tenant and a.public_booking_id is not null and a.status='Completed'
            and coalesce(a.completed_at,a.appointment_time) between now()-interval '30 days' and now()
    )
    select count(*) into linked from recent r
    join public.public_bookings b on b.id=r.bid and b.business_id=tenant
    where b.referral_source is not null and private.customer_review_visit_is_complete(tenant,r.bid,null)
        and not exists (select 1 from public.appointments a where a.user_id=tenant and a.public_booking_id=r.bid
            and a.status='Completed' and coalesce(a.completed_at,a.appointment_time)>now());
    return traffic - 'sources' - 'as_of' - 'since' || jsonb_build_object('linked',linked);
end $$;

create function public.record_presence_event(p_slug text,p_view uuid,p_kind text,p_source text)
returns boolean language sql security invoker set search_path = ''
return private.record_presence_event(p_slug,p_view,p_kind,p_source);
create function public.presence_traffic(p_days integer) returns jsonb
language sql stable security invoker set search_path = '' return private.presence_traffic(p_days);
create function public.presence_summary() returns jsonb
language sql stable security invoker set search_path = '' return private.presence_summary();

revoke all on function public.record_presence_event(text,uuid,text,text),private.record_presence_event(text,uuid,text,text),
    public.presence_traffic(integer),private.presence_traffic(integer),public.presence_summary(),private.presence_summary()
    from public,anon,authenticated,service_role;
grant execute on function public.record_presence_event(text,uuid,text,text),private.record_presence_event(text,uuid,text,text)
    to anon,authenticated;
grant execute on function public.presence_traffic(integer),private.presence_traffic(integer),
    public.presence_summary(),private.presence_summary() to authenticated;
commit;
