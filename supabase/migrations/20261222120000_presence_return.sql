begin;
set local lock_timeout = '5s';

create table private.presence_visits (
    company_id text not null references public.establishment_sites(company_id) on delete cascade,
    booking_id uuid unique references public.public_bookings(id) on delete cascade,
    appointment_id uuid unique references public.appointments(id) on delete cascade,
    visit_kind text not null check (visit_kind in ('first','returning')),
    declined boolean not null default false,
    source text check (source in ('google','instagram','facebook','referral','passing','other')),
    check (visit_kind = 'first' or source is null),
    check (num_nonnulls(booking_id,appointment_id) = 1)
);
create index presence_visits_company_idx on private.presence_visits(company_id);
alter table private.presence_visits enable row level security;
revoke all on private.presence_visits from public, anon, authenticated, service_role;

create function private.presence_review_url(c jsonb) returns text
language sql immutable set search_path = '' as $$
    select case when c->>'googleReviewUrl' ~ '^https://(g[.]page/r/[A-Za-z0-9_-]{1,200}/review|search[.]google[.]com/local/writereview[?]placeid=[A-Za-z0-9_-]{1,200})$'
        then c->>'googleReviewUrl' end
$$;

revoke all on function private.presence_review_url(jsonb) from public,anon,authenticated,service_role;

create function private.preserve_presence_settings() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
    field text;
begin
    foreach field in array array['primaryAction','googleReviewUrl'] loop
        if old.draft_config ? field and not (new.draft_config ? field) then
            new.draft_config := jsonb_set(new.draft_config, array[field], old.draft_config->field);
        end if;
        if old.published_config ? field and not (new.published_config ? field) then
            new.published_config := jsonb_set(new.published_config, array[field], old.published_config->field);
        end if;
    end loop;
    return new;
end $$;
revoke all on function private.preserve_presence_settings() from public,anon,authenticated,service_role;
create trigger preserve_presence_settings before update of draft_config,published_config
    on public.establishment_sites for each row execute function private.preserve_presence_settings();

