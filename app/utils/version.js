import AsyncStorage from '@react-native-async-storage/async-storage';
import { nativeApplicationVersion } from 'expo-application';
import { Platform } from 'react-native';

// Aviso de APK nuevo. Los cambios de JavaScript llegan solos (EAS Update); esto es
// solo para los nativos, que obligan a instalar. La versión es la de la última Release.
const ULTIMA = 'https://api.github.com/repos/evargasdev/kinetic/releases/latest';
export const DESCARGA = 'https://github.com/evargasdev/kinetic/releases/latest/download/kinetic.apk';
const CLAVE = '@avisoVersion';
const DIAS_DE_PAUSA = 3;
const ESPERA = 8000;

const partes = (version) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '')?.slice(1).map(Number);

export const esMasNueva = (version, instalada) => {
  const [a, b] = [partes(version), partes(instalada)];
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
};

// Devuelve la versión que se debe ofrecer, o null. Nunca falla: sin red no hay aviso.
export const buscarVersion = async (ahora = Date.now()) => {
  if (Platform.OS !== 'android' || !nativeApplicationVersion) return null;
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA);
  try {
    const respuesta = await fetch(ULTIMA, { signal: control.signal });
    if (!respuesta.ok) return null;
    const { tag_name: etiqueta, assets } = await respuesta.json();
    // Sin el APK subido, el botón llevaría a un error
    if (!esMasNueva(etiqueta, nativeApplicationVersion) || !assets?.some((a) => a.name === 'kinetic.apk')) return null;
    const version = etiqueta.replace('v', '');
    const pausa = JSON.parse((await AsyncStorage.getItem(CLAVE)) ?? 'null');
    return pausa?.version === version && ahora < pausa.hasta ? null : version;
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
};

export const posponerVersion = (version, ahora = Date.now()) =>
  AsyncStorage.setItem(CLAVE, JSON.stringify({ version, hasta: ahora + DIAS_DE_PAUSA * 24 * 60 * 60 * 1000 })).catch(() => {});
