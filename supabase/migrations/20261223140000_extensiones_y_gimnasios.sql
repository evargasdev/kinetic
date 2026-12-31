-- Extensiones de Supabase y la búsqueda de gimnasios, que depende de PostGIS.
-- Va aparte del resto del esquema inicial porque el Postgres en memoria de las
-- pruebas no tiene estas extensiones: tests/db se la salta.
--
-- Producción ya lo tenía todo: allí solo se marca como aplicada, no se ejecuta.
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE public.gyms (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL,
    address text,
    phone text,
    location geography(Point,4326),
    CONSTRAINT gyms_pkey PRIMARY KEY (id)
);
ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;
CREATE INDEX gyms_location_idx ON public.gyms USING gist (location);
GRANT ALL ON public.gyms TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nearby_gyms(lat double precision, lng double precision)
 RETURNS TABLE(place_id uuid, name text, address text, phone text)
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    g.id as place_id,
    g.name,
    g.address,
    g.phone
  FROM
    public.gyms AS g
  WHERE
    -- Buscar gimnasios en un radio de 10,000 metros (10 km)
    ST_DWithin(
      g.location,
      ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
      10000 -- Distancia en metros
    )
  ORDER BY
    -- Ordenar por distancia para mostrar los más cercanos primero
    ST_Distance(
      g.location,
      ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
    );
END;
$function$;
