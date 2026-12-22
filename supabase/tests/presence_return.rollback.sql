begin;
drop function public.presence_results(), public.presence_can_record(uuid), public.record_presence_visit(uuid,uuid,text,text),
    public.get_public_establishment_site(text), public.get_customer_review_invite(uuid);
drop function private.presence_results(), private.presence_can_record(uuid), private.record_presence_visit(uuid,uuid,text,text),
    private.presence_staff_visit(uuid), private.presence_invite(uuid), private.presence_site(text), private.presence_review_url(jsonb);
alter function private.get_public_establishment_site(text) set schema public;
alter function private.get_customer_review_invite(uuid) set schema public;
grant execute on function public.get_public_establishment_site(text) to anon,authenticated,service_role;
grant execute on function public.get_customer_review_invite(uuid) to anon,authenticated;
drop table private.presence_visits;
commit;
do $$
begin
  assert to_regclass('private.presence_visits') is null;
  assert not (get_public_establishment_site('casa-a')->'config' ? 'primaryAction');
  assert has_function_privilege('anon','public.get_customer_review_invite(uuid)','EXECUTE');
  assert has_function_privilege('authenticated','public.get_public_establishment_site(text)','EXECUTE');
  assert not (get_customer_review_invite((select gen_random_uuid())) ? 'presence');
end $$;
