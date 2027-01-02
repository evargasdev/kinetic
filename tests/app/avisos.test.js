/* eslint-env jest */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { Alert } from 'react-native';
import '../../app/i18n';
import { AuthContext } from '../../app/context/AuthContext';
import { supabase } from '../../app/supabaseClient';
import InterruptorAvisos from '../../app/tabs/home/InterruptorAvisos';
import { mensajesDiarios, mensajesSemanales } from '../../supabase/functions/notificaciones-diarias/mensajes';

const TOKEN = 'ExponentPushToken[a]';

describe('textos', () => {
  const cuerpo = (dias, records) => mensajesSemanales([{ push_token: TOKEN, dias, records }])[0].body;

  test('el resumen cuenta días y récords en singular y plural', () => {
    expect(cuerpo(3, 2)).toBe('Entrenaste 3 días y superaste 2 récords.');
    expect(cuerpo(1, 1)).toBe('Entrenaste 1 día y superaste 1 récord.');
    expect(cuerpo(2, 0)).toBe('Entrenaste 2 días.');
  });

  test('solo se envía a tokens de Expo, y el diario una vez por teléfono', () => {
    expect(mensajesSemanales([{ push_token: 'otro', dias: 1, records: 0 }])).toEqual([]);
    expect(mensajesDiarios([TOKEN, TOKEN, 'otro', null]).map((m) => m.to)).toEqual([TOKEN]);
  });
});

describe('interruptor del perfil', () => {
  let guardado;
  let respuesta;
  const updateUser = jest.fn();

  const abrir = async (permiso, notificaciones) => {
    jest.spyOn(Notifications, 'getPermissionsAsync').mockResolvedValue({ status: permiso });
    render(
      <AuthContext.Provider value={{ user: { id: 'ana', profile: { notificaciones } }, updateUser }}>
        <InterruptorAvisos />
      </AuthContext.Provider>
    );
    await act(async () => {});
    return screen.getByRole('switch');
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    updateUser.mockClear();
    guardado = [];
    respuesta = { data: { usuario_id: 'ana' }, error: null };
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    supabase.from = () => ({
      update: (datos) => {
        guardado.push(datos);
        const consulta = { eq: () => consulta, select: () => consulta, maybeSingle: async () => respuesta };
        return consulta;
      },
    });
  });

  test('apagarlo lo guarda en la cuenta', async () => {
    const boton = await abrir('granted', true);
    expect(boton.props.value).toBe(true);
    fireEvent(boton, 'valueChange', false);
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ profile: { notificaciones: false } }));
    expect(guardado).toEqual([{ notificaciones: false }]);
  });

  test('sale apagado si la cuenta los apagó, y se puede volver a encender', async () => {
    const boton = await abrir('granted', false);
    expect(boton.props.value).toBe(false);
    fireEvent(boton, 'valueChange', true);
    await waitFor(() => expect(guardado).toEqual([{ notificaciones: true }]));
  });

  test('sin permiso del teléfono avisa y no guarda nada', async () => {
    jest.spyOn(Notifications, 'requestPermissionsAsync').mockResolvedValue({ status: 'denied' });
    fireEvent(await abrir('denied', true), 'valueChange', true);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect(guardado).toEqual([]);
  });

  test.each([
    ['falla', { data: null, error: { code: '42501' } }],
    ['no cambia ninguna fila', { data: null, error: null }],
  ])('si el guardado %s, avisa y sigue como estaba', async (_caso, r) => {
    respuesta = r;
    fireEvent(await abrir('granted', true), 'valueChange', false);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(1));
    expect(updateUser).not.toHaveBeenCalled();
    expect(screen.getByRole('switch').props.value).toBe(true);
  });
});
