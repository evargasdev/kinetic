/* eslint-env jest */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';
import AvisoVersion from '../../app/componentes/AvisoVersion';
import '../../app/i18n';
import { buscarVersion, DESCARGA, esMasNueva, posponerVersion } from '../../app/utils/version';

jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.1.0' }));

const publicar = (tag_name, assets = [{ name: 'kinetic.apk' }]) => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ tag_name, assets }) }));
};
const fetchOriginal = global.fetch;
const sistema = Platform.OS;
beforeEach(async () => { Platform.OS = 'android'; await AsyncStorage.clear(); });
afterEach(() => { Platform.OS = sistema; global.fetch = fetchOriginal; jest.restoreAllMocks(); });

test.each([
  ['v1.2.0', '1.1.0', true], ['v1.10.0', '1.9.0', true], ['v2.0.0', '1.9.9', true],
  ['v1.1.0', '1.1.0', false], ['v1.0.9', '1.1.0', false], ['v1.9.9', '2.0.0', false],
  ['beta', '1.1.0', false], [undefined, '1.1.0', false], ['v1.2.0', null, false],
])('%s frente a %s: %s', (nueva, instalada, esperado) => expect(esMasNueva(nueva, instalada)).toBe(esperado));

test('solo avisa si la versión es más nueva y tiene el APK', async () => {
  publicar('v1.2.0');
  expect(await buscarVersion()).toBe('1.2.0');
  publicar('v1.1.0');
  expect(await buscarVersion()).toBeNull();
  publicar('v1.2.0', []);
  expect(await buscarVersion()).toBeNull();
});

test('sin red, o sin ninguna Release, no hay aviso ni error', async () => {
  global.fetch = async () => { throw new Error('sin red'); };
  expect(await buscarVersion()).toBeNull();
  global.fetch = async () => ({ ok: false });
  expect(await buscarVersion()).toBeNull();
});

test('"Ahora no" pausa 3 días esa versión, pero no la siguiente', async () => {
  const dia = 24 * 60 * 60 * 1000;
  publicar('v1.2.0');
  await posponerVersion('1.2.0', 0);
  expect(await buscarVersion(2 * dia)).toBeNull();
  expect(await buscarVersion(3 * dia)).toBe('1.2.0');
  publicar('v1.3.0');
  expect(await buscarVersion(2 * dia)).toBe('1.3.0');
});

test('la tarjeta abre la descarga y se puede cerrar', async () => {
  const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  publicar('v1.2.0');
  render(<AvisoVersion />);
  await screen.findByText('Hay una versión nueva de Kinetic');
  fireEvent.press(screen.getByText('Descargar'));
  expect(abrir).toHaveBeenCalledWith(DESCARGA);
  await act(async () => fireEvent.press(screen.getByText('Ahora no')));
  expect(screen.queryByText('Descargar')).toBeNull();
  expect(await buscarVersion()).toBeNull();
});
