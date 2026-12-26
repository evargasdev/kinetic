-- Rutinas personales: un nombre y una lista ordenada de ejercicios.
--
-- Los ejercicios van en una columna jsonb, con las mismas claves que
-- registro_progreso ([{ejercicio_api_id, nombre_ejercicio}]). Así se guardan de
-- una vez con la rutina, y no dependen de ejercicios_catalogo: el catálogo va
-- dentro de la app y esa tabla está vacía. rutina_ejercicios queda sin uso.
--
-- La tabla está vacía y sin políticas: nadie podía usarla hasta ahora.
--
-- Reversión:
--   DROP POLICY "Cada uno usa sus rutinas" ON public.rutinas;
--   DROP POLICY "Solo cuentas activas usan rutinas" ON public.rutinas;
--   ALTER TABLE public.rutinas DROP COLUMN ejercicios, DROP CONSTRAINT rutinas_usuario_id_fkey,
--     DROP CONSTRAINT rutinas_nombre_check, ALTER COLUMN usuario_id DROP DEFAULT;

SET lock_timeout = '5s';

-- Escribía en bitacora_auditoria con los permisos del usuario, que no tiene
-- acceso: impediría guardar cualquier rutina. El texto no decía quién ni cuál.
DROP TRIGGER IF EXISTS tr_auditar_nueva_rutina ON public.rutinas;

ALTER TABLE public.rutinas
    ADD COLUMN ejercicios jsonb NOT NULL
        CONSTRAINT rutinas_ejercicios_check CHECK (
            CASE WHEN jsonb_typeof(ejercicios) = 'array'
                 THEN jsonb_array_length(ejercicios) BETWEEN 1 AND 30 AND octet_length(ejercicios::text) <= 10000
                 ELSE false END
        ),
    ALTER COLUMN usuario_id SET DEFAULT auth.uid(),
    ADD CONSTRAINT rutinas_nombre_check CHECK (btrim(nombre) <> '' AND char_length(nombre) <= 60),
    ADD CONSTRAINT rutinas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- usuario_id no se puede enviar: siempre es el de la sesión
REVOKE ALL ON public.rutinas FROM anon, authenticated;
GRANT SELECT, DELETE ON public.rutinas TO authenticated;
GRANT INSERT (nombre, ejercicios), UPDATE (nombre, ejercicios) ON public.rutinas TO authenticated;

ALTER TABLE public.rutinas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cada uno usa sus rutinas"
    ON public.rutinas FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = usuario_id)
    WITH CHECK ((SELECT auth.uid()) = usuario_id);

CREATE POLICY "Solo cuentas activas usan rutinas"
    ON public.rutinas AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT public.fn_cuenta_activa()))
    WITH CHECK ((SELECT public.fn_cuenta_activa()));

RESET lock_timeout;
