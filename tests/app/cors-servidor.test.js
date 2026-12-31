/* eslint-env jest */
import { cabecerasCors } from '../../supabase/functions/admin-panel/cors';

const permitido = (...args) => cabecerasCors(...args)['Access-Control-Allow-Origin'];

test('el panel solo se puede usar desde las webs permitidas', () => {
  expect(permitido('http://localhost:8081')).toBe('http://localhost:8081');
  expect(permitido('https://otra.com')).toBeUndefined();
  expect(permitido('http://localhost:8081.otra.com')).toBeUndefined();
  expect(permitido('https://kinetic.mx', 'https://a.mx, https://kinetic.mx')).toBe('https://kinetic.mx');
});

test('sin Origin (la app de Android) no hay CORS, y la caché distingue orígenes', () => {
  expect(cabecerasCors(null, 'https://a.mx')).toEqual({ Vary: 'Origin' });
  expect(cabecerasCors('http://localhost:8081').Vary).toBe('Origin');
});
