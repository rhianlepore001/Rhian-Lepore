begin;
create index idx_appointments_user_time_status on appointments(user_id,appointment_time,status);
create index idx_appointments_user_client_time on appointments(user_id,client_id,appointment_time);
create index idx_finance_records_type_appointment on finance_records(user_id,type,appointment_id);
create index idx_product_sales_finance_record_id on product_sales(finance_record_id);

insert into profiles(id,business_slug,company_id,role)
select v::text,'volume-' || n,v::text,'owner'
from (select n, gen_random_uuid() as v from generate_series(1,2) n) t;
insert into establishment_sites(company_id,published_config,published,presence_enabled)
select id,'{}',true,true from profiles where business_slug like 'volume-%';

insert into public_bookings(business_id,appointment_time,referral_source)
select company_id, now() - i * interval '1 hour','google'
from profiles cross join generate_series(1,6000) i where business_slug like 'volume-%';

insert into appointments(user_id,public_booking_id,client_id,appointment_time,completed_at)
select b.business_id,b.id,b.id,b.appointment_time,b.appointment_time
from public_bookings b join profiles p on p.id=b.business_id cross join generate_series(1,2)
where p.business_slug like 'volume-%';
insert into finance_records(user_id,appointment_id,revenue,payment_method,status)
select a.user_id,a.id,40,'pix','paid' from appointments a join profiles p on p.id=a.user_id
where p.business_slug like 'volume-%';
analyze appointments;
analyze public_bookings;
analyze finance_records;
select set_config('request.jwt.claim.sub',id,true) from profiles where business_slug='volume-1';

insert into private.presence_minutes(company_id,bucket,google,booking,whatsapp,directions)
select company_id,date_trunc('minute',now())-i*interval '1 minute',4,1,1,1
from profiles cross join generate_series(1,43200) i where business_slug like 'volume-%';
analyze private.presence_minutes;
set local role authenticated;
do $$
begin
    assert presence_results() @> '{"linked":720,"paid":720,"revenue":57600}';
    assert presence_summary() @> '{"linked":720,"views":172800,"booking":43200,"whatsapp":43200,"directions":43200}';
    assert presence_traffic(7) @> '{"views":40320,"booking":10080}';
end $$;
explain (analyze,buffers) select presence_results();
explain (analyze,buffers) select presence_summary();
explain (analyze,buffers) select presence_traffic(30);
explain (analyze,buffers) select presence_traffic(7);
rollback;
