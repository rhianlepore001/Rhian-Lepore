begin;
do $$
declare
    tenant text := '50000000-0000-4000-8000-000000000005';
    action text;
    legacy jsonb := '{"headline":"Edição anterior"}';
    draft jsonb;
    live jsonb;
    saved public.establishment_sites;
begin
    insert into profiles(id,business_slug,company_id,role) values(tenant,'casa-legacy',tenant,'owner');
    insert into establishment_sites(company_id,presence_enabled) values(tenant,true);
    perform set_config('request.jwt.claim.sub',tenant,true);
    set local role authenticated;
    foreach action in array array['visit','whatsapp','booking'] loop
        draft := jsonb_build_object('primaryAction',action,'googleReviewUrl','https://g.page/r/Draft/review');
        live := jsonb_build_object('primaryAction',case when action='visit' then 'booking' else 'visit' end,
                                  'googleReviewUrl','https://g.page/r/Live/review');
        update establishment_sites set draft_config=draft,published_config=live,published=true where company_id=tenant;
        update establishment_sites set draft_config=legacy where company_id=tenant returning * into strict saved;
        assert saved.draft_config=legacy||draft, 'legacy draft lost settings for '||action;
        assert saved.published_config=live, 'draft leaked to live';
        update establishment_sites set published=false where company_id=tenant;
        update establishment_sites set draft_config=legacy,published_config=legacy,published=true
          where company_id=tenant returning * into strict saved;
        assert saved.draft_config=legacy||draft and saved.published_config=legacy||live, 'republication mixed snapshots';
        update establishment_sites set draft_config='{"googleReviewUrl":null}',published_config='{"primaryAction":"whatsapp"}'
          where company_id=tenant returning * into strict saved;
        assert saved.draft_config->>'primaryAction'=action and saved.draft_config->>'googleReviewUrl' is null;
        assert saved.published_config->>'primaryAction'='whatsapp'
           and saved.published_config->>'googleReviewUrl'=live->>'googleReviewUrl';
        update establishment_sites set published_config='{"primaryAction":"booking","googleReviewUrl":null}'
          where company_id=tenant returning * into strict saved;
        assert saved.published_config->>'googleReviewUrl' is null and saved.published_config->>'primaryAction'='booking';
    end loop;
end $$;
rollback;
