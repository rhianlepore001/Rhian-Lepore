set role authenticated;
select set_config('request.jwt.claim.sub', 'owner-a', false);
insert into public.establishment_sites (company_id, draft_config) values ('owner-a', '{"headline":"Draft secret","private":"do not expose"}');
do $$ begin
  assert (select count(*) = 1 from public.establishment_sites), 'owner sees own draft';
  assert public.get_public_establishment_site('house-a') is null, 'draft not public';
  begin
    insert into public.establishment_sites (company_id, draft_config) values ('owner-b', '{}');
    raise exception 'cross-tenant insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.establishment_sites set presence_enabled = true where company_id = 'owner-a';
    raise exception 'owner granted entitlement';
  exception when insufficient_privilege then null; end;
  begin
    update public.establishment_sites set published = true, published_config = '{}' where company_id = 'owner-a';
    raise exception 'publication without entitlement allowed';
  exception when check_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub', 'owner-b', false);
do $$ begin
  assert (select count(*) = 0 from public.establishment_sites), 'other owner cannot read draft';
  update public.establishment_sites set draft_config = '{"headline":"hacked"}' where company_id = 'owner-a';
  assert not found, 'other owner cannot change draft';
end $$;

select set_config('request.jwt.claim.sub', 'staff-a', false);
do $$ begin
  assert (select count(*) = 0 from public.establishment_sites), 'staff cannot read draft';
  begin
    insert into public.establishment_sites (company_id, draft_config) values ('owner-a', '{}');
    raise exception 'staff inserted draft';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
-- Testa bloqueio de slugs reservados no banco
do $$ begin
  begin
    insert into public.profiles (id, business_slug) values ('reserved-test', 'admin');
    raise exception 'reserved slug admin allowed in profiles';
  exception when invalid_parameter_value then null; end;
  begin
    insert into public.profiles (id, business_slug) values ('reserved-test-2', 'APP');
    raise exception 'reserved slug APP allowed in profiles';
  exception when invalid_parameter_value then null; end;
end $$;

update public.establishment_sites set presence_enabled = true where company_id = 'owner-a';
set role authenticated;
select set_config('request.jwt.claim.sub', 'owner-a', false);
update public.establishment_sites set published = true, published_config = '{"headline":"Published","preset":"salon","logo":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/logos/owner-a/presenca-logo-1.webp","logoDisplay":"logo","ctaLabel":"Marcar agora","photoFocus":"work","photoPosition":{"x":42,"y":38},"cover":"https://evil.example.com/outside.jpg","private":"never public","style":"dark","background":"#09090B","offer":{"kind":"combo","title":"Boas-vindas","private":"never public"},"contact":{"phone":{"customerEmail":"hidden"},"addressNote":"Ao lado da praça","private":"hidden"},"beforeAfter":[{"before":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/galleries/owner-a/before.webp","after":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/membership_plan_photos/owner-a/after.webp","caption":"Corte","private":"hidden"},{"before":"/demo/barbearia/galeria-01.webp","after":"/demo/barbearia/galeria-01.webp","caption":"Duplicada"}],"gallery":[{"src":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/galleries/owner-a/photo.webp","alt":"Photo","private":"hidden"},{"src":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/avatars/owner-a/avatar.webp","alt":"Equipe"},{"src":"https://outro.supabase.co/storage/v1/object/public/galleries/owner-a/bad.webp","alt":"Other project"},{"src":"https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/gallery/owner-a/legacy.webp","alt":"Legacy bucket"},{"src":"https://evil.example.com/bad.jpg","alt":"External"}],"serviceDetails":{"cut":{"description":"Corte","featured":true,"private":"hidden","includes":["Consulta",{"customerPhone":"hidden"}]}}}' where company_id = 'owner-a';

set role anon;
do $$ begin
  assert public.get_public_establishment_site('house-a')->'config'->>'headline' = 'Published', 'published snapshot visible';
  assert not ((public.get_public_establishment_site('house-a')->'config') ? 'private'), 'private top-level keys dropped';
  assert not (public.get_public_establishment_site('house-a')::text like '%Draft secret%'), 'draft never exposed';
  assert not (public.get_public_establishment_site('house-a')::text like '%never public%'), 'unknown nested offer keys dropped';
  assert not (public.get_public_establishment_site('house-a')::text like '%hidden%'), 'nested private fields and malformed scalar values dropped';
  assert not (public.get_public_establishment_site('house-a')::text like '%evil.example.com%'), 'external image urls dropped by allowlist';
  assert not (public.get_public_establishment_site('house-a')::text like '%outro.supabase.co%'), 'other supabase project urls dropped';
  assert not (public.get_public_establishment_site('house-a')::text like '%/gallery/%'), 'legacy gallery bucket dropped';
  assert public.get_public_establishment_site('house-a')::text like '%/avatars/owner-a/avatar.webp%', 'avatars bucket retained';
  assert public.get_public_establishment_site('house-a')#>>'{config,serviceDetails,cut,description}' = 'Corte', 'service content retained';
  assert public.get_public_establishment_site('house-a')#>>'{config,serviceDetails,cut,featured}' = 'true', 'featured flag retained';
  assert public.get_public_establishment_site('missing') is null, 'unknown slug empty';
  assert public.get_public_establishment_site('admin') is null, 'reserved slug admin returns null';
  assert public.get_public_establishment_site('house-a')#>>'{config,photoFocus}' = 'work', 'allowed photo focus retained';
  assert public.get_public_establishment_site('house-a')#>>'{config,logo}' = 'https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/logos/owner-a/presenca-logo-1.webp', 'allowed supabase storage logo retained';
  assert public.get_public_establishment_site('house-a')#>>'{config,preset}' = 'salon', 'allowed preset retained';
  assert public.get_public_establishment_site('house-a')#>>'{config,background}' = '#09090B', 'allowed background retained';
  assert jsonb_array_length(public.get_public_establishment_site('house-a')->'config'->'beforeAfter') = 1, 'duplicate before/after pair dropped';
  assert jsonb_array_length(public.get_public_establishment_site('house-a')->'config'->'gallery') = 2, 'avatars and galleries urls retained while invalid dropped';
  assert (select count(*) = 1 and min(slug) = 'house-a' from public.list_published_site_slugs()), 'sitemap lists published slug';
