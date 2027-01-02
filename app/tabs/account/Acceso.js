import Ionicons from '@react-native-vector-icons/ionicons';
import { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import LogoGoogle from '../../componentes/LogoGoogle';
import { AuthContext } from '../../context/AuthContext';
import { recuperacion, supabase } from '../../supabaseClient';
import { errorApp, mensajeDeError } from '../../utils/errores';
import { VUELTA, entrarConGoogle, hayGoogle } from '../../utils/google';

const SIN_MARGEN = { top: 0, bottom: 0 };
const MINIMO = 6;
const ESPERA_ENLACE = 1500;
const CADA = 15000; // Supabase admite 30 intentos cada 5 minutos
const INTENTOS = 40;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Crear cuenta o iniciar sesión, encima de lo que se estaba haciendo.
// `onListo` se llama con la sesión ya abierta, para seguir donde se quedó.
export default function Acceso({ modoInicial = 'crear', guardando = false, onListo, onCerrar }) {
  const { t } = useTranslation();
  const margen = useContext(SafeAreaInsetsContext) || SIN_MARGEN;
  const [modo, setModo] = useState(modoInicial); // crear | entrar | confirmar
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [oculta, setOculta] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null); // { campo, texto, yaExiste }
  const [aviso, setAviso] = useState(null);
  const [google, setGoogle] = useState(false);
  const campoClave = useRef(null);
  const { user } = useContext(AuthContext);

  const email = correo.trim().toLowerCase();

  // La sesión puede abrirse aquí o fuera (enlace del correo, Google): se avisa una sola vez
  const avisado = useRef(false);
  const alListo = useRef(onListo);
  alListo.current = onListo;
  const listo = () => {
    if (avisado.current) return;
    avisado.current = true;
    alListo.current?.();
  };
  const haySesion = Boolean(user);
  const sesionInicial = useRef(haySesion);
  useEffect(() => { if (haySesion && !sesionInicial.current) listo(); }, [haySesion]);

  useEffect(() => {
    let montado = true;
    hayGoogle().then((hay) => { if (montado) setGoogle(hay); });
    return () => { montado = false; };
  }, []);

  // Se entra solo al volver del correo y, si la app sigue a la vista, cada pocos segundos:
  // el enlace puede abrirse en otro sitio. Se espera un poco por si ya trae la sesión.
  useEffect(() => {
    if (modo !== 'confirmar') return undefined;
    let espera;
    let intentos = 0;
    let parado = false;
    const probar = async () => {
      if (parado || avisado.current) return;
      const { error: fallo } = await supabase.auth.signInWithPassword({ email, password: clave }).catch((e) => ({ error: e }));
      if (parado) return;
      if (!fallo) listo();
      else if (fallo.code === 'invalid_credentials') {
        parado = true; // no se arregla esperando
        setAviso(null);
        setError({ texto: t('access_other_password'), otraClave: true });
      } // sin confirmar todavía: se sigue esperando, sin molestar
    };
    const suscripcion = AppState.addEventListener('change', (estado) => {
      clearTimeout(espera);
      if (estado === 'active') espera = setTimeout(probar, ESPERA_ENLACE);
    });
    const reloj = setInterval(() => {
      intentos += 1;
      if (intentos > INTENTOS) clearInterval(reloj);
      else if (AppState.currentState !== 'background') probar();
    }, CADA);
    return () => { parado = true; clearTimeout(espera); clearInterval(reloj); suscripcion.remove(); };
  }, [modo, email, clave, t]);

  const cambiarModo = (nuevo) => { setModo(nuevo); setError(null); setAviso(null); };

  const intentar = async (accion) => {
    if (ocupado) return;
    setOcupado(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
    } catch (fallo) {
      if (fallo?.code === 'email_not_confirmed' && modo !== 'confirmar') setModo('confirmar');
      // Ya había una cuenta sin confirmar: Supabase conserva la contraseña de entonces
      else if (fallo?.code === 'invalid_credentials' && modo === 'confirmar') setError({ texto: t('access_other_password'), otraClave: true });
      else setError({ texto: mensajeDeError(fallo), yaExiste: ['email_exists', 'user_already_exists'].includes(fallo?.code) || fallo?.clave === 'email_taken_msg' });
    } finally {
      setOcupado(false);
    }
  };

  const correoValido = () => {
    if (CORREO.test(email)) return true;
    setError({ campo: 'correo', texto: t('invalid_email_msg') });
    return false;
  };

  const entrar = () => intentar(async () => {
    const { error: fallo } = await supabase.auth.signInWithPassword({ email, password: clave });
    if (fallo) throw fallo;
    listo();
  });

  const crear = () => intentar(async () => {
    const { data, error: fallo } = await supabase.auth.signUp({
      email, password: clave, options: { data: { nombre: email.split('@')[0] }, emailRedirectTo: VUELTA },
    });
    if (fallo) throw fallo;
    // Supabase no da error si el correo ya está registrado: devuelve identities vacío
    if (data.user?.identities?.length === 0) throw errorApp('email_taken_msg');
    if (data.session) listo();
    else setModo('confirmar');
  });

  const enviar = () => {
    if (!correoValido()) return;
    if (modo === 'crear' && clave.length < MINIMO) setError({ campo: 'clave', texto: t('pwd_min_length') });
    else if (!clave) setError({ campo: 'clave', texto: t('access_password_missing') });
    else if (modo === 'crear') crear();
    else entrar();
  };

  const recuperar = () => correoValido() && intentar(async () => {
    const { error: fallo } = await recuperacion.auth.resetPasswordForEmail(email, { redirectTo: 'kinetic://reset-password' });
    if (fallo) throw fallo;
    setAviso(t('access_reset_sent', { email }));
  });

  const conGoogle = () => intentar(entrarConGoogle);

  const reenviar = () => intentar(async () => {
    const { error: fallo } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: VUELTA } });
    if (fallo) throw fallo;
    setAviso(t('access_resent'));
  });

  const mensajes = (
    <>
      {!!error && <Text style={styles.error} accessibilityLiveRegion="polite">{error.texto}</Text>}
      {error?.yaExiste && <Enlace texto={t('access_use_that_account')} onPress={() => cambiarModo('entrar')} />}
      {error?.otraClave && <Enlace texto={t('access_change_password')} onPress={recuperar} />}
      {!!aviso && <Text style={styles.aviso} accessibilityLiveRegion="polite">{aviso}</Text>}
    </>
  );

  const formulario = () => {
    const creando = modo === 'crear';
    return (
      <>
        <Text style={styles.titulo} accessibilityRole="header">
          {t(guardando ? 'access_save_title' : creando ? 'access_create_title' : 'access_login_title')}
        </Text>
        <Text style={styles.texto}>{t(guardando ? 'access_save_text' : creando ? 'access_create_text' : 'access_login_text')}</Text>

        {google && (
          <>
            <TouchableOpacity accessibilityRole="button" style={[styles.google, ocupado && styles.ocupado]} onPress={conGoogle} disabled={ocupado}>
              <LogoGoogle />
              <Text style={styles.googleTexto}>{t('access_google')}</Text>
            </TouchableOpacity>
            <Text style={styles.separador}>{t('access_or_email')}</Text>
          </>
        )}

        <Text style={styles.etiqueta}>{t('email_label')}</Text>
        <TextInput
          accessibilityLabel={t('email_label')}
          style={[styles.campo, error?.campo === 'correo' && styles.campoMal]}
          value={correo}
          onChangeText={setCorreo}
          placeholder={t('email_placeholder')}
          placeholderTextColor="#aaabad"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => campoClave.current?.focus()}
        />

        <Text style={styles.etiqueta}>{t('password_label')}</Text>
        <View style={[styles.campo, styles.conBoton, error?.campo === 'clave' && styles.campoMal]}>
          <TextInput
            key={modo} // el gestor de contraseñas distingue entre una nueva y la guardada
            ref={campoClave}
            accessibilityLabel={t('password_label')}
            style={styles.campoClave}
            value={clave}
            onChangeText={setClave}
            secureTextEntry={oculta}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={creando ? 'new-password' : 'current-password'}
            returnKeyType="go"
            onSubmitEditing={enviar}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t(oculta ? 'show_password' : 'hide_password')}
            style={styles.ojo}
            onPress={() => setOculta(!oculta)}
          >
            <Ionicons name={oculta ? 'eye-outline' : 'eye-off-outline'} size={22} color="#aaabad" />
          </TouchableOpacity>
        </View>
        {creando
          ? <Text style={styles.pista}>{t('access_password_hint')}</Text>
          : <Enlace texto={t('forgot_password_question')} onPress={recuperar} />}

        {mensajes}
        <Principal
          texto={t(creando ? (ocupado ? 'access_creating' : 'access_create') : (ocupado ? 'access_entering' : 'access_login'))}
          onPress={enviar}
          ocupado={ocupado}
        />
        <Enlace centrado texto={t(creando ? 'access_have_account' : 'access_no_account')} onPress={() => cambiarModo(creando ? 'entrar' : 'crear')} />
      </>
    );
  };

  const confirmacion = () => (
    <>
      <Ionicons name="mail-outline" size={44} color="#88adff" />
      <Text style={styles.titulo} accessibilityRole="header">{t('access_confirm_title')}</Text>
      <Text style={styles.texto}>{t('access_confirm_text', { email })}</Text>
      {mensajes}
      <Enlace texto={t('access_resend')} onPress={reenviar} />
      <Enlace texto={t('access_other_device')} onPress={entrar} />
      <Enlace texto={t('access_other_email')} onPress={() => cambiarModo('crear')} />
    </>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.pantalla, { paddingTop: margen.top, paddingBottom: margen.bottom }]}
      >
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('close')} style={styles.cerrar} onPress={onCerrar}>
          <Ionicons name="close" size={26} color="#fff" />
        </TouchableOpacity>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
          {modo === 'confirmar' ? confirmacion() : formulario()}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const Principal = ({ texto, onPress, ocupado }) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityState={{ disabled: ocupado, busy: ocupado }}
    style={[styles.principal, ocupado && styles.ocupado]}
    onPress={onPress}
    disabled={ocupado}
  >
    <Text style={styles.principalTexto}>{texto}</Text>
  </TouchableOpacity>
);

