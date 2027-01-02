/* eslint-env jest */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import * as WebBrowser from 'expo-web-browser';
import { Alert, AppState } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { AuthContext, AuthProvider } from '../../app/context/AuthContext';
import i18n from '../../app/i18n';
import { MyNavigation } from '../../app/MyNav';
import { recuperacion, supabase } from '../../app/supabaseClient';
import RegistrarEntrenamiento from '../../app/tabs/home/registro/RegistrarEntrenamiento';
import catalogo from '../../assets/data/ejercicios.json';

jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })) }));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signOut: jest.fn(), signIn: jest.fn() },
}));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));

const DIA = 24 * 60 * 60 * 1000;
const asentar = (ms = 1500) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const pulsar = async (nombre) => { fireEvent.press(screen.getAllByRole('button', { name: nombre })[0]); await asentar(); };
const escribir = (campo, valor) => fireEvent.changeText(screen.getByLabelText(campo), valor);

let sesion;
let insertados;
let llamadas;
beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  sesion = null;
  insertados = [];
  llamadas = [];
  supabase.auth = {
    getUser: async () => (sesion ? { data: { user: sesion }, error: null } : { data: { user: null }, error: new AuthSessionMissingError() }),
    signUp: async (datos) => { llamadas.push(['signUp', datos]); return { data: { user: { identities: [{}] }, session: null }, error: null }; },
    signInWithPassword: async (datos) => { llamadas.push(['entrar', datos]); sesion = { id: 'u1' }; return { error: null }; },
    signOut: async (opciones) => { llamadas.push(['salir', opciones]); return { error: null }; },
  };
  supabase.from = () => {
    const q = { insert: ([fila]) => { insertados.push(fila); q.fila = fila; return q; } };
    for (const m of ['select', 'eq', 'order', 'range', 'update']) q[m] = () => q;
    q.single = async () => ({ data: { ...q.fila, id: 'n1' }, error: null });
    q.maybeSingle = async () => ({ data: { nombre: 'Ana', activo: true }, error: null });
    q.then = (ok, mal) => Promise.resolve({ data: [], error: null }).then(ok, mal);
    return q;
  };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

