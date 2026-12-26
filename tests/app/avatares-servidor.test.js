/* eslint-env jest */
import { vaciarCarpeta } from '../../supabase/functions/admin-panel/avatares';

// Storage simulado: lista archivos y subcarpetas (sin id) como el real
const crearBucket = (rutas) => {
  const archivos = new Set(rutas);
  return {
    archivos,
    list: jest.fn(async (carpeta, { limit }) => {
      const nombres = new Map();
      for (const ruta of archivos) {
        if (!ruta.startsWith(`${carpeta}/`)) continue;
        const [nombre, ...resto] = ruta.slice(carpeta.length + 1).split('/');
        nombres.set(nombre, resto.length ? null : ruta);
      }
      return { data: [...nombres].slice(0, limit).map(([name, id]) => ({ name, id })), error: null };
    }),
    remove: jest.fn(async (lista) => ({ data: lista.filter((r) => archivos.delete(r)), error: null })),
  };
};

test('borra todas las fotos de esa cuenta, también en subcarpetas, y ninguna ajena', async () => {
  const muchas = Array.from({ length: 250 }, (_, i) => `ana/${i}.jpg`);
  const bucket = crearBucket([...muchas, 'ana/sub/otra/x.jpg', 'beto/1.jpg', 'ana2/1.jpg']);
  await vaciarCarpeta(bucket, 'ana');
  expect([...bucket.archivos]).toEqual(['beto/1.jpg', 'ana2/1.jpg']);
});

test('sin fotos no intenta borrar nada', async () => {
  const bucket = crearBucket([]);
  await vaciarCarpeta(bucket, 'ana');
  expect(bucket.remove).not.toHaveBeenCalled();
});

test('si no puede listar o borrar, avisa en vez de seguir', async () => {
  const fallo = async () => ({ data: null, error: { message: 'sin permiso' } });
  await expect(vaciarCarpeta({ ...crearBucket(['ana/1.jpg']), list: fallo }, 'ana')).rejects.toThrow('sin permiso');
  await expect(vaciarCarpeta({ ...crearBucket(['ana/1.jpg']), remove: fallo }, 'ana')).rejects.toThrow('sin permiso');
  const noBorra = { ...crearBucket(['ana/1.jpg']), remove: async () => ({ data: [], error: null }) };
  await expect(vaciarCarpeta(noBorra, 'ana')).rejects.toThrow('No se pudieron borrar');
});
