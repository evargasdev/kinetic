import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// PKCE: el enlace de un correo solo abre la sesión en el teléfono que lo pidió.
// Sin eso, un enlace ajeno podría meter a alguien en la cuenta de otro.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

// Solo para cambiar una contraseña olvidada, también desde otro teléfono (el panel
// envía esos enlaces). Va aparte y sin guardar nada: nunca inicia sesión en la app.
export const recuperacion = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: 'kinetic-recuperacion',
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
    flowType: 'implicit',
  },
});
