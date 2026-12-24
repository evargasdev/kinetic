/* eslint-env jest */
import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';

const raiz = path.join(__dirname, '../../app');
const archivos = fs.readdirSync(raiz, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .map((f) => fs.readFileSync(path.join(raiz, f), 'utf8'));

const esperar = () => new Promise((resolver) => setImmediate(resolver));

const cargarI18n = () => {
  let i18n;
  jest.isolateModules(() => { i18n = require('../../app/i18n').default; });
  return i18n;
};

beforeEach(() => AsyncStorage.clear());

test('español e inglés tienen los mismos textos', () => {
  const i18n = cargarI18n();
  const claves = (idioma) => Object.keys(i18n.getResourceBundle(idioma, 'translation')).sort();
  expect(claves('es')).toEqual(claves('en'));
});

test('todos los textos usados con t("clave") están definidos', () => {
  const definidas = cargarI18n().getResourceBundle('es', 'translation');
  const usadas = archivos.flatMap((s) => [...s.matchAll(/\bt(?:Ref\.current)?\(\s*["']([a-zA-Z0-9_]+)["']/g)].map((m) => m[1]));
  expect(usadas.length).toBeGreaterThan(50);
  expect([...new Set(usadas)].filter((clave) => !(clave in definidas))).toEqual([]);
});

test('recuerda el idioma elegido al volver a abrir la app', async () => {
  const primera = cargarI18n();
  await esperar();
  expect(primera.language).toBe('es');
  await primera.changeLanguage('en');
  await esperar();

  const segunda = cargarI18n();
  await esperar();
  expect(segunda.language).toBe('en');
});
