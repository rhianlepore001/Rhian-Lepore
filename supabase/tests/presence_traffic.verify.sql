begin;
do $$
begin
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'no capture until first purge';
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    set local role authenticated;
    assert presence_traffic(30) is null and presence_summary() is null, 'unavailable without purge';
    reset role;
    perform private.purge_presence_traffic();
    perform set_config('request.jwt.claim.sub','',true);
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'manual cleanup cannot enable collection';
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    assert presence_summary() is null and presence_traffic(7) is null, 'manual cleanup cannot imply available analytics';
    if current_setting('listen_addresses')<>'' or exists(select from pg_catalog.pg_extension where extname='pg_cron') then
        raise exception 'simulation requires isolated socket-only harness without pg_cron';
    end if;
    insert into private.presence_retention(run_id,ran_at) values(-1,now());
    assert presence_traffic(7) is null, 'timestamp alone cannot enable collection';
end $$;

create or replace function private.presence_cron_ready(p_run_id bigint)
returns boolean language sql stable security invoker set search_path='' as $$ select p_run_id=-1 $$;

do $$
begin
    perform set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000004',true);
    update private.presence_retention set ran_at=now()-interval '2 hours';
    assert presence_traffic(7) is null, 'expired maintenance';
    perform set_config('request.jwt.claim.sub','',true);
    assert not record_presence_event('casa-c',gen_random_uuid(),'view','google'), 'collection stops when maintenance expires';
    update private.presence_retention set ran_at=now();
end $$;

do $$
declare
    a text := '10000000-0000-4000-8000-000000000001';
    b text := '20000000-0000-4000-8000-000000000002';
    staff text := '30000000-0000-4000-8000-000000000003';
    c text := '40000000-0000-4000-8000-000000000004';
    nonce uuid := gen_random_uuid();
    event text;
    r jsonb;
    baseline jsonb;
    stamp timestamptz := date_trunc('minute', now());
