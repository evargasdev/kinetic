-- Las dos tareas de cron llevaban escritas la clave del recordatorio y una clave
-- secreta de Supabase. La función solo necesita la primera: ahora se lee de Vault
-- al ejecutarse y la otra se quita.
--
-- El secreto 'cron_secret' de Vault debe valer lo mismo que CRON_SECRET en la
-- función. No va aquí; en una base nueva hay que crearlo:
--   SELECT vault.create_secret('<valor>', 'cron_secret');
--
-- Reversión: no se vuelve a escribir ninguna clave. Para parar el aviso:
--   cron.alter_job(jobid, active := false).
SELECT cron.alter_job(
    job_id := jobid,
    command := $cmd$
SELECT net.http_post(
    url := 'https://vitpsypupghnknddmbjs.supabase.co/functions/v1/notificaciones-diarias',
    headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret')
    ),
    timeout_milliseconds := 5000
);
$cmd$
)
FROM cron.job
WHERE jobname IN ('notificaciones-diarias-kinetic', 'recordatorio-kinetic-diario');
