/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'es' }] }));

// Ninguna prueba debe hablar con Supabase
jest.mock('../../app/subapaseClient', () => ({ supabase: {} }));

// Sin módulos nativos: los iconos no se dibujan y no hay enlaces de entrada
for (const familia of ['ionicons', 'material-icons', 'material-design-icons']) {
  jest.doMock(`@react-native-vector-icons/${familia}`, () => ({ __esModule: true, default: () => null }));
}
jest.mock('expo-linking', () => ({
  createURL: (ruta) => `kinetic://${ruta}`,
  getInitialURL: async () => null,
  parse: () => ({}),
  addEventListener: () => ({ remove() {} }),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { MAX: 5 },
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ status: 'denied' }),
  requestPermissionsAsync: async () => ({ status: 'denied' }),
  getExpoPushTokenAsync: async () => ({ data: null }),
}));
require('react-native-gesture-handler/jestSetup');
