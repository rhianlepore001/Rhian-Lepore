#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
TMP="$(mktemp -d)"
PORT="${PGPORT_TEST:-55526}"
cleanup() { "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
"$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" start >/dev/null
P() { "$PGBIN/psql" -h "$TMP" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
BASE="$ROOT/supabase/migrations/20261025121520_whatsapp_message_templates.sql"
MIG="$ROOT/supabase/migrations/20261201164734_appointment_whatsapp_reminders.sql"
RB="$ROOT/docs/rollbacks/20261201164734_appointment_whatsapp_reminders.rollback.sql"
P -f "$ROOT/supabase/tests/appointment_whatsapp_reminders.harness.sql"
P -f "$BASE"
state() {
  P -At -c "SELECT 'fn ' || p.oid::regprocedure::text || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || COALESCE(p.proacl::text,'NULL') FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    UNION ALL SELECT 'table ' || tablename FROM pg_tables WHERE schemaname = 'public'
    UNION ALL SELECT 'constraint ' || conrelid::regclass::text || ' ' || conname || ' ' || md5(pg_get_constraintdef(oid)) FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype <> 'c'
    UNION ALL SELECT 'check ' || conrelid::regclass::text || ' ' || md5(pg_get_constraintdef(oid)) FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND contype = 'c'
    ORDER BY 1"
}
before="$(state)"
P -f "$MIG"
P -f "$MIG"
P -f "$ROOT/supabase/tests/appointment_whatsapp_reminders.test.sql"
P -f "$RB"
P -f "$RB"
after="$(state)"
if [ "$before" != "$after" ]; then
  echo 'FAIL: rollback não restaurou o schema anterior'
  diff -u <(printf '%s\n' "$before") <(printf '%s\n' "$after") || true
  exit 1
fi
P -f "$MIG"
P -c "SELECT count(*) FROM public.list_tomorrow_appointment_reminders();" >/dev/null
echo 'PASS: lembretes — rollback 2x, schema anterior preservado, migration reaplicada'