const Enlace = ({ texto, onPress, centrado = false }) => (
  <TouchableOpacity accessibilityRole="button" style={[styles.enlace, centrado && styles.centrado]} onPress={onPress}>
    <Text style={styles.enlaceTexto}>{texto}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#0c0e10' },
  cerrar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  contenido: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 32 },
  titulo: { color: '#ffffff', fontFamily: 'Lexend_800ExtraBold', fontSize: 28, lineHeight: 36, marginTop: 8 },
  texto: { color: '#eeeef0', fontFamily: 'Manrope_500Medium', fontSize: 16, lineHeight: 23, marginTop: 6, marginBottom: 8 },
  etiqueta: { color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 15, marginTop: 16, marginBottom: 6 },
  campo: { minHeight: 54, borderRadius: 12, borderWidth: 1, borderColor: '#46484a', backgroundColor: '#171a1c', color: '#ffffff', fontFamily: 'Manrope_500Medium', fontSize: 16, paddingHorizontal: 16 },
  campoMal: { borderColor: '#ff716c' },
  conBoton: { flexDirection: 'row', alignItems: 'center', paddingRight: 0 },
  campoClave: { flex: 1, minHeight: 52, color: '#ffffff', fontFamily: 'Manrope_500Medium', fontSize: 16, padding: 0 },
  ojo: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  pista: { color: '#aaabad', fontFamily: 'Manrope_500Medium', fontSize: 14, marginTop: 8 },
  error: { color: '#ff8f8b', fontFamily: 'Manrope_600SemiBold', fontSize: 15, lineHeight: 21, marginTop: 14 },
  aviso: { color: '#eeeef0', fontFamily: 'Manrope_600SemiBold', fontSize: 15, lineHeight: 21, marginTop: 14 },
  google: { flexDirection: 'row', gap: 12, minHeight: 56, borderRadius: 14, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 16 },
  googleTexto: { color: '#0c0e10', fontFamily: 'Manrope_700Bold', fontSize: 16 },
  separador: { color: '#aaabad', fontFamily: 'Manrope_600SemiBold', fontSize: 14, textAlign: 'center', marginTop: 16 },
  principal: { minHeight: 56, borderRadius: 14, backgroundColor: '#88adff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 20, marginBottom: 6 },
  ocupado: { opacity: 0.6 },
  principalTexto: { color: '#0c0e10', fontFamily: 'Lexend_700Bold', fontSize: 17, textAlign: 'center' },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  centrado: { alignSelf: 'center' },
  enlaceTexto: { color: '#88adff', fontFamily: 'Manrope_700Bold', fontSize: 15 },
});
