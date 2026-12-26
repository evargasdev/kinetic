import { fechaLocalISO } from './fechas';
import { claveDeRegistro, volumenDe, zonasDeRegistro } from './registros';

const DIA = 24 * 60 * 60 * 1000;
// Las fechas AAAA-MM-DD se leen en UTC: restarlas da días exactos
const diasEntre = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);

const conDias = (registros, hoy) => {
  const fechaHoy = fechaLocalISO(hoy);
  return registros
    .filter((r) => r.fecha)
    .map((r) => ({ r, hace: diasEntre(r.fecha, fechaHoy) }))
    .filter(({ hace }) => hace >= 0);
};

// Últimos 7 días (hoy incluido) frente a los 7 anteriores.
export const resumenSemana = (registros, hoy = new Date()) => {
  const lista = conDias(registros, hoy);
  const actual = lista.filter(({ hace }) => hace < 7);
  const anterior = lista.filter(({ hace }) => hace >= 7 && hace < 14);
  const volumen = (filas) => Math.round(filas.reduce((suma, { r }) => suma + volumenDe(r), 0));

  // Récord: supera el mejor 1RM anterior del mismo ejercicio. La primera vez no cuenta.
  const mejores = new Map();
  const conRecord = new Set();
  [...lista]
    .sort((a, b) => b.hace - a.hace || (a.r.creado_el || '').localeCompare(b.r.creado_el || ''))
    .forEach(({ r, hace }) => {
      const clave = claveDeRegistro(r);
      const marca = Number(r.pr_calculado_1rm) || 0;
      const mejor = mejores.get(clave);
      if (mejor !== undefined && marca > mejor && hace < 7) conRecord.add(clave);
      mejores.set(clave, Math.max(mejor ?? 0, marca));
    });

  const [ahora, antes] = [volumen(actual), volumen(anterior)];
  return {
    dias: new Set(actual.map(({ r }) => r.fecha)).size,
    volumen: ahora,
    volumenAnterior: antes,
    cambio: antes > 0 ? Math.round(((ahora - antes) / antes) * 100) : null,
    records: conRecord.size,
  };
};

// En empate gana la primera: los grupos grandes van antes
const ZONAS = ['legs', 'back', 'chest', 'shoulders', 'arms', 'core'];
const DIAS_PARA_DESCANSAR = 6;

// La zona que más tiempo lleva sin entrenarse, o descanso tras 6 días seguidos.
// `dias` es null si esa zona no se ha entrenado nunca.
export const sugerirZona = (registros, hoy = new Date()) => {
  const lista = conDias(registros, hoy);
  if (!lista.length) return { tipo: 'inicio', zona: null };

  const entrenados = new Set(lista.map(({ hace }) => hace));
  let seguidos = 0;
  for (let dia = entrenados.has(0) ? 0 : 1; entrenados.has(dia); dia++) seguidos++;
  if (seguidos >= DIAS_PARA_DESCANSAR) return { tipo: 'descanso', zona: 'cardio', dias: seguidos };

  const ultima = new Map();
  for (const { r, hace } of lista) {
    for (const zona of zonasDeRegistro(r)) ultima.set(zona, Math.min(ultima.get(zona) ?? Infinity, hace));
  }
  const zona = ZONAS.reduce((mejor, z) => ((ultima.get(z) ?? Infinity) > (ultima.get(mejor) ?? Infinity) ? z : mejor));
  return { tipo: 'zona', zona, dias: ultima.get(zona) ?? null };
};
