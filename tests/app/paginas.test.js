/* eslint-env jest */
import { supabase } from '../../app/supabaseClient';
import { cargarRegistros, POR_PAGINA } from '../../app/utils/historial';

let filas;
let pedidos;
let falloEn;

// Imita a Supabase: nunca devuelve más de 1000 filas, se pidan las que se pidan
beforeEach(() => {
  pedidos = [];
  falloEn = null;
  supabase.from = () => {
    const q = { orden: [] };
    q.select = () => q;
    q.eq = (...filtro) => { q.filtro = filtro; return q; };
    q.order = (columna) => { q.orden.push(columna); return q; };
    q.range = async (desde, hasta) => {
      pedidos.push({ desde, hasta, filtro: q.filtro, orden: q.orden });
      if (pedidos.length === falloEn) return { data: null, error: new Error('sin red') };
      return { data: filas.slice(desde, Math.min(hasta + 1, desde + 1000)), error: null };
    };
    return q;
  };
});

const crear = (cantidad) => Array.from({ length: cantidad }, (_, id) => ({ id }));

test.each([[0, 1], [999, 1], [1000, 2], [2500, 3]])('con %i registros los trae todos, sin repetir, en %i peticiones', async (cantidad, peticiones) => {
  filas = crear(cantidad);
  expect(await cargarRegistros('u1')).toEqual(filas);
  expect(pedidos).toHaveLength(peticiones);
  for (const p of pedidos) {
    expect(p.filtro).toEqual(['usuario_id', 'u1']);
    expect(p.orden).toEqual(['fecha', 'id']);
  }
});

test('si falla una página no devuelve un historial a medias', async () => {
  filas = crear(POR_PAGINA + 5);
  falloEn = 2;
  await expect(cargarRegistros('u1')).rejects.toThrow('sin red');
});
