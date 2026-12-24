/* eslint-env jest */
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError, AuthWeakPasswordError, FunctionsFetchError } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import { Alert } from 'react-native';
import i18n from '../../app/i18n';
import { supabase } from '../../app/subapaseClient';
import Login from '../../app/tabs/account/ScreenLogin';
import { errorApp, mensajeDeError } from '../../app/utils/errores';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

let consola;
beforeEach(() => { consola = jest.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(async () => { jest.restoreAllMocks(); await i18n.changeLanguage('es'); });

test.each([
  [new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'), 'err_credentials'],
  [new AuthApiError('x', 422, 'same_password'), 'err_same_password'],
  [new AuthApiError('x', 429, 'over_email_send_rate_limit'), 'err_email_rate_limit'],
  [new AuthApiError('x', 429, 'codigo_nuevo'), 'err_rate_limit'],
  [new AuthWeakPasswordError('x', 422, ['length']), 'err_weak_password'],
  [new AuthSessionMissingError(), 'err_session'],
  [new AuthRetryableFetchError('Network request failed', 0), 'err_network'],
  [new FunctionsFetchError({}), 'err_network'],
  [{ message: 'TypeError: Network request failed', code: '' }, 'err_network'],
  [{ message: 'new row violates row-level security policy', code: '42501' }, 'err_forbidden'],
  [{ message: 'violates check constraint', code: '23514' }, 'err_invalid_data'],
  [{ message: 'The object exceeded the maximum allowed size', status: 400, statusCode: '413' }, 'photo_size_error'],
  [{ message: 'mime type not supported', status: 400, statusCode: '415' }, 'photo_type_error'],
  [Object.assign(new Error('non-2xx'), { status: 403 }), 'err_forbidden'],
  [errorApp('record_not_found'), 'record_not_found'],
])('%# %s', (error, clave) => {
  expect(i18n.exists(clave)).toBe(true);
  expect(mensajeDeError(error)).toBe(i18n.t(clave));
  expect(consola).not.toHaveBeenCalled();
});

test('un error desconocido muestra su código, nunca el mensaje original', () => {
  expect(mensajeDeError({ message: 'secret detail', code: 'XX000' })).toBe('Algo salió mal. Vuelve a probar en unos minutos. (XX000)');
  expect(mensajeDeError(new Error('secret detail'))).toBe('Algo salió mal. Vuelve a probar en unos minutos.');
  expect(mensajeDeError(new AuthRetryableFetchError('secret detail', 503))).toMatch(/\(503\)$/);
  expect(mensajeDeError(undefined)).toMatch(/^Algo salió mal/);
  expect(consola).toHaveBeenCalledTimes(4);
});

test('todos los textos de errores.js existen', () => {
  const codigo = fs.readFileSync(path.join(__dirname, '../../app/utils/errores.js'), 'utf8');
  const claves = [...codigo.matchAll(/: '([a-z_]+)'/g)].map((m) => m[1]);
  expect(claves.length).toBeGreaterThan(20);
  expect(claves.filter((clave) => !i18n.exists(clave))).toEqual([]);
});

test.each([['es', 'El correo o la contraseña no son correctos.'], ['en', 'The email or password is incorrect.']])(
  'contraseña equivocada en Login (%s)', async (idioma, mensaje) => {
    await i18n.changeLanguage(idioma);
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    supabase.auth = { signInWithPassword: async () => ({ error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials') }) };
    render(<Login navigation={{ navigate: jest.fn() }} />);
    fireEvent.changeText(screen.getByLabelText(i18n.t('email_label').toUpperCase()), 'a@b.co');
    fireEvent.changeText(screen.getByLabelText(i18n.t('password_label').toUpperCase()), 'mala');
    await act(async () => { fireEvent.press(screen.getByText(i18n.t('log_in'))); });
    expect(alerta).toHaveBeenCalledWith(i18n.t('login_error'), mensaje);
  });
