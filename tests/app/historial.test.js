/* eslint-env jest */
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import ScreenHistory from '../../app/tabs/home/ScreenHistory';
import { supabase } from '../../app/subapaseClient';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

const REGISTRO = {
  id: 'r1', usuario_id: 'u1', nombre_ejercicio: 'Ejercicio Uno', fecha: '2026-01-05',
  series: 3, repeticiones: 10, peso_kg: 60, volumen_total: 1800, pr_calculado_1rm: 80,
};
const OTRO = { ...REGISTRO, id: 'r2', nombre_ejercicio: 'Ejercicio Dos' };

let respuestas;
let llamadas;

// Imita el encadenado de supabase-js: from().update().eq().select()...
const consulta = (tabla) => {
  let operacion = 'select';
  const q = {};
  for (const metodo of ['select', 'eq', 'order', 'maybeSingle']) {
    q[metodo] = (...args) => { llamadas.push([metodo, ...args]); return q; };
  }
  for (const metodo of ['update', 'delete']) {
    q[metodo] = (...args) => { operacion = metodo; llamadas.push([metodo, ...args]); return q; };
  }
  q.then = (ok, mal) => Promise.resolve(tabla === 'rutinas' ? { data: [], error: null } : respuestas[operacion]).then(ok, mal);
  return q;
};

const abrir = async () => {
  render(<NavigationContainer><ScreenHistory /></NavigationContainer>);
  await screen.findByText('EJERCICIO UNO');
};

const pulsarEnAlerta = (texto) => act(async () => {
  const botones = Alert.alert.mock.calls.at(-1)[2];
  await botones.find((b) => b.text === texto).onPress?.();
});

beforeEach(() => {
  llamadas = [];
  respuestas = {
    select: { data: [REGISTRO, OTRO], error: null },
    update: { data: { ...REGISTRO, series: 4, volumen_total: 2400 }, error: null },
    delete: { data: [{ id: 'r1' }], error: null },
  };
  supabase.auth = { getUser: async () => ({ data: { user: { id: 'u1' } } }) };
  supabase.from = consulta;
  supabase.rpc = async () => ({ data: 0, error: null });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

test('editar guarda los datos y actualiza la lista y el volumen', async () => {
  await abrir();
  fireEvent.press(screen.getByLabelText('Editar: EJERCICIO UNO'));
  expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('60');
  fireEvent.changeText(screen.getByLabelText('Series'), '4');
  fireEvent.press(screen.getByText('Guardar cambios'));

  await waitFor(() => expect(screen.queryByText('Guardar cambios')).toBeNull());
  expect(llamadas).toContainEqual(['update', { series: 4, repeticiones: 10, peso_kg: 60, pr_calculado_1rm: 80 }]);
  expect(llamadas).toContainEqual(['eq', 'id', 'r1']);
  expect(screen.getByText(/4x10/)).toBeTruthy();
  expect(screen.getAllByText('4200 kg').length).toBeGreaterThan(0);
});

test('editar con datos inválidos no llama a la base', async () => {
  await abrir();
  fireEvent.press(screen.getByLabelText('Editar: EJERCICIO UNO'));
  fireEvent.changeText(screen.getByLabelText('Repeticiones'), '0');
  fireEvent.press(screen.getByText('Guardar cambios'));
  expect(Alert.alert).toHaveBeenCalled();
  expect(llamadas.some(([m]) => m === 'update')).toBe(false);
});

test('borrar pide confirmación y quita solo ese registro', async () => {
  await abrir();
  fireEvent.press(screen.getByLabelText('Borrar: EJERCICIO UNO'));
  expect(llamadas.some(([m]) => m === 'delete')).toBe(false);
  expect(Alert.alert.mock.calls[0][1]).toBe('¿Borrar EJERCICIO UNO del 2026-01-05? No se puede deshacer.');

  await pulsarEnAlerta('Borrar');
  expect(llamadas).toContainEqual(['eq', 'id', 'r1']);
  expect(screen.queryByText('EJERCICIO UNO')).toBeNull();
  expect(screen.getByText('EJERCICIO DOS')).toBeTruthy();
});

test('si la base no borra nada, avisa y conserva el registro', async () => {
  respuestas.delete = { data: [], error: null };
  await abrir();
  fireEvent.press(screen.getByLabelText('Borrar: EJERCICIO UNO'));
  await pulsarEnAlerta('Borrar');
  expect(Alert.alert).toHaveBeenLastCalledWith('Error', expect.stringContaining('El registro ya no existe.'));
  expect(screen.getByText('EJERCICIO UNO')).toBeTruthy();
});
