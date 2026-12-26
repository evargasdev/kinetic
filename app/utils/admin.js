import { supabase } from '../subapaseClient';
import { errorApp } from './errores';

const ERROR_CUENTA_PROPIA = 'No puedes modificar tu propia cuenta de administrador';

// Llama a la Edge Function. functions.invoke solo dice "non-2xx status code":
// el estado y el motivo reales están en la respuesta (error.context).
export const invocarAdmin = async (body) => {
  const { data, error } = await supabase.functions.invoke('admin-panel', { method: 'POST', body });
  if (!error) return data;

  const detalle = await error.context?.json?.().catch(() => null);
  // Mismo texto que devuelve supabase/functions/admin-panel (una prueba lo comprueba)
  if (detalle?.error === ERROR_CUENTA_PROPIA) throw errorApp('err_own_account');
  if (detalle?.error) console.warn('admin-panel:', detalle.error);
  throw Object.assign(error, { status: error.context?.status });
};

export const ROLES = ['user', 'tester', 'admin'];
export const FILTROS = ['all', 'suspended', ...ROLES];

const CUMPLE = {
  all: () => true,
  suspended: (u) => u.active === false,
  user: (u) => (u.role || 'user') === 'user',
  tester: (u) => u.role === 'tester',
  admin: (u) => u.role === 'admin',
};

// Sin mayúsculas ni acentos: "jose" encuentra a "José"
const simple = (texto) => (texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export const mismoTexto = (a, b) => simple(a) !== '' && simple(a) === simple(b);

export const filtrarUsuarios = (usuarios, filtro, busqueda) => {
  const buscado = simple(busqueda);
  return usuarios.filter((u) => CUMPLE[filtro](u) && simple(`${u.nombre ?? ''} ${u.email ?? ''}`).includes(buscado));
};

// Siempre sobre todas las cuentas: no cambian al filtrar ni al buscar
export const contarUsuarios = (usuarios) =>
  Object.fromEntries(FILTROS.map((filtro) => [filtro, usuarios.filter(CUMPLE[filtro]).length]));
