do $$
declare
  a text := '10000000-0000-4000-8000-000000000001';
  b text := '20000000-0000-4000-8000-000000000002';
  staff text := '30000000-0000-4000-8000-000000000003';
  g uuid := gen_random_uuid();
  x uuid := gen_random_uuid();
  y uuid := gen_random_uuid();
  product uuid := gen_random_uuid();
  skipped uuid := gen_random_uuid();
  walk uuid := gen_random_uuid();
  pro uuid := gen_random_uuid();
  t uuid;
  t2 uuid;
  r jsonb;
  url text := 'https://g.page/r/Ab_CD-123/review';
begin
  assert not has_function_privilege('service_role','public.get_presence_invite(uuid)','execute'), 'unexpected service grant';
  assert not has_function_privilege('service_role','public.record_presence_visit(uuid,uuid,text,text)','execute');
  assert not has_function_privilege('service_role','public.presence_results()','execute');
  assert has_function_privilege('service_role','public.get_customer_review_invite(uuid)','execute');
  assert has_function_privilege('service_role','public.get_presence_site(text)','execute');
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
  assert not (get_public_establishment_site('casa-a')->'config' ? 'primaryAction'), 'Core stays unchanged';
  assert not (get_presence_site('casa-a')->'config' ? 'googleReviewUrl');
  assert get_presence_site('casa-a')#>>'{config,primaryAction}'='visit', 'public CTA';
  assert get_presence_site('casa-a')->>'booking_enabled'='false';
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
  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  begin
    perform record_presence_visit(null,walk,'first','passing');
    raise exception 'anonymous staff write';
  exception when insufficient_privilege then null; end;
  assert get_presence_invite(t)->>'google_review_url'=url;
  begin
    perform record_presence_visit(t,null,'returning','passing');
    raise exception 'invalid source';
  exception when invalid_parameter_value then null; end;
  assert get_presence_invite(t)->>'survey_pending'='true';
  assert record_presence_visit(t,null,'first','passing');
  assert get_presence_invite(t2)->>'survey_pending'='false';
  assert not record_presence_visit(t2,null,'first','google');
  assert not record_presence_visit(t,null,'returning',null);
  assert not (get_customer_review_invite(t) ? 'presence');
  assert submit_customer_review(t,1,'Teste fictício')->>'status'='reviewed';
  assert get_presence_invite(t)->>'google_review_url'=url and get_presence_invite(t)->>'status'='reviewed';
  assert not (get_presence_invite(t) ?| array['source','client_id','company_id','visit_kind']);
  begin
    perform presence_results();
    raise exception 'anon read';
  exception when insufficient_privilege then null; end;
  reset role;
  perform set_config('request.jwt.claim.sub',a,true);
  r := presence_results();
  assert r->>'bookings'='1' and r->>'completed'='1' and r->>'linked'='2', 'group and services';
  assert r->>'paid'='1' and r->>'revenue'='80','verified amounts';
  insert into finance_records(id,user_id,appointment_id,revenue,payment_method,status)
    select product,a,id,125,'pix','paid' from appointments where public_booking_id=x limit 1;
  insert into product_sales(company_id,finance_record_id) values(a::uuid,product);
  assert presence_results()->>'revenue'='80','product must not inflate or invalidate service revenue';
  update appointments set payment_method=null where public_booking_id=x;
  assert presence_results()->>'revenue' is null,'missing payment method';
  update appointments set payment_method='pix' where public_booking_id=x;
  insert into public_bookings(id,business_id,referral_source) values(skipped,a,'instagram');
  insert into appointments(user_id,public_booking_id,status) values(a,skipped,'NoShow');
  assert presence_results()->>'bookings'='1' and presence_results()->>'linked'='2','no-show';
  update appointments set status='Cancelled' where public_booking_id=skipped;
  assert presence_results()->>'bookings'='1' and presence_results()->>'linked'='2','cancelled reservation';
  assert r->>'first'='0' and r->>'returning'='1' and r->>'conflicts'='1','history';
  assert (select count(*)=1 from private.presence_visits where source='passing');
  update appointments set completed_at=null where client_id=pro and id<>walk;
  assert presence_results()->>'conflicts'='1','legacy visit without completion timestamp';
  update appointments set dependent_id=gen_random_uuid() where client_id=pro and id<>walk;
  assert presence_results()->>'first'='1','different dependent';
  update appointments set completed_at=now()-interval '31 days', appointment_time=now()-interval '31 days'
    where id=(select id from appointments where public_booking_id=x limit 1);
  assert presence_results()->>'revenue'='40','service outside period';
  insert into finance_records(user_id,appointment_id,revenue,payment_method,status)
    select a,id,40,'pix','paid' from appointments where public_booking_id=x;
  assert presence_results()->>'revenue' is null,'duplicate payments';
  perform set_config('request.jwt.claim.sub',staff,true);
  update team_members set active=false;
  assert not presence_can_record(walk);
  begin
    perform record_presence_visit(null,walk,'first','other');
    raise exception 'inactive staff';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a,true);
  update establishment_sites set published_config='{"googleReviewUrl":"https://g.page/r/abc/review?token=bad"}' where company_id=a;
  assert not (get_presence_invite(t) ? 'google_review_url');
  update establishment_sites set published=false,presence_enabled=false where company_id=a;
  assert not (get_presence_invite(t) ? 'presence');
  begin
    perform presence_results();
    raise exception 'disabled module';
  exception when insufficient_privilege then null; end;
  update establishment_sites set published=true,presence_enabled=true,published_config=jsonb_build_object('googleReviewUrl',url) where company_id=a;
  update appointments set status='Cancelled' where id=walk;
  assert not (get_presence_invite(t) ? 'google_review_url');
  begin
    perform record_presence_visit(t,null,'first','passing');
    raise exception 'cancelled';
  exception when insufficient_privilege then null; end;
  assert presence_results()->>'total'='2';
  assert presence_results()->>'linked_first'='0','unknown visit must not be new';
  perform record_presence_visit(null,(select id from appointments where public_booking_id=x limit 1),'first','referral');
  assert presence_results()->>'linked_first'='1','one first visit across several services';
  assert presence_results()#>>'{declared,referral}'='1' and presence_results()#>>'{links,google}'='2';
  t := (create_appointment_review_invite((select id from appointments where public_booking_id=y))->>'token')::uuid;
  assert record_presence_visit(t,null,'first',null);
  assert get_presence_invite(t)->>'survey_pending'='false','respect refusal';
  assert not record_presence_visit(t,null,'first','google');
