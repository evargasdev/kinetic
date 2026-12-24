/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'es' }] }));

// Ninguna prueba debe hablar con Supabase
jest.mock('../../app/subapaseClient', () => ({ supabase: {} }));
