/* eslint-env jest */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import i18n from '../../app/i18n';
import { supabase } from '../../app/subapaseClient';
import RegistrarEntrenamiento from '../../app/tabs/home/registro/RegistrarEntrenamiento';
import { ultimosDias } from '../../app/utils/fechas';
import { claveDeRegistro, ejerciciosRecientes, nombreDeRegistro, valorar, zonasDeRegistro } from '../../app/utils/registros';
import catalogo from '../../assets/data/ejercicios.json';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

const PRESS = catalogo.find((e) => e.en.toLowerCase() === 'barbell bench press');
const [HOY, AYER] = ultimosDias().map((d) => d.fecha);
const anterior = { id: 'r1', ejercicio_api_id: PRESS.id, nombre_ejercicio: PRESS.en, fecha: '2025-01-05', series: 3, repeticiones: 10, peso_kg: 60, pr_calculado_1rm: 80 };
const antiguo = { id: 'r2', ejercicio_api_id: 'Atlas_Stone_Trainer', nombre_ejercicio: 'Atlas Stone Trainer', fecha: '2025-01-04', series: 2, repeticiones: 8, peso_kg: 40, pr_calculado_1rm: 50.67 };

let insertados;
let respuesta;
const cerrar = jest.fn();

const Progreso = ({ iniciales, ...props }) => {
  const [registros, setRegistros] = useState(iniciales);
  return <PaperProvider><RegistrarEntrenamiento registros={registros} onGuardado={(r) => setRegistros((p) => [r, ...p])} onCerrar={cerrar} {...props} /></PaperProvider>;
};
const abrir = (iniciales = [anterior, antiguo], props) => render(<Progreso iniciales={iniciales} {...props} />);
const pulsar = (nombre) => fireEvent.press(screen.getAllByRole('button', { name: nombre })[0]);
const guardar = () => act(async () => { pulsar(/^Guardar/); });

