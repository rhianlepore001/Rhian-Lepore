do $$
declare
  a text := '10000000-0000-4000-8000-000000000001';
  b text := '20000000-0000-4000-8000-000000000002';
  staff text := '30000000-0000-4000-8000-000000000003';
  g uuid := gen_random_uuid();
  x uuid := gen_random_uuid();
  y uuid := gen_random_uuid();
  walk uuid := gen_random_uuid();
  pro uuid := gen_random_uuid();
  t uuid;
  t2 uuid;
  r jsonb;
  url text := 'https://g.page/r/Ab_CD-123/review';
begin
  insert into profiles(id,business_slug,company_id,role) values (a,'casa-a',a,'owner'),(b,'casa-b',b,'owner'),(staff,'staff-a',a,'staff');
  insert into team_members values(pro,a,staff::uuid,true,null);
  insert into establishment_sites(company_id,published_config,published,presence_enabled) values(a,jsonb_build_object('primaryAction','visit','googleReviewUrl',url),true,true),(b,'{}',true,true);
  insert into public_bookings(id,business_id,group_id,referral_source) values(x,a,g,'google'),(y,a,g,'google');
  insert into appointments(user_id,public_booking_id) values(a,x),(a,x),(a,y);
  insert into appointments(id,user_id,client_id,professional_id) values(walk,a,pro,pro);
  insert into appointments(user_id,client_id,appointment_time,completed_at) values(a,pro,now()-interval '60 days',now()-interval '60 days');
  insert into appointments(user_id,status) values(a,'Cancelled'),(a,'NoShow'),(b,'Completed');
  insert into finance_records(user_id,appointment_id,revenue,payment_method,status)
    select a,id,40,'pix',case when public_booking_id=x then 'paid' else 'pending' end from appointments where user_id=a;
  perform set_config('request.jwt.claim.sub',a,true);
  set local role authenticated;
  assert get_public_establishment_site('casa-a')#>>'{config,primaryAction}'='visit', 'public CTA';
  t := (create_appointment_review_invite(walk)->>'token')::uuid;
  t2 := (create_appointment_review_invite(walk)->>'token')::uuid;
  assert presence_results()->>'total'='3','individual visits';
  perform set_config('request.jwt.claim.sub',b,true);
  assert presence_results()->>'total'='1','isolated owner';
  begin
    perform record_presence_visit(null,walk,'first','google');
    raise exception 'cross-tenant write';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',staff,true);
  begin
    perform presence_results();
    raise exception 'staff read';
  exception when insufficient_privilege then null; end;
  assert record_presence_visit(null,walk,'first',null);
  set local role anon;
  assert get_customer_review_invite(t)->>'google_review_url'=url;
  assert record_presence_visit(t,null,'first','passing');
  assert not record_presence_visit(t2,null,'first','google');
  assert not record_presence_visit(t,null,'returning',null);
  assert submit_customer_review(t,1,'Teste fictício')->>'google_review_url'=url;
  assert not (get_customer_review_invite(t) ?| array['source','client_id','company_id','visit_kind']);
  begin
    perform presence_results();
    raise exception 'anon read';
  exception when insufficient_privilege then null; end;
  reset role;
  perform set_config('request.jwt.claim.sub',a,true);
  r := presence_results();
  assert r->>'bookings'='1' and r->>'completed'='1' and r->>'linked'='2', 'group and services';
  assert r->>'paid'='1' and r->>'revenue'='80','verified amounts';
  assert r->>'first'='0' and r->>'returning'='1' and r->>'conflicts'='1','history';
  assert (select count(*)=1 from private.presence_visits where source='passing');
  update appointments set status='Cancelled' where id=walk;
  assert not (get_customer_review_invite(t) ? 'google_review_url');
  begin
    perform record_presence_visit(t,null,'first','passing');
    raise exception 'cancelled';
  exception when insufficient_privilege then null; end;
  assert presence_results()->>'total'='2';
end $$;
