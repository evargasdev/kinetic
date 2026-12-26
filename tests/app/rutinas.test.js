/* eslint-env jest */
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { supabase } from '../../app/subapaseClient';
import ScreenHistory from '../../app/tabs/home/ScreenHistory';
import { escala, medidasDe, progresoDe } from '../../app/utils/progreso';
import { claveDeRegistro } from '../../app/utils/registros';
import { avanceDeRutina, ejerciciosDeSesion } from '../../app/utils/rutinas';
import catalogo from '../../assets/data/ejercicios.json';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

const PRESS = catalogo.find((e) => e.en.toLowerCase() === 'barbell bench press');
const REMO = catalogo.find((e) => e.categoria === 'back');
const item = (e) => ({ ejercicio_api_id: e.id, nombre_ejercicio: e.en });
const reg = (id, e, fecha, peso = 60, hora = '10') => ({
  id, ...item(e), fecha, series: 3, repeticiones: 10, peso_kg: peso, volumen_total: peso * 30, pr_calculado_1rm: Math.round(peso * 1.3333), creado_el: `${fecha}T${hora}:00:00Z`,
});
const REGISTROS = [reg('a', PRESS, '2025-01-05', 60, '10'), reg('b', REMO, '2025-01-05', 40, '09'), reg('c', PRESS, '2025-01-01', 50)];
const EMPUJE = { id: 'ru1', nombre: 'Empuje', ejercicios: [item(PRESS), item(REMO)] };

let rutinas;
let escrituras;
let fallo;

const consulta = (tabla) => {
  let escritura = null;
  const responder = () => {
    if (tabla !== 'rutinas') {
      if (!escritura) return { data: REGISTROS, error: null };
      return { data: { ...escritura.datos[0], id: `n${escrituras.length}`, creado_el: new Date().toISOString() }, error: null };
    }
    if (fallo) return { data: null, error: fallo };
    if (!escritura) return { data: rutinas, error: null };
    return { data: escritura.tipo === 'delete' ? [{ id: 'ru1' }] : { id: escritura.id ?? 'nueva', ...escritura.datos }, error: null };
  };
  const q = {};
  for (const m of ['select', 'order', 'single', 'maybeSingle']) q[m] = () => q;
  q.eq = (campo, valor) => { if (escritura && campo === 'id') escritura.id = valor; return q; };
  for (const tipo of ['insert', 'update', 'delete']) {
    q[tipo] = (datos) => { escritura = { tabla, tipo, datos }; escrituras.push(escritura); return q; };
  }
  q.then = (ok, mal) => Promise.resolve().then(responder).then(ok, mal);
  return q;
};

