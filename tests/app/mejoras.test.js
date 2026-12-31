/* eslint-env jest */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { Alert, AppState } from 'react-native';
import AvisoMejoras from '../../app/componentes/AvisoMejoras';
import '../../app/i18n';

jest.mock('expo-updates', () => ({
  isEnabled: true, useUpdates: jest.fn(), checkForUpdateAsync: jest.fn(), fetchUpdateAsync: jest.fn(), reloadAsync: jest.fn(),
}));

let volver;
let ahora;
beforeEach(() => {
  jest.clearAllMocks();
  ahora = 1e12;
  jest.spyOn(Date, 'now').mockImplementation(() => ahora);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, avisar) => {
    volver = () => act(async () => { await avisar('active'); });
    return { remove() {} };
  });
  Updates.useUpdates.mockReturnValue({ isUpdatePending: false });
});
afterEach(() => jest.restoreAllMocks());

test('al volver a la app busca y descarga, sin repetirlo cada vez', async () => {
  Updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
  render(<AvisoMejoras />);
  await volver();
  expect(Updates.checkForUpdateAsync).not.toHaveBeenCalled(); // acaba de arrancar
  ahora += 2 * 60 * 1000;
  await volver();
  await volver();
  expect(Updates.checkForUpdateAsync).toHaveBeenCalledTimes(1);
  expect(Updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Kinetic tiene mejoras')).toBeNull();
});

test('sin red no molesta', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  Updates.checkForUpdateAsync.mockRejectedValue(new Error('sin red'));
  render(<AvisoMejoras />);
  ahora += 2 * 60 * 1000;
  await volver();
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();
});

test('con las mejoras descargadas ofrece aplicarlas', async () => {
  Updates.useUpdates.mockReturnValue({ isUpdatePending: true });
  render(<AvisoMejoras />);
  expect(screen.getByText('Kinetic tiene mejoras')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Aplicar ahora' })); });
  expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
});

test('si no se aplican, dice cómo hacerlo', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  Updates.useUpdates.mockReturnValue({ isUpdatePending: true });
  Updates.reloadAsync.mockRejectedValue(new Error('x'));
  render(<AvisoMejoras />);
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Aplicar ahora' })); });
  expect(Alert.alert).toHaveBeenCalledWith('Error', expect.stringContaining('Cierra Kinetic'));
  expect(screen.getByRole('button', { name: 'Aplicar ahora' })).toBeEnabled();
});