beforeEach(() => {
  insertados = [];
  respuesta = null;
  cerrar.mockClear();
  supabase.auth = { getUser: async () => ({ data: { user: { id: 'u1' } } }) };
  supabase.from = () => ({
    insert: ([fila]) => {
      insertados.push(fila);
      return { select: () => ({ single: async () => respuesta ?? { data: { ...fila, id: `n${insertados.length}` }, error: null } }) };
    },
  });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('registros', () => {
  test('los nuevos usan el catálogo y los antiguos conservan su nombre', () => {
    expect(nombreDeRegistro(anterior, 'es')).toBe('Press de banca con barra');
    expect(nombreDeRegistro(antiguo, 'es')).not.toBe('Atlas Stone Trainer');
    expect(nombreDeRegistro(antiguo, 'en')).toBe('Atlas Stone Trainer');
    expect(nombreDeRegistro({ nombre_ejercicio: null }, 'es')).toBe('');
    expect(zonasDeRegistro(anterior)).toEqual(['chest']);
  });

  test('un registro antiguo con el mismo nombre cuenta como el mismo ejercicio', () => {
    expect(claveDeRegistro({ nombre_ejercicio: 'Barbell Bench Press ', ejercicio_api_id: 'otro' })).toBe(PRESS.id);
  });

  test('recientes: uno por ejercicio, del más nuevo al más viejo', () => {
    const lista = ejerciciosRecientes([antiguo, { ...anterior, id: 'r0', fecha: '2024-01-01' }, anterior]);
    expect(lista.map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  const serie = (peso, reps, series = 3) => ({ peso_kg: peso, repeticiones: reps, series, pr_calculado_1rm: peso * (1 + reps / 30) });
  test.each([
    ['primera', serie(60, 10), []],
    ['record', serie(62.5, 10), [serie(60, 10)]],
    ['mejora', serie(60, 10, 4), [serie(60, 10)]],
    [null, serie(60, 10), [serie(60, 10)]],
    [null, serie(50, 10), [serie(60, 10)]],
    ['mejora', serie(0, 12), [serie(0, 10)]],
    [null, serie(0, 10), [serie(0, 10)]],
  ])('valora como %s', (esperado, datos, previos) => expect(valorar(datos, previos)).toBe(esperado));
});

describe('flujo', () => {
  test('repetir un ejercicio son dos toques, con los datos de la última vez', async () => {
    abrir();
    pulsar(/^Press de banca con barra/);
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('60');
    expect(screen.getByRole('link', { name: /AscendAPI/ })).toBeTruthy(); // crédito obligatorio
    await guardar();
    expect(insertados).toEqual([{
      usuario_id: 'u1', ejercicio_api_id: PRESS.id, nombre_ejercicio: PRESS.en, series: 3, repeticiones: 10, peso_kg: 60, pr_calculado_1rm: 80, fecha: HOY,
    }]);
    expect(screen.getByText('Guardado')).toBeTruthy();
    expect(screen.getByText('Hoy: 1 ejercicio, 1800 kg')).toBeTruthy();
  });

  test('avisa del récord antes y después de guardar, y deja añadir otro', async () => {
    abrir();
    pulsar(/^Press de banca con barra/);
    pulsar('Subir: Peso por serie (kg)');
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('62.5');
    expect(screen.getByText('Con esto superas tu récord')).toBeTruthy();
    await guardar();
    expect(screen.getByText('Nuevo récord')).toBeTruthy();

    pulsar('Añadir otro ejercicio');
    pulsar(/^Entrenador de piedra atlas|^Atlas/i);
    await guardar();
    expect(insertados[1]).toMatchObject({ ejercicio_api_id: 'Atlas_Stone_Trainer', nombre_ejercicio: 'Atlas Stone Trainer', peso_kg: 40 });
    expect(screen.getByText(/^Hoy: 2 ejercicios/)).toBeTruthy();
    pulsar('Terminar');
    expect(cerrar).toHaveBeenCalledTimes(1);
  });

  test('dos registros del mismo ejercicio cuentan como uno', () => {
    abrir([{ ...anterior, fecha: HOY }, { ...anterior, id: 'r3', fecha: HOY }]);
    expect(screen.getByText('Hoy: 1 ejercicio, 3600 kg')).toBeTruthy();
  });

  test('busca en el catálogo y guarda en otro día', async () => {
    abrir([]);
    expect(screen.queryByText('Repetir')).toBeNull();
    pulsar('Ayer');
    fireEvent.changeText(screen.getByPlaceholderText('Buscar ejercicios...'), 'press de banca con barra');
    pulsar(/^Press de banca con barra/);
    expect(screen.getByText('Se guarda en: Ayer')).toBeTruthy();

    await guardar(); // sin peso todavía
    expect(Alert.alert).toHaveBeenCalled();
    expect(insertados).toEqual([]);

    fireEvent.changeText(screen.getByLabelText('Peso por serie (kg)'), '42,5');
    await guardar();
    expect(insertados[0]).toMatchObject({ peso_kg: 42.5, fecha: AYER });
    expect(screen.getByText('Primera marca puesta')).toBeTruthy();
  });

  test('si falla, avisa y conserva lo escrito', async () => {
    respuesta = { data: null, error: { code: '42501' } };
    abrir();
    pulsar(/^Press de banca con barra/);
    fireEvent.changeText(screen.getByLabelText('Peso por serie (kg)'), '65');
    await guardar();
    expect(Alert.alert).toHaveBeenCalledWith('Error', expect.stringContaining('No se pudo guardar el ejercicio'));
    expect(screen.getByLabelText('Peso por serie (kg)').props.value).toBe('65');
  });

  test('un doble toque guarda una sola vez', async () => {
    abrir();
    pulsar(/^Press de banca con barra/);
    const boton = screen.getByRole('button', { name: /^Guardar/ });
    await act(async () => { boton.props.onClick(); boton.props.onClick(); });
    await waitFor(() => expect(screen.getByText('Guardado')).toBeTruthy());
    expect(insertados).toHaveLength(1);
  });

  test('las repeticiones no bajan de 1', () => {
    abrir();
    pulsar(/^Press de banca con barra/);
    fireEvent.changeText(screen.getByLabelText('Repeticiones'), '1');
    expect(screen.getByRole('button', { name: 'Bajar: Repeticiones' })).toBeDisabled();
  });

  test('la sugerencia abre la zona ya filtrada', () => {
    abrir([anterior], { categoriaInicial: 'legs' });
    expect(screen.getByRole('button', { name: 'Piernas', selected: true })).toBeTruthy();
  });

  test('en inglés no queda nada en español', async () => {
    await act(async () => { await i18n.changeLanguage('en'); });
    abrir();
    expect(screen.getByText('Do again')).toBeTruthy();
    pulsar(/^barbell bench press/i);
    expect(screen.getByText('Last time: 3 × 10 at 60 kg')).toBeTruthy();
    await act(async () => { pulsar(/^Save/); });
    expect(screen.getByText('Today: 1 exercise, 1800 kg')).toBeTruthy();
    await act(async () => { await i18n.changeLanguage('es'); });
  });
});
