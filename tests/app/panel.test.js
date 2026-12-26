/* eslint-env jest */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';
import { PaperProvider } from 'react-native-paper';
import { AuthContext } from '../../app/context/AuthContext';
import { supabase } from '../../app/subapaseClient';
import Admin from '../../app/tabs/admin/ScreenAdmin';
import { contarUsuarios, filtrarUsuarios } from '../../app/utils/admin';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-vector-icons/material-design-icons', () => ({ __esModule: true, default: () => null }));

const USUARIOS = [
  { id: '1', userId: 'yo', nombre: 'Diego', email: 'd@k.c', role: 'admin', active: true },
  { id: '2', userId: 'u2', nombre: 'José Ruiz', email: 'jose@k.c', role: 'user', active: true },
  { id: '3', userId: 'u3', nombre: 'Ana', email: 'ana@k.c', role: 'tester', active: false },
  { id: '4', userId: 'u4', nombre: null, email: 'x@k.c', role: null, active: null },
];
const logout = jest.fn();
let invocar;

beforeEach(() => {
  logout.mockClear();
  invocar = jest.fn(async (_f, { body }) => ({ data: body.action === 'list' ? { users: USUARIOS } : { success: true }, error: null }));
  supabase.functions = { invoke: invocar };
  supabase.auth = { resetPasswordForEmail: jest.fn(async () => ({ error: null })) };
});

const asentar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const abrir = async () => {
  render(<PaperProvider><AuthContext.Provider value={{ user: { id: 'yo' }, logout }}><Admin /></AuthContext.Provider></PaperProvider>);
  await asentar();
};
const boton = (name) => screen.getByRole('button', { name });
const pulsar = async (nodo) => { fireEvent.press(nodo); await asentar(); };
const acciones = () => invocar.mock.calls.map(([, { body }]) => body).filter((b) => b.action !== 'list');
const cargas = () => invocar.mock.calls.length - acciones().length;
const JOSE = 'José Ruiz, jose@k.c';
const ANA = 'Ana, ana@k.c, Suspendida, Tester';

test('busca sin acentos por nombre o correo, y sin rol cuenta como atleta', () => {
  const ids = (filtro, texto) => filtrarUsuarios(USUARIOS, filtro, texto).map((u) => u.id);
  expect(ids('all', ' JOSE ')).toEqual(['2']);
  expect(ids('all', 'ana@')).toEqual(['3']);
  expect(ids('user', '')).toEqual(['2', '4']);
  expect(ids('suspended', '')).toEqual(['3']);
  expect(contarUsuarios(USUARIOS)).toEqual({ all: 4, suspended: 1, user: 2, tester: 1, admin: 1 });
});

