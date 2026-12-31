import AsyncStorage from '@react-native-async-storage/async-storage';

// Supabase mantiene la sesión abierta sin límite. La app la cierra si pasan
// 30 días sin abrirla; cada vez que se usa, la cuenta vuelve a empezar.
const CLAVE = '@ultimaActividad';
export const DIAS_SIN_USO = 30;

export const registrarActividad = (ahora = Date.now()) => AsyncStorage.setItem(CLAVE, String(ahora));
export const olvidarActividad = () => AsyncStorage.removeItem(CLAVE);

// Sin fecha guardada (versiones anteriores de la app) no caduca: se empieza a contar hoy
export const sesionCaducada = async (ahora = Date.now()) => {
  const ultima = Number(await AsyncStorage.getItem(CLAVE));
  return ultima > 0 && ahora - ultima > DIAS_SIN_USO * 24 * 60 * 60 * 1000;
};
