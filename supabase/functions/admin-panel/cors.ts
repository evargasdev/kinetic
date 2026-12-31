// Solo afecta a navegadores: la app de Android no envía Origin y no usa CORS.
// Expo Web en desarrollo. Las webs publicadas se añaden, separadas por comas,
// en el secreto ORIGENES_WEB de la función.
const DESARROLLO = ['http://localhost:8081', 'http://localhost:19006'];

export function cabecerasCors(origen: string | null, publicados = ''): Record<string, string> {
  const permitidos = [...DESARROLLO, ...publicados.split(',').map((o) => o.trim()).filter(Boolean)];
  const cabeceras: Record<string, string> = { Vary: 'Origin' };
  if (!origen || !permitidos.includes(origen)) return cabeceras;
  return {
    ...cabeceras,
    'Access-Control-Allow-Origin': origen,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}
