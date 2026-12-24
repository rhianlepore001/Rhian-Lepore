create role anon;
create role authenticated;
create role service_role bypassrls;
alter default privileges in schema public grant execute on functions to service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table profiles(public_booking_enabled boolean default false, id text primary key, business_slug text unique, business_name text, region text, user_type text, company_id text, role text);
create function get_auth_company_id() returns text language sql stable security definer set search_path='' as $$ select company_id from public.profiles where id=auth.uid()::text $$;
create function get_auth_role() returns text language sql stable security definer set search_path='' as $$ select role from public.profiles where id=auth.uid()::text $$;
revoke all on function get_auth_role(),get_auth_company_id() from public,anon;
grant execute on function get_auth_role(),get_auth_company_id() to authenticated;
create table business_settings(user_id text, timezone text);
create table team_members(id uuid,user_id text,staff_user_id uuid,active boolean,deleted_at timestamptz);
create table public_bookings(id uuid primary key default gen_random_uuid(),business_id text,appointment_time timestamptz default now()-interval '2 hours',status text default 'confirmed',group_id uuid,group_position int);
create table appointments(id uuid primary key default gen_random_uuid(),user_id text,client_id uuid, dependent_id uuid,professional_id uuid,public_booking_id uuid,appointment_time timestamptz default now()-interval '2 hours',completed_at timestamptz default now()-interval '1 hour',status text default 'Completed',payment_method text default 'pix');
create table finance_records(id uuid default gen_random_uuid(), user_id text, appointment_id uuid, revenue numeric, payment_method text, status text, type text default 'revenue');
create index idx_finance_records_appointment_id on finance_records(appointment_id);
create table product_sales(company_id uuid,finance_record_id uuid);

create function public.create_public_booking(
  p_business_id text, p_customer_name text, p_customer_phone text, p_service_ids uuid[],
  p_professional_id uuid, p_appointment_time timestamptz, p_total_price numeric,
  p_duration_minutes integer, p_product_lines jsonb
) returns setof public.public_bookings
language plpgsql as $$
declare
  booked public.public_bookings;
begin
  insert into public.public_bookings(business_id,appointment_time)
    values(p_business_id,p_appointment_time) returning * into booked;
  insert into public.appointments(user_id,public_booking_id,appointment_time,professional_id,status,completed_at)
    select p_business_id,booked.id,p_appointment_time,p_professional_id,'Confirmed',null from unnest(p_service_ids);
  return next booked;
end $$;