beforeEach(() => {
  rutinas = [EMPUJE];
  escrituras = [];
  fallo = null;
  supabase.from = consulta;
  supabase.rpc = async () => ({ data: 2, error: null });
  supabase.auth = { getUser: async () => ({ data: { user: { id: 'u1' } } }) };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const asentar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const abrir = async () => {
  render(<NavigationContainer><PaperProvider><ScreenHistory /></PaperProvider></NavigationContainer>);
  await screen.findByText('Historial de entrenamientos');
  await asentar();
};
const pulsar = async (nombre) => { fireEvent.press(screen.getAllByRole('button', { name: nombre })[0]); await asentar(); };
const enAlerta = async (texto) => { await act(async () => { await Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === texto).onPress?.(); }); await asentar(); };

describe('cálculos', () => {
  test('un día se convierte en rutina en el orden en que se hizo, sin repetir', () => {
    expect(ejerciciosDeSesion([REGISTROS[0], REGISTROS[1], { ...REGISTROS[0], id: 'z' }])).toEqual([item(REMO), item(PRESS)]);
  });

  test('los ejercicios antiguos, fuera del catálogo, también valen', () => {
    const viejo = { nombre_ejercicio: 'Atlas Stone Trainer', ejercicio_api_id: 'Atlas_Stone_Trainer', fecha: '2025-01-01' };
    const [guardado] = ejerciciosDeSesion([viejo]);
    expect(guardado).toEqual({ ejercicio_api_id: 'Atlas_Stone_Trainer', nombre_ejercicio: 'Atlas Stone Trainer' });
    expect(claveDeRegistro(guardado)).toBe(claveDeRegistro(viejo));
  });

  test('el avance salta lo ya hecho, en cualquier orden', () => {
    expect(avanceDeRutina(EMPUJE, []).siguiente).toEqual(item(PRESS));
    expect(avanceDeRutina(EMPUJE, [REGISTROS[0]])).toMatchObject({ hechos: 1, siguiente: item(REMO) });
    expect(avanceDeRutina(EMPUJE, [REGISTROS[1]]).siguiente).toEqual(item(PRESS));
    expect(avanceDeRutina(EMPUJE, REGISTROS)).toMatchObject({ hechos: 2, siguiente: null });
  });

  test('el progreso toma lo mejor de cada día, del más antiguo al más nuevo', () => {
    const dias = progresoDe([...REGISTROS, reg('d', PRESS, '2025-01-05', 70)], PRESS.id);
    expect(dias.map((d) => [d.fecha, d.peso, d.series.length])).toEqual([['2025-01-01', 50, 1], ['2025-01-05', 70, 2]]);
    expect(medidasDe(dias)).toEqual(['rm', 'peso']);
    expect(medidasDe([{ peso: 0 }])).toEqual(['reps']);
  });

  test.each([[[60, 80]], [[60]], [[0, 0]], [[12.5, 13]], [[5, 400]], [[8, 9, 10]]])('la escala cubre %j con pocas marcas', (valores) => {
    const marcas = escala(valores);
    expect(marcas[0]).toBeLessThanOrEqual(Math.min(...valores));
    expect(marcas.at(-1)).toBeGreaterThanOrEqual(Math.max(...valores));
    expect(marcas[0]).toBeGreaterThanOrEqual(0);
    expect(marcas.length).toBeGreaterThanOrEqual(3);
    expect(marcas.length).toBeLessThanOrEqual(6);
    expect(new Set(marcas).size).toBe(marcas.length);
  });
});

describe('rutinas en Progreso', () => {
  test('empezarla lleva de un ejercicio al siguiente hasta completarla', async () => {
    await abrir();
    await pulsar(/^Empezar Empuje/);
    expect(screen.getByText('0 de 2 hechos')).toBeTruthy();
    await pulsar(`Empezar: ${PRESS.es}`);
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('60');
    await pulsar(/^Guardar 3/);
    await pulsar(`Siguiente: ${REMO.es}`);
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('40');
    await pulsar(/^Guardar 3/);
    expect(screen.getByText('Rutina completa')).toBeTruthy();
    await pulsar('Ver la rutina');
    expect(screen.getByText('2 de 2 hechos')).toBeTruthy();
    expect(escrituras.map((e) => e.datos[0].ejercicio_api_id)).toEqual([PRESS.id, REMO.id]);
    await pulsar('Terminar');
    expect(screen.queryByText('2 de 2 hechos')).toBeNull();
  });

  test('se puede añadir otro ejercicio sin salir de la rutina', async () => {
    await abrir();
    await pulsar(/^Empezar Empuje/);
    await pulsar('Añadir otro ejercicio');
    expect(screen.getByText('Todos los ejercicios')).toBeTruthy();
    await pulsar('Volver a los ejercicios');
    expect(screen.getByText('0 de 2 hechos')).toBeTruthy();
  });

  test('guardar un día como rutina solo pide el nombre', async () => {
    await abrir();
    await pulsar(/^Guardar como rutina: Domingo 2025-01-05/);
    expect(screen.getByRole('button', { name: 'Guardar rutina' })).toBeDisabled();
    fireEvent.changeText(screen.getByLabelText('Nombre'), ' Día completo ');
    await pulsar('Guardar rutina');
    expect(escrituras).toEqual([{ tabla: 'rutinas', tipo: 'insert', datos: { nombre: 'Día completo', ejercicios: [item(REMO), item(PRESS)] } }]);
    expect(screen.getByRole('button', { name: /^Empezar Día completo, 2 ejercicios/ })).toBeTruthy();
  });

  test('editar cambia el orden, quita y no añade repetidos', async () => {
    await abrir();
    await pulsar('Editar: Empuje');
    await pulsar(`Bajar: ${PRESS.es}`);
    await pulsar('Añadir ejercicio');
    await pulsar(new RegExp(`^${PRESS.es}`));
    await pulsar('Guardar rutina');
    expect(escrituras[0]).toEqual({ tabla: 'rutinas', tipo: 'update', id: 'ru1', datos: { nombre: 'Empuje', ejercicios: [item(REMO), item(PRESS)] } });
    await pulsar('Editar: Empuje');
    await pulsar(`Quitar: ${REMO.es}`);
    await pulsar('Guardar rutina');
    expect(escrituras[1].datos.ejercicios).toEqual([item(PRESS)]);
  });

  test('salir con cambios pregunta; sin cambios, no', async () => {
    await abrir();
    await pulsar('Editar: Empuje');
    await pulsar('Cerrar');
    expect(Alert.alert).not.toHaveBeenCalled();
    await pulsar('Editar: Empuje');
    fireEvent.changeText(screen.getByLabelText('Nombre'), 'Otro');
    await pulsar('Cerrar');
    expect(screen.getByLabelText('Nombre').props.value).toBe('Otro');
    await enAlerta('Descartar');
    expect(screen.queryByLabelText('Nombre')).toBeNull();
    expect(escrituras).toEqual([]);
  });

  test('eliminar pide confirmación', async () => {
    await abrir();
    await pulsar('Editar: Empuje');
    await pulsar('Eliminar rutina');
    expect(escrituras).toEqual([]);
    await enAlerta('Borrar');
    expect(escrituras).toMatchObject([{ tipo: 'delete', id: 'ru1' }]);
    expect(screen.getByText(/^Guarda tu día de pecho/)).toBeTruthy();
  });

  test('si no se puede guardar, avisa y conserva lo escrito', async () => {
    await abrir();
    await pulsar('Editar: Empuje');
    fireEvent.changeText(screen.getByLabelText('Nombre'), 'Otro');
    fallo = { code: '42501' };
    await pulsar('Guardar rutina');
    expect(Alert.alert).toHaveBeenCalledWith('Error', expect.stringContaining('No se pudo guardar la rutina.'));
    expect(screen.getByLabelText('Nombre').props.value).toBe('Otro');
  });

  test('si no cargan, Progreso sigue funcionando y deja reintentar', async () => {
    fallo = { code: '42501' };
    await abrir();
    expect(screen.getByText(/^No se pudieron cargar tus rutinas/)).toBeTruthy();
    expect(screen.queryByText('Guardar como rutina')).toBeNull();
    fallo = null;
    await pulsar('Reintentar');
    expect(screen.getByRole('button', { name: /^Empezar Empuje/ })).toBeTruthy();
  });
});

test('el progreso de un ejercicio compara con el primer día y deja cambiar de medida', async () => {
  await abrir();
  await pulsar(new RegExp(`^Ver progreso: ${PRESS.es}`, 'i'));
  expect(screen.getByText(/^13 kg más que el 1 ene/)).toBeTruthy();
  fireEvent.press(screen.getByRole('radio', { name: 'Peso' }));
  expect(screen.getByText(/^10 kg más que el/)).toBeTruthy();
  expect(screen.getByText(/^5 ene.*: 60 kg$/)).toBeTruthy();
  fireEvent(screen.getByTestId('grafica-toque', { includeHiddenElements: true }), 'responderGrant', { nativeEvent: { locationX: 0 } });
  expect(screen.getByText(/^1 ene.*: 50 kg$/)).toBeTruthy();
});
