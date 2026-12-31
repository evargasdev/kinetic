import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../supabaseClient';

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

// true si volvió de Google; false si se cerró la ventana sin elegir cuenta
export const entrarConGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    // Sin esto Google entra con la última cuenta usada, sin dejar elegir
    options: { redirectTo: VUELTA, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  return (await WebBrowser.openAuthSessionAsync(data.url, VUELTA)).type === 'success';
};
