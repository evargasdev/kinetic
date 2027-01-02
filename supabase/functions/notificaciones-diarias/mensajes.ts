export type Resumen = { push_token: string; dias: number; records: number };

const esDeExpo = (token: unknown) => typeof token === 'string' && token.startsWith('ExponentPushToken');

export const mensajesDiarios = (tokens: string[]) =>
  [...new Set(tokens)].filter(esDeExpo).map((to) => ({
    to,
    sound: 'default',
    title: '¡Es hora de moverte!',
    body: 'El sedentarismo no descansa, y nosotros tampoco. ¡Registra tu actividad de hoy en Kinetic!',
  }));

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export const mensajesSemanales = (resumenes: Resumen[]) =>
  resumenes.filter((r) => esDeExpo(r.push_token)).map(({ push_token: to, dias, records }) => ({
    to,
    sound: 'default',
    title: 'Tu semana en Kinetic',
    body: `Entrenaste ${contar(dias, 'día', 'días')}${records > 0 ? ` y superaste ${contar(records, 'récord', 'récords')}` : ''}.`,
  }));
