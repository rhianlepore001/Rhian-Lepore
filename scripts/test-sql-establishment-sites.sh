#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-/usr/lib/postgresql/17/bin}"
TASK_TMP="$(mktemp -d)"
TASK_PORT="${PGPORT_TEST:-55567}"
cleanup() { "$PGBIN/pg_ctl" -D "$TASK_TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TASK_TMP"; }
trap cleanup EXIT
"$PGBIN/initdb" -D "$TASK_TMP/data" -U postgres -A trust >/dev/null
"$PGBIN/pg_ctl" -D "$TASK_TMP/data" -o "-p $TASK_PORT -k $TASK_TMP -c listen_addresses=''" -l "$TASK_TMP/log" start >/dev/null
PSQL="${PSQL:-$PGBIN/psql}"
P() { "$PSQL" -h "$TASK_TMP" -p "$TASK_PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

P -f "$ROOT/supabase/tests/establishment_sites.harness.sql"
P -f "$ROOT/supabase/migrations/20261124133813_establishment_sites.sql"
P -f "$ROOT/supabase/migrations/20261125180000_establishment_sites_v2.sql"
P -f "$ROOT/supabase/migrations/20261126120000_establishment_sites_v3_location.sql"
P -f "$ROOT/supabase/migrations/20261204120000_establishment_sites_v4_typography_colors.sql"
P -f "$ROOT/supabase/tests/establishment_sites.verify.sql"
P -f "$ROOT/supabase/tests/establishment_sites.test.sql"

# Rollback v4 2x -> v3 ainda presente com mapsUrl e sem fontPairing
P -f "$ROOT/docs/rollbacks/20261204120000_establishment_sites_v4_typography_colors.rollback.sql"
P -f "$ROOT/docs/rollbacks/20261204120000_establishment_sites_v4_typography_colors.rollback.sql"
P -At -c "select case when to_regprocedure('public.get_public_establishment_site(text)') is not null and pg_get_functiondef('public.get_public_establishment_site(text)'::regprocedure) not like '%fontPairing%' and pg_get_functiondef('public.get_public_establishment_site(text)'::regprocedure) like '%mapsUrl%' then 'PASS: rollback v4 restored v3 RPC' else 'FAIL' end" | tee "$TASK_TMP/rollback-v4-result"
grep -q '^PASS:' "$TASK_TMP/rollback-v4-result" && ! grep -q '^FAIL$' "$TASK_TMP/rollback-v4-result"

# Rollback v3 2x -> v2 ainda presente e sem validador do Maps
P -f "$ROOT/docs/rollbacks/20261126120000_establishment_sites_v3_location.rollback.sql"
P -f "$ROOT/docs/rollbacks/20261126120000_establishment_sites_v3_location.rollback.sql"
P -At -c "select case when to_regprocedure('public.is_safe_google_maps_url(text)') is null and to_regprocedure('public.get_public_establishment_site(text)') is not null and pg_get_functiondef('public.get_public_establishment_site(text)'::regprocedure) not like '%mapsUrl%' then 'PASS: rollback v3 restored v2 RPC' else 'FAIL' end" | tee "$TASK_TMP/rollback-v3-result"
grep -q '^PASS:' "$TASK_TMP/rollback-v3-result" && ! grep -q '^FAIL$' "$TASK_TMP/rollback-v3-result"

# Rollback v2 2x -> rollback v1 2x -> verify clean
P -f "$ROOT/docs/rollbacks/20261125180000_establishment_sites_v2.rollback.sql"
P -f "$ROOT/docs/rollbacks/20261125180000_establishment_sites_v2.rollback.sql"
P -f "$ROOT/docs/rollbacks/20261124133813_establishment_sites.rollback.sql"
P -f "$ROOT/docs/rollbacks/20261124133813_establishment_sites.rollback.sql"
P -At -c "select case when to_regclass('public.establishment_sites') is null and to_regprocedure('public.get_public_establishment_site(text)') is null and to_regprocedure('public.list_published_site_slugs()') is null then 'PASS: rollback 2x removed only feature objects' else 'FAIL' end" | tee "$TASK_TMP/rollback-result"
grep -q '^PASS:' "$TASK_TMP/rollback-result" && ! grep -q '^FAIL$' "$TASK_TMP/rollback-result"

# Reapply v1 + v2 + v3 + v4 -> verify + test
P -f "$ROOT/supabase/migrations/20261124133813_establishment_sites.sql"
P -f "$ROOT/supabase/migrations/20261125180000_establishment_sites_v2.sql"
P -f "$ROOT/supabase/migrations/20261126120000_establishment_sites_v3_location.sql"
P -f "$ROOT/supabase/migrations/20261204120000_establishment_sites_v4_typography_colors.sql"
P -f "$ROOT/supabase/tests/establishment_sites.verify.sql"
P -f "$ROOT/supabase/tests/establishment_sites.test.sql"
echo 'PASS: PostgreSQL 17 migration v1+v2+v3+v4, verify, behavior, rollback 2x and reapply'
