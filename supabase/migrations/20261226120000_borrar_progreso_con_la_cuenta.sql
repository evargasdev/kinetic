-- Al eliminar una cuenta se borran también sus entrenamientos.
-- Antes, registro_progreso no estaba ligada a los usuarios y quedaban huérfanos.
--
-- NOT VALID: se aplica a partir de ahora y NO toca los huérfanos que ya existen.
-- Cuando se borren, completar con:
--   ALTER TABLE public.registro_progreso VALIDATE CONSTRAINT registro_progreso_usuario_id_fkey;
--
-- Reversión: ALTER TABLE public.registro_progreso DROP CONSTRAINT registro_progreso_usuario_id_fkey;
-- (los entrenamientos borrados por la cascada no se recuperan)

SET lock_timeout = '5s';

ALTER TABLE public.registro_progreso
    ADD CONSTRAINT registro_progreso_usuario_id_fkey
    FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;

RESET lock_timeout;
