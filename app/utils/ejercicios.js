import catalogo from '../../assets/data/ejercicios.json';

// Catálogo incluido en la app: filtrar y buscar no necesita conexión.
// Datos: exercises-dataset (MIT, ver assets/data/ejercicios-LICENCIA.txt).
// Los GIF se piden a ExerciseDB: solo uso no comercial y con crédito visible.
export const URL_CREDITO = 'https://ascendapi.com';
export const urlGif = (id) => `https://static.exercisedb.dev/media/${id}.gif`;

export const CATEGORIAS = {
  chest: { es: 'Pecho', en: 'Chest' },
  back: { es: 'Espalda', en: 'Back' },
  arms: { es: 'Brazos', en: 'Arms' },
  shoulders: { es: 'Hombros', en: 'Shoulders' },
  legs: { es: 'Piernas', en: 'Legs' },
  core: { es: 'Core', en: 'Core' },
  cardio: { es: 'Cardio', en: 'Cardio' },
};
export const EQUIPOS = {
  body: { es: 'Peso corporal', en: 'Body weight' },
  dumbbell: { es: 'Mancuernas', en: 'Dumbbells' },
  barbell: { es: 'Barra', en: 'Barbell' },
  cable: { es: 'Polea', en: 'Cable' },
  machine: { es: 'Máquina', en: 'Machine' },
  band: { es: 'Banda', en: 'Band' },
  kettlebell: { es: 'Kettlebell', en: 'Kettlebell' },
  ball: { es: 'Pelota', en: 'Ball' },
  other: { es: 'Otros', en: 'Other' },
};
export const MUSCULOS = {
  pectorals: { es: 'Pectorales', en: 'Pectorals' },
  'serratus anterior': { es: 'Serrato', en: 'Serratus' },
  lats: { es: 'Dorsales', en: 'Lats' },
  'upper back': { es: 'Espalda alta', en: 'Upper back' },
  traps: { es: 'Trapecio', en: 'Traps' },
  spine: { es: 'Lumbares', en: 'Lower back' },
  biceps: { es: 'Bíceps', en: 'Biceps' },
  triceps: { es: 'Tríceps', en: 'Triceps' },
  forearms: { es: 'Antebrazos', en: 'Forearms' },
  delts: { es: 'Deltoides', en: 'Delts' },
  'levator scapulae': { es: 'Cuello', en: 'Neck' },
  glutes: { es: 'Glúteos', en: 'Glutes' },
  quads: { es: 'Cuádriceps', en: 'Quads' },
  hamstrings: { es: 'Femorales', en: 'Hamstrings' },
  calves: { es: 'Pantorrillas', en: 'Calves' },
  adductors: { es: 'Aductores', en: 'Adductors' },
  abductors: { es: 'Abductores', en: 'Abductors' },
  abs: { es: 'Abdominales', en: 'Abs' },
  'cardiovascular system': { es: 'Cardio', en: 'Cardio' },
};

// Otras formas de llamar a lo mismo, según el nombre en inglés o el músculo
const SINONIMOS = [
  [/push[- ]?up/, 'lagartija plancha de pecho'],
  [/lunge/, 'desplante estocada'],
  [/split squat/, 'bulgara'],
  [/row\b/, 'remada'],
  [/pull[- ]?up|chin[- ]?up/, 'barra fija pull up chin up'],
  [/\bfly/, 'cristos flyes'],
  [/calf|calves/, 'gemelo pantorrilla'],
  [/hamstring|leg curl/, 'isquiotibial femoral'],
  [/lateral raise/, 'vuelos'],
  [/jump rope/, 'comba cuerda'],
  [/dumbbell/, 'pesa'],
  [/kettlebell/, 'pesa rusa'],
  [/band/, 'liga elastica'],
  [/deadlift/, 'dead lift'],
  [/skull|french press/, 'frances rompecraneos'],
  [/\babs\b/, 'abdomen'],
  [/\bbody$/, 'casa calistenia sin'],
];

const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VACIAS = new Set(['de', 'del', 'con', 'en', 'a', 'al', 'el', 'la', 'los', 'las', 'para', 'y', 'the', 'with', 'on', 'and', 'of']);
const singular = (palabra) => (palabra.length > 4 ? palabra.replace(/(on|al|or|ul)es$/, '$1').replace(/s$/, '') : palabra);
const palabrasDe = (texto) => normalizar(texto).split(/[^a-z0-9]+/).filter((p) => p && !VACIAS.has(p));

