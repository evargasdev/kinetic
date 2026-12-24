/* eslint-env jest */
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../app/subapaseClient';
import { cambiarAvatar, MAX_BYTES, rutaDeAvatar } from '../../app/utils/avatar';

jest.mock('expo-file-system/legacy', () => ({ readAsStringAsync: jest.fn() }));

const BASE = 'https://x.supabase.co/storage/v1/object/public/avatars/';
const pasos = [];
let bucket;
let errorPerfil;

beforeEach(() => {
  pasos.length = 0;
  errorPerfil = null;
  jest.spyOn(Date, 'now').mockReturnValue(1000);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  FileSystem.readAsStringAsync.mockResolvedValue('AAAA');
  bucket = {
    upload: jest.fn(async (ruta) => { pasos.push(`subir ${ruta}`); return { error: null }; }),
    remove: jest.fn(async ([ruta]) => { pasos.push(`borrar ${ruta}`); return { error: null }; }),
    getPublicUrl: (ruta) => ({ data: { publicUrl: BASE + ruta } }),
  };
  supabase.storage = { from: () => bucket };
  supabase.from = () => ({ update: () => ({ eq: async () => { pasos.push('perfil'); return { error: errorPerfil }; } }) });
});
afterEach(() => jest.restoreAllMocks());

const cambiar = (extra) => cambiarAvatar({ userId: 'u1', imageUri: 'file:///foto.JPG', fotoAnterior: `${BASE}u1/1.png`, ...extra });

test('sube, guarda el perfil y al final borra la foto anterior', async () => {
  await expect(cambiar()).resolves.toBe(`${BASE}u1/1000.jpg`);
  expect(pasos).toEqual(['subir u1/1000.jpg', 'perfil', 'borrar u1/1.png']);
  expect(bucket.upload.mock.calls[0][2]).toEqual({ contentType: 'image/jpeg' });
});

test('sin foto anterior no borra nada', async () => {
  await cambiar({ fotoAnterior: null });
  expect(bucket.remove).not.toHaveBeenCalled();
});

test('si falla el perfil, borra la nueva y conserva la anterior', async () => {
  errorPerfil = new Error('sin red');
  await expect(cambiar()).rejects.toThrow('sin red');
  expect(pasos).toEqual(['subir u1/1000.jpg', 'perfil', 'borrar u1/1000.jpg']);
});

test('si no se puede borrar la anterior, el cambio sigue siendo válido', async () => {
  bucket.remove.mockResolvedValue({ error: new Error('x') });
  await expect(cambiar()).resolves.toBe(`${BASE}u1/1000.jpg`);
});

test('rechaza tipos no admitidos y archivos grandes antes de subir', async () => {
  await expect(cambiar({ imageUri: 'file:///a.gif' })).rejects.toMatchObject({ clave: 'photo_type_error' });
  FileSystem.readAsStringAsync.mockResolvedValue('A'.repeat(Math.ceil((MAX_BYTES + 3) / 3) * 4));
  await expect(cambiar()).rejects.toMatchObject({ clave: 'photo_size_error' });
  expect(bucket.upload).not.toHaveBeenCalled();
});

test('nunca apunta a archivos de otra carpeta ni de otro sitio', () => {
  expect(rutaDeAvatar(`${BASE}u1/1.png?t=2`, 'u1')).toBe('u1/1.png');
  expect(rutaDeAvatar(`${BASE}u2/1.png`, 'u1')).toBeNull();
  expect(rutaDeAvatar('https://otro.com/u1/1.png', 'u1')).toBeNull();
  expect(rutaDeAvatar(null, 'u1')).toBeNull();
});
