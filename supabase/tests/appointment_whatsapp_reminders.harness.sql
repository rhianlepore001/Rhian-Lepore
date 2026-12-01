CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;

CREATE TABLE public.profiles (
  id text PRIMARY KEY,
  role text,
  company_id text,
  business_slug text,
  business_name text,
  region text,
  full_name text
);

CREATE TABLE public.business_settings (
  user_id text PRIMARY KEY,
  timezone text,
  staff_appointment_edit_scope text
);

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  staff_user_id uuid,
  name text,
  active boolean,
  deleted_at timestamptz,
  is_owner boolean
);

-- Mesma regra de 20261120132959: staff só entra com vínculo vivo.
CREATE FUNCTION public.get_auth_company_id()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN COALESCE(p.role, 'owner') = 'owner' THEN p.id::text
    WHEN p.role = 'staff' AND NULLIF(btrim(p.company_id::text), '') <> p.id::text
      AND EXISTS (
        SELECT 1 FROM public.team_members tm
        WHERE tm.user_id::text = NULLIF(btrim(p.company_id::text), '')
          AND tm.staff_user_id = auth.uid() AND tm.deleted_at IS NULL
          AND tm.is_owner IS NOT TRUE
      ) THEN NULLIF(btrim(p.company_id::text), '')
  END
  FROM public.profiles p
  WHERE p.id::text = auth.uid()::text
$$;

CREATE FUNCTION public.get_auth_role()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p.role = 'staff' AND public.get_auth_company_id() IS NULL THEN 'unbound_staff'
    ELSE p.role
  END
  FROM public.profiles p
  WHERE p.id::text = auth.uid()::text
$$;

CREATE TABLE public.clients (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  name text,
  phone text
);

CREATE TABLE public.appointments (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  client_id uuid,
  professional_id uuid,
  service text,
  appointment_time timestamptz NOT NULL,
  status text,
  origin text,
  dependent_id uuid,
  attendee_name text
);

INSERT INTO public.profiles (id, role, company_id, business_slug, business_name, region, full_name) VALUES
  ('00000000-0000-0000-0000-0000000000a0', 'owner', NULL, 'negocio-a', 'Negócio A', 'BR', 'Ana'),
  ('00000000-0000-0000-0000-0000000000a1', 'staff', '00000000-0000-0000-0000-0000000000a0', NULL, NULL, 'BR', 'Dani'),
  ('00000000-0000-0000-0000-0000000000a2', 'staff', '00000000-0000-0000-0000-0000000000a0', NULL, NULL, 'BR', 'Lia'),
  ('00000000-0000-0000-0000-0000000000b0', 'owner', NULL, 'negocio-b', 'Negócio B', 'PT', 'Rita');

INSERT INTO public.business_settings (user_id, timezone, staff_appointment_edit_scope) VALUES
  ('00000000-0000-0000-0000-0000000000a0', 'America/Sao_Paulo', 'none'),
  ('00000000-0000-0000-0000-0000000000b0', 'Europe/Lisbon', 'none');

INSERT INTO public.team_members (id, user_id, staff_user_id, name, active) VALUES
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000a1', 'Dani', true),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a0', '00000000-0000-0000-0000-0000000000a2', 'Lia', true),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000b0', '00000000-0000-0000-0000-0000000000b0', 'Rita', true);

INSERT INTO public.clients (id, user_id, name, phone) VALUES
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a0', 'Marina Silva', '+55 11 98888-0001'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a0', 'Bruno Semzap', NULL),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a0', 'Caio Pendente', '11977770002'),
  ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000b0', 'Cliente B', '+351 912 345 678');
