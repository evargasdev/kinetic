-- Quita PostGIS, que la app no usa. Su tabla spatial_ref_sys está en public sin
-- RLS y con permiso de escritura para anon, y no se le puede activar: es de
-- supabase_admin.
--
-- gyms se queda, sin la columna location. Sin CASCADE a propósito: si algo más
-- dependiera de PostGIS, falla en vez de borrarlo.
--
-- Reversión (en extensions, para que la API no exponga la tabla):
--   CREATE EXTENSION postgis WITH SCHEMA extensions;
--   ALTER TABLE public.gyms ADD COLUMN location extensions.geography(Point,4326);
--   CREATE INDEX gyms_location_idx ON public.gyms USING gist (location);
--   Y crear otra vez nearby_gyms (20261223140000_extensiones_y_gimnasios.sql)
--     añadiéndole SET search_path = public, extensions.

SET lock_timeout = '5s';

-- location estaba vacía al escribir esto: si ya tiene datos, no se borra nada
DO $$
BEGIN
    IF to_regclass('public.gyms') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.gyms WHERE location IS NOT NULL) THEN
            RAISE EXCEPTION 'gyms.location tiene datos: no se quita PostGIS';
        END IF;
    END IF;
END;
$$;

-- IF EXISTS: la base en memoria de tests/db no tiene PostGIS ni gyms
DROP FUNCTION IF EXISTS public.nearby_gyms(double precision, double precision);
ALTER TABLE IF EXISTS public.gyms DROP COLUMN IF EXISTS location;
DROP EXTENSION IF EXISTS postgis;

RESET lock_timeout;
