// Devuelve la fecha en formato YYYY-MM-DD según la zona horaria del teléfono.
// No usar toISOString(): convierte a UTC y en México (UTC-6) a partir de las
// 6 p. m. devuelve el día siguiente.
export const fechaLocalISO = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const DIAS = {
  es: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

// Los últimos 7 días, de hoy hacia atrás: no se registran entrenamientos a futuro.
export const ultimosDias = (hoy = new Date()) => Array.from({ length: 7 }, (_, i) => {
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - i, 12);
  return { fecha: fechaLocalISO(dia), es: DIAS.es[dia.getDay()], en: DIAS.en[dia.getDay()] };
});