end $$;

do $$
declare
  a text := '40000000-0000-4000-8000-000000000004';
  token uuid := gen_random_uuid();
  bid uuid;
  r jsonb;
begin
  insert into profiles(id,business_slug,company_id,role,public_booking_enabled) values(a,'casa-c',a,'owner',true);
  insert into establishment_sites(company_id,published_config,published,presence_enabled)
    values(a,'{"primaryAction":"booking","googleReviewUrl":"https://g.page/r/Ab_CD-123/review"}',true,true);
  set local role anon;
  select id into bid from public.create_public_booking(a,'Fictício','11000000000',array[gen_random_uuid(),gen_random_uuid()],
    gen_random_uuid(),now()-interval '2 hours',150,60,'[]'::jsonb,token,'google');
  assert not (get_presence_invite(token) ? 'google_review_url'), 'pending appointment';
  reset role;
  perform set_config('request.jwt.claim.sub',a,true);
  r := presence_results();
  assert r->>'bookings'='1' and r->>'completed'='0' and r->>'linked'='0', 'booking before completion';
  assert (select count(*)=2 from appointments where user_id=a and public_booking_id=bid and referral_source='google');
  update appointments set status='Completed', completed_at=now() where id=(select id from appointments where user_id=a and public_booking_id=bid limit 1);
  assert presence_results()->>'linked'='0' and not (get_presence_invite(token) ? 'presence'), 'partial service';
  update appointments set status='Completed', completed_at=now() where user_id=a and public_booking_id=bid;
  assert get_presence_invite(token)->>'google_review_url'='https://g.page/r/Ab_CD-123/review';
  r := presence_results();
  assert r->>'bookings'='1' and r->>'completed'='1' and r->>'linked'='1' and r#>>'{links,google}'='1';
  assert r->>'first'='0' and r->>'returning'='0' and r->>'paid'='0' and r->>'revenue' is null, 'no responses or payment';
end $$;