end $$;

-- Testa localização exata (endereço, link do Maps e coordenadas) no snapshot público
reset role;
do $$
declare
  v_bad text;
  v_cfg jsonb;
  v_contact jsonb;
begin
  update public.establishment_sites set published_config = '{"headline":"Loc","contact":{"address":"Rua Nova, 10","addressNote":"Perto da praça","mapsUrl":"https://maps.app.goo.gl/Abc123","lat":-23.5614,"lng":-46.682,"phone":"1199"}}' where company_id = 'owner-a';
  v_contact := public.get_public_establishment_site('house-a')->'config'->'contact';
  assert v_contact->>'address' = 'Rua Nova, 10', 'contact address retained';
  assert v_contact->>'addressNote' = 'Perto da praça', 'address note retained';
  assert v_contact->>'mapsUrl' = 'https://maps.app.goo.gl/Abc123', 'safe maps url retained';
  assert (v_contact->>'lat')::numeric = -23.5614 and (v_contact->>'lng')::numeric = -46.682, 'valid coordinates retained';

  foreach v_bad in array array['javascript:alert(1)', 'https://evil.example.com/maps', 'http://www.google.com/maps', 'https://user@www.google.com/maps', 'https://www.google.com.evil.com/maps', 'https://www.google.com@evil.com/maps', 'https://www.google.com/search?q=x', 'https://maps.app.goo.gl/', 'https://goo.gl/maps/?q=1', 'https://www.google.com/maps/../url?q=https://evil.com', 'https://www.google.com/maps/%2e%2e/url?q=https://evil.com', 'https://goo.gl/maps/%2E%2E/EvilHash', 'https://maps.app.goo.gl/%2e', 'https://goo.gl/maps/../EvilHash', 'https://maps.app.goo.gl/./', '<iframe src="https://www.google.com/maps">'] loop
    update public.establishment_sites set published_config = jsonb_build_object('contact', jsonb_build_object('mapsUrl', v_bad)) where company_id = 'owner-a';
    assert not ((public.get_public_establishment_site('house-a')->'config'->'contact') ? 'mapsUrl'), 'unsafe maps url dropped: ' || v_bad;
  end loop;
  update public.establishment_sites set published_config = '{"contact":{"mapsUrl":123,"address":123}}' where company_id = 'owner-a';
  v_contact := public.get_public_establishment_site('house-a')->'config'->'contact';
  assert not (v_contact ? 'mapsUrl') and not (v_contact ? 'address'), 'non-string maps url and address dropped';

  foreach v_cfg in array array['{"lat":10}'::jsonb, '{"lng":10}'::jsonb, '{"lat":91,"lng":10}'::jsonb, '{"lat":10,"lng":181}'::jsonb, '{"lat":0,"lng":0}'::jsonb, '{"lat":"10","lng":"20"}'::jsonb, '{"lat":"abc","lng":20}'::jsonb, '{"lat":1e999,"lng":1}'::jsonb, '{"lat":null,"lng":null}'::jsonb] loop
    update public.establishment_sites set published_config = jsonb_build_object('contact', v_cfg) where company_id = 'owner-a';
    v_contact := public.get_public_establishment_site('house-a')->'config'->'contact';
    assert not (v_contact ? 'lat') and not (v_contact ? 'lng'), 'invalid coordinates dropped: ' || v_cfg::text;
  end loop;

  update public.establishment_sites set published_config = '{"contact":{"lat":38.7223,"lng":-9.1393}}' where company_id = 'owner-a';
  v_contact := public.get_public_establishment_site('house-a')->'config'->'contact';
  assert (v_contact->>'lat')::numeric = 38.7223 and (v_contact->>'lng')::numeric = -9.1393, 'coordinates without maps url retained';
