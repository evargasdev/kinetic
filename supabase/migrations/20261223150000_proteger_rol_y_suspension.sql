-- Impide que un usuario cambie su propio rol o estado, y hace efectiva la
-- suspensión en la base (no solo en la app).
--
-- La clave service_role (Edge Function admin-panel) conserva todos sus permisos.
--
-- Reversión (reabre la vulnerabilidad, usar solo en emergencia):
--   GRANT INSERT, UPDATE, DELETE ON public.usuarios TO authenticated;
--   DROP POLICY "Solo cuentas activas editan su perfil" ON public.usuarios;
--   DROP POLICY "Solo cuentas activas usan su progreso" ON public.registro_progreso;
--   DROP FUNCTION public.fn_cuenta_activa();

SET LOCAL lock_timeout = '5s';

-- 1. Permisos por columna: RLS limita filas, no columnas.
--    Sin DELETE: borrar la fila y recrearla anularía una suspensión.
REVOKE ALL ON public.usuarios FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.usuarios FROM authenticated;

GRANT UPDATE (nombre, edad, peso_kg, altura_cm, nivel_experiencia, objetivo, foto_url, push_token)
    ON public.usuarios TO authenticated;
GRANT INSERT (usuario_id, nombre, edad, peso_kg, altura_cm, nivel_experiencia, objetivo, foto_url, push_token)
    ON public.usuarios TO authenticated;

-- 2. ¿La cuenta que hace la petición está activa?
--    SECURITY DEFINER para poder usarla en las políticas de usuarios sin recursión.
CREATE OR REPLACE FUNCTION public.fn_cuenta_activa()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE(
        (SELECT u.activo FROM public.usuarios u WHERE u.usuario_id = auth.uid()),
        true
    );
$$;

REVOKE ALL ON FUNCTION public.fn_cuenta_activa() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_cuenta_activa() TO authenticated;

-- 3. Políticas RESTRICTIVE: se suman (AND) a las existentes.
--    La lectura del propio perfil sigue permitida: la app la usa para avisar
--    de la suspensión y cerrar la sesión.
CREATE POLICY "Solo cuentas activas editan su perfil"
    ON public.usuarios AS RESTRICTIVE FOR UPDATE TO authenticated
    USING ((SELECT public.fn_cuenta_activa()));

CREATE POLICY "Solo cuentas activas usan su progreso"
    ON public.registro_progreso AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT public.fn_cuenta_activa()))
    WITH CHECK ((SELECT public.fn_cuenta_activa()));