create function private.presence_site(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_set(site.doc, '{config,primaryAction}', to_jsonb(
        case when s.published_config->>'primaryAction' in ('visit','whatsapp') then s.published_config->>'primaryAction' else 'booking' end))
        || jsonb_build_object('booking_enabled',coalesce(p.public_booking_enabled,true))
    from (select public.get_public_establishment_site(p_slug) as doc) site
    join public.profiles p on p.business_slug=p_slug
    join public.establishment_sites s on s.company_id=p.id and s.published and s.presence_enabled
$$;

create function private.presence_invite(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select public.get_customer_review_invite(p_token) || coalesce((
        select jsonb_strip_nulls(jsonb_build_object('presence',true,
            'survey_pending',not exists(
                select 1 from private.presence_visits v
                where v.company_id=l.company_id and (v.booking_id=l.booking_id or v.appointment_id=l.appointment_id)
                  and (v.visit_kind='returning' or v.source is not null or v.declined)),
            'google_review_url',private.presence_review_url(s.published_config)))
        from private.customer_review_links l
        join public.establishment_sites s on s.company_id=l.company_id and s.published and s.presence_enabled
        where l.token_hash=private.customer_review_token_hash(p_token)
          and private.customer_review_visit_is_complete(l.company_id,l.booking_id,l.appointment_id)
    ), '{}'::jsonb)
$$;

create function private.presence_staff_visit(p_appointment_id uuid)
returns table(company_id text, booking_id uuid, appointment_id uuid)
language sql stable security definer set search_path = '' as $$
    select a.user_id, a.public_booking_id, case when a.public_booking_id is null then a.id end
    from public.appointments a
    join public.establishment_sites s on s.company_id=a.user_id and s.presence_enabled and s.published
    where a.id=p_appointment_id and a.user_id=public.get_auth_company_id()
      and a.status='Completed' and auth.uid() is not null
      and (public.get_auth_role()='owner' or (public.get_auth_role()='staff' and exists (
          select 1 from public.team_members tm where tm.user_id::text=a.user_id
            and tm.id=a.professional_id and tm.staff_user_id=auth.uid() and tm.active and tm.deleted_at is null)))
      and private.customer_review_visit_is_complete(a.user_id,a.public_booking_id,a.id)
$$;
revoke all on function private.presence_staff_visit(uuid) from public,anon,authenticated,service_role;

create function private.presence_can_record(p_appointment_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists(select 1 from private.presence_staff_visit(p_appointment_id) v
        where not exists(select 1 from private.presence_visits d where d.company_id=v.company_id
            and (d.booking_id=v.booking_id or d.appointment_id=v.appointment_id)))
$$;

create function private.record_presence_visit(p_token uuid,p_appointment_id uuid,p_kind text,p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
    tenant text;
    booking uuid;
    appointment uuid;
begin
    if p_token is not null and p_appointment_id is null then
        select l.company_id,l.booking_id,l.appointment_id into tenant,booking,appointment
        from private.customer_review_links l
        join public.establishment_sites s on s.company_id=l.company_id and s.published and s.presence_enabled
        where l.token_hash=private.customer_review_token_hash(p_token)
          and private.customer_review_visit_is_complete(l.company_id,l.booking_id,l.appointment_id);
    elsif p_token is null and p_appointment_id is not null then
        select * into tenant,booking,appointment from private.presence_staff_visit(p_appointment_id);
    end if;
    if tenant is null then
        raise insufficient_privilege using message='visit_unavailable';
    end if;
    if p_kind is null or p_kind not in ('first','returning')
        or (p_source is not null and (p_kind<>'first' or p_source not in ('google','instagram','facebook','referral','passing','other'))) then
        raise invalid_parameter_value using message='invalid_visit';
    end if;
    insert into private.presence_visits(company_id,booking_id,appointment_id,visit_kind,source,declined)
    values (tenant,booking,appointment,p_kind,p_source,p_token is not null and p_kind='first' and p_source is null) on conflict do nothing;
    if found then return true; end if;
    update private.presence_visits d set source=p_source, declined=p_source is null
    where d.company_id=tenant and (d.booking_id=booking or d.appointment_id=appointment)
      and d.visit_kind='first' and p_kind='first' and d.source is null and not d.declined and (p_source is not null or p_token is not null);
    return found;
end $$;

create function private.presence_results() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    tenant text := public.get_auth_company_id();
    since timestamptz := now()-interval '30 days';
    configured boolean;
    action text;
begin
    if auth.uid() is null or tenant is null or public.get_auth_role() is distinct from 'owner' then
        raise insufficient_privilege;
    end if;
    select s.published and private.presence_review_url(s.published_config) is not null,
        case when s.published_config->>'primaryAction' in ('visit','whatsapp') then s.published_config->>'primaryAction' else 'booking' end into configured,action
    from public.establishment_sites s where s.company_id=tenant and s.presence_enabled;
    if not found then raise insufficient_privilege; end if;

    return (
    with recent as (
        select distinct a.public_booking_id as bid,case when a.public_booking_id is null then a.id end as aid
        from public.appointments a
        where a.user_id=tenant and a.status='Completed' and coalesce(a.completed_at,a.appointment_time) between since and now()
    ), visits as (
        select r.bid,r.aid,b.referral_source as channel,
          bool_or(a.client_id is not null and exists (
              select 1 from public.appointments old
              where old.user_id=tenant and old.status='Completed' and old.client_id=a.client_id
                and old.dependent_id is not distinct from a.dependent_id
                and coalesce(old.completed_at,old.appointment_time) < coalesce(a.completed_at,a.appointment_time) and old.id<>a.id
                and (r.bid is null or old.public_booking_id is distinct from r.bid)
                and (old.public_booking_id is null or exists (
                    select 1 from public.public_bookings ob where ob.id=old.public_booking_id
                      and ob.business_id=tenant and ob.status in ('confirmed','completed')
                      and (b.group_id is null or ob.group_id is distinct from b.group_id)))
          )) as prior,
          case when bool_and(payment.amount is not null) then sum(payment.amount) filter(where coalesce(a.completed_at,a.appointment_time)>=since) end as amount
        from recent r
        join public.appointments a on a.user_id=tenant and (a.id=r.aid or a.public_booking_id=r.bid)
        left join public.public_bookings b on b.id=r.bid and b.business_id=tenant
        left join lateral (
            select case when count(*)=1 and bool_and(coalesce(f.type='revenue' and f.status='paid'
                and f.payment_method in ('cash','credit','debit','pix','mbway')
                and f.payment_method=a.payment_method and f.revenue>=0 and f.revenue<'Infinity'::numeric,false))
                then max(f.revenue) end as amount
            from public.finance_records f where f.user_id::text=tenant and f.appointment_id=a.id
              and not exists(select 1 from public.product_sales ps where ps.company_id::text=tenant and ps.finance_record_id=f.id)
        ) payment on true
        where a.status='Completed' and private.customer_review_visit_is_complete(tenant,r.bid,r.aid)
        group by r.bid,r.aid,b.referral_source
        having bool_and(coalesce(a.completed_at,a.appointment_time)<=now())
    ), classified as (
        select v.*,coalesce(v.prior or d.visit_kind='returning',false) as recurring,
            coalesce(not v.prior and d.visit_kind='first',false) as first_visit,
            v.prior and d.visit_kind='first' as conflict,d.source
        from visits v left join private.presence_visits d on d.company_id=tenant
          and (d.booking_id=v.bid or d.appointment_id=v.aid)
    ), marked as (
        select b.group_id,case when b.group_id is null then b.id end,
            bool_or(private.customer_review_visit_is_complete(tenant,b.id,null)) as served
        from public.public_bookings b
        where b.business_id=tenant and b.status in ('confirmed','completed')
          and b.referral_source is not null and b.appointment_time between since and now()
          and not exists (
              select 1 from public.appointments a where a.user_id=tenant and a.public_booking_id=b.id
              group by a.public_booking_id having bool_and(a.status in ('Cancelled','NoShow','no_show','cancelled')))
        group by b.group_id,case when b.group_id is null then b.id end
    )
    select jsonb_build_object(
        'review_configured',configured,'action',action,
        'bookings',(select count(*) from marked),'completed',(select count(*) from marked where served),
        'total',count(*),'linked',count(channel),'first',count(*) filter(where first_visit),
        'linked_first',count(*) filter(where channel is not null and first_visit),
        'returning',count(*) filter(where recurring),'conflicts',count(*) filter(where conflict),
        'paid',count(amount) filter(where channel is not null),'revenue',sum(amount) filter(where channel is not null),
        'links',coalesce((select jsonb_object_agg(channel,n) from (select channel,count(*) n from classified where channel is not null group by channel) t),'{}'),
        'declared',coalesce((select jsonb_object_agg(source,n) from (select source,count(*) n from classified where first_visit and source is not null group by source) t),'{}')
    ) from classified);
end $$;

create function public.get_presence_site(p_slug text) returns jsonb
language sql stable security invoker set search_path='' return private.presence_site(p_slug);
create function public.get_presence_invite(p_token uuid) returns jsonb
language sql stable security invoker set search_path='' return private.presence_invite(p_token);
create function public.presence_can_record(p_appointment_id uuid) returns boolean
language sql stable security invoker set search_path='' return private.presence_can_record(p_appointment_id);
create function public.record_presence_visit(p_token uuid,p_appointment_id uuid,p_kind text,p_source text) returns boolean
language sql security invoker set search_path='' return private.record_presence_visit(p_token,p_appointment_id,p_kind,p_source);
create function public.presence_results() returns jsonb
language sql stable security invoker set search_path='' return private.presence_results();

revoke all on function public.get_presence_site(text),private.presence_site(text),
    public.get_presence_invite(uuid),private.presence_invite(uuid),
    public.presence_can_record(uuid),private.presence_can_record(uuid),
    public.record_presence_visit(uuid,uuid,text,text),private.record_presence_visit(uuid,uuid,text,text),
    public.presence_results(),private.presence_results() from public,anon,authenticated,service_role;
grant execute on function public.get_presence_site(text),private.presence_site(text) to anon,authenticated,service_role;
grant execute on function public.get_presence_invite(uuid),private.presence_invite(uuid),
    public.record_presence_visit(uuid,uuid,text,text),private.record_presence_visit(uuid,uuid,text,text) to anon,authenticated;
grant execute on function public.presence_can_record(uuid),private.presence_can_record(uuid),
    public.presence_results(),private.presence_results() to authenticated;
commit;
