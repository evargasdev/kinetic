import { supabase } from '../supabaseClient';
import { errorApp } from './errores';
import { fechaLocalISO } from './fechas';
import { claveDeRegistro, elegirDeRegistro } from './registros';

export const MAX_EJERCICIOS = 30; // igual que la tabla (supabase/migrations/*_rutinas.sql)
export const MAX_NOMBRE = 60;
const COLUMNAS = 'id, nombre, ejercicios';

// Un ejercicio de rutina usa las mismas claves que un registro,
// así que sirven las funciones de registros.js (nombre, zona, clave...)
export const paraRutina = (elegido) => ({
  ejercicio_api_id: elegido.id ?? elegido.idAntiguo ?? null,
  nombre_ejercicio: elegido.original,
});

// Los ejercicios de un día, sin repetir y en el orden en que se hicieron
export const ejerciciosDeSesion = (registros) => {
  const vistos = new Map();
  [...registros]
    .sort((a, b) => (a.creado_el || '').localeCompare(b.creado_el || ''))
    .forEach((r) => { if (!vistos.has(claveDeRegistro(r))) vistos.set(claveDeRegistro(r), paraRutina(elegirDeRegistro(r))); });
  return [...vistos.values()].slice(0, MAX_EJERCICIOS);
};

// El último día entrenado antes de hoy, para repetirlo como si fuera una rutina.
// null si no hay, si hoy ya se terminó o si hoy se está haciendo otra cosa.
export const paraRepetir = (registros, hoy = new Date()) => {
  const fechaHoy = fechaLocalISO(hoy);
  const fecha = registros.reduce((ultima, r) => (r.fecha && r.fecha < fechaHoy && r.fecha > ultima ? r.fecha : ultima), '');
  if (!fecha) return null;
  const ejercicios = ejerciciosDeSesion(registros.filter((r) => r.fecha === fecha));
  const deHoy = registros.filter((r) => r.fecha === fechaHoy);
  const { hechos, siguiente } = avanceDeRutina({ ejercicios }, deHoy);
  return !deHoy.length || (hechos > 0 && siguiente) ? { fecha, ejercicios } : null;
};

// Qué ejercicios de la rutina ya están registrados ese día y cuál toca
export const avanceDeRutina = (rutina, sesion) => {
  const hechos = new Set(sesion.map(claveDeRegistro));
  const pasos = rutina.ejercicios.map((ejercicio) => {
    const clave = claveDeRegistro(ejercicio);
    return { ejercicio, clave, hecho: hechos.has(clave) };
  });
  return { pasos, hechos: pasos.filter((p) => p.hecho).length, siguiente: pasos.find((p) => !p.hecho)?.ejercicio ?? null };
};

export const cargarRutinas = async () => {
  const { data, error } = await supabase.from('rutinas').select(COLUMNAS).order('nombre');
  if (error) throw error;
  return data ?? [];
};

// El dueño lo pone la base (auth.uid()), no la app
export const guardarRutina = async ({ id, nombre, ejercicios }) => {
  const datos = { nombre: nombre.trim(), ejercicios };
  const tabla = supabase.from('rutinas');
  const consulta = id ? tabla.update(datos).eq('id', id) : tabla.insert(datos);
  const { data, error } = await consulta.select(COLUMNAS).maybeSingle();
  if (error) throw error;
  if (!data) throw errorApp('routine_not_found');
  return data;
};

export const borrarRutina = async (id) => {
  const { data, error } = await supabase.from('rutinas').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw errorApp('routine_not_found');
};
