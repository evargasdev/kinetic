-- Dos cron llamaban a notificaciones-diarias (13:00 y 14:00 UTC): cada usuario
-- recibía dos avisos. Se conserva 'notificaciones-diarias-kinetic' (13:00 UTC).
-- Se desactiva, no se borra. Reversión: cron.alter_job(jobid, active := true).
SELECT cron.alter_job(job_id := jobid, active := false)
FROM cron.job
WHERE jobname = 'recordatorio-kinetic-diario';
