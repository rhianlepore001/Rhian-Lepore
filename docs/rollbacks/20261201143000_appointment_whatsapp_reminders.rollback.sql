-- Desfaz só o lembrete de amanhã.
-- O DELETE abaixo apaga os textos personalizados de appointment_reminder
-- (o que o salão editou nesse modelo). Sem isso o CHECK antigo, de 14 chaves,
-- não volta. Os textos dos 14 modelos anteriores não são alterados.
BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TABLE IF EXISTS public.appointment_whatsapp_reminders;
DROP FUNCTION IF EXISTS public.mark_appointment_whatsapp_reminder(uuid);
DROP FUNCTION IF EXISTS public.list_tomorrow_appointment_reminders();
DROP FUNCTION IF EXISTS public.caller_can_see_reminder(text, uuid);
DROP FUNCTION IF EXISTS public.reminder_appointment_professional(uuid);
DROP FUNCTION IF EXISTS public.business_local_tomorrow_bounds(text);

DELETE FROM public.whatsapp_message_templates WHERE message_key = 'appointment_reminder';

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
    'membership_overdue', 'membership_pending'
  ));

COMMIT;
