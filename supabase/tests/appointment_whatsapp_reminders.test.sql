\set ON_ERROR_STOP on

CREATE FUNCTION pg_temp.as_user(p_role text, p_uid text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE n int; r text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', COALESCE(p_uid, ''), true);
  EXECUTE format('SET LOCAL ROLE %I', p_role);
  BEGIN
    EXECUTE p_sql;
    GET DIAGNOSTICS n = ROW_COUNT;
    r := 'ok:' || n;
  EXCEPTION WHEN OTHERS THEN r := SQLSTATE;
  END;
  RESET ROLE;
  RETURN r;
END;
$$;

CREATE FUNCTION pg_temp.as_text(p_role text, p_uid text, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', COALESCE(p_uid, ''), true);
  EXECUTE format('SET LOCAL ROLE %I', p_role);
  BEGIN
    EXECUTE p_sql INTO r;
  EXCEPTION WHEN OTHERS THEN r := SQLSTATE;
  END;
  RESET ROLE;
  RETURN r;
END;
$$;

CREATE TEMP TABLE results (name text, ok boolean NOT NULL, got text);
GRANT ALL ON results TO PUBLIC;

INSERT INTO public.clients (id, user_id, name, phone) VALUES
  ('00000000-0000-0000-0000-0000000000c5', '00000000-0000-0000-0000-0000000000a0', 'Bia Colega', '11966660003');

INSERT INTO public.appointments (id, user_id, client_id, professional_id, service, appointment_time, status, origin, dependent_id, attendee_name) VALUES
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Corte e barba',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '15 hours') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c5', '00000000-0000-0000-0000-0000000000d2', 'Barba',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '15 hours 30 minutes') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000d1', 'Sobrancelha',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '16 hours') AT TIME ZONE 'America/Sao_Paulo', 'Pending', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000eb', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000d1', 'Barba',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '16 hours 30 minutes') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000ec', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Corte infantil',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '17 hours') AT TIME ZONE 'America/Sao_Paulo', 'confirmed', 'agenda', '00000000-0000-0000-0000-0000000000f1', 'Lucas Silva'),
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Corte',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '18 hours') AT TIME ZONE 'America/Sao_Paulo', 'Cancelled', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Corte',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '18 hours') AT TIME ZONE 'America/Sao_Paulo', 'Completed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e6', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Corte',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '18 hours') AT TIME ZONE 'America/Sao_Paulo', 'NoShow', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Fila',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '1 day' + interval '11 hours') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'queue', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e8', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Hoje',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '15 hours') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000e9', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Noite',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '23 hours 30 minutes') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'Depois',
    (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') + interval '2 day' + interval '15 hours') AT TIME ZONE 'America/Sao_Paulo', 'Confirmed', 'agenda', NULL, NULL),
  ('00000000-0000-0000-0000-0000000000ed', '00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000d3', 'Corte',
    (date_trunc('day', now() AT TIME ZONE 'Europe/Lisbon') + interval '1 day' + interval '15 hours') AT TIME ZONE 'Europe/Lisbon', 'Confirmed', 'agenda', NULL, NULL);

INSERT INTO public.whatsapp_message_templates (business_id, message_key, body)
SELECT '00000000-0000-0000-0000-0000000000a0', k, 'Original ' || k
FROM unnest(ARRAY['booking_accepted','booking_confirmed','wizard_confirm','reschedule','reactivation','rebooking','queue_joined','membership_contact','client_request_confirm','client_change','client_question','client_cancel','membership_overdue','membership_pending']) k;

INSERT INTO results SELECT 'lista do dono é só amanhã, confirmado ou pendente',
  g = '00000000-0000-0000-0000-0000000000e1,00000000-0000-0000-0000-0000000000e2,00000000-0000-0000-0000-0000000000e3,00000000-0000-0000-0000-0000000000eb,00000000-0000-0000-0000-0000000000ec', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time, client_name), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;

INSERT INTO results SELECT 'profissional vê só os próprios',
  g = '00000000-0000-0000-0000-0000000000e1,00000000-0000-0000-0000-0000000000e3,00000000-0000-0000-0000-0000000000eb,00000000-0000-0000-0000-0000000000ec', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time, client_name), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;

INSERT INTO results SELECT 'outro profissional não vê o colega',
  g = '00000000-0000-0000-0000-0000000000e2', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time, client_name), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;

