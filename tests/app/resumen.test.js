/* eslint-env jest */
import { resumenSemana, sugerirZona } from '../../app/utils/resumen';
import catalogo from '../../assets/data/ejercicios.json';

const HOY = new Date(2026, 0, 15, 23, 30); // de noche: en UTC ya es 16
const de = (zona, n = 0) => catalogo.filter((e) => e.categoria === zona)[n];
const fecha = (hace) => new Date(Date.UTC(2026, 0, 15 - hace)).toISOString().slice(0, 10);
const reg = (hace, { zona = 'chest', n = 0, peso = 50, reps = 10, series = 1, hora = '10' } = {}) => ({
  fecha: fecha(hace), ejercicio_api_id: de(zona, n).id, nombre_ejercicio: de(zona, n).en,
  peso_kg: peso, repeticiones: reps, series, pr_calculado_1rm: peso * (1 + reps / 30), creado_el: `${fecha(hace)}T${hora}:00:00Z`,
});

describe('resumen de la semana', () => {
  test('sin registros todo es cero y no hay comparación', () => {
    expect(resumenSemana([], HOY)).toEqual({ dias: 0, volumen: 0, volumenAnterior: 0, cambio: null, records: 0 });
  });

  test('cuenta 7 días con hoy, y compara con los 7 anteriores', () => {
    const r = resumenSemana([reg(0), reg(0), reg(6), reg(7), reg(13), reg(14), reg(-1), { ...reg(0), fecha: null }], HOY);
    expect(r).toMatchObject({ dias: 2, volumen: 1500, volumenAnterior: 1000, cambio: 50 });
  });

  test('también dice cuándo baja', () => {
    expect(resumenSemana([reg(0), reg(8, { series: 4 })], HOY).cambio).toBe(-75);
  });

  test.each([
    ['la primera vez no es récord', [reg(1)], 0],
    ['superar la marca anterior sí', [reg(20), reg(1, { peso: 55 })], 1],
    ['igualarla no', [reg(20), reg(1)], 0],
    ['un récord de hace 10 días no cuenta', [reg(20), reg(10, { peso: 60 }), reg(1, { peso: 55 })], 0],
    ['dos del mismo ejercicio cuentan uno', [reg(20), reg(3, { peso: 55 }), reg(1, { peso: 60 })], 1],
    ['el mismo día respeta el orden', [reg(1, { peso: 55, hora: '11' }), reg(1, { hora: '10' })], 1],
    ['bajar el mismo día no es récord', [reg(1, { hora: '11' }), reg(1, { peso: 55, hora: '10' })], 0],
    ['dos ejercicios distintos cuentan dos', [reg(20), reg(1, { peso: 55 }), reg(20, { n: 1 }), reg(1, { n: 1, peso: 55 })], 2],
    ['con peso corporal no hay 1RM', [reg(20, { peso: 0 }), reg(1, { peso: 0, reps: 20 })], 0],
  ])('récords: %s', (_caso, registros, esperado) => expect(resumenSemana(registros, HOY).records).toBe(esperado));
});

describe('sugerencia', () => {
  const todas = (dias) => Object.entries(dias).map(([zona, hace]) => reg(hace, { zona }));

  test('sin historial invita a empezar', () => {
    expect(sugerirZona([], HOY)).toEqual({ tipo: 'inicio', zona: null });
  });

  test('elige la zona que más tiempo lleva sin entrenarse', () => {
    expect(sugerirZona(todas({ legs: 2, back: 9, chest: 4, shoulders: 3, arms: 1, core: 5 }), HOY)).toEqual({ tipo: 'zona', zona: 'back', dias: 9 });
  });

  test('cuenta la última vez de cada zona, no la primera', () => {
    const registros = [...todas({ legs: 2, back: 9, chest: 4, shoulders: 3, arms: 1, core: 5 }), reg(1, { zona: 'back' })];
    expect(sugerirZona(registros, HOY)).toMatchObject({ zona: 'core', dias: 5 });
  });

  test('una zona sin entrenar va antes, empezando por las grandes', () => {
    expect(sugerirZona(todas({ chest: 30 }), HOY)).toEqual({ tipo: 'zona', zona: 'legs', dias: null });
  });

  test('tras 6 días seguidos propone descansar, aunque hoy aún no haya entrenado', () => {
    const seguidos = (desde, n) => Array.from({ length: n }, (_, i) => reg(desde + i));
    expect(sugerirZona(seguidos(1, 6), HOY)).toEqual({ tipo: 'descanso', zona: 'cardio', dias: 6 });
    expect(sugerirZona(seguidos(0, 5), HOY).tipo).toBe('zona');
    expect(sugerirZona(seguidos(2, 6), HOY).tipo).toBe('zona'); // ayer descansó
  });
});
