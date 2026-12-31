-- Esquema tal como estaba en producción antes de la primera migración
-- (20261223150000). Junto con las siguientes, permite recrear la base desde cero.
--
-- Producción ya lo tenía todo: allí solo se marca como aplicada, no se ejecuta.
--
-- No incluye:
--   * Los avisos diarios de pg_cron, porque su orden lleva una clave. Se crean a
--     mano: 'notificaciones-diarias-kinetic', '0 13 * * *', que llama a la
--     función notificaciones-diarias (su index.ts explica cómo se autentica).
--   * rls_auto_enable / ensure_rls, que los pone Supabase.
--
-- Hay tablas y funciones que la app no usa (sesiones, sesiones_kinetic,
-- ejercicios_catalogo...). Están aquí porque existen, no porque hagan falta.

-- ---------- Tablas ----------
CREATE TABLE public.usuarios (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    edad integer,
    peso_kg numeric(5,2),
    altura_cm numeric(5,1),
    nivel_experiencia character varying(20) DEFAULT 'principiante'::character varying,
    objetivo character varying(50),
    foto_url text,
    actualizado_en timestamp without time zone DEFAULT now(),
    nombre text,
    rol text DEFAULT 'user'::text,
    push_token text,
    activo boolean DEFAULT true,
    email text,
    CONSTRAINT perfiles_pkey PRIMARY KEY (id),
    CONSTRAINT uk_perfiles_usuario UNIQUE (usuario_id),
    CONSTRAINT perfiles_nivel_experiencia_check CHECK (((nivel_experiencia)::text = ANY ((ARRAY['Principiante'::character varying, 'Intermedio'::character varying, 'Avanzado'::character varying])::text[]))),
    CONSTRAINT check_roles_validos CHECK ((rol = ANY (ARRAY['user'::text, 'admin'::text, 'tester'::text]))),
    CONSTRAINT perfiles_objetivo_check CHECK (objetivo IN ('Mantener Peso', 'Resistencia', 'Perder Peso', 'Ganar músculo')),
    CONSTRAINT perfiles_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.registro_progreso (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    ejercicio_api_id character varying(100),
    peso_kg numeric(6,2) NOT NULL,
    repeticiones integer NOT NULL,
    series integer DEFAULT 1,
    volumen_total numeric(8,2) GENERATED ALWAYS AS (((peso_kg * (repeticiones)::numeric) * (series)::numeric)) STORED,
    pr_calculado_1rm numeric(6,2),
    fecha_registro timestamp without time zone DEFAULT now(),
    creado_el timestamp with time zone DEFAULT now(),
    fecha date DEFAULT CURRENT_DATE,
    nombre_ejercicio text,
    CONSTRAINT registro_progreso_pkey PRIMARY KEY (id),
    CONSTRAINT registro_progreso_repeticiones_check CHECK ((repeticiones > 0)),
    CONSTRAINT registro_progreso_series_check CHECK ((series > 0)),
    CONSTRAINT registro_progreso_peso_kg_check CHECK (peso_kg > 0)
);
ALTER TABLE public.registro_progreso ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ejercicios_catalogo (
    id character varying(100) NOT NULL,
    nombre character varying(200) NOT NULL,
    grupo_muscular character varying(100),
    categoria character varying(100),
    nivel_dificultad character varying(20),
    instrucciones text,
    imagen_url text,
    fuente_api character varying(50) DEFAULT 'workout_api'::character varying,
    sincronizado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT ejercicios_catalogo_pkey PRIMARY KEY (id),
    CONSTRAINT ejercicios_catalogo_nivel_dificultad_check CHECK (((nivel_dificultad)::text = ANY (ARRAY[('principiante'::character varying)::text, ('intermedio'::character varying)::text, ('avanzado'::character varying)::text])))
);
ALTER TABLE public.ejercicios_catalogo ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ejercicios_favoritos (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    ejercicio_api_id character varying(100),
    fecha_guardado timestamp without time zone DEFAULT now(),
    CONSTRAINT ejercicios_favoritos_pkey PRIMARY KEY (id),
    CONSTRAINT uk_fav_usuario_ejercicio UNIQUE (usuario_id, ejercicio_api_id),
    CONSTRAINT ejercicios_favoritos_ejercicio_api_id_fkey FOREIGN KEY (ejercicio_api_id) REFERENCES ejercicios_catalogo(id) ON DELETE CASCADE
);
ALTER TABLE public.ejercicios_favoritos ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.rutinas (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    nombre character varying(150) NOT NULL,
    descripcion text,
    objetivo character varying(50),
    duracion_semanas integer,
    activa boolean DEFAULT true,
    creado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT rutinas_pkey PRIMARY KEY (id),
    CONSTRAINT rutinas_objetivo_check CHECK (((objetivo)::text = ANY (ARRAY[('fuerza'::character varying)::text, ('hipertrofia'::character varying)::text, ('resistencia'::character varying)::text, ('perdida_peso'::character varying)::text])))
);
ALTER TABLE public.rutinas ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.rutina_ejercicios (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    rutina_id uuid NOT NULL,
    ejercicio_api_id character varying(100),
    orden integer NOT NULL,
    series_objetivo integer,
    repeticiones_objetivo integer,
    peso_sugerido_kg numeric(6,2),
    dia_semana integer,
    CONSTRAINT rutina_ejercicios_pkey PRIMARY KEY (id),
    CONSTRAINT rutina_ejercicios_dia_semana_check CHECK (((dia_semana >= 1) AND (dia_semana <= 7))),
    CONSTRAINT uk_rutina_ejercicio_orden UNIQUE (rutina_id, orden, dia_semana),
    CONSTRAINT rutina_ejercicios_ejercicio_api_id_fkey FOREIGN KEY (ejercicio_api_id) REFERENCES ejercicios_catalogo(id) ON DELETE RESTRICT,
    CONSTRAINT rutina_ejercicios_rutina_id_fkey FOREIGN KEY (rutina_id) REFERENCES rutinas(id) ON DELETE CASCADE
);
ALTER TABLE public.rutina_ejercicios ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.notificaciones (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    tipo character varying(50) NOT NULL,
    titulo character varying(200) NOT NULL,
    mensaje text NOT NULL,
    leida boolean DEFAULT false,
    creado_en timestamp without time zone DEFAULT now(),
    leida_en timestamp without time zone,
    CONSTRAINT notificaciones_pkey PRIMARY KEY (id),
    CONSTRAINT notificaciones_tipo_check CHECK (((tipo)::text = ANY (ARRAY[('recordatorio'::character varying)::text, ('logro'::character varying)::text, ('sistema'::character varying)::text])))
);
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.resenas_gimnasios (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    gimnasio_id uuid NOT NULL,
    usuario_id uuid,
    calificacion integer NOT NULL,
    comentario text,
    fecha_resena timestamp without time zone DEFAULT now(),
    CONSTRAINT resenas_gimnasios_pkey PRIMARY KEY (id),
    CONSTRAINT resenas_gimnasios_calificacion_check CHECK (((calificacion >= 1) AND (calificacion <= 5))),
    CONSTRAINT uk_resena_usuario_gimnasio UNIQUE (gimnasio_id, usuario_id)
);
ALTER TABLE public.resenas_gimnasios ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sesiones (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid NOT NULL,
    token_jwt text NOT NULL,
    creado_en timestamp without time zone DEFAULT now(),
    expira_en timestamp without time zone NOT NULL,
    activo boolean DEFAULT true,
    dispositivo character varying(100),
    CONSTRAINT sesiones_pkey PRIMARY KEY (id)
);
ALTER TABLE public.sesiones ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.sesiones_kinetic (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    usuario_id uuid,
    energia_generada numeric NOT NULL,
    fecha_sesion timestamp without time zone DEFAULT now(),
    CONSTRAINT sesiones_kinetic_pkey PRIMARY KEY (id)
);
ALTER TABLE public.sesiones_kinetic ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bitacora_auditoria (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    accion text NOT NULL,
    fecha timestamp without time zone DEFAULT now(),
    CONSTRAINT bitacora_auditoria_pkey PRIMARY KEY (id)
);
ALTER TABLE public.bitacora_auditoria ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_ejercicios_categoria ON public.ejercicios_catalogo USING btree (categoria);
CREATE INDEX idx_ejercicios_grupo ON public.ejercicios_catalogo USING btree (grupo_muscular);
CREATE INDEX idx_fav_usuario ON public.ejercicios_favoritos USING btree (usuario_id);
CREATE INDEX idx_notif_usuario_leida ON public.notificaciones USING btree (usuario_id, leida);
CREATE INDEX idx_progreso_ejercicio ON public.registro_progreso USING btree (ejercicio_api_id);
CREATE INDEX idx_progreso_usuario_fecha ON public.registro_progreso USING btree (usuario_id, fecha_registro DESC);
CREATE INDEX idx_resenas_gimnasio ON public.resenas_gimnasios USING btree (gimnasio_id);
CREATE INDEX idx_resenas_usuario ON public.resenas_gimnasios USING btree (usuario_id);
CREATE INDEX idx_rutina_ej_rutina ON public.rutina_ejercicios USING btree (rutina_id);
CREATE INDEX idx_sesiones_expira ON public.sesiones USING btree (expira_en) WHERE (activo = true);
CREATE INDEX idx_sesiones_usuario ON public.sesiones USING btree (usuario_id);
CREATE INDEX idx_rutinas_usuario ON public.rutinas USING btree (usuario_id);

GRANT ALL ON public.usuarios, public.registro_progreso, public.ejercicios_catalogo, public.ejercicios_favoritos, public.rutinas, public.rutina_ejercicios, public.notificaciones, public.resenas_gimnasios, public.sesiones, public.sesiones_kinetic, public.bitacora_auditoria
    TO anon, authenticated, service_role;

-- ---------- Funciones y procedimientos ----------
CREATE OR REPLACE FUNCTION public.crear_perfil_usuario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.usuarios (
    usuario_id,
    email,
    nivel_experiencia,
    rol,
    activo
  )
  VALUES (
    new.id,
    new.email,
    'Principiante', -- Con 'P' mayúscula para pasar tu validación de CHECK
    'user',
    true
  );
  RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_calcular_energia_total(p_usuario_id uuid)
 RETURNS numeric
 LANGUAGE plpgsql
AS $function$
DECLARE
    total NUMERIC;
BEGIN
    SELECT COALESCE(SUM(energia_generada), 0) INTO total
    FROM public.sesiones_kinetic
    WHERE usuario_id = p_usuario_id;

    RETURN total;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_contar_dispositivos(p_usuario_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    cantidad INTEGER;
BEGIN
    SELECT COUNT(DISTINCT dispositivo) INTO cantidad
    FROM public.sesiones
    WHERE usuario_id = p_usuario_id;

    RETURN cantidad;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_contar_sesiones_usuario(p_usuario_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
DECLARE
    total_sesiones INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_sesiones
    FROM sesiones_kinetic
    WHERE usuario_id = p_usuario_id;

    RETURN total_sesiones;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_energia_total_usuario(p_usuario_id uuid)
 RETURNS numeric
 LANGUAGE plpgsql
AS $function$
DECLARE
    total_energia NUMERIC;
BEGIN
    SELECT COALESCE(SUM(energia_generada), 0) INTO total_energia
    FROM sesiones_kinetic
    WHERE usuario_id = p_usuario_id;

    RETURN total_energia;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_es_alto_rendimiento(p_usuario_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
DECLARE
    es_alto BOOLEAN;
BEGIN
    -- Si ha generado más de 5000 unidades de energía, es de alto rendimiento
    SELECT (COALESCE(SUM(energia_generada), 0) > 5000) INTO es_alto
    FROM sesiones_kinetic
    WHERE usuario_id = p_usuario_id;

    RETURN es_alto;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_total_sesiones_usuario(p_usuario_id uuid)
 RETURNS bigint
 LANGUAGE sql
 STABLE
AS $function$
  SELECT count(*)
  FROM public.sesiones_kinetic
  WHERE usuario_id = p_usuario_id;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_actualizar_fecha()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.fecha_actualizacion = NOW();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_actualizar_timestamp_usuario()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.actualizado_en = NOW(); -- Apunta a la columna real de tu diagrama
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_auditar_eliminacion()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    INSERT INTO bitacora_auditoria (accion)
    VALUES ('ALERTA: Se eliminó permanentemente el usuario con ID: ' || OLD.id);
    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_auditar_nueva_rutina()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    INSERT INTO public.bitacora_auditoria (accion, fecha)
    VALUES ('Se ha registrado o modificado una rutina de ejercicios en el sistema.', NOW());
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_validar_energia()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.energia_generada < 0 THEN
        RAISE EXCEPTION 'La energía generada no puede ser negativa';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_tr_validar_energia_positiva()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.energia_generada < 0 THEN
        RAISE EXCEPTION 'Error: La energía generada no puede ser negativa en Kinetic.';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_ultima_actividad_usuario(p_usuario_id uuid)
 RETURNS timestamp without time zone
 LANGUAGE plpgsql
AS $function$
DECLARE
    ultima_fecha TIMESTAMP;
BEGIN
    SELECT MAX(fecha_sesion) INTO ultima_fecha
    FROM public.sesiones_kinetic
    WHERE usuario_id = p_usuario_id;

    RETURN ultima_fecha;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_role()
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  -- Aquí es donde estaba el error, ahora apunta a 'usuarios'
  SELECT rol FROM public.usuarios WHERE id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.get_user_role(user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  user_role text;
BEGIN
  -- Aquí estaba el error fantasma. Ahora busca en 'usuarios' usando 'id'
  SELECT rol INTO user_role FROM public.usuarios WHERE id = user_id;
  RETURN coalesce(user_role, 'user');
END;
$function$;

CREATE OR REPLACE PROCEDURE public.sp_desactivar_usuario(IN p_usuario_id uuid)
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    UPDATE usuarios
    SET estado = 'Inactivo', fecha_actualizacion = NOW()
    WHERE id = p_usuario_id;

    INSERT INTO bitacora_auditoria (accion)
    VALUES ('Se desactivó el usuario: ' || p_usuario_id);
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_desactivar_usuario_completo(IN p_usuario_id uuid)
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    -- Cambiar el estado booleano 'activo' en tu tabla usuarios unificada
    UPDATE public.usuarios
    SET activo = false, actualizado_en = NOW()
    WHERE id = p_usuario_id;

    -- Desactivar todas las sesiones activas de sus dispositivos
    UPDATE public.sesiones
    SET activo = false
    WHERE usuario_id = p_usuario_id;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_limpiar_registros_invalidas()
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    DELETE FROM public.sesiones_kinetic
    WHERE energia_generada < 0;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_limpiar_sesiones_invalidas()
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    DELETE FROM sesiones_kinetic
    WHERE energia_generada <= 0;

    INSERT INTO bitacora_auditoria (accion)
    VALUES ('Se eliminaron las sesiones con energía cero o negativa.');
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_registrar_lectura(IN p_dispositivo_id uuid, IN p_usuario_id uuid, IN p_cantidad numeric)
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    -- Insertar el nuevo registro de energía
    INSERT INTO registros_energia (dispositivo_id, usuario_id, cantidad_energia, fecha_registro)
    VALUES (p_dispositivo_id, p_usuario_id, p_cantidad, NOW());

    -- Actualizar la última conexión del dispositivo
    UPDATE dispositivos
    SET ultima_conexion = NOW()
    WHERE id = p_dispositivo_id;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_registrar_lectura(IN p_usuario_id uuid, IN p_cantidad numeric)
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    -- Insertar el nuevo registro en la tabla física de tu diagrama
    INSERT INTO public.sesiones_kinetic (usuario_id, energia_generada, fecha_sesion)
    VALUES (p_usuario_id, p_cantidad, NOW());

    -- Reactivar o confirmar como activa la sesión del usuario
    UPDATE public.sesiones
    SET activo = true
    WHERE usuario_id = p_usuario_id;
END;
$procedure$;

CREATE OR REPLACE PROCEDURE public.sp_registrar_sesion(IN p_usuario_id uuid, IN p_energia numeric)
 LANGUAGE plpgsql
AS $procedure$
BEGIN
    -- Inserta la nueva sesión
    INSERT INTO sesiones_kinetic (usuario_id, energia_generada)
    VALUES (p_usuario_id, p_energia);

    -- Registra la acción en la bitácora
    INSERT INTO bitacora_auditoria (accion)
    VALUES ('Se registró una nueva sesión para el usuario: ' || p_usuario_id);
END;
$procedure$;

-- ---------- Disparadores ----------
CREATE TRIGGER tr_auditar_nueva_rutina AFTER INSERT OR UPDATE ON public.rutinas FOR EACH ROW EXECUTE FUNCTION public.fn_tr_auditar_nueva_rutina();
CREATE TRIGGER tr_validar_energia_sesion BEFORE INSERT OR UPDATE ON public.sesiones_kinetic FOR EACH ROW EXECUTE FUNCTION public.fn_tr_validar_energia();
CREATE TRIGGER tr_check_energia BEFORE INSERT OR UPDATE ON public.sesiones_kinetic FOR EACH ROW EXECUTE FUNCTION public.fn_tr_validar_energia_positiva();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.crear_perfil_usuario();

-- ---------- Avatares ----------
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;

-- ---------- Políticas ----------
CREATE POLICY "Give users access to own folder 1oj01fe_0" ON storage.objects FOR INSERT TO public
    WITH CHECK (((bucket_id = 'avatars'::text) AND (( SELECT (auth.uid())::text AS uid) = (storage.foldername(name))[1])));
CREATE POLICY "Give users access to own folder 1oj01fe_1" ON storage.objects FOR UPDATE TO public
    USING (((bucket_id = 'avatars'::text) AND (( SELECT (auth.uid())::text AS uid) = (storage.foldername(name))[1])));
CREATE POLICY "Give users access to own folder 1oj01fe_2" ON storage.objects FOR SELECT TO public
    USING (((bucket_id = 'avatars'::text) AND (( SELECT (auth.uid())::text AS uid) = (storage.foldername(name))[1])));
CREATE POLICY "Give users access to own folder 1oj01fe_3" ON storage.objects FOR DELETE TO public
    USING (((bucket_id = 'avatars'::text) AND (( SELECT (auth.uid())::text AS uid) = (storage.foldername(name))[1])));
CREATE POLICY "Permitir inserciones a usuarios autenticados" ON public.registro_progreso FOR INSERT TO authenticated
    WITH CHECK ((auth.uid() = usuario_id));
CREATE POLICY "Permitir lectura de su propio progreso" ON public.registro_progreso FOR SELECT TO authenticated
    USING ((auth.uid() = usuario_id));
CREATE POLICY "Admins y Testers pueden ver todos los perfiles" ON public.usuarios FOR SELECT TO public
    USING ((get_user_role() = ANY (ARRAY['admin'::text, 'tester'::text])));
CREATE POLICY "Permitir edicion a dueños del perfil" ON public.usuarios FOR UPDATE TO authenticated
    USING ((( SELECT auth.uid() AS uid) = usuario_id))
    WITH CHECK ((( SELECT auth.uid() AS uid) = usuario_id));
CREATE POLICY "Permitir eliminacion a dueños del perfil" ON public.usuarios FOR DELETE TO authenticated
    USING ((( SELECT auth.uid() AS uid) = usuario_id));
CREATE POLICY "Permitir insercion a dueños del perfil" ON public.usuarios FOR INSERT TO authenticated
    WITH CHECK ((( SELECT auth.uid() AS uid) = usuario_id));
CREATE POLICY "Permitir lectura a dueños del perfil" ON public.usuarios FOR SELECT TO authenticated
    USING ((( SELECT auth.uid() AS uid) = usuario_id));
CREATE POLICY "Usuarios pueden actualizar su propio perfil" ON public.usuarios FOR UPDATE TO public
    USING ((auth.uid() = usuario_id));
CREATE POLICY "Usuarios pueden ver su propio perfil" ON public.usuarios FOR SELECT TO public
    USING ((auth.uid() = usuario_id));