UPDATE public.business_settings SET staff_appointment_edit_scope = 'all' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';
INSERT INTO results SELECT 'permissão de todos libera a agenda do profissional',
  g = '00000000-0000-0000-0000-0000000000e1,00000000-0000-0000-0000-0000000000e2,00000000-0000-0000-0000-0000000000e3,00000000-0000-0000-0000-0000000000eb,00000000-0000-0000-0000-0000000000ec', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time, client_name), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;
UPDATE public.business_settings SET staff_appointment_edit_scope = 'none' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';

UPDATE public.team_members SET active = false WHERE id = '00000000-0000-0000-0000-0000000000d2';
INSERT INTO results SELECT 'profissional inativo não lista',
  g = '', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;
UPDATE public.team_members SET active = true WHERE id = '00000000-0000-0000-0000-0000000000d2';

INSERT INTO results SELECT 'outro estabelecimento não lê a agenda',
  g = '00000000-0000-0000-0000-0000000000ed', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000b0', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;

INSERT INTO results SELECT 'dependente usa o telefone do titular',
  g = '+55 11 98888-0001|Lucas Silva', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT client_phone || '|' || attendee_name FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000ec'$q$) g) s;

INSERT INTO results SELECT 'cliente sem telefone continua na lista',
  g = 'sem', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT coalesce(client_phone, 'sem') FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000eb'$q$) g) s;

UPDATE public.business_settings SET timezone = 'Nao/Existe' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';
INSERT INTO results SELECT 'fuso inválido cai no padrão da região',
  g = '00000000-0000-0000-0000-0000000000e1,00000000-0000-0000-0000-0000000000e2,00000000-0000-0000-0000-0000000000e3,00000000-0000-0000-0000-0000000000eb,00000000-0000-0000-0000-0000000000ec', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT coalesce(string_agg(appointment_id::text, ',' ORDER BY appointment_time, client_name), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;
UPDATE public.business_settings SET timezone = 'America/Sao_Paulo' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';

INSERT INTO results SELECT 'sem perfil não lista', g = '', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000ff', $q$SELECT coalesce(string_agg(appointment_id::text, ','), '') FROM public.list_tomorrow_appointment_reminders()$q$) g) s;

INSERT INTO results SELECT 'anon não lista', g = '42501', g
FROM (SELECT pg_temp.as_user('anon', NULL, 'SELECT * FROM public.list_tomorrow_appointment_reminders()') g) s;

INSERT INTO results SELECT 'dono marca', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) g) s;

INSERT INTO results SELECT 'primeira marca guarda quem e quando',
  reminded_by::text = '00000000-0000-0000-0000-0000000000a0' AND reminded_at = last_sent_at AND last_sent_by::text = '00000000-0000-0000-0000-0000000000a0',
  reminded_by::text
FROM public.appointment_whatsapp_reminders WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1';

INSERT INTO results SELECT 'profissional marca o próprio de novo', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) g) s;

INSERT INTO results SELECT 'reenvio não duplica e preserva a primeira marca',
  count(*) = 1 AND bool_and(reminded_by::text = '00000000-0000-0000-0000-0000000000a0' AND last_sent_by::text = '00000000-0000-0000-0000-0000000000a1'),
  count(*)::text
FROM public.appointment_whatsapp_reminders WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1';

INSERT INTO results SELECT 'profissional não marca o colega', g = '42501', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e2')$q$) g) s;

INSERT INTO results SELECT 'marca recusada não grava', count(*) = 0, count(*)::text
FROM public.appointment_whatsapp_reminders WHERE appointment_id = '00000000-0000-0000-0000-0000000000e2';

UPDATE public.business_settings SET staff_appointment_edit_scope = 'all' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';
INSERT INTO results SELECT 'com permissão de todos o profissional marca o colega', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e2')$q$) g) s;
UPDATE public.business_settings SET staff_appointment_edit_scope = 'none' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';

INSERT INTO results SELECT 'outro estabelecimento não marca', g = '42501', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000b0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) g) s;

INSERT INTO results SELECT 'não marca cancelado, hoje, fila nem outro negócio',
  g1 = '42501' AND g2 = '42501' AND g3 = '42501' AND g4 = '42501', g1 || ',' || g2 || ',' || g3 || ',' || g4
FROM (
  SELECT
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e4')$q$) g1,
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e8')$q$) g2,
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e7')$q$) g3,
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000ed')$q$) g4
) s;