test('filtrar y buscar no cambia los totales ni vuelve a pedir la lista', async () => {
  await abrir();
  await pulsar(boton('Suspendidos: 1'));
  expect(screen.getByLabelText(ANA)).toBeTruthy();
  expect(screen.queryByLabelText(JOSE)).toBeNull();
  expect(boton('Todos: 4')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Buscar por nombre o correo'), 'zzz');
  expect(screen.getByText('Nadie coincide con la búsqueda o el filtro.')).toBeTruthy();
  expect(cargas()).toBe(1);
});

test('suspender pide confirmar, actualiza la fila y permite reactivar sin recargar', async () => {
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(boton('Suspender cuenta'));
  expect(acciones()).toEqual([]);
  await pulsar(boton('Suspender cuenta'));
  expect(acciones()).toEqual([{ action: 'toggle-active', userId: 'u2', active: false }]);
  expect(screen.getByText('Cuenta suspendida.')).toBeTruthy();
  await pulsar(boton('Reactivar cuenta'));
  await pulsar(boton('Reactivar cuenta'));
  expect(acciones()[1]).toEqual({ action: 'toggle-active', userId: 'u2', active: true });
  expect(cargas()).toBe(1);
});

test('cancelar no hace nada', async () => {
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(boton('Suspender cuenta'));
  await pulsar(boton('Cancelar'));
  expect(boton('Suspender cuenta')).toBeTruthy();
  expect(acciones()).toEqual([]);
});

test('cambia el rol, pero no deja asignar el que ya tiene', async () => {
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(screen.getByRole('radio', { name: 'Atleta' }));
  expect(screen.queryByRole('button', { name: /^Dar rol/ })).toBeNull();
  await pulsar(screen.getByRole('radio', { name: 'Admin' }));
  await pulsar(boton('Dar rol Admin'));
  expect(acciones()).toEqual([{ action: 'update-role', userId: 'u2', role: 'admin' }]);
  expect(screen.getByRole('radio', { name: 'Admin', checked: true })).toBeTruthy();
});

test('eliminar exige escribir el nombre', async () => {
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(boton('Eliminar cuenta'));
  const campo = screen.getByLabelText('Escribe "José Ruiz" para confirmar');
  for (const mal of ['', ' ', 'José']) {
    fireEvent.changeText(campo, mal);
    await pulsar(boton('Eliminar cuenta'));
  }
  expect(acciones()).toEqual([]);
  fireEvent.changeText(campo, 'jose ruiz');
  await pulsar(boton('Eliminar cuenta'));
  expect(acciones()).toEqual([{ action: 'delete-user', userId: 'u2' }]);
  expect(screen.getByText('Cuenta de José Ruiz eliminada.')).toBeTruthy();
  expect(boton('Todos: 3')).toBeTruthy();
});

test('sin nombre, se confirma con el correo', async () => {
  await abrir();
  await pulsar(screen.getByLabelText('Sin nombre, x@k.c'));
  await pulsar(boton('Eliminar cuenta'));
  expect(screen.getByLabelText('Escribe "x@k.c" para confirmar')).toBeTruthy();
});

test('envía el enlace de contraseña', async () => {
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(boton('Enviar enlace para cambiar la contraseña'));
  await pulsar(boton('Enviar enlace'));
  expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('jose@k.c', { redirectTo: 'kinetic://reset-password' });
  expect(screen.getByText('Enlace enviado a jose@k.c.')).toBeTruthy();
});

test('tu propia cuenta no ofrece acciones', async () => {
  await abrir();
  await pulsar(screen.getByLabelText('Diego, d@k.c, Tu cuenta, Admin'));
  expect(screen.getByText(/^Esta es tu cuenta/)).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Eliminar cuenta' })).toBeNull();
});

test('si el servidor rechaza un cambio, lo explica y no toca la fila', async () => {
  const servidor = fs.readFileSync(path.join(__dirname, '../../supabase/functions/admin-panel/index.ts'), 'utf8');
  const motivo = servidor.match(/userId === callerId\) \{\s*return error\('([^']+)', 400\)/)[1];
  await abrir();
  await pulsar(screen.getByLabelText(JOSE));
  await pulsar(boton('Suspender cuenta'));
  invocar.mockImplementation(async () => ({ data: null, error: Object.assign(new Error('non-2xx'), { context: { status: 400, json: async () => ({ error: motivo }) } }) }));
  await pulsar(boton('Suspender cuenta'));
  expect(screen.getByText('No puedes modificar tu propia cuenta de administrador.')).toBeTruthy();
  await pulsar(boton('Cancelar'));
  expect(boton('Suspender cuenta')).toBeTruthy();
});

test('si falla la carga, no dice que no hay usuarios y deja reintentar', async () => {
  const bien = invocar.getMockImplementation();
  invocar.mockImplementation(async () => ({ data: null, error: Object.assign(new Error('x'), { name: 'FunctionsFetchError' }) }));
  await abrir();
  expect(screen.getByText(/^No se pudo cargar el panel\./)).toBeTruthy();
  expect(screen.queryByText(/Todavía no hay usuarios/)).toBeNull();
  invocar.mockImplementation(bien);
  await pulsar(boton('Reintentar'));
  expect(screen.getByLabelText(JOSE)).toBeTruthy();
});

test('cerrar sesión se confirma sin depender de Alert', async () => {
  await abrir();
  await pulsar(boton('Cerrar sesión'));
  expect(logout).not.toHaveBeenCalled();
  await pulsar(screen.getAllByRole('button', { name: 'Cerrar sesión' }).at(-1));
  expect(logout).toHaveBeenCalledTimes(1);
});
