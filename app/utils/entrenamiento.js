// Convierte y valida los datos de una serie. Devuelve null si no son válidos.
// Acepta coma decimal ("72,5") y peso 0 (ejercicios con peso corporal).
export const leerSerie = ({ series, repeticiones, peso }) => {
  const datos = {
    series: parseInt(series, 10),
    repeticiones: parseInt(repeticiones, 10),
    peso_kg: parseFloat(String(peso).replace(",", ".")),
  };
  if (!(datos.series > 0) || !(datos.repeticiones > 0) || !(datos.peso_kg >= 0)) return null;

  // 1RM estimado con la fórmula de Epley
  const unRM = datos.peso_kg * (1 + datos.repeticiones / 30);
  return { ...datos, pr_calculado_1rm: parseFloat(unRM.toFixed(2)) };
};
