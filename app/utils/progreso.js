import { ultimosDias } from './fechas';
import { historialDe } from './registros';

const numero = (valor) => Number(valor) || 0;

// Lo mejor de cada día en un ejercicio, del más antiguo al más nuevo
export const progresoDe = (registros, clave) => {
  const dias = new Map();
  for (const r of historialDe(registros, clave)) {
    if (!r.fecha) continue;
    const dia = dias.get(r.fecha) ?? { fecha: r.fecha, rm: 0, peso: 0, reps: 0, series: [] };
    dia.rm = Math.max(dia.rm, numero(r.pr_calculado_1rm));
    dia.peso = Math.max(dia.peso, numero(r.peso_kg));
    dia.reps = Math.max(dia.reps, numero(r.repeticiones));
    dia.series.push(r);
    dias.set(r.fecha, dia);
  }
  return [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
};

// Con peso corporal, peso y 1RM son siempre 0: solo tienen sentido las repeticiones
export const medidasDe = (dias) => (dias.some((d) => d.peso > 0) ? ['rm', 'peso'] : ['reps']);

// Marcas redondas para el eje, que cubren todos los valores
export const escala = (valores) => {
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const rango = max - min || Math.max(max * 0.2, 2);
  const base = 10 ** Math.floor(Math.log10(rango / 3));
  const paso = [1, 2, 2.5, 5, 10].map((n) => n * base).find((p) => p >= rango / 3);
  const inicio = Math.max(0, Math.floor((max === min ? min - rango / 2 : min) / paso) * paso);
  const marcas = [inicio];
  while (marcas.at(-1) < max || marcas.length < 3) marcas.push(marcas.at(-1) + paso);
  return marcas.map((m) => Math.round(m * 100) / 100);
};

export const fechaCorta = (fecha, idioma) => {
  const dia = new Date(`${fecha}T12:00:00`);
  const otroAno = dia.getFullYear() !== new Date().getFullYear();
  return dia.toLocaleDateString(idioma, { day: 'numeric', month: 'short', ...(otroAno && { year: 'numeric' }) });
};

// "Hoy", "Ayer", "Miércoles" si fue esta semana, o "28 sep"
export const fechaHumana = (t, fecha, idioma, hoy = new Date()) => {
  const i = ultimosDias(hoy).findIndex((d) => d.fecha === fecha);
  if (i === 0) return t('today');
  if (i === 1) return t('yesterday');
  return i > 1 ? ultimosDias(hoy)[i][idioma] : fechaCorta(fecha, idioma);
};
