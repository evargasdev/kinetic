import catalogo from '../../assets/data/ejercicios.json';
import traducciones from '../../assets/data/traducciones.json';

// Los registros nuevos guardan el id y el nombre en inglés del catálogo.
// Los antiguos vienen de otra lista: se traducen con traducciones.json.
const limpiar = (texto) => (texto || '').toLowerCase().trim();
const porId = new Map(catalogo.map((e) => [e.id, e]));
const porNombre = new Map(catalogo.map((e) => [limpiar(e.en), e]));
const antiguos = new Map(Object.entries(traducciones).map(([en, es]) => [limpiar(en), es]));

const enCatalogo = (registro) => porId.get(registro.ejercicio_api_id) || porNombre.get(limpiar(registro.nombre_ejercicio)) || null;

export const claveDeRegistro = (registro) => enCatalogo(registro)?.id ?? limpiar(registro.nombre_ejercicio);

export const nombreDeRegistro = (registro, idioma) => {
  const ejercicio = enCatalogo(registro);
  if (ejercicio) return ejercicio[idioma];
  const original = registro.nombre_ejercicio || '';
  return (idioma === 'es' && antiguos.get(limpiar(original))) || original;
};

export const COLOR_ZONA = {
  chest: '#ffd166', back: '#88adff', legs: '#ff716c', shoulders: '#88ff88', arms: '#eeeef0', core: '#ffb86c', cardio: '#c9a7ff',
};

// Zona de los registros antiguos, deducida del nombre
const PISTAS = [
  ['chest', /pecho|press|chest|apertura|flexión/],
  ['back', /espalda|remo|row|dominada|pull/],
  ['legs', /pierna|sentadilla|squat|lunge|zancada|muerto|deadlift|pantorrilla/],
  ['shoulders', /hombro|elevación|raise|shoulder|deltoid/],
  ['arms', /bicep|curl|tricep|brazo|arm|extensión/],
  ['core', /abdom|crunch|sit-up|core|rueda|roller|dog/],
];
export const zonasDeRegistro = (registro) => {
  const ejercicio = enCatalogo(registro);
  if (ejercicio) return [ejercicio.categoria];
  const nombre = limpiar(registro.nombre_ejercicio);
  return PISTAS.filter(([, patron]) => patron.test(nombre)).map(([zona]) => zona);
};

// Lo que necesita el formulario, venga del catálogo o de un registro antiguo
export const elegirDelCatalogo = (e) => ({ clave: e.id, id: e.id, original: e.en, es: e.es, en: e.en, equipo: e.equipo });
export const elegirDeRegistro = (registro) => {
  const ejercicio = enCatalogo(registro);
  if (ejercicio) return elegirDelCatalogo(ejercicio);
  return {
    clave: claveDeRegistro(registro),
    id: null,
    idAntiguo: registro.ejercicio_api_id,
    original: registro.nombre_ejercicio,
    es: nombreDeRegistro(registro, 'es'),
    en: nombreDeRegistro(registro, 'en'),
    equipo: null,
  };
};

const masReciente = (a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.creado_el || '').localeCompare(a.creado_el || '');

// Registros anteriores de un ejercicio, del más nuevo al más viejo
export const historialDe = (registros, clave) => registros.filter((r) => claveDeRegistro(r) === clave).sort(masReciente);

// Último registro de cada ejercicio, sin repetir
export const ejerciciosRecientes = (registros, cantidad = 6) => {
  const vistos = new Map();
  for (const registro of [...registros].sort(masReciente)) {
    const clave = claveDeRegistro(registro);
    if (!vistos.has(clave)) vistos.set(clave, registro);
    if (vistos.size === cantidad) break;
  }
  return [...vistos.values()];
};

export const volumenDe = (r) => (Number(r.peso_kg) || 0) * (Number(r.repeticiones) || 0) * (Number(r.series) || 0);
export const redondear = (numero) => Math.round(numero * 10) / 10;

// Compara una serie con el historial: 'primera', 'record', 'mejora' o null
export const valorar = (datos, previos) => {
  if (!previos.length) return 'primera';
  const mejor = Math.max(...previos.map((r) => Number(r.pr_calculado_1rm) || 0));
  if (datos.peso_kg > 0 && datos.pr_calculado_1rm > mejor) return 'record';
  const anterior = previos[0];
  // Con peso corporal el volumen es siempre 0: se comparan las repeticiones
  const sinPeso = !datos.peso_kg && !Number(anterior.peso_kg);
  const total = (r) => (sinPeso ? r.repeticiones * r.series : volumenDe(r));
  return total(datos) > total(anterior) ? 'mejora' : null;
};

// "3 × 10 con 60 kg", o "con peso corporal" si no hay carga
export const resumenSerie = (t, r) => {
  const peso = Number(r.peso_kg) || 0;
  const datos = { sets: r.series ?? 1, reps: r.repeticiones, weight: peso };
  return peso ? t('set_summary', datos) : t('set_summary_body', datos);
};