begin
    perform set_config('request.jwt.claim.sub',b,true);
    set local role authenticated;
    assert presence_summary() = '{"views":0,"booking":0,"whatsapp":0,"directions":0,"linked":0,"limited":false}', 'no link, no preview';
    assert not record_presence_event('casa-b',nonce,'view','google'), 'owner self-test';
    begin
        perform presence_traffic(31);
        raise exception 'arbitrary window';
    exception when invalid_parameter_value then null; end;
    begin
        perform presence_traffic(null);
        raise exception 'missing window';
    exception when invalid_parameter_value then null; end;
    perform set_config('request.jwt.claim.sub',a,true);
    assert presence_summary()->>'linked'='2', 'group, services, cancelled, no-show';
    perform set_config('request.jwt.claim.sub',c,true);
    baseline := presence_results();
    assert presence_summary()->>'linked'='1', 'Core result before traffic';
    perform set_config('request.jwt.claim.sub',staff,true);
    begin
        perform presence_summary();
        raise exception 'staff preview';
    exception when insufficient_privilege then null; end;
    begin
        perform presence_traffic(7);
        raise exception 'staff metrics';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub','',true);
    begin
        perform presence_summary();
        raise exception 'expired session';
    exception when insufficient_privilege then null; end;
    set local role anon;
    begin
        perform presence_summary();
        raise exception 'anonymous preview';
    exception when insufficient_privilege then null; end;
    begin
        perform presence_traffic(30);
        raise exception 'anonymous metrics';
    exception when insufficient_privilege then null; end;
    assert not record_presence_event('casa-c',nonce,'booking','google'), 'orphan';
    assert not record_presence_event('missing',nonce,'view','google');
    assert not record_presence_event('casa-c',nonce,'view','https://example.invalid?name=fake');
    assert not record_presence_event('casa-c',nonce,'paid','google');
    assert not record_presence_event('casa-c',nonce,null,'google');
    assert not record_presence_event('casa-c',nonce,'view',null);
    assert not record_presence_event('casa-c',null,'view','google');
    assert not record_presence_event('casa-c','00000000-0000-0000-0000-000000000000','view','google');
    foreach event in array array['view','booking','whatsapp','directions'] loop
        assert record_presence_event('casa-c',nonce,event,'google');
        assert record_presence_event('casa-c',nonce,event,'google'), 'idempotent retry';
        assert not record_presence_event('casa-c',nonce,event,'instagram'), 'source changed';
    end loop;
    assert not record_presence_event('casa-b',nonce,'directions','google'), 'cross-company click';
    assert record_presence_event('casa-b',nonce,'view','unknown'), 'nonce is local to a company';
    foreach event in array array['instagram','qr','unknown','other'] loop
        assert record_presence_event('casa-c',gen_random_uuid(),'view',event);
    end loop;
    reset role;
    update establishment_sites set published_config='{"primaryAction":"visit"}' where company_id=c;
    perform set_config('request.jwt.claim.sub',c,true);
    set local role authenticated;
    r := presence_traffic(7);
    assert r - 'as_of' - 'since' = '{"views":5,"booking":1,"whatsapp":1,"directions":1,"limited":false,"sources":{"google":1,"instagram":1,"qr":1,"unknown":1,"other":1}}';
    assert (r->>'since')::timestamptz=stamp-interval '168 hours' and (r->>'as_of')::timestamptz=now();
    assert presence_summary() = '{"views":5,"booking":1,"whatsapp":1,"directions":1,"linked":1,"limited":false}', 'CTA change preserves history';
    assert presence_results() - 'action' - 'review_configured' = baseline - 'action' - 'review_configured', 'no effects on Core';
    perform set_config('request.jwt.claim.sub',b,true);
    assert presence_traffic(30)->>'views'='1', 'only company B';
    assert presence_traffic(30)#>>'{sources,unknown}'='1';
    reset role;
    update establishment_sites set published=false where company_id=b;
    assert presence_summary() is null and presence_traffic(30) is null;
    perform set_config('request.jwt.claim.sub','',true);
    assert not record_presence_event('casa-b',gen_random_uuid(),'view','other');
    update establishment_sites set presence_enabled=false where company_id=b;
    assert not record_presence_event('casa-b',gen_random_uuid(),'view','other');
    perform set_config('request.jwt.claim.sub',b,true);
    assert presence_summary() is null and presence_traffic(7) is null;
    update establishment_sites set presence_enabled=true,published=true where company_id=b;
    perform set_config('request.jwt.claim.sub',c,true);
    insert into private.presence_minutes(company_id,bucket,unknown,limited)
        values(c,stamp-interval '168 hours',3,false),(c,stamp-interval '168 hours 1 minute',4,true),
            (c,stamp-interval '720 hours',5,false),(c,stamp-interval '720 hours 1 minute',6,true);
    assert presence_traffic(7)->>'views'='8' and presence_traffic(7)->>'limited'='false';
    assert presence_traffic(30)->>'views'='17' and presence_summary()->>'limited'='true';
    update private.presence_openings set opened_at=now()-interval '1 hour' where company_id=c;
    perform set_config('request.jwt.claim.sub','',true);
    assert not record_presence_event('casa-c',nonce,'whatsapp','google'), 'expired nonce';
    perform private.purge_presence_traffic();
    assert not exists(select 1 from private.presence_openings where company_id=c);
    assert exists(select 1 from private.presence_openings where company_id=b);
    assert (select count(*)=4 from private.presence_minutes where company_id=c);
    set local role anon;
    for i in 1..119 loop
        assert record_presence_event('casa-b',gen_random_uuid(),'view','qr');
    end loop;
    assert not record_presence_event('casa-b',gen_random_uuid(),'view','qr'), 'rate limit';
    assert not record_presence_event('casa-b',nonce,'whatsapp','unknown'), 'limit includes actions';
    assert record_presence_event('casa-a',gen_random_uuid(),'view','qr'), 'independent quotas';
    reset role;
    perform set_config('request.jwt.claim.sub',b,true);
    assert presence_summary() = '{"views":120,"booking":0,"whatsapp":0,"directions":0,"linked":0,"limited":true}';
    assert (select count(*)=120 from private.presence_openings where company_id=b), 'no nonce on rejection';
end $$;

do $$
declare
    tbl text;
    who text;
begin
    foreach tbl in array array['private.presence_openings','private.presence_minutes','private.presence_retention'] loop
        assert (select relrowsecurity from pg_class where oid=tbl::regclass);
        foreach who in array array['anon','authenticated'] loop
            assert not has_table_privilege(who,tbl,'SELECT, INSERT, UPDATE, DELETE, TRUNCATE');
            assert not has_function_privilege(who,'private.purge_presence_traffic()','EXECUTE');
            assert not has_function_privilege(who,'private.presence_cron_ready(bigint)','EXECUTE');
        end loop;
    end loop;
end $$;

commit;
begin;
grant usage on schema private to anon,authenticated;
grant select,insert on private.presence_openings,private.presence_minutes to anon,authenticated;
set local role anon;
do $$
begin
    assert not exists (select 1 from private.presence_openings);
    assert not exists (select 1 from private.presence_minutes);
    begin
        insert into private.presence_minutes(company_id,bucket,google)
            values('20000000-0000-4000-8000-000000000002',now()+interval '2 minutes',99);
        raise exception 'anonymous write bypassing capture';
    exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
do $$
begin
    perform set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',true);
    assert not exists(select 1 from private.presence_openings);
    assert not exists(select 1 from private.presence_minutes);
    assert presence_traffic(30)->>'views'='120', 'aggregate only';
    begin
        insert into private.presence_openings(company_id,view_hash,source)
            values('10000000-0000-4000-8000-000000000001',decode('aa','hex'),'google');
        raise exception 'cross-company write';
    exception when insufficient_privilege then null; end;
end $$;
rollback;
