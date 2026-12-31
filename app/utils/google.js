import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../supabaseClient';
import { errorApp } from './errores';

// Los enlaces de Supabase vuelven aquí; AuthContext abre la sesión que traen
export const VUELTA = 'kinetic://cuenta';

// El botón solo se ofrece si Google está activado en Supabase (Authentication > Providers)
export const hayGoogle = async () => {
  if (Platform.OS === 'web') return false;
  try {
    const respuesta = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY },
    });
    return respuesta.ok && (await respuesta.json()).external?.google === true;
  } catch {
    return false;
  }
};

// Cliente web de Google Cloud (el mismo que está en Supabase). No es secreto
const CLIENTE_WEB = '889884989982-q80j0o7s49vrlh89svsidlquka8ic4gv.apps.googleusercontent.com';
const SIN_RED = '7'; // CommonStatusCodes.NETWORK_ERROR de Android

// Ventana de cuentas del teléfono: devuelve el token, o null si se cerró sin elegir
const elegirCuenta = async () => {
  // Se carga aquí porque en Expo Go no existe, y al importarlo fallaría toda la app
  const { GoogleSignin } = require('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: CLIENTE_WEB });
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: false });
  await GoogleSignin.signOut(); // si no, entra con la última cuenta usada, sin dejar elegir
  const respuesta = await GoogleSignin.signIn();
  if (respuesta.type !== 'success') return null;
  if (!respuesta.data.idToken) throw new Error('Google no devolvió el token');
  return respuesta.data.idToken;
};

const entrarPorNavegador = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: VUELTA, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  await WebBrowser.openAuthSessionAsync(data.url, VUELTA);
};

// AuthContext avisa cuando la sesión queda abierta; cerrar la ventana no es un error
export const entrarConGoogle = async () => {
  let token;
  try {
    token = await elegirCuenta();
  } catch (error) {
    if (error?.code === SIN_RED) throw errorApp('err_network');
    // Sin servicios de Google, en Expo Go o con una firma sin registrar en Google Cloud
    console.error('Google nativo no disponible, se usa el navegador:', error?.code, error?.message);
    await entrarPorNavegador();
    return;
  }
  if (!token) return;
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token });
  if (error) throw error;
};
