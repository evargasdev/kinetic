/* eslint-env jest */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Image } from 'expo-image';
import React from 'react';
import { FlatList } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import i18n from '../../app/i18n';
import Detail from '../../app/tabs/library/DetailLibrary';
import Library from '../../app/tabs/library/ScreenLibrary';
import { CATEGORIAS, EQUIPOS, MUSCULOS, filtrarEjercicios, obtenerEjercicio } from '../../app/utils/ejercicios';
import catalogo from '../../assets/data/ejercicios.json';

const mockNavegar = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavegar }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

beforeEach(async () => { global.fetch = jest.fn(); await i18n.changeLanguage('es'); });

const abrir = (pantalla = <Library />) => render(<PaperProvider>{pantalla}</PaperProvider>);
const visibles = () => screen.UNSAFE_getByType(FlatList).props.data;
const pulsar = (nombre) => fireEvent.press(screen.getByRole('button', { name: nombre }));

describe('catálogo', () => {
  test('cada ejercicio está completo y no se repite', () => {
    expect(catalogo.length).toBe(1324);
    for (const campo of ['id', 'es', 'en']) expect(new Set(catalogo.map((e) => e[campo])).size).toBe(catalogo.length);
    const malos = catalogo.filter((e) => {
      const { pasos } = obtenerEjercicio(e.id);
      return !e.es || !e.en || !CATEGORIAS[e.categoria] || !EQUIPOS[e.equipo] || !MUSCULOS[e.musculo]
        || !pasos.es.length || pasos.es.length !== pasos.en.length;
    });
    expect(malos).toEqual([]);
  });

  test('todas las combinaciones que se ofrecen tienen resultados correctos', () => {
    let combinaciones = 0;
    for (const categoria of [null, ...Object.keys(CATEGORIAS)]) {
      const { musculos } = filtrarEjercicios({ categoria });
      for (const musculo of [null, ...musculos]) {
        const { equipos, ejercicios } = filtrarEjercicios({ categoria, musculo });
        let suma = 0;
        for (const equipo of equipos) {
          const r = filtrarEjercicios({ categoria, musculo, equipo }).ejercicios;
          expect(r.length).toBeGreaterThan(0);
          expect(r.every((e) => (!categoria || e.categoria === categoria) && (!musculo || e.musculo === musculo) && e.equipo === equipo)).toBe(true);
          suma += r.length;
          combinaciones++;
        }
        expect(suma).toBe(ejercicios.length); // ningún ejercicio queda fuera
      }
    }
    expect(combinaciones).toBeGreaterThan(150);
  });
});

describe('búsqueda', () => {
  const nombres = (texto) => filtrarEjercicios({ texto }).ejercicios;

  test.each([
    ['sentadilla', /squat|knee bends/], ['peso muerto rumano', /romanian deadlift/], ['press banca', /bench press/],
    ['remo con mancuerna', /row/], ['curl de bíceps con mancuernas', /curl/], ['dominadas', /pull|chin/],
    ['flexiones', /push/], ['lagartijas', /push/], ['zancadas', /lunge/], ['plancha', /plank|planche|push/],
    ['hip thrust', /hip thrust/], ['jalón al pecho', /pulldown/], ['bench press', /bench.* press/], ['SENTADILLA  goblet', /goblet/],
  ])('"%s" encuentra solo lo que corresponde', (texto, patron) => {
    const hallados = nombres(texto);
    expect(hallados.length).toBeGreaterThan(0);
    expect(hallados.filter((e) => !patron.test(e.en.toLowerCase())).map((e) => `${e.es} / ${e.en}`)).toEqual([]);
  });

  test.each([['sentadila', 'sentadilla'], ['mancuerna biseps', 'mancuerna biceps'], ['dominada', 'dominadas'], ['TRÍCEPS', 'triceps'], ['abdominales', 'abdominal']])(
    '"%s" da lo mismo que "%s"', (a, b) => {
      expect(nombres(a).length).toBeGreaterThan(0);
      expect(nombres(a)).toEqual(nombres(b));
    });

  test('primero salen los de la zona buscada', () => {
    expect(nombres('pecho polea').slice(0, 15).every((e) => e.categoria === 'chest')).toBe(true);
    expect(nombres('espalda en casa').length).toBeGreaterThan(5);
  });

  test('primero salen los ejercicios básicos', () => {
    expect(nombres('press de banca con barra')[0].es).toBe('Press de banca con barra');
    expect(nombres('peso muerto con barra')[0].es).toBe('Peso muerto con barra');
  });

  test('lo que no existe no da resultados, y los símbolos no rompen nada', () => {
    expect(nombres('xqzwv')).toEqual([]);
    for (const raro of ['   ', '((', '.*', '\\', '¿?', 'con']) expect(nombres(raro)).toHaveLength(1324);
  });
});

