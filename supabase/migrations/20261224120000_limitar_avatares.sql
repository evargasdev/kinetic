-- Limita el bucket de avatares: antes aceptaba cualquier archivo de cualquier tamaño.
-- Los mismos valores están en app/utils/avatar.js (una prueba comprueba que coinciden).
-- No afecta a los archivos ya subidos.
-- Reversión: UPDATE storage.buckets SET file_size_limit = NULL, allowed_mime_types = NULL WHERE id = 'avatars';
UPDATE storage.buckets
SET file_size_limit = 5242880, -- 5 MB
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
WHERE id = 'avatars';
