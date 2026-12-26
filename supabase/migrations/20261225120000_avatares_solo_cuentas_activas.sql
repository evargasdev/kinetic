-- Una cuenta suspendida no puede subir, cambiar, borrar ni listar avatares.
-- Se suma (AND) a las políticas de "cada uno en su carpeta" y no afecta a otros
-- buckets. Las fotos ya subidas se siguen viendo: el bucket es público.
--
-- Reversión: DROP POLICY "Solo cuentas activas usan avatares" ON storage.objects;

SET LOCAL lock_timeout = '5s';

CREATE POLICY "Solo cuentas activas usan avatares"
    ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
    USING (bucket_id <> 'avatars' OR (SELECT public.fn_cuenta_activa()))
    WITH CHECK (bucket_id <> 'avatars' OR (SELECT public.fn_cuenta_activa()));
