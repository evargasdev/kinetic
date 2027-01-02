import { decode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../supabaseClient';
import { errorApp } from './errores';
import { limpiarFoto } from './limpiarFoto';

// Mismos límites que el bucket "avatars" (supabase/migrations/*_limitar_avatares.sql)
export const MAX_BYTES = 5 * 1024 * 1024;
export const MIME_POR_EXTENSION = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic' };

const RUTA_PUBLICA = '/storage/v1/object/public/avatars/';

// Ruta del archivo dentro del bucket, solo si está en la carpeta del usuario
export const rutaDeAvatar = (url, userId) => {
  const ruta = url?.split(RUTA_PUBLICA)[1]?.split('?')[0];
  return ruta?.startsWith(`${userId}/`) ? decodeURIComponent(ruta) : null;
};

// Un archivo que no se pudo borrar solo ocupa espacio: no debe fallar el cambio de foto
const borrarSinFallar = async (bucket, ruta) => {
  try {
    const { error } = await bucket.remove([ruta]);
    if (error) throw error;
  } catch (error) {
    console.warn("No se pudo borrar el avatar sin uso:", error.message);
  }
};

// Sube la foto, la guarda en el perfil y borra la anterior. Devuelve la URL nueva.
export const cambiarAvatar = async ({ userId, imageUri, fotoAnterior }) => {
  const extension = imageUri.split('?')[0].split('.').pop().toLowerCase();
  const contentType = MIME_POR_EXTENSION[extension];
  if (!contentType) throw errorApp('photo_type_error');

  const contenido = limpiarFoto(decode(await FileSystem.readAsStringAsync(imageUri, { encoding: 'base64' })));
  if (contenido.byteLength > MAX_BYTES) throw errorApp('photo_size_error');

  const bucket = supabase.storage.from('avatars');
  const ruta = `${userId}/${Date.now()}.${extension}`;
  const { error: errorSubida } = await bucket.upload(ruta, contenido, { contentType });
  if (errorSubida) throw errorSubida;

  const { publicUrl } = bucket.getPublicUrl(ruta).data;
  const { error: errorPerfil } = await supabase.from('usuarios').update({ foto_url: publicUrl }).eq('usuario_id', userId);
  if (errorPerfil) {
    await borrarSinFallar(bucket, ruta);
    throw errorPerfil;
  }

  // La anterior se borra al final: si algo falla antes, el perfil conserva su foto
  const rutaAnterior = rutaDeAvatar(fotoAnterior, userId);
  if (rutaAnterior && rutaAnterior !== ruta) await borrarSinFallar(bucket, rutaAnterior);
  return publicUrl;
};
