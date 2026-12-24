-- La app envía 'Perder Grasa' y 'Ganar Músculo', que la regla rechazaba. Un CHECK
-- se evalúa en cualquier UPDATE de la fila, así que esos usuarios tampoco podían
-- guardar foto ni token. Se conservan los valores anteriores ('Mantener' incluido).
-- También se admite peso 0 para ejercicios con peso corporal.
--
-- Solo se amplían reglas: ningún dato existente deja de ser válido.
-- Reversión: recrear los CHECK anteriores con NOT VALID.

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS perfiles_objetivo_check;
ALTER TABLE public.usuarios ADD CONSTRAINT perfiles_objetivo_check CHECK (
    objetivo IN (
        -- Valores que envía la app
        'Perder Grasa', 'Ganar Músculo', 'Mantener Peso', 'Resistencia',
        -- Valores de versiones anteriores
        'Mantener', 'mantener_peso', 'maintain_weight', 'Maintain Weight',
        'resistencia', 'endurance', 'Endurance',
        'Perder Peso', 'perder_peso', 'Perder peso', 'lose_weight',
        'Ganar Masa', 'ganar_masa', 'Ganar músculo', 'gain_muscle',
        'Principiante', 'principiante', 'Intermedio', 'intermedio', 'Avanzado', 'avanzado'
    )
) NOT VALID;
ALTER TABLE public.usuarios VALIDATE CONSTRAINT perfiles_objetivo_check;

ALTER TABLE public.registro_progreso DROP CONSTRAINT IF EXISTS registro_progreso_peso_kg_check;
ALTER TABLE public.registro_progreso ADD CONSTRAINT registro_progreso_peso_kg_check
    CHECK (peso_kg >= 0) NOT VALID;
ALTER TABLE public.registro_progreso VALIDATE CONSTRAINT registro_progreso_peso_kg_check;
