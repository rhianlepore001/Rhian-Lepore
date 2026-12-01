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
  region text
);

CREATE FUNCTION public.get_auth_company_id() RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_company_id text;
BEGIN
  SELECT COALESCE(NULLIF(btrim(company_id), ''), id) INTO v_company_id
  FROM public.profiles WHERE id = auth.uid()::text;
  RETURN v_company_id;
END;
$$;

CREATE FUNCTION public.get_auth_role() RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_role text;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid()::text;
  RETURN v_role;
END;
$$;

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
  deleted_at timestamptz
);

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

INSERT INTO public.profiles (id, role, company_id, business_slug, business_name, region) VALUES
  ('00000000-0000-0000-0000-0000000000a0', 'owner', NULL, 'negocio-a', 'Negócio A', 'BR'),
  ('00000000-0000-0000-0000-0000000000a1', 'staff', '00000000-0000-0000-0000-0000000000a0', NULL, NULL, 'BR'),
  ('00000000-0000-0000-0000-0000000000a2', 'staff', '00000000-0000-0000-0000-0000000000a0', NULL, NULL, 'BR'),
  ('00000000-0000-0000-0000-0000000000b0', 'owner', NULL, 'negocio-b', 'Negócio B', 'PT');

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