end $$;
set role anon;
do $$ begin
  assert public.get_public_establishment_site('house-a')->'config'->'contact' ? 'lat', 'anon reads public coordinates';
end $$;

-- Testa tipografia (fontPairing) e cores customizadas (#RRGGBB) no snapshot público como role anon
reset role;
do $$
declare
  v_font text;
  v_bad_font jsonb;
  v_bad_color jsonb;
  v_cfg jsonb;
begin
  update public.establishment_sites
  set published_config = '{"headline":"Typo","fontPairing":"elegant","textColor":"#241315","buttonColor":"#881D2A","buttonTextColor":"#FFFFFF"}'
  where company_id = 'owner-a';

  set local role anon;
  v_cfg := public.get_public_establishment_site('house-a')->'config';
  assert v_cfg->>'fontPairing' = 'elegant', 'allowed fontPairing retained for anon';
  assert v_cfg->>'textColor' = '#241315', 'valid textColor retained for anon';
  assert v_cfg->>'buttonColor' = '#881D2A', 'valid buttonColor retained for anon';
  assert v_cfg->>'buttonTextColor' = '#FFFFFF', 'valid buttonTextColor retained for anon';
  reset role;

  foreach v_font in array array['modern', 'editorial', 'elegant', 'classic', 'soft'] loop
    update public.establishment_sites
    set published_config = jsonb_build_object(
      'fontPairing', v_font,
      'textColor', '#a1b2c3',
      'buttonColor', '#000000',
      'buttonTextColor', '#ffeedd'
    )
    where company_id = 'owner-a';

    set local role anon;
    v_cfg := public.get_public_establishment_site('house-a')->'config';
    assert v_cfg->>'fontPairing' = v_font, 'allowed fontPairing retained: ' || v_font;
    assert v_cfg->>'textColor' = '#a1b2c3', 'lowercase hex textColor retained';
    assert v_cfg->>'buttonColor' = '#000000', 'lowercase hex buttonColor retained';
    assert v_cfg->>'buttonTextColor' = '#ffeedd', 'lowercase hex buttonTextColor retained';
    reset role;
  end loop;

  foreach v_bad_font in array array['"comic-sans"'::jsonb, '123'::jsonb, 'true'::jsonb, 'null'::jsonb] loop
    update public.establishment_sites
    set published_config = jsonb_build_object('fontPairing', v_bad_font)
    where company_id = 'owner-a';

    set local role anon;
    v_cfg := public.get_public_establishment_site('house-a')->'config';
    assert not (v_cfg ? 'fontPairing'), 'disallowed fontPairing dropped: ' || v_bad_font::text;
    reset role;
  end loop;

  foreach v_bad_color in array array[
    '"red"'::jsonb,
    '"#12345"'::jsonb,
    '"#1234567"'::jsonb,
    '"#GGGGGG"'::jsonb,
    '"#FFFFFF;color:red"'::jsonb,
    '"javascript:alert(1)"'::jsonb,
    '"#FFFFFF\n"'::jsonb,
    '123'::jsonb
  ] loop
    update public.establishment_sites
    set published_config = jsonb_build_object(
      'textColor', v_bad_color,
      'buttonColor', v_bad_color,
      'buttonTextColor', v_bad_color
    )
    where company_id = 'owner-a';

    set local role anon;
    v_cfg := public.get_public_establishment_site('house-a')->'config';
    assert not (v_cfg ? 'textColor'), 'unsafe textColor dropped: ' || v_bad_color::text;
    assert not (v_cfg ? 'buttonColor'), 'unsafe buttonColor dropped: ' || v_bad_color::text;
    assert not (v_cfg ? 'buttonTextColor'), 'unsafe buttonTextColor dropped: ' || v_bad_color::text;
    reset role;
  end loop;
end $$;
set role anon;

-- Testa registro de referral_source (?origem=) em public_bookings e appointments
do $$
declare
  v_booking public.public_bookings%rowtype;
begin
  select * into v_booking
  from public.create_public_booking(
    'owner-a', 'Cliente Teste', '11999990000', array['d0000000-0000-4000-8001-000000000020'::uuid],
    null, now() + interval '1 day', 50, 30, '[]'::jsonb, gen_random_uuid(), 'Instagram'
  );
  assert v_booking.referral_source = 'instagram', 'referral_source normalized and stored on public_bookings';
end $$;
reset role;
do $$ begin
  assert (select a.referral_source = 'instagram' from public.appointments a join public.public_bookings b on b.id = a.public_booking_id where b.referral_source = 'instagram'), 'referral_source synced to appointments';
end $$;

reset role;
update public.establishment_sites set published = false, presence_enabled = false where company_id = 'owner-a';
set role anon;
do $$ begin
  assert public.get_public_establishment_site('house-a') is null, 'disabled entitlement hides site';
  assert (select count(*) = 0 from public.list_published_site_slugs()), 'unpublished site removed from sitemap';
end $$;
reset role;
select 'PASS: tenant isolation, owner permissions, entitlement, publication, reserved slugs, storage url allowlist, location allowlist, typography/colors allowlist and referral_source';
