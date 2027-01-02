import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState, Platform } from 'react-native';
import i18n from "../i18n";
import { supabase } from "../supabaseClient";
import { cambiarAvatar } from "../utils/avatar";
import { errorApp } from "../utils/errores";
import { olvidarActividad, registrarActividad, sesionCaducada } from "../utils/sesion";

const OFFLINE_PROFILE_KEY = '@offline_user_profile';
const ESPERA_SESION = 4000;

// Cómo se muestran las notificaciones con la app en primer plano
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const AuthContext = createContext({});

// 🔔 Registra el token de Expo del dispositivo en el perfil del usuario
export async function registrarAvisos(userId) {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        // eslint-disable-next-line import/namespace -- existe, pero la regla no lo encuentra en SDK 58
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#88adff',
      });
    }

    // Expo Go ya no admite notificaciones push: solo la app instalada
    if (!Device.isDevice || Constants.executionEnvironment === 'storeClient') return;

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return;

    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (!projectId) {
      console.error("Falta el projectId de EAS.");
      return;
    }

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (token && userId) {
      const { error } = await supabase
        .from('usuarios')
        .update({ push_token: token })
        .eq('usuario_id', userId);
      if (error) console.error("Error guardando token:", error.message);
    }
    return token;
  } catch (error) {
    console.error("Error registrando notificaciones:", error.message);
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [enlaceClave, setEnlaceClave] = useState(null); // tokens del enlace para cambiar la contraseña
  const pushRegisteredFor = useRef(null);

  // 🔍 OBTENER EL PERFIL (devuelve false si la cuenta está suspendida)
  const fetchUserProfile = useCallback(async (supabaseUser) => {
    const baseUser = { id: supabaseUser.id, email: supabaseUser.email, user_metadata: supabaseUser.user_metadata };
    try {
      const { data: profile, error } = await supabase
        .from("usuarios")
        .select("*")
        .eq("usuario_id", supabaseUser.id)
        .maybeSingle();
      if (error) throw error;

      // Cuenta suspendida desde el panel de administración
      if (profile?.activo === false) {
        await supabase.auth.signOut();
        await AsyncStorage.removeItem(OFFLINE_PROFILE_KEY);
        setUser(null);
        Alert.alert(i18n.t("account_suspended"), i18n.t("account_suspended_msg"));
        return false;
      }

      const finalUser = { ...baseUser, profile: profile || null };
      await AsyncStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(finalUser));
      setUser(finalUser);
      return true;
    } catch (err) {
      // Sin conexión: se usa el perfil cacheado si pertenece al mismo usuario
      console.error("Error en fetchUserProfile:", err.message);
      const cachedData = await AsyncStorage.getItem(OFFLINE_PROFILE_KEY);
      const cached = cachedData ? JSON.parse(cachedData) : null;
      setUser(cached?.id === supabaseUser.id ? cached : { ...baseUser, profile: null });
      return true;
    }
  }, []);

  // ⏳ Tras 30 días sin usar la app se cierra la sesión, solo en este teléfono
  const cerrarSiCaduco = useCallback(async () => {
    if (!(await sesionCaducada())) {
      await registrarActividad();
      return false;
    }
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    // Sin red la sesión sigue guardada: se conserva la fecha para cerrarla la próxima vez
    if (!error) await olvidarActividad();
    await AsyncStorage.removeItem(OFFLINE_PROFILE_KEY);
    setUser(null);
    Alert.alert(i18n.t("session_closed"), i18n.t("session_closed_msg"));
    return true;
  }, []);

  // La app puede seguir abierta en segundo plano durante días
  const conSesion = Boolean(user);
  useEffect(() => {
    if (!conSesion) return undefined;
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') cerrarSiCaduco().catch((e) => console.error("Error revisando la sesión:", e.message));
    });
    return () => suscripcion.remove();
  }, [conSesion, cerrarSiCaduco]);

  // 🔗 Enlaces de los correos y vuelta de Google. Cualquiera puede enviar un enlace
  // kinetic://, así que aquí nunca se abre una sesión con los tokens que traiga.
  useEffect(() => {
    let reloj;
    const abrirEnlace = async (url) => {
      if (!url) return;
      const dato = (nombre) => url.match(new RegExp(`[?#&]${nombre}=([^&#]+)`))?.[1];
      const esClave = url.includes('reset-password') || dato('type') === 'recovery';

      // Enlace ya usado o caducado (cancelar en Google también da error, pero no hay que avisar)
      if (dato('error_code') === 'otp_expired') {
        if (esClave) Alert.alert(i18n.t("error_recovery_link"), i18n.t("err_link_expired"));
        else Alert.alert(i18n.t("link_used"), i18n.t("link_used_msg"));
        return;
      }

      const [accessToken, refreshToken, code] = ['access_token', 'refresh_token', 'code'].map(dato);
      if (esClave) {
        // ScreenResetPassword los usa en una sesión aparte
        if (accessToken && refreshToken) setEnlaceClave({ access_token: accessToken, refresh_token: refreshToken });
        return;
      }
      if (!code && !accessToken) return;

      // El código solo sirve en el teléfono que lo pidió
      if (code) await supabase.auth.exchangeCodeForSession(code).catch(() => {});
      // Si no abrió la sesión (se pidió en otro teléfono), el correo ya quedó confirmado.
      // Se espera: Acceso entra solo con la contraseña si sigue abierto.
      clearTimeout(reloj);
      reloj = setTimeout(async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) Alert.alert(i18n.t("link_no_session"), i18n.t("link_no_session_msg"));
      }, ESPERA_SESION);
    };

    Linking.getInitialURL().then(abrirEnlace);
    const subscription = Linking.addEventListener('url', ({ url }) => abrirEnlace(url));
    return () => { clearTimeout(reloj); subscription.remove(); };
  }, []);

  // ⚡ SESIÓN: onAuthStateChange emite INITIAL_SESSION al suscribirse,
  // así que no hace falta llamar a getSession() aparte (evita cargar el perfil dos veces).
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      // Supabase recomienda no esperar otras llamadas de supabase dentro del callback
      // (puede bloquear el cliente), por eso se difiere con setTimeout.
      setTimeout(async () => {
        try {
          if (!session) {
            setUser(null);
            pushRegisteredFor.current = null;
            return;
          }
          // TOKEN_REFRESHED no cambia el perfil: no hace falta recargarlo
          if (event === 'TOKEN_REFRESHED') return;

          // Al iniciar sesión se empieza a contar de nuevo; al abrir la app se comprueba
          if (event === 'SIGNED_IN') await registrarActividad();
          else if (event === 'INITIAL_SESSION' && await cerrarSiCaduco()) return;

          const activo = await fetchUserProfile(session.user);
          if (activo && pushRegisteredFor.current !== session.user.id) {
            pushRegisteredFor.current = session.user.id;
            registrarAvisos(session.user.id);
          }
        } catch (error) {
          console.error("Error Auth:", error);
        } finally {
          setLoading(false);
        }
      }, 0);
    });

    return () => authListener?.subscription?.unsubscribe();
  }, [fetchUserProfile, cerrarSiCaduco]);

  const refreshProfile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await fetchUserProfile(session.user);
  }, [fetchUserProfile]);

  const updateUser = useCallback((updatedData) => {
    setUser((prev) => {
      if (!prev) return null;
      const newUserState = { ...prev, profile: { ...prev.profile, ...updatedData.profile } };
      AsyncStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(newUserState)).catch(e => console.error(e));
      return newUserState;
    });
  }, []);

  // 📷 ACTUALIZAR AVATAR
  const fotoAnterior = user?.profile?.foto_url;
  const updateAvatar = useCallback(async (imageUri) => {
    const userId = user?.id;
    if (!userId) throw errorApp("no_session");

    const fotoUrl = await cambiarAvatar({ userId, imageUri, fotoAnterior });
    updateUser({ profile: { foto_url: fotoUrl } });
    return fotoUrl;
  }, [user?.id, fotoAnterior, updateUser]);

  const logout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      // Se limpia el estado local aunque falle la red
      await AsyncStorage.removeItem(OFFLINE_PROFILE_KEY);
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, logout, updateUser, updateAvatar, enlaceClave, setEnlaceClave, refreshProfile }),
    [user, loading, logout, updateUser, updateAvatar, enlaceClave, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
