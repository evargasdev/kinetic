/* eslint-env jest */
import fs from 'fs';
import path from 'path';

const raiz = path.join(__dirname, '../../app');
const lineas = fs.readdirSync(raiz, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .flatMap((f) => fs.readFileSync(path.join(raiz, f), 'utf8').split('\n').map((texto, i) => ({ sitio: `${f}:${i + 1}`, texto, archivo: f })));

const luminancia = (hex) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
};

test('textos e iconos se distinguen sobre el fondo más claro de la app', () => {
  const colores = lineas.flatMap(({ sitio, texto }) =>
    [...texto.matchAll(/(?<![A-Za-z])(?:color|placeholderTextColor)(?:: ?|=\{?)["'](#[0-9a-fA-F]{3,8})["']/g)].map((m) => ({ sitio, color: m[1] })));
  expect(colores.length).toBeGreaterThan(100);
  // Los casi negros van sobre botones claros
  const malos = colores.filter(({ color }) => luminancia(color) > 0.03 && contraste(color, '#24282c') < 4.5);
  expect(malos).toEqual([]);
});

test('no hay letra demasiado pequeña', () => {
  const malos = lineas.filter(({ texto, archivo }) => {
    const tamano = texto.match(/fontSize: ?([\d.]+)/)?.[1];
    return tamano && Number(tamano) < (archivo === 'MyNav.js' ? 11 : 12);
  });
  expect(malos).toEqual([]);
});

test('solo se usan los tipos de letra que carga App.js', () => {
  const app = fs.readFileSync(path.join(raiz, '../App.js'), 'utf8');
  const usadas = new Set(lineas.flatMap(({ texto }) => texto.match(/\b(?:Lexend|Manrope)_\w+/g) ?? []));
  expect([...usadas].filter((fuente) => !app.includes(fuente))).toEqual([]);
});