describe('sin cuenta', () => {
  const abrirApp = async () => {
    await AsyncStorage.setItem('@viewedOnboarding', 'true');
    render(<PaperProvider><AuthContext.Provider value={{ user: null, loading: false }}><NavigationContainer><MyNavigation /></NavigationContainer></AuthContext.Provider></PaperProvider>);
    await asentar();
  };

  test('se entra directo a Inicio, sin pedir correo', async () => {
    await abrirApp();
    expect(screen.getByText('Bienvenido a Kinetic')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Elegir mi primer ejercicio' })).toBeTruthy();
    expect(screen.queryByLabelText('Contraseña')).toBeNull();
  });

  test('Gimnasios explica para qué es la cuenta y no pide la ubicación', async () => {
    await abrirApp();
    fireEvent.press(screen.getByText('Gimnasios'));
    await asentar();
    expect(screen.getByText('Encuentra un gimnasio cerca')).toBeTruthy();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    await pulsar('Ya tengo cuenta');
    expect(screen.getByRole('header', { name: 'Inicia sesión' })).toBeTruthy();
  });
});

describe('guardar un ejercicio sin cuenta', () => {
  const PRESS = catalogo.find((e) => e.en.toLowerCase() === 'barbell bench press');
  const previo = { id: 'r1', ejercicio_api_id: PRESS.id, nombre_ejercicio: PRESS.en, fecha: '2025-01-05', series: 3, repeticiones: 10, peso_kg: 60, pr_calculado_1rm: 80 };
  const app = (user) => (
    <PaperProvider><AuthContext.Provider value={{ user }}><RegistrarEntrenamiento registros={[previo]} onGuardado={jest.fn()} onCerrar={jest.fn()} /></AuthContext.Provider></PaperProvider>
  );
  // Lo que pasa cuando AuthContext recibe la sesión desde un enlace
  const llegaSesion = async () => { sesion = { id: 'u1' }; screen.rerender(app({ id: 'u1' })); await asentar(); };
  const volverALaApp = async () => {
    const avisar = AppState.addEventListener.mock.calls.filter(([tipo]) => tipo === 'change').at(-1)[1];
    await act(async () => { avisar('active'); });
    await asentar(2000);
  };
  beforeEach(() => jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove() {} })));

  const elegirYGuardar = async () => {
    render(app(null));
    await pulsar(/^Press de banca con barra/);
    await pulsar(/^Guardar/);
  };
  const rellenar = () => { escribir('Correo electrónico', ' Ana@Correo.com '); escribir('Contraseña', 'secreta1'); };

  test('pide la cuenta y, al abrir el enlace del correo, guarda la misma serie sin pulsar nada', async () => {
    await elegirYGuardar();
    expect(screen.getByText('Un paso para guardarlo')).toBeTruthy();
    expect(insertados).toEqual([]);
    rellenar();
    await pulsar('Crear cuenta');
    expect(llamadas[0]).toEqual(['signUp', { email: 'ana@correo.com', password: 'secreta1', options: { data: { nombre: 'ana' }, emailRedirectTo: 'kinetic://cuenta' } }]);
    expect(screen.getByText(/Enviamos un enlace a ana@correo.com/)).toBeTruthy();
    await llegaSesion();
    expect(insertados).toHaveLength(1);
    expect(insertados[0]).toMatchObject({ usuario_id: 'u1', ejercicio_api_id: PRESS.id, peso_kg: 60, repeticiones: 10, series: 3 });
    expect(screen.queryByText('Confirma tu correo')).toBeNull();
    expect(screen.getByText('Guardado')).toBeTruthy();
  });

  test('si se confirma en otro sitio, al volver a la app entra solo y guarda una vez', async () => {
    let confirmado = false;
    const entrar = supabase.auth.signInWithPassword;
    supabase.auth.signInWithPassword = async (datos) => (confirmado ? entrar(datos) : { error: new AuthApiError('x', 400, 'email_not_confirmed') });
    await elegirYGuardar();
    rellenar();
    await pulsar('Crear cuenta');
    await volverALaApp();
    expect(screen.getByText('Confirma tu correo')).toBeTruthy();
    expect(insertados).toEqual([]);
    confirmado = true;
    await volverALaApp();
    await llegaSesion();
    expect(insertados).toHaveLength(1);
  });

  test('si se confirma en otro sitio sin salir de la app, también entra solo', async () => {
    let confirmado = false;
    const entrar = supabase.auth.signInWithPassword;
    supabase.auth.signInWithPassword = async (datos) => (confirmado ? entrar(datos) : { error: new AuthApiError('x', 400, 'email_not_confirmed') });
    await elegirYGuardar();
    rellenar();
    await pulsar('Crear cuenta');
    await asentar(40000);
    expect(screen.getByText('Confirma tu correo')).toBeTruthy();
    confirmado = true;
    await asentar(16000);
    expect(insertados).toHaveLength(1);
  });

  test('si el correo ya tenía cuenta con otra contraseña, lo dice, deja de probar y ofrece cambiarla', async () => {
    supabase.auth.signInWithPassword = jest.fn(async () => ({ error: new AuthApiError('x', 400, 'invalid_credentials') }));
    recuperacion.auth = { resetPasswordForEmail: jest.fn(async () => ({ error: null })) };
    await elegirYGuardar();
    rellenar();
    await pulsar('Crear cuenta');
    await asentar(60000);
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/ya tenía una cuenta con otra contraseña/)).toBeTruthy();
    await pulsar('Enviarme un enlace para cambiarla');
    expect(recuperacion.auth.resetPasswordForEmail).toHaveBeenCalledWith('ana@correo.com', { redirectTo: 'kinetic://reset-password' });
    expect(screen.getByText(/recibirá un enlace para cambiar la contraseña/)).toBeTruthy();
  });

  describe('con Google', () => {
    const fetchOriginal = global.fetch;
    const activar = (google) => { global.fetch = async () => ({ ok: true, json: async () => ({ external: { google } }) }); };
    beforeEach(() => {
      activar(true);
      WebBrowser.openAuthSessionAsync.mockReset();
      supabase.auth.signInWithIdToken = async (datos) => { llamadas.push(['token', datos]); return { error: null }; };
      supabase.auth.signInWithOAuth = async (datos) => { llamadas.push(['google', datos]); return { data: { url: 'https://google' }, error: null }; };
    });
    afterEach(() => { global.fetch = fetchOriginal; });

    test('se elige la cuenta en el teléfono, sin navegador, y se guarda la serie', async () => {
      GoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'ttt' } });
      await elegirYGuardar();
      await pulsar('Continuar con Google');
      expect(llamadas).toEqual([['token', { provider: 'google', token: 'ttt' }]]);
      expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
      await llegaSesion();
      expect(insertados).toHaveLength(1);
    });

    test('cerrar Google sin elegir cuenta deja todo como estaba', async () => {
      GoogleSignin.signIn.mockResolvedValue({ type: 'cancelled', data: null });
      await elegirYGuardar();
      await pulsar('Continuar con Google');
      expect(llamadas).toEqual([]);
      expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled();
      expect(insertados).toEqual([]);
    });

    test('sin servicios de Google se entra por el navegador', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      GoogleSignin.hasPlayServices.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'PLAY_SERVICES_NOT_AVAILABLE' }));
      WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: 'success' });
      await elegirYGuardar();
      await pulsar('Continuar con Google');
      expect(llamadas[0]).toMatchObject(['google', { provider: 'google', options: { redirectTo: 'kinetic://cuenta', skipBrowserRedirect: true } }]);
      expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith('https://google', 'kinetic://cuenta');
    });

    test('sin internet lo dice y no abre el navegador', async () => {
      GoogleSignin.signIn.mockRejectedValue(Object.assign(new Error('NETWORK_ERROR'), { code: '7' }));
      await elegirYGuardar();
      await pulsar('Continuar con Google');
      expect(screen.getByText(i18n.t('err_network'))).toBeTruthy();
      expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
    });

    test('el botón no sale si Google no está activado en Supabase, o sin red', async () => {
      activar(false);
      await elegirYGuardar();
      expect(screen.queryByText('Continuar con Google')).toBeNull();
      screen.unmount();
      global.fetch = async () => { throw new Error('sin red'); };
      await elegirYGuardar();
      expect(screen.queryByText('Continuar con Google')).toBeNull();
    });
  });

  test('si el correo ya existe, ofrece entrar sin volver a escribirlo', async () => {
    supabase.auth.signUp = async () => ({ data: { user: { identities: [] }, session: null }, error: null });
    await elegirYGuardar();
    rellenar();
    await pulsar('Crear cuenta');
    await pulsar('Iniciar sesión con ese correo');
    expect(screen.getByLabelText('Correo electrónico').props.value).toBe(' Ana@Correo.com ');
    await pulsar('Iniciar sesión');
    expect(insertados).toHaveLength(1);
  });

  test('cerrar la ventana no pierde lo escrito ni guarda nada', async () => {
    await elegirYGuardar();
    fireEvent.press(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1));
    await asentar();
    expect(screen.queryByText('Un paso para guardarlo')).toBeNull();
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('60');
    expect(insertados).toEqual([]);
  });

  test('sin conexión avisa del fallo y no pide crear otra cuenta', async () => {
    supabase.auth.getUser = async () => ({ data: { user: null }, error: new AuthRetryableFetchError('Network request failed', 0) });
    await elegirYGuardar();
    expect(screen.queryByText('Un paso para guardarlo')).toBeNull();
    expect(Alert.alert).toHaveBeenCalled();
  });

  test('los errores salen en la ventana, y un correo sin confirmar lleva a confirmarlo', async () => {
    await elegirYGuardar();
    escribir('Correo electrónico', 'ana');
    await pulsar('Crear cuenta');
    expect(screen.getByText('Escribe un correo electrónico válido.')).toBeTruthy();
    rellenar();
    escribir('Contraseña', '123');
    await pulsar('Crear cuenta');
    expect(screen.getByText('La contraseña debe tener al menos 6 caracteres.')).toBeTruthy();
    expect(llamadas).toEqual([]);
    rellenar();
    supabase.auth.signInWithPassword = async () => ({ error: new AuthApiError('x', 400, 'email_not_confirmed') });
    await pulsar('Ya tengo cuenta');
    await pulsar('Iniciar sesión');
    expect(screen.getByText('Confirma tu correo')).toBeTruthy();
    await pulsar('Lo abrí en otro dispositivo');
    expect(screen.getByText('Confirma tu correo')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe('enlaces de Supabase', () => {
  const TOKENS = 'access_token=aaa.b-b_b.ccc&expires_in=3600&refresh_token=rrr&token_type=bearer';
  let abierta;
  let cuenta;
  const abrirEnlace = async (url, usuario = null) => {
    supabase.auth.onAuthStateChange = (avisar) => {
      avisar('INITIAL_SESSION', usuario && { user: usuario });
      return { data: { subscription: { unsubscribe() {} } } };
    };
    abierta = usuario && { user: usuario };
    supabase.auth.getSession = async () => ({ data: { session: abierta } });
    supabase.auth.setSession = jest.fn(async () => ({ error: null }));
    supabase.auth.exchangeCodeForSession = jest.fn(async (code) => {
      if (code !== 'mio') return { error: new AuthApiError('x', 400, 'bad_code_verifier') };
      abierta = { user: { id: 'u1' } };
      return { error: null };
    });
    cuenta = { id: 'u9', email: 'dueno@correo.com' };
    recuperacion.auth = {
      setSession: jest.fn(async () => ({ data: { user: cuenta }, error: null })),
      updateUser: jest.fn(async () => ({ error: null })),
      signOut: jest.fn(async () => ({ error: null })),
    };
    await AsyncStorage.setItem('@viewedOnboarding', 'true');
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(url);
    render(<PaperProvider><AuthProvider><NavigationContainer><MyNavigation /></NavigationContainer></AuthProvider></PaperProvider>);
    await asentar(6000);
  };
  const cambiarClave = async () => {
    escribir('Nueva contraseña', 'secreta2');
    escribir('Confirmar contraseña', 'secreta2');
    await pulsar(/actualizar contraseña/i);
  };

  test('el código pedido en este teléfono abre la sesión', async () => {
    await abrirEnlace('kinetic://cuenta?code=mio');
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('mio');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test.each([['tokens', `kinetic://cuenta#${TOKENS}&type=signup`], ['un código', 'kinetic://cuenta?code=ajeno']])(
    'un enlace ajeno con %s no abre ninguna sesión, y dice cómo entrar', async (_caso, url) => {
      await abrirEnlace(url);
      expect(supabase.auth.setSession).not.toHaveBeenCalled();
      expect(recuperacion.auth.setSession).not.toHaveBeenCalled();
      expect(Alert.alert).toHaveBeenCalledWith('No pudimos iniciar tu sesión', expect.stringContaining('inicia sesión'));
    });

  test('con la sesión ya abierta, un enlace ajeno no cambia nada ni molesta', async () => {
    await abrirEnlace(`kinetic://cuenta#${TOKENS}`, { id: 'u1', email: 'ana@correo.com' });
    expect(supabase.auth.setSession).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('cambiar la contraseña usa una sesión aparte, dice de qué cuenta es y no cierra la mía', async () => {
    await abrirEnlace(`kinetic://reset-password#${TOKENS}&type=recovery`, { id: 'u1', email: 'ana@correo.com' });
    expect(recuperacion.auth.setSession).toHaveBeenCalledWith({ access_token: 'aaa.b-b_b.ccc', refresh_token: 'rrr' });
    expect(supabase.auth.setSession).not.toHaveBeenCalled();
    expect(screen.getByText('Escribe la nueva contraseña de dueno@correo.com.')).toBeTruthy();
    await cambiarClave();
    expect(recuperacion.auth.updateUser).toHaveBeenCalledWith({ password: 'secreta2' });
    expect(recuperacion.auth.signOut).toHaveBeenCalled();
    expect(llamadas).toEqual([]);
    expect(screen.queryByLabelText('Nueva contraseña')).toBeNull();
  });

  test('si el enlace no vale, lo dice en la pantalla y se puede salir', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const abrir = abrirEnlace(`kinetic://reset-password#${TOKENS}&type=recovery`);
    recuperacion.auth.setSession = async () => ({ data: {}, error: new AuthApiError('x', 400, 'bad_jwt') });
    await abrir;
    expect(screen.getByText(/^No se pudo abrir el enlace de recuperación\./)).toBeTruthy();
    await pulsar('Cancelar');
    expect(screen.queryByLabelText('Nueva contraseña')).toBeNull();
  });

  test('si es mi propia cuenta, también se cierra aquí', async () => {
    await abrirEnlace(`kinetic://reset-password#${TOKENS}&type=recovery`, { id: 'u9', email: 'dueno@correo.com' });
    await cambiarClave();
    expect(llamadas).toEqual([['salir', undefined]]);
  });

  test.each([['cuenta', 'Ese enlace ya no sirve'], ['reset-password', 'No se pudo abrir el enlace de recuperación.']])(
    'uno de %s ya usado lo explica', async (ruta, titulo) => {
      await abrirEnlace(`kinetic://${ruta}#error=access_denied&error_code=otp_expired&error_description=x`);
      expect(Alert.alert).toHaveBeenCalledWith(titulo, expect.any(String));
      expect(screen.queryByLabelText('Nueva contraseña')).toBeNull();
    });
});

describe('la sesión se recuerda', () => {
  let estado;
  const abrir = async (evento = 'INITIAL_SESSION') => {
    supabase.auth.onAuthStateChange = (avisar) => {
      avisar(evento, { user: { id: 'u1', email: 'a@b.c' } });
      return { data: { subscription: { unsubscribe() {} } } };
    };
    render(<AuthProvider><AuthContext.Consumer>{(valor) => { estado = valor; return null; }}</AuthContext.Consumer></AuthProvider>);
    await asentar(50);
  };
  const ultima = async () => Number(await AsyncStorage.getItem('@ultimaActividad'));

  test.each([['nunca se había contado', null], ['hace 29 días', 29]])('%s: sigue abierta y se renueva', async (_caso, dias) => {
    if (dias) await AsyncStorage.setItem('@ultimaActividad', String(Date.now() - dias * DIA));
    await abrir();
    expect(estado.user?.id).toBe('u1');
    expect(llamadas).toEqual([]);
    expect(Date.now() - await ultima()).toBeLessThan(DIA);
  });

  test('tras más de 30 días sin entrar se cierra solo en este teléfono, y lo explica', async () => {
    await AsyncStorage.setItem('@ultimaActividad', String(Date.now() - 31 * DIA));
    await abrir();
    expect(estado).toMatchObject({ user: null, loading: false });
    expect(llamadas).toEqual([['salir', { scope: 'local' }]]);
    expect(Alert.alert).toHaveBeenCalledWith('Cerramos tu sesión', expect.stringContaining('30 días'));
  });

  test('si no hay red para cerrarla, lo vuelve a intentar la próxima vez', async () => {
    supabase.auth.signOut = async () => ({ error: new Error('sin red') });
    await AsyncStorage.setItem('@ultimaActividad', String(Date.now() - 31 * DIA));
    await abrir();
    expect(estado.user).toBeNull();
    expect(Date.now() - await ultima()).toBeGreaterThan(30 * DIA);
  });

  test('volver a iniciar sesión después de mucho tiempo no la cierra', async () => {
    await AsyncStorage.setItem('@ultimaActividad', String(Date.now() - 90 * DIA));
    await abrir('SIGNED_IN');
    expect(estado.user?.id).toBe('u1');
    expect(llamadas).toEqual([]);
  });
});