INSERT INTO results SELECT 'anon não marca', g = '42501', g
FROM (SELECT pg_temp.as_user('anon', NULL, $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) g) s;

INSERT INTO results SELECT 'sem perfil não marca', g = '42501', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000ff', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) g) s;

INSERT INTO results SELECT 'authenticated não grava direto', g = '42501', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$INSERT INTO public.appointment_whatsapp_reminders (appointment_id, business_id, reminded_by, last_sent_by, appointment_time_at_mark) VALUES ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000a0', now())$q$) g) s;

INSERT INTO results SELECT 'dono lê as marcas do negócio', g = 'ok:2', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', 'SELECT * FROM public.appointment_whatsapp_reminders') g) s;

INSERT INTO results SELECT 'profissional lê só a marca do próprio atendimento', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', 'SELECT * FROM public.appointment_whatsapp_reminders') g) s;

UPDATE public.business_settings SET staff_appointment_edit_scope = 'all' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';
INSERT INTO results SELECT 'permissão de todos deixa ler as marcas da equipe', g = 'ok:2', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', 'SELECT * FROM public.appointment_whatsapp_reminders') g) s;
UPDATE public.business_settings SET staff_appointment_edit_scope = 'none' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';

INSERT INTO results SELECT 'outro estabelecimento não lê as marcas', g = 'ok:0', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000b0', 'SELECT * FROM public.appointment_whatsapp_reminders') g) s;

INSERT INTO results SELECT 'anon não lê a tabela', g = '42501', g
FROM (SELECT pg_temp.as_user('anon', NULL, 'SELECT * FROM public.appointment_whatsapp_reminders') g) s;

INSERT INTO results SELECT 'lista não consulta pedidos online',
  position('public_bookings' in pg_get_functiondef('public.list_tomorrow_appointment_reminders()'::regprocedure)) = 0, NULL;

INSERT INTO results SELECT 'funções são definer com search_path fixo',
  bool_and(prosecdef AND proconfig = ARRAY['search_path=""']),
  string_agg(proname || ':' || coalesce(proconfig::text, 'null'), ',')
FROM pg_proc
WHERE proname IN ('list_tomorrow_appointment_reminders', 'mark_appointment_whatsapp_reminder', 'caller_can_see_reminder', 'business_local_tomorrow_bounds', 'reminder_appointment_professional')
  AND pronamespace = 'public'::regnamespace;

INSERT INTO results SELECT 'limites do dia não são chamáveis pela equipe',
  NOT has_function_privilege('authenticated', 'public.business_local_tomorrow_bounds(text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.list_tomorrow_appointment_reminders()', 'EXECUTE')
  AND has_function_privilege('authenticated', 'public.list_tomorrow_appointment_reminders()', 'EXECUTE'),
  NULL;

INSERT INTO results SELECT 'RLS da marca está ativa', relrowsecurity, NULL
FROM pg_class WHERE oid = 'public.appointment_whatsapp_reminders'::regclass;

INSERT INTO results SELECT 'os 14 modelos anteriores permanecem',
  count(*) = 14 AND bool_and(body = 'Original ' || message_key), count(*)::text
FROM public.whatsapp_message_templates
WHERE business_id = '00000000-0000-0000-0000-0000000000a0' AND message_key <> 'appointment_reminder';

INSERT INTO results SELECT 'dono cria o modelo de lembrete', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$INSERT INTO public.whatsapp_message_templates (business_id, message_key, body) VALUES ('00000000-0000-0000-0000-0000000000a0', 'appointment_reminder', 'Olá {cliente}')$q$) g) s;

INSERT INTO results SELECT 'chave inválida continua rejeitada', g = '23514', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$INSERT INTO public.whatsapp_message_templates (business_id, message_key) VALUES ('00000000-0000-0000-0000-0000000000a0', 'reminder_hack')$q$) g) s;

INSERT INTO results SELECT 'profissional não cria modelo', g = '42501', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$INSERT INTO public.whatsapp_message_templates (business_id, message_key) VALUES ('00000000-0000-0000-0000-0000000000b0', 'appointment_reminder')$q$) g) s;

INSERT INTO results SELECT 'lista mostra o nome de quem lembrou',
  g = 'Ana', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT coalesce(reminded_by_name, '') FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g) s;

