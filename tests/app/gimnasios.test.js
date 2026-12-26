/* eslint-env jest */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import '../../app/i18n';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
  getCurrentPositionAsync: async () => ({ coords: { latitude: 19, longitude: -99 } }),
  getLastKnownPositionAsync: async () => null,
  Accuracy: { Balanced: 3, High: 4 },
}));

const fetchOriginal = global.fetch;
let peticiones;
let Gym;
beforeEach(() => {
  process.env.EXPO_PUBLIC_TOMTOM_API_KEY = 'prueba';
  Gym = require('../../app/tabs/gym/ScreenGym').default;
  jest.useFakeTimers();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  peticiones = [];
  // Como el fetch de Expo: al cancelar falla con un Error corriente, no con AbortError
  global.fetch = (url, { signal }) => new Promise((ok, mal) => {
    peticiones.push({ url, ok: (results) => ok({ ok: true, json: async () => ({ results }) }), mal });
    signal.addEventListener('abort', () => mal(new Error('fetch failed: The operation was aborted.')));
  });
});
afterEach(() => { global.fetch = fetchOriginal; jest.useRealTimers(); jest.restoreAllMocks(); });

const pasar = (ms) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const ERROR = 'Error al buscar gimnasio';

test('abrir Favoritos a mitad de una búsqueda no enseña un error', async () => {
  render(<Gym />);
  await pasar(10); // ubicación
  await pasar(1000);
  expect(peticiones).toHaveLength(1);
  fireEvent.press(screen.getAllByRole('button')[0]); // corazón
  await pasar(100);
  expect(screen.queryByText(ERROR)).toBeNull();
});

test('una búsqueda que falla sí lo enseña', async () => {
  render(<Gym />);
  await pasar(10);
  await pasar(1000);
  await act(async () => { peticiones[0].mal(new Error('fetch failed: sin red')); });
  expect(screen.getByText(ERROR)).toBeTruthy();
});
