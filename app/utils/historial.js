import { supabase } from '../supabaseClient';

// Supabase devuelve como máximo 1000 filas por petición y no avisa del corte
export const POR_PAGINA = 1000;

// Todos los entrenamientos del usuario, del más nuevo al más viejo.
// El id desempata las fechas iguales: sin él, una fila podría repetirse o faltar entre páginas.
export const cargarRegistros = async (usuarioId) => {
  const registros = [];
  for (;;) {
    const { data, error } = await supabase
      .from('registro_progreso')
      .select('*')
      .eq('usuario_id', usuarioId)
      .order('fecha', { ascending: false })
      .order('id')
      .range(registros.length, registros.length + POR_PAGINA - 1);
    if (error) throw error;
    registros.push(...(data ?? []));
    if ((data?.length ?? 0) < POR_PAGINA) return registros;
  }
};
