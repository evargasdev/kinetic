/* eslint-env jest */
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { PaperProvider } from 'react-native-paper';
import { AuthContext } from '../../app/context/AuthContext';
import { supabase } from '../../app/supabaseClient';
import ScreenHome from '../../app/tabs/home/ScreenHome';
import { fechaLocalISO } from '../../app/utils/fechas';
import { fechaHumana } from '../../app/utils/progreso';
import { diasDeLaSemana } from '../../app/utils/resumen';
import catalogo from '../../assets/data/ejercicios.json';

const PRESS = catalogo.find((e) => e.en.toLowerCase() === 'barbell bench press');
const hace = (dias) => { const d = new Date(); return fechaLocalISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dias, 12)); };
const reg = (id, dias) => ({
  id, ejercicio_api_id: PRESS.id, nombre_ejercicio: PRESS.en, fecha: hace(dias),
  series: 3, repeticiones: 10, peso_kg: 60, volumen_total: 1800, pr_calculado_1rm: 80, creado_el: `${hace(dias)}T10:00:00Z`,
});
const EMPUJE = { id: 'ru1', nombre: 'Empuje', ejercicios: [{ ejercicio_api_id: PRESS.id, nombre_ejercicio: PRESS.en }] };

let datos;
beforeEach(() => {
  datos = { registro_progreso: { data: [], error: null }, rutinas: { data: [], error: null } };
  supabase.from = (tabla) => {
    const q = {};
    for (const m of ['select', 'eq', 'order', 'range']) q[m] = () => q;
    q.then = (ok, mal) => Promise.resolve(datos[tabla]).then(ok, mal);
    return q;
  };
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const USUARIO = { user: { id: 'u1', email: 'a@b.c', profile: { nombre: 'Ana' } } };
const asentar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const abrir = async () => {
  render(
    <NavigationContainer><PaperProvider><AuthContext.Provider value={USUARIO}><ScreenHome /></AuthContext.Provider></PaperProvider></NavigationContainer>,
  );
  await screen.findByText('Hola, Ana');
  await asentar();
};

test('sin registros explica los tres pasos y no enseña cifras en cero', async () => {
  await abrir();
  expect(screen.getByText('Registra tu primer entrenamiento')).toBeTruthy();
  expect(screen.queryByText('Últimos 7 días')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Elegir mi primer ejercicio' }));
  await asentar();
  expect(screen.getByLabelText('Buscar ejercicios...')).toBeTruthy();
});

test('si hoy ya entrenó lo reconoce y resume la semana', async () => {
  datos.registro_progreso.data = [reg('a', 0), reg('b', 2)];
  await abrir();
  expect(screen.getByText('Hoy ya entrenaste')).toBeTruthy();
  expect(screen.getByText('1 ejercicio, 1800 kg levantados')).toBeTruthy();
  expect(screen.getByText('3600 kg')).toBeTruthy();
  expect(screen.getByText('Hoy')).toBeTruthy();
});

test('el peso máximo va antes que todo lo demás y enseña la mejor marca', async () => {
  const primero = () => screen.getAllByRole('button')[1]; // el 0 es la foto de perfil
  await abrir();
  expect(primero()).toHaveTextContent(/¿Cuánto podrías levantar\?Calcula tu peso máximo/);
  screen.unmount();

  datos.registro_progreso.data = [reg('a', 0), { ...reg('b', 9), pr_calculado_1rm: '92.5' }, { ...reg('c', 3), pr_calculado_1rm: null }];
  await abrir();
  expect(primero()).toHaveTextContent(new RegExp(`Tu mejor máximo estimado: 92.5 kg en ${PRESS.es}`));
});

test('un fallo de carga no se confunde con una cuenta nueva y se puede reintentar', async () => {
  datos.registro_progreso = { data: null, error: { message: 'Network request failed' } };
  await abrir();
  expect(screen.getByText(/No se pudo cargar tu progreso/)).toBeTruthy();
  expect(screen.queryByText('Registra tu primer entrenamiento')).toBeNull();
  datos.registro_progreso = { data: [reg('a', 0)], error: null };
  fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
  await asentar();
  expect(screen.getByText('Hoy ya entrenaste')).toBeTruthy();
});

test('ofrece las rutinas, y si fallan Inicio sigue funcionando', async () => {
  datos.registro_progreso.data = [reg('a', 1)];
  datos.rutinas.data = [EMPUJE];
  await abrir();
  fireEvent.press(screen.getByRole('button', { name: 'Empezar Empuje' }));
  await asentar();
  expect(screen.getByText('0 de 1 hechos')).toBeTruthy();
  screen.unmount();

  datos.rutinas = { data: null, error: { message: 'x' } };
  await abrir();
  expect(screen.getByText('Últimos 7 días')).toBeTruthy();
  expect(screen.queryByText('O empieza una rutina')).toBeNull();
});

test('los días de la semana y las fechas se leen como las diría una persona', () => {
  const hoy = new Date(2025, 0, 8, 9); // miércoles
  const dias = diasDeLaSemana([{ fecha: '2025-01-06', volumen_total: 500, series: 1, repeticiones: 10, peso_kg: 50 }], hoy);
  expect(dias.map((d) => d.fecha)).toEqual(['2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05', '2025-01-06', '2025-01-07', '2025-01-08']);
  expect(dias.filter((d) => d.entrenado)).toMatchObject([{ fecha: '2025-01-06', kilos: 500 }]);
  const t = (clave) => clave;
  expect(['2025-01-08', '2025-01-07', '2025-01-06'].map((f) => fechaHumana(t, f, 'es', hoy))).toEqual(['today', 'yesterday', 'Lunes']);
});