-- Trocar só o profissional mantém a marca: o cliente já foi avisado do horário certo.
UPDATE public.appointments SET professional_id = '00000000-0000-0000-0000-0000000000d2'
WHERE id = '00000000-0000-0000-0000-0000000000e1';
INSERT INTO results SELECT 'remarcar só o profissional mantém a marca',
  g = 'com', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT CASE WHEN reminded_at IS NULL THEN 'sem' ELSE 'com' END FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g) s;
INSERT INTO results SELECT 'profissional antigo não lê a marca depois da troca', g = 'ok:0', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a1', $q$SELECT * FROM public.appointment_whatsapp_reminders WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g) s;
INSERT INTO results SELECT 'outro negócio não descobre o profissional pela marca',
  coalesce(g, '') = '', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000b0', $q$SELECT coalesce(public.reminder_appointment_professional('00000000-0000-0000-0000-0000000000e1')::text, '')$q$) g) s;
INSERT INTO results SELECT 'profissional atual lê a marca depois da troca', g = 'ok:1', g
FROM (SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT * FROM public.appointment_whatsapp_reminders WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g) s;
UPDATE public.appointments SET professional_id = '00000000-0000-0000-0000-0000000000d1'
WHERE id = '00000000-0000-0000-0000-0000000000e1';

UPDATE public.appointments
SET appointment_time = appointment_time + interval '1 day'
WHERE id = '00000000-0000-0000-0000-0000000000e1';
UPDATE public.appointments
SET appointment_time = appointment_time - interval '1 day' + interval '1 hour'
WHERE id = '00000000-0000-0000-0000-0000000000e1';
INSERT INTO results SELECT 'remarcar o horário tira a marca da lista',
  g = 'sem', g
FROM (SELECT pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT CASE WHEN reminded_at IS NULL AND reminded_by IS NULL AND last_sent_at IS NULL THEN 'sem' ELSE 'com' END FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g) s;

INSERT INTO results SELECT 'nova marca depois da remarcação volta a contar', g = 'com', g
FROM (
  SELECT pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) marcado,
         pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a0', $q$SELECT CASE WHEN reminded_at IS NULL OR last_sent_at IS NULL THEN 'sem' ELSE 'com' END FROM public.list_tomorrow_appointment_reminders() WHERE appointment_id = '00000000-0000-0000-0000-0000000000e1'$q$) g
) s;

INSERT INTO results SELECT 'horário da marca não nasce com agora', g = '', g
FROM (
  SELECT coalesce(column_default, '') AS g
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'appointment_whatsapp_reminders'
    AND column_name = 'appointment_time_at_mark'
) s;

UPDATE public.team_members SET active = false WHERE id = '00000000-0000-0000-0000-0000000000d2';
UPDATE public.business_settings SET staff_appointment_edit_scope = 'all' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';
INSERT INTO results SELECT 'profissional inativo não usa a permissão de todos',
  lista = '' AND marca = '42501', lista || ',' || marca
FROM (
  SELECT
    pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT coalesce(string_agg(appointment_id::text, ','), '') FROM public.list_tomorrow_appointment_reminders()$q$) lista,
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e1')$q$) marca
) s;
UPDATE public.team_members SET active = true, deleted_at = now() WHERE id = '00000000-0000-0000-0000-0000000000d2';
INSERT INTO results SELECT 'vínculo encerrado não usa a permissão de todos',
  lista = '' AND marca = '42501', lista || ',' || marca
FROM (
  SELECT
    pg_temp.as_text('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT coalesce(string_agg(appointment_id::text, ','), '') FROM public.list_tomorrow_appointment_reminders()$q$) lista,
    pg_temp.as_user('authenticated', '00000000-0000-0000-0000-0000000000a2', $q$SELECT * FROM public.mark_appointment_whatsapp_reminder('00000000-0000-0000-0000-0000000000e2')$q$) marca
) s;
UPDATE public.team_members SET deleted_at = NULL WHERE id = '00000000-0000-0000-0000-0000000000d2';
UPDATE public.business_settings SET staff_appointment_edit_scope = 'none' WHERE user_id = '00000000-0000-0000-0000-0000000000a0';

SELECT CASE WHEN ok THEN 'PASS' ELSE 'FAIL' END AS status, name, got FROM results;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM results WHERE NOT ok) THEN
    RAISE EXCEPTION 'appointment_whatsapp_reminders: checks falharam';
  END IF;
END $$;
