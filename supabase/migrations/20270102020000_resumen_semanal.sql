-- Resumen semanal por notificación y opción de apagar los avisos.
-- Aplicar antes de desplegar notificaciones-diarias, que lee la columna nueva.
--
-- Reversión:
--   SELECT cron.unschedule('resumen-semanal-kinetic');
--   DROP FUNCTION public.fn_resumen_semanal(date);
--   DROP TRIGGER tr_un_telefono_una_cuenta ON public.usuarios;
--   DROP FUNCTION public.fn_tr_un_telefono_una_cuenta();
--   Y, con la función anterior ya desplegada:
--     ALTER TABLE public.usuarios DROP COLUMN notificaciones;

SET lock_timeout = '5s';

ALTER TABLE public.usuarios ADD COLUMN notificaciones boolean NOT NULL DEFAULT true;
GRANT UPDATE (notificaciones) ON public.usuarios TO authenticated;

-- Si en un teléfono entra otra cuenta, los avisos de la anterior dejan de llegar
-- ahí. SECURITY DEFINER porque nadie puede tocar el perfil de otro.
CREATE FUNCTION public.fn_tr_un_telefono_una_cuenta() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
    UPDATE public.usuarios SET push_token = NULL
    WHERE push_token = NEW.push_token AND usuario_id <> NEW.usuario_id;
    RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.fn_tr_un_telefono_una_cuenta() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER tr_un_telefono_una_cuenta
    AFTER INSERT OR UPDATE OF push_token ON public.usuarios
    FOR EACH ROW WHEN (NEW.push_token IS NOT NULL)
    EXECUTE FUNCTION public.fn_tr_un_telefono_una_cuenta();

-- Días entrenados y récords de los 7 días que acaban en p_hasta, solo de quien
-- entrenó y quiere avisos. Récord, como en Inicio: un ejercicio que supera su
-- mejor 1RM anterior; la primera vez no cuenta.
CREATE FUNCTION public.fn_resumen_semanal(p_hasta date DEFAULT (now() AT TIME ZONE 'America/Mexico_City')::date)
RETURNS TABLE (push_token text, dias integer, records integer)
LANGUAGE sql STABLE SET search_path = '' AS $$
    WITH marcas AS (
        SELECT r.usuario_id, r.fecha,
            coalesce(r.ejercicio_api_id, lower(btrim(r.nombre_ejercicio))) AS ejercicio,
            coalesce(r.pr_calculado_1rm, 0) AS marca,
            max(coalesce(r.pr_calculado_1rm, 0)) OVER (
                PARTITION BY r.usuario_id, coalesce(r.ejercicio_api_id, lower(btrim(r.nombre_ejercicio)))
                ORDER BY r.fecha, r.creado_el, r.id
                ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
            ) AS anterior
        FROM public.registro_progreso r
        WHERE r.fecha <= p_hasta
    )
    SELECT u.push_token::text,
        count(DISTINCT m.fecha)::integer,
        (count(DISTINCT m.ejercicio) FILTER (WHERE m.marca > m.anterior))::integer
    FROM public.usuarios u
    JOIN marcas m ON m.usuario_id = u.usuario_id AND m.fecha > p_hasta - 7
    WHERE u.push_token IS NOT NULL AND u.notificaciones AND u.activo IS NOT FALSE
    GROUP BY u.usuario_id, u.push_token;
$$;
REVOKE ALL ON FUNCTION public.fn_resumen_semanal(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_resumen_semanal(date) TO service_role;

-- Lunes 01:00 UTC: domingo a las 19:00 en el centro de México
SELECT cron.schedule('resumen-semanal-kinetic', '0 1 * * 1', $cmd$
SELECT net.http_post(
    url := 'https://vitpsypupghnknddmbjs.supabase.co/functions/v1/notificaciones-diarias',
    body := '{"tipo": "semanal"}'::jsonb,
    headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
    ),
    timeout_milliseconds := 5000
);
$cmd$);

RESET lock_timeout;