describe('pantalla', () => {
  test('combina zona, músculo, equipo y búsqueda, y se pueden quitar', () => {
    abrir();
    expect(screen.getByText('Ejercicios: 1324')).toBeTruthy();
    expect(screen.queryByText('Quitar filtros')).toBeNull();
    pulsar('Brazos');
    pulsar('Bíceps');
    pulsar('Mancuernas');
    fireEvent.changeText(screen.getByPlaceholderText('Buscar ejercicios...'), 'martillo');
    expect(visibles().length).toBeGreaterThan(0);
    expect(visibles().every((e) => e.musculo === 'biceps' && e.equipo === 'dumbbell' && /martillo/i.test(e.es))).toBe(true);
    pulsar('Quitar filtros');
    expect(visibles()).toHaveLength(1324);
    expect(screen.getByPlaceholderText('Buscar ejercicios...').props.value).toBe('');
  });

  test('pulsar un filtro activo lo quita', () => {
    abrir();
    pulsar('Kettlebell');
    expect(visibles()).toHaveLength(41);
    pulsar('Kettlebell');
    expect(visibles()).toHaveLength(1324);
  });

  test('al cambiar de zona no queda un filtro imposible', () => {
    abrir();
    pulsar('Brazos');
    pulsar('Bíceps');
    pulsar('Mancuernas');
    pulsar('Pecho');
    expect(visibles().every((e) => e.categoria === 'chest' && e.equipo === 'dumbbell')).toBe(true);
    pulsar('Cardio');
    expect(visibles().length).toBeGreaterThan(0);
  });

  test('sin resultados lo dice y deja salir', () => {
    abrir();
    fireEvent.changeText(screen.getByPlaceholderText('Buscar ejercicios...'), 'xqzwv');
    expect(screen.getByText('No se encontraron ejercicios.')).toBeTruthy();
    pulsar('Quitar filtros');
    expect(visibles()).toHaveLength(1324);
  });

  test('un GIF que no carga se cambia por un aviso', () => {
    abrir();
    act(() => screen.UNSAFE_getAllByType(Image)[0].props.onError({ error: '404' }));
    expect(screen.getAllByText('Animación no disponible')).toHaveLength(1);
  });

  test('abre el detalle del ejercicio, sin usar la red, en los dos idiomas', async () => {
    abrir();
    fireEvent.changeText(screen.getByPlaceholderText('Buscar ejercicios...'), 'press de banca con barra');
    pulsar(/Press de banca con barra$/);
    const { id } = mockNavegar.mock.calls.at(-1)[1];
    screen.unmount();
    abrir(<Detail route={{ params: { id } }} />);
    expect(screen.getByText('PRESS DE BANCA CON BARRA')).toBeTruthy();
    await act(async () => { await i18n.changeLanguage('en'); });
    expect(screen.getByText('BARBELL BENCH PRESS')).toBeTruthy();
    expect(screen.getByText('PECTORALS · BARBELL')).toBeTruthy();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('un ejercicio inexistente no rompe el detalle', () => {
    abrir(<Detail route={{ params: { id: 'nada' } }} />);
    expect(screen.getByText('No se encontraron ejercicios.')).toBeTruthy();
  });

  test('la lista y el detalle muestran el crédito que exige la API', () => {
    abrir();
    expect(screen.getByRole('link', { name: /AscendAPI/ })).toBeTruthy();
    screen.unmount();
    abrir(<Detail route={{ params: { id: catalogo[0].id } }} />);
    expect(screen.getByRole('link', { name: /AscendAPI/ })).toBeTruthy();
  });
});
