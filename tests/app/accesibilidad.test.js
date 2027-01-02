/* eslint-env jest */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { AuthContext } from '../../app/context/AuthContext';
import i18n from '../../app/i18n';
import { recuperacion, supabase } from '../../app/supabaseClient';
import EditProfile from '../../app/tabs/account/ScreenEditProfile';
import Acceso from '../../app/tabs/account/Acceso';
import Invitado from '../../app/tabs/account/Invitado';
import ResetPassword from '../../app/tabs/account/ScreenResetPassword';
import Admin from '../../app/tabs/admin/ScreenAdmin';
import Calculator from '../../app/tabs/calculator/ScreenCalculator';
import Gym from '../../app/tabs/gym/ScreenGym';
import Profile from '../../app/tabs/home/perfilhome';
import History from '../../app/tabs/home/ScreenHistory';
import Home from '../../app/tabs/home/ScreenHome';
import Onboarding from '../../app/tabs/home/ScreenOnboarding';
import Library from '../../app/tabs/library/ScreenLibrary';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: async () => ({ granted: true }),
}));
jest.mock('expo-location', () => ({ requestForegroundPermissionsAsync: async () => ({ status: 'denied' }) }));
jest.mock('expo-linking', () => ({ getInitialURL: async () => null, parse: () => ({}) }));

const FILA = { id: 'r1', nombre_ejercicio: 'Ejercicio Uno', fecha: '2026-01-05', series: 3, repeticiones: 10, peso_kg: 60, volumen_total: 1800, pr_calculado_1rm: 80 };
const RUTINA = { id: 'ru1', nombre: 'Push A', ejercicios: [{ ejercicio_api_id: null, nombre_ejercicio: 'Ejercicio Uno' }] };
const USUARIO = { id: 'u1', email: 'a@b.c', profile: { nombre: 'Ana', nivel_experiencia: 'Intermedio', objetivo: 'Resistencia' } };
const EJERCICIO = { id: 'Press', exerciseId: 'Press', name: 'press', primaryMuscles: ['chest'] };

beforeEach(async () => {
  jest.useFakeTimers();
  const consulta = { select: () => consulta, eq: () => consulta, order: () => consulta, range: async () => ({ data: [FILA], error: null }) };
  supabase.from = (tabla) => (tabla === 'rutinas' ? { select: () => ({ order: async () => ({ data: [RUTINA], error: null }) }) } : consulta);
  supabase.auth = { getUser: async () => ({ data: { user: { id: 'u1' } } }) };
  recuperacion.auth = { setSession: async () => ({ data: { user: { id: 'u1', email: 'a@b.c' } }, error: null }) };
  supabase.functions = { invoke: async () => ({ data: { users: [{ id: '1', userId: 'u2', nombre: 'Beto', email: 'b@b.c', role: 'user', active: true }] }, error: null }) };
  global.fetch = async (url) => ({ ok: true, status: 200, json: async () => (url.includes('translate') ? [[['press']]] : url.includes('exercisedb') ? { data: [EJERCICIO] } : [EJERCICIO]) });
  await AsyncStorage.setItem('gym_favorites', JSON.stringify([{ place_id: 'g1', name: 'Gimnasio Uno', address: 'Calle 1' }]));
});
afterEach(() => jest.useRealTimers());

const Entrar = () => <Acceso modoInicial="entrar" />;
const Guardar = () => <Acceso guardando />;
const SinCuenta = () => <Invitado motivo="perfil" />;

const asentar = () => act(async () => { await jest.advanceTimersByTimeAsync(1500); });

const abrir = async (Pantalla) => {
  render(
    <PaperProvider>
      <AuthContext.Provider value={{ user: USUARIO, logout: jest.fn(), enlaceClave: {}, setEnlaceClave: jest.fn() }}>
        <NavigationContainer><Pantalla navigation={{ navigate: jest.fn(), goBack: jest.fn() }} onFinish={jest.fn()} /></NavigationContainer>
      </AuthContext.Provider>
    </PaperProvider>
  );
  await asentar();
};

const texto = (nodo) => (typeof nodo === 'string' ? nodo : nodo.children.map(texto).join(' '));
const nativos = (raiz, filtro) => raiz.findAll((n) => typeof n.type === 'string' && filtro(n));

// Lo que un lector de pantalla no podría anunciar o alcanzar
const problemas = () => {
  const raiz = screen.UNSAFE_root;
  const lista = [];
  const pulsables = nativos(raiz, (n) => n.props.accessible === true && n.props.onClick);
  for (const n of pulsables) {
    const nombre = n.props.accessibilityLabel ?? texto(n);
    if (!/\p{L}/u.test(nombre)) lista.push(`pulsable sin nombre: ${JSON.stringify(nombre)}`);
    if (!n.props.accessibilityRole && !n.props.role) lista.push(`pulsable sin rol: ${nombre}`);
  }
  for (const n of nativos(raiz, (x) => x.type === 'TextInput')) {
    if (!n.props.accessibilityLabel) lista.push(`campo sin etiqueta: ${n.props.placeholder}`);
  }
  for (const n of nativos(raiz, (x) => x.props.accessible === true)) {
    if (nativos(n, (x) => x !== n && (x.type === 'TextInput' || (x.props.accessible === true && x.props.onClick))).length) {
      lista.push(`contenedor que oculta controles: ${texto(n).slice(0, 40)}`);
    }
  }
  return { controles: pulsables.length, lista };
};

