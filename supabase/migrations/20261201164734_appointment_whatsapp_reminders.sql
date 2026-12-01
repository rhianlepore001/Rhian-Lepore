-- Lembrete manual de amanhã (WhatsApp em 1 toque).
-- Não envia mensagem. Só guarda quem marcou o atendimento como lembrado e libera
-- o 15º modelo `appointment_reminder`. Os 14 modelos anteriores não são reescritos.
-- Rollback: docs/rollbacks/20261201164734_appointment_whatsapp_reminders.rollback.sql

BEGIN;
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'whatsapp_message_templates'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%message_key%'
  LOOP
    EXECUTE format('ALTER TABLE public.whatsapp_message_templates DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.whatsapp_message_templates
  ADD CONSTRAINT whatsapp_message_templates_message_key_check
  CHECK (message_key IN (
    'booking_accepted', 'booking_confirmed', 'wizard_confirm', 'reschedule',
    'reactivation', 'rebooking', 'queue_joined', 'membership_contact',
    'client_request_confirm', 'client_change', 'client_question', 'client_cancel',
    'membership_overdue', 'membership_pending', 'appointment_reminder'
  ));

CREATE TABLE IF NOT EXISTS public.appointment_whatsapp_reminders (
  appointment_id uuid PRIMARY KEY REFERENCES public.appointments(id) ON DELETE CASCADE,
  business_id text NOT NULL CHECK (char_length(btrim(business_id)) > 0),
  professional_id uuid,
  reminded_by uuid NOT NULL,
  reminded_at timestamptz NOT NULL DEFAULT now(),
  last_sent_by uuid NOT NULL,
  last_sent_at timestamptz NOT NULL DEFAULT now(),
  -- Horário do atendimento no momento da marca. Se o horário muda, a lista
  -- deixa de tratar a linha como lembrada.
  appointment_time_at_mark timestamptz NOT NULL
);

ALTER TABLE public.appointment_whatsapp_reminders
  ADD COLUMN IF NOT EXISTS appointment_time_at_mark timestamptz;

UPDATE public.appointment_whatsapp_reminders r
SET appointment_time_at_mark = a.appointment_time
FROM public.appointments a
WHERE r.appointment_id = a.id
  AND r.appointment_time_at_mark IS NULL;

ALTER TABLE public.appointment_whatsapp_reminders
  ALTER COLUMN appointment_time_at_mark SET NOT NULL;
ALTER TABLE public.appointment_whatsapp_reminders
  ALTER COLUMN appointment_time_at_mark DROP DEFAULT;

CREATE INDEX IF NOT EXISTS appointment_whatsapp_reminders_business_idx
  ON public.appointment_whatsapp_reminders (business_id, professional_id);

COMMENT ON TABLE public.appointment_whatsapp_reminders IS
  'Uma linha por atendimento lembrado no WhatsApp. Reenviar atualiza last_sent_* e não cria outra linha.';

ALTER TABLE public.appointment_whatsapp_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.appointment_whatsapp_reminders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.appointment_whatsapp_reminders TO authenticated;

-- Amanhã no fuso do estabelecimento: [início, próximo dia).
CREATE OR REPLACE FUNCTION public.business_local_tomorrow_bounds(p_company_id text)
RETURNS TABLE (start_at timestamptz, end_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_region text;
  v_tz text;
  v_fallback text;
  v_day date;
BEGIN
  SELECT COALESCE(pr.region, '') INTO v_region
  FROM public.profiles pr
  WHERE pr.id = p_company_id;

  v_fallback := CASE WHEN upper(v_region) = 'PT' THEN 'Europe/Lisbon' ELSE 'America/Sao_Paulo' END;

  SELECT NULLIF(btrim(bs.timezone), '') INTO v_tz
  FROM public.business_settings bs
  WHERE bs.user_id::text = p_company_id
  LIMIT 1;

  v_tz := COALESCE(v_tz, v_fallback);
  BEGIN
    v_day := (now() AT TIME ZONE v_tz)::date;
  EXCEPTION WHEN invalid_parameter_value THEN
    v_tz := v_fallback;
    v_day := (now() AT TIME ZONE v_tz)::date;
  END;

  v_day := v_day + 1;
  start_at := v_day::timestamp AT TIME ZONE v_tz;
  end_at := (v_day + 1)::timestamp AT TIME ZONE v_tz;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.business_local_tomorrow_bounds(text) FROM PUBLIC, anon, authenticated;

-- Dono vê todos. Profissional ativo vê os próprios, salvo staff_appointment_edit_scope = all.
-- O ramo "todos" também exige vínculo ativo do próprio chamador.
CREATE OR REPLACE FUNCTION public.caller_can_see_reminder(p_business_id text, p_professional_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND p_business_id IS NOT NULL
    AND p_business_id = public.get_auth_company_id()
    AND public.get_auth_role() IN ('owner', 'staff')
    AND (
      public.get_auth_role() = 'owner'
      OR (
        EXISTS (
          SELECT 1
          FROM public.team_members me
          WHERE me.user_id::text = p_business_id
            AND me.staff_user_id = auth.uid()
            AND me.deleted_at IS NULL
            AND COALESCE(me.active, true)
        )
        AND (
          COALESCE((
            SELECT bs.staff_appointment_edit_scope
            FROM public.business_settings bs
            WHERE bs.user_id::text = p_business_id
            LIMIT 1
          ), 'none') = 'all'
          OR EXISTS (
            SELECT 1
            FROM public.team_members tm
            WHERE tm.id = p_professional_id
              AND tm.user_id::text = p_business_id
              AND tm.staff_user_id = auth.uid()
              AND tm.deleted_at IS NULL
              AND COALESCE(tm.active, true)
          )
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.caller_can_see_reminder(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caller_can_see_reminder(text, uuid) TO authenticated;

-- A policy não confia no professional_id gravado na marca: depois de trocar
-- o profissional do atendimento, vale o profissional atual.
CREATE OR REPLACE FUNCTION public.reminder_appointment_professional(p_appointment_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.professional_id
  FROM public.appointments a
  WHERE a.id = p_appointment_id
    AND a.user_id::text = public.get_auth_company_id()
$$;

REVOKE ALL ON FUNCTION public.reminder_appointment_professional(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reminder_appointment_professional(uuid) TO authenticated;

DROP POLICY IF EXISTS "Reminders: scoped read" ON public.appointment_whatsapp_reminders;
CREATE POLICY "Reminders: scoped read"
  ON public.appointment_whatsapp_reminders
  FOR SELECT
  TO authenticated
  USING (public.caller_can_see_reminder(business_id, public.reminder_appointment_professional(appointment_id)));

-- Pedidos online ainda não aceitos ficam em public_bookings e não entram aqui.
DROP FUNCTION IF EXISTS public.list_tomorrow_appointment_reminders();
CREATE FUNCTION public.list_tomorrow_appointment_reminders()
RETURNS TABLE (
  appointment_id uuid,
  appointment_time timestamptz,
  status text,
  client_name text,
  client_phone text,
  dependent_id uuid,
  attendee_name text,
  service text,
  professional_id uuid,
  professional_name text,
  reminded_at timestamptz,
  reminded_by uuid,
  last_sent_at timestamptz,
  reminded_by_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company text;
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  v_company := public.get_auth_company_id();
  IF v_company IS NULL OR public.get_auth_role() NOT IN ('owner', 'staff') THEN
    RETURN;
  END IF;

  SELECT b.start_at, b.end_at INTO v_start, v_end
  FROM public.business_local_tomorrow_bounds(v_company) b;

  RETURN QUERY
  SELECT
    a.id,
    a.appointment_time,
    a.status,
    COALESCE(NULLIF(btrim(c.name), ''), 'Cliente'),
    c.phone,
    a.dependent_id,
    a.attendee_name,
    a.service,
    a.professional_id,
    COALESCE(NULLIF(btrim(tm.name), ''), ''),
    CASE WHEN r.appointment_time_at_mark = a.appointment_time THEN r.reminded_at END,
    CASE WHEN r.appointment_time_at_mark = a.appointment_time THEN r.reminded_by END,
    CASE WHEN r.appointment_time_at_mark = a.appointment_time THEN r.last_sent_at END,
    CASE WHEN r.appointment_time_at_mark = a.appointment_time THEN COALESCE(
      (
        SELECT NULLIF(btrim(marker.name), '')
        FROM public.team_members marker
        WHERE marker.staff_user_id = r.reminded_by
          AND marker.user_id::text = v_company
          AND marker.deleted_at IS NULL
        ORDER BY marker.id
        LIMIT 1
      ),
      (
        SELECT NULLIF(btrim(pr.full_name), '')
        FROM public.profiles pr
        WHERE pr.id::text = r.reminded_by::text
      )
    ) END
  FROM public.appointments a
  LEFT JOIN public.clients c
    ON c.id = a.client_id AND c.user_id::text = v_company
  LEFT JOIN public.team_members tm
    ON tm.id = a.professional_id AND tm.user_id::text = v_company
  LEFT JOIN public.appointment_whatsapp_reminders r
    ON r.appointment_id = a.id AND r.business_id = v_company
  WHERE a.user_id::text = v_company
    AND public.caller_can_see_reminder(v_company, a.professional_id)
    AND lower(btrim(a.status)) IN ('confirmed', 'pending')
    AND COALESCE(a.origin, '') <> 'queue'
    AND a.appointment_time >= v_start
    AND a.appointment_time < v_end
  ORDER BY a.appointment_time, COALESCE(c.name, '');
END;
$$;

REVOKE ALL ON FUNCTION public.list_tomorrow_appointment_reminders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_tomorrow_appointment_reminders() TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_appointment_whatsapp_reminder(p_appointment_id uuid)
RETURNS TABLE (
  appointment_id uuid,
  reminded_at timestamptz,
  reminded_by uuid,
  last_sent_at timestamptz,
  last_sent_by uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_company text;
  v_row_company text;
  v_professional_id uuid;
  v_status text;
  v_origin text;
  v_time timestamptz;
  v_start timestamptz;
  v_end timestamptz;
  v_uid uuid;
BEGIN
  v_uid := auth.uid();
  v_company := public.get_auth_company_id();
  IF v_uid IS NULL OR v_company IS NULL OR public.get_auth_role() NOT IN ('owner', 'staff') THEN
    RAISE EXCEPTION 'reminder_not_allowed' USING ERRCODE = '42501';
  END IF;

  SELECT a.user_id::text, a.professional_id, lower(btrim(a.status)), COALESCE(a.origin, ''), a.appointment_time
    INTO v_row_company, v_professional_id, v_status, v_origin, v_time
  FROM public.appointments a
  WHERE a.id = p_appointment_id;

  SELECT b.start_at, b.end_at INTO v_start, v_end
  FROM public.business_local_tomorrow_bounds(v_company) b;

  IF v_row_company IS DISTINCT FROM v_company
     OR v_status NOT IN ('confirmed', 'pending')
     OR v_origin = 'queue'
     OR v_time IS NULL
     OR v_time < v_start
     OR v_time >= v_end
     OR NOT public.caller_can_see_reminder(v_company, v_professional_id)
  THEN
    RAISE EXCEPTION 'reminder_not_allowed' USING ERRCODE = '42501';
  END IF;

  -- SQL dinâmico: os nomes das colunas não brigam com as colunas de saída da função.
  RETURN QUERY EXECUTE $mark$
    INSERT INTO public.appointment_whatsapp_reminders (
      appointment_id, business_id, professional_id, reminded_by, reminded_at, last_sent_by, last_sent_at, appointment_time_at_mark
    ) VALUES (
      $1, $2, $3, $4, now(), $4, now(), $5
    )
    ON CONFLICT (appointment_id) DO UPDATE
    SET last_sent_by = EXCLUDED.last_sent_by,
        last_sent_at = EXCLUDED.last_sent_at,
        professional_id = EXCLUDED.professional_id,
        reminded_at = CASE
          WHEN appointment_whatsapp_reminders.appointment_time_at_mark IS DISTINCT FROM EXCLUDED.appointment_time_at_mark
            THEN EXCLUDED.reminded_at
          ELSE appointment_whatsapp_reminders.reminded_at
        END,
        reminded_by = CASE
          WHEN appointment_whatsapp_reminders.appointment_time_at_mark IS DISTINCT FROM EXCLUDED.appointment_time_at_mark
            THEN EXCLUDED.reminded_by
          ELSE appointment_whatsapp_reminders.reminded_by
        END,
        appointment_time_at_mark = EXCLUDED.appointment_time_at_mark
    WHERE appointment_whatsapp_reminders.business_id = EXCLUDED.business_id
    RETURNING appointment_id, reminded_at, reminded_by, last_sent_at, last_sent_by
  $mark$ USING p_appointment_id, v_company, v_professional_id, v_uid, v_time;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_appointment_whatsapp_reminder(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_appointment_whatsapp_reminder(uuid) TO authenticated;

COMMIT;
