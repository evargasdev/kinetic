-- Estado de la base ANTES de supabase/migrations (copiado de producción el
-- 2026-12-23), solo con lo que esas migraciones y pruebas necesitan.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;

-- Sustituto mínimo de pg_cron
CREATE SCHEMA cron;
CREATE TABLE cron.job (jobid bigint PRIMARY KEY, jobname text, active boolean DEFAULT true);
CREATE FUNCTION cron.alter_job(job_id bigint, active boolean) RETURNS void LANGUAGE sql AS
$$ UPDATE cron.job SET active = $2 WHERE jobid = $1 $$;
INSERT INTO cron.job VALUES (1, 'recordatorio-kinetic-diario'), (2, 'notificaciones-diarias-kinetic');

-- Sustituto mínimo de Supabase Storage
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text PRIMARY KEY, public boolean, file_size_limit bigint, allowed_mime_types text[]);
INSERT INTO storage.buckets VALUES ('avatars', true, NULL, NULL), ('otro', false, NULL, NULL);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets(id), name text);
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS
$$ SELECT (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON storage.objects TO anon, authenticated, service_role;
CREATE POLICY "Give users access to own folder 1oj01fe_0" ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'avatars' AND (SELECT auth.uid()::text) = (storage.foldername(name))[1]);
CREATE POLICY "Give users access to own folder 1oj01fe_1" ON storage.objects FOR UPDATE
    USING (bucket_id = 'avatars' AND (SELECT auth.uid()::text) = (storage.foldername(name))[1]);
CREATE POLICY "Give users access to own folder 1oj01fe_2" ON storage.objects FOR SELECT
    USING (bucket_id = 'avatars' AND (SELECT auth.uid()::text) = (storage.foldername(name))[1]);
CREATE POLICY "Give users access to own folder 1oj01fe_3" ON storage.objects FOR DELETE
    USING (bucket_id = 'avatars' AND (SELECT auth.uid()::text) = (storage.foldername(name))[1]);
-- Solo para pruebas: un permiso en otro bucket, para ver que la regla de avatares no lo toca
CREATE POLICY "Prueba: otro bucket" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'otro');

CREATE TABLE public.usuarios (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    nombre text, email text, edad integer, peso_kg numeric, altura_cm numeric,
    nivel_experiencia varchar CHECK (nivel_experiencia IN ('Principiante', 'Intermedio', 'Avanzado')),
    objetivo varchar, foto_url text, push_token text,
    rol text DEFAULT 'user' CONSTRAINT check_roles_validos CHECK (rol IN ('user', 'admin', 'tester')),
    activo boolean DEFAULT true,
    actualizado_en timestamp DEFAULT now(),
    CONSTRAINT perfiles_objetivo_check CHECK (objetivo IN ('Mantener Peso', 'Resistencia', 'Perder Peso', 'Ganar músculo'))
);
CREATE TABLE public.registro_progreso (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL, ejercicio_api_id varchar, nombre_ejercicio text,
    peso_kg numeric NOT NULL CONSTRAINT registro_progreso_peso_kg_check CHECK (peso_kg > 0),
    repeticiones integer NOT NULL CHECK (repeticiones > 0),
    series integer DEFAULT 1 CHECK (series > 0),
    volumen_total numeric GENERATED ALWAYS AS (peso_kg * repeticiones::numeric * series::numeric) STORED,
    pr_calculado_1rm numeric, fecha date DEFAULT current_date
);
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_progreso ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.usuarios, public.registro_progreso TO anon, authenticated, service_role;

CREATE POLICY "Permitir edicion a dueños del perfil" ON public.usuarios FOR UPDATE TO authenticated
    USING (auth.uid() = usuario_id) WITH CHECK (auth.uid() = usuario_id);
CREATE POLICY "Permitir eliminacion a dueños del perfil" ON public.usuarios FOR DELETE TO authenticated USING (auth.uid() = usuario_id);
CREATE POLICY "Permitir insercion a dueños del perfil" ON public.usuarios FOR INSERT TO authenticated WITH CHECK (auth.uid() = usuario_id);
CREATE POLICY "Permitir lectura a dueños del perfil" ON public.usuarios FOR SELECT TO authenticated USING (auth.uid() = usuario_id);
CREATE POLICY "Permitir inserciones a usuarios autenticados" ON public.registro_progreso FOR INSERT TO authenticated WITH CHECK (auth.uid() = usuario_id);
CREATE POLICY "Permitir lectura de su propio progreso" ON public.registro_progreso FOR SELECT TO authenticated USING (auth.uid() = usuario_id);

CREATE TABLE public.bitacora_auditoria (accion text, fecha timestamp);
ALTER TABLE public.bitacora_auditoria ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.rutinas (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL, nombre varchar(150) NOT NULL, descripcion text,
    objetivo varchar(50) CHECK (objetivo IN ('fuerza', 'hipertrofia', 'resistencia', 'perdida_peso')),
    duracion_semanas integer, activa boolean DEFAULT true, creado_en timestamp DEFAULT now()
);
ALTER TABLE public.rutinas ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.rutinas, public.bitacora_auditoria TO anon, authenticated, service_role;
CREATE FUNCTION public.fn_tr_auditar_nueva_rutina() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO public.bitacora_auditoria (accion, fecha) VALUES ('Se ha registrado o modificado una rutina de ejercicios en el sistema.', NOW());
    RETURN NEW;
END; $$;
CREATE TRIGGER tr_auditar_nueva_rutina AFTER INSERT OR UPDATE ON public.rutinas FOR EACH ROW EXECUTE FUNCTION public.fn_tr_auditar_nueva_rutina();
CREATE INDEX idx_rutinas_usuario ON public.rutinas USING btree (usuario_id);