const revisar = () => {
  const { controles, lista } = problemas();
  expect(lista).toEqual([]);
  expect(controles).toBeGreaterThan(0);
};

test.each([
  ['Crear cuenta', Acceso], ['Iniciar sesión', Entrar], ['Cuenta al guardar', Guardar], ['Invitado', SinCuenta], ['Contraseña', ResetPassword], ['Editar perfil', EditProfile],
  ['Calculadora', Calculator], ['Inicio', Home], ['Bienvenida', Onboarding], ['Biblioteca', Library],
])('%s se puede usar con lector de pantalla', async (_nombre, Pantalla) => {
  await abrir(Pantalla);
  revisar();
});

test('Perfil, con la ventana de contraseña abierta', async () => {
  await abrir(Profile);
  expect(screen.getByLabelText('Cambiar foto de perfil')).toBeTruthy();
  revisar();
  fireEvent.press(screen.getByText('Seguridad'));
  revisar();
});

test('Gimnasios, con favoritos', async () => {
  await abrir(Gym);
  fireEvent.press(screen.getByLabelText('Ver favoritos'));
  await asentar();
  expect(screen.getByLabelText('Quitar de favoritos: Gimnasio Uno')).toBeTruthy();
  revisar();
});

test('Progreso, al registrar un entrenamiento', async () => {
  await abrir(History);
  revisar();
  fireEvent.press(screen.getByRole('button', { name: 'Registrar Entrenamiento' }));
  await asentar();
  revisar();
  fireEvent.press(screen.getByRole('button', { name: /^Ejercicio Uno/ }));
  expect(screen.getByLabelText('Series')).toBeTruthy();
  revisar();
});

test.each([
  ['la rutina en marcha', 'Empezar Push A, 1 ejercicio'], ['editar una rutina', 'Editar: Push A'],
  ['guardar un día como rutina', /^Guardar como rutina/], ['el progreso de un ejercicio', /^Ver progreso/],
])('Progreso, al abrir %s', async (_caso, nombre) => {
  await abrir(History);
  fireEvent.press(screen.getByRole('button', { name: nombre }));
  await asentar();
  revisar();
});

test('Panel, con la ficha y cada confirmación abiertas', async () => {
  await abrir(Admin);
  revisar();
  fireEvent.press(screen.getByLabelText('Beto, b@b.c'));
  expect(screen.getByRole('radio', { name: 'Atleta', checked: true })).toBeTruthy();
  revisar();
  for (const [rol, nombre] of [['radio', 'Admin'], ['button', 'Suspender cuenta'], ['button', 'Eliminar cuenta']]) {
    fireEvent.press(screen.getByRole(rol, { name: nombre }));
    revisar();
    fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
  }
});

describe('en inglés', () => {
  beforeEach(() => act(async () => { await i18n.changeLanguage('en'); }));
  afterEach(() => act(async () => { await i18n.changeLanguage('es'); }));

  const ESPANOL = /[áéíóúñ¿¡]|\b(de|la|el|los|tu|para|con|una?)\b/i;
  const textos = () => nativos(screen.UNSAFE_root, (n) => n.type === 'Text' || n.props.accessibilityLabel || n.props.placeholder)
    .flatMap((n) => [n.type === 'Text' ? texto(n) : '', n.props.accessibilityLabel ?? '', n.props.placeholder ?? ''])
    .filter((x) => x !== 'Español'); // el botón para cambiar de idioma lo nombra en el suyo

  test.each([
    ['Crear cuenta', Acceso], ['Iniciar sesión', Entrar], ['Cuenta al guardar', Guardar], ['Invitado', SinCuenta], ['Contraseña', ResetPassword], ['Editar perfil', EditProfile], ['Calculadora', Calculator],
    ['Inicio', Home], ['Bienvenida', Onboarding], ['Biblioteca', Library], ['Perfil', Profile], ['Gimnasios', Gym], ['Progreso', History], ['Panel', Admin],
  ])('%s no muestra textos en español', async (_nombre, Pantalla) => {
    await abrir(Pantalla);
    expect(textos().filter((x) => ESPANOL.test(x))).toEqual([]);
  });

  test('la ficha y las confirmaciones del panel también se traducen', async () => {
    await abrir(Admin);
    fireEvent.press(screen.getByLabelText('Beto, b@b.c'));
    const sinEspanol = () => expect(textos().filter((x) => ESPANOL.test(x))).toEqual([]);
    sinEspanol();
    for (const [rol, nombre] of [['radio', 'Admin'], ['radio', 'Tester'], ['button', 'Suspend account'], ['button', 'Send a password reset link'], ['button', 'Delete account']]) {
      fireEvent.press(screen.getByRole(rol, { name: nombre }));
      sinEspanol();
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    }
  });
});
