// Devuelve la fecha en formato YYYY-MM-DD según la zona horaria del teléfono.
// No usar toISOString(): convierte a UTC y en México (UTC-6) a partir de las
// 6 p. m. devuelve el día siguiente.
export const fechaLocalISO = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const DIAS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// Devuelve la fecha del día elegido en la semana actual, sin pasar de hoy:
// si el día elegido aún no llega (p. ej. viernes cuando hoy es martes),
// se usa el de la semana pasada para no registrar entrenamientos a futuro.
export const fechaDeDiaSemana = (dia, hoy = new Date()) => {
  let diferencia = DIAS.indexOf(dia) - hoy.getDay();
  if (diferencia > 0) diferencia -= 7;
  const fecha = new Date(hoy);
  fecha.setDate(hoy.getDate() + diferencia);
  return fechaLocalISO(fecha);
};
