-- Permite que cada usuario corrija y borre sus propios entrenamientos.
-- La política RESTRICTIVE "Solo cuentas activas usan su progreso" se sigue aplicando.
--
-- Reversión:
--   DROP POLICY "Editar su propio progreso" ON public.registro_progreso;
--   DROP POLICY "Borrar su propio progreso" ON public.registro_progreso;
--   GRANT UPDATE ON public.registro_progreso TO authenticated;

-- Solo se pueden corregir los datos de la serie, no el dueño ni el ejercicio.
-- volumen_total es una columna generada: la recalcula la base.
REVOKE UPDATE ON public.registro_progreso FROM anon, authenticated;
GRANT UPDATE (peso_kg, repeticiones, series, pr_calculado_1rm) ON public.registro_progreso TO authenticated;

CREATE POLICY "Editar su propio progreso"
    ON public.registro_progreso FOR UPDATE TO authenticated
    USING ((SELECT auth.uid()) = usuario_id)
    WITH CHECK ((SELECT auth.uid()) = usuario_id);

CREATE POLICY "Borrar su propio progreso"
    ON public.registro_progreso FOR DELETE TO authenticated
    USING ((SELECT auth.uid()) = usuario_id);
