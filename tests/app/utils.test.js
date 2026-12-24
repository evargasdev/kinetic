/* eslint-env jest */
import { leerSerie } from '../../app/utils/entrenamiento';
import { fechaDeDiaSemana, fechaLocalISO } from '../../app/utils/fechas';

describe('leerSerie', () => {
  const serie = (cambios) => leerSerie({ series: '3', repeticiones: '10', peso: '60', ...cambios });

  test('calcula el 1RM con Epley', () => {
    expect(serie()).toEqual({ series: 3, repeticiones: 10, peso_kg: 60, pr_calculado_1rm: 80 });
  });
  test('acepta coma decimal', () => {
    expect(serie({ peso: '72,5' })).toMatchObject({ peso_kg: 72.5, pr_calculado_1rm: 96.67 });
  });
  test('acepta peso 0 (peso corporal)', () => {
    expect(serie({ peso: '0' })).toMatchObject({ peso_kg: 0, pr_calculado_1rm: 0 });
  });
  test.each([{ series: '0' }, { series: '' }, { repeticiones: '0' }, { repeticiones: 'x' }, { peso: '-1' }, { peso: '' }])(
    'rechaza %o', (cambios) => expect(serie(cambios)).toBeNull());
});

describe('fechas', () => {
  test('de noche conserva el día local, no el de UTC', () => {
    const noche = new Date(2026, 0, 5, 23, 30);
    expect(noche.toISOString().slice(0, 10)).toBe('2026-01-06');
    expect(fechaLocalISO(noche)).toBe('2026-01-05');
  });

  // Martes 6 de enero de 2026
  const martes = new Date(2026, 0, 6, 12);
  test.each([
    ['TUE', '2026-01-06'], // hoy
    ['MON', '2026-01-05'],
    ['SUN', '2026-01-04'],
    ['WED', '2025-12-31'], // aún no llega: semana pasada, cruzando de año
    ['FRI', '2026-01-02'],
  ])('%s nunca queda en el futuro', (dia, esperada) => {
    expect(fechaDeDiaSemana(dia, martes)).toBe(esperada);
  });
});