let indice = null; // se crea en la primera búsqueda
let vocabulario = null;
const prepararIndice = () => {
  if (indice) return;
  indice = new Map(catalogo.map((e) => {
    const etiquetas = [CATEGORIAS[e.categoria], EQUIPOS[e.equipo], MUSCULOS[e.musculo]].flatMap((x) => [x.es, x.en]).join(' ');
    const base = `${e.en} ${e.musculo} ${e.equipo}`.toLowerCase();
    const extra = SINONIMOS.filter(([patron]) => patron.test(base)).map(([, texto]) => texto).join(' ');
    const nombre = palabrasDe(`${e.es} ${e.en}`);
    const zona = palabrasDe([CATEGORIAS[e.categoria], MUSCULOS[e.musculo]].flatMap((x) => [x.es, x.en]).join(' '));
    return [e.id, { nombre, zona, todas: [...new Set([...nombre, ...palabrasDe(`${etiquetas} ${extra}`)])], largo: palabrasDe(e.es).length }];
  }));
  vocabulario = [...new Set([...indice.values()].flatMap((x) => x.todas))];
};

const distancia = (a, b) => {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) {
      nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    fila = nueva;
  }
  return fila[b.length];
};

// Comienzos de palabra que valen para lo escrito. Si no existe ninguno, los más parecidos (erratas).
const alternativas = (escrita) => {
  const palabra = singular(escrita);
  if (vocabulario.some((v) => v.startsWith(palabra))) return [palabra];
  if (palabra.length < 4) return [];
  let mejor = palabra.length < 7 ? 1 : 2;
  let parecidas = [];
  for (const v of vocabulario) {
    const d = distancia(palabra, singular(v));
    if (d < mejor) parecidas = [];
    if (d <= mejor) { mejor = d; parecidas.push(singular(v)); }
  }
  return parecidas;
};

const buscar = (lista, texto) => {
  const escritas = palabrasDe(texto);
  if (!escritas.length) return lista;
  prepararIndice();

  const buscadas = escritas.map(alternativas);
  const coincide = (palabras, opciones) => palabras.some((p) => opciones.some((o) => p.startsWith(o)));
  return lista
    .map((ejercicio, orden) => ({ ejercicio, orden, ...indice.get(ejercicio.id) }))
    .filter(({ todas }) => buscadas.every((opciones) => coincide(todas, opciones)))
    .map((x) => ({
      ...x,
      puntos: buscadas.reduce((n, opciones) => n + (coincide(x.zona, opciones) ? 2 : 0) + (coincide(x.nombre, opciones) ? 1 : 0), 0),
    }))
    // Primero los que trabajan esa zona, luego los que lo llevan en el nombre y,
    // a igualdad, los más básicos (nombre más corto)
    .sort((a, b) => b.puntos - a.puntos || a.largo - b.largo || a.orden - b.orden)
    .map(({ ejercicio }) => ejercicio);
};

// Aplica los filtros y dice qué opciones siguen dando resultados,
// para no ofrecer nunca una combinación vacía.
export const filtrarEjercicios = ({ texto = '', categoria = null, musculo = null, equipo = null } = {}) => {
  const base = buscar(catalogo, texto);
  const cumple = (e, filtros) => Object.entries(filtros).every(([campo, valor]) => !valor || e[campo] === valor);
  const disponibles = (campo, nombres, filtros) => {
    const hay = new Set(base.filter((e) => cumple(e, filtros)).map((e) => e[campo]));
    return Object.keys(nombres).filter((clave) => hay.has(clave));
  };
  return {
    ejercicios: base.filter((e) => cumple(e, { categoria, musculo, equipo })),
    musculos: disponibles('musculo', MUSCULOS, { categoria, equipo }),
    equipos: disponibles('equipo', EQUIPOS, { categoria, musculo }),
  };
};

export const obtenerEjercicio = (id) => {
  const ejercicio = catalogo.find((e) => e.id === id);
  if (!ejercicio) return null;
  // Es el archivo más grande: se carga solo al abrir el primer detalle
  const pasos = require('../../assets/data/ejercicios-pasos.json');
  return { ...ejercicio, pasos: pasos[id] };
};
