/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'es' }] }));

// Ninguna prueba debe hablar con Supabase
jest.mock('../../app/supabaseClient', () => ({ supabase: {}, recuperacion: {} }));

// Sin módulos nativos: los iconos no se dibujan y no hay enlaces de entrada
for (const familia of ['ionicons', 'material-icons', 'material-design-icons']) {
  jest.doMock(`@react-native-vector-icons/${familia}`, () => ({ __esModule: true, default: () => null }));
}
jest.mock('expo-linking', () => ({
  __esModule: true, // una sola copia, para poder espiarla
  createURL: (ruta) => `kinetic://${ruta}`,
  getInitialURL: async () => null,
  parse: () => ({}),
  addEventListener: () => ({ remove() {} }),
}));
// Sin versión instalada (como en web) no se busca una nueva
jest.mock('expo-application', () => ({ nativeApplicationVersion: null }));
jest.mock('expo-updates', () => ({ isEnabled: false, useUpdates: () => ({ isUpdatePending: false }) }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { MAX: 5 },
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ status: 'denied' }),
  requestPermissionsAsync: async () => ({ status: 'denied' }),
  getExpoPushTokenAsync: async () => ({ data: null }),
}));
require('react-native-gesture-handler/jestSetup');
