/* eslint-env jest */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Modal, Platform } from 'react-native';
import AvisosWeb from '../../app/componentes/AvisosWeb';

const original = Alert.alert;
const sistema = Platform.OS;
afterEach(() => { Platform.OS = sistema; Alert.alert = original; });

const avisar = (...args) => act(() => { Alert.alert(...args); });

test('en móvil no toca el aviso del sistema', () => {
  render(<AvisosWeb />);
  expect(Alert.alert).toBe(original);
});

describe('en web', () => {
  beforeEach(() => { Platform.OS = 'web'; });

  test('muestra el aviso, ejecuta el botón pulsado y se cierra', () => {
    const borrar = jest.fn();
    render(<AvisosWeb />);
    avisar('Borrar', '¿Seguro?', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sí', onPress: borrar }]);
    expect(screen.getByText('¿Seguro?')).toBeTruthy();
    fireEvent.press(screen.getByText('Sí'));
    expect(borrar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('¿Seguro?')).toBeNull();
  });

  test('sin botones pone OK, y varios avisos salen de uno en uno', () => {
    render(<AvisosWeb />);
    avisar('Uno');
    avisar('Dos');
    expect(screen.queryByText('Dos')).toBeNull();
    fireEvent.press(screen.getByText('OK'));
    expect(screen.getByText('Dos')).toBeTruthy();
  });

  test('Escape equivale a cancelar, y sin esa opción obliga a elegir', () => {
    const cancelar = jest.fn();
    render(<AvisosWeb />);
    avisar('A', '', [{ text: 'No', style: 'cancel', onPress: cancelar }, { text: 'Sí' }]);
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(cancelar).toHaveBeenCalledTimes(1);
    avisar('B', '', [{ text: 'X' }, { text: 'Y' }]);
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(screen.getByText('B')).toBeTruthy();
  });

  test('al desmontarse devuelve el original', () => {
    render(<AvisosWeb />);
    expect(Alert.alert).not.toBe(original);
    screen.unmount();
    expect(Alert.alert).toBe(original);
  });
});
