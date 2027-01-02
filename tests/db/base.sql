-- Lo mínimo que Supabase ya trae puesto y que las migraciones dan por hecho.
-- Las tablas de la app las crea supabase/migrations, igual que en una base nueva.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

-- Sustituto mínimo de pg_cron
CREATE SCHEMA cron;
CREATE TABLE cron.job (jobid bigint PRIMARY KEY, jobname text, command text, active boolean DEFAULT true);
CREATE FUNCTION cron.alter_job(job_id bigint, command text DEFAULT NULL, active boolean DEFAULT NULL) RETURNS void LANGUAGE sql AS
$$ UPDATE cron.job SET command = coalesce($2, job.command), active = coalesce($3, job.active) WHERE jobid = $1 $$;
CREATE FUNCTION cron.schedule(job_name text, schedule text, command text) RETURNS bigint LANGUAGE sql AS
$$ INSERT INTO cron.job (jobid, jobname, command) SELECT max(jobid) + 1, $1, $3 FROM cron.job RETURNING jobid $$;
INSERT INTO cron.job VALUES (1, 'recordatorio-kinetic-diario', 'Bearer sb_secret_prueba'), (2, 'notificaciones-diarias-kinetic', 'Bearer sb_secret_prueba');

-- Sustituto mínimo de Supabase Storage
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
INSERT INTO storage.buckets (id, name, public) VALUES ('otro', 'otro', false);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets(id), name text);
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS
$$ SELECT (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON storage.objects TO anon, authenticated, service_role;
-- Solo para pruebas: un permiso en otro bucket, para ver que la regla de avatares no lo toca
CREATE POLICY "Prueba: otro bucket" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'otro');
