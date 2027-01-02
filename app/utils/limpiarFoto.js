// Quita los datos ocultos de una foto (ubicación, fecha, modelo del teléfono) sin tocar
// la imagen. Android los copia al recortar y las fotos de perfil son públicas.
const JPEG_FUERA = new Set([0xe1, 0xed, 0xfe]); // EXIF y XMP, IPTC, comentarios
const PNG_FUERA = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const unir = (trozos) => {
  const salida = new Uint8Array(trozos.reduce((total, t) => total + t.length, 0));
  let en = 0;
  for (const t of trozos) { salida.set(t, en); en += t.length; }
  return salida.buffer;
};

const limpiarJpeg = (b) => {
  const trozos = [b.subarray(0, 2)];
  let i = 2;
  // Hasta 0xda (empieza la imagen) o algo que no se entiende: el resto va tal cual
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    const fin = i + 2 + b[i + 2] * 256 + b[i + 3];
    if (!JPEG_FUERA.has(b[i + 1])) trozos.push(b.subarray(i, fin));
    i = fin;
  }
  trozos.push(b.subarray(i));
  return unir(trozos);
};

const limpiarPng = (b) => {
  const trozos = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const fin = i + 12 + b[i] * 2 ** 24 + b[i + 1] * 2 ** 16 + b[i + 2] * 256 + b[i + 3];
    if (!PNG_FUERA.has(String.fromCharCode(...b.subarray(i + 4, i + 8)))) trozos.push(b.subarray(i, fin));
    i = fin;
  }
  return unir(trozos);
};

export const limpiarFoto = (contenido) => {
  const b = new Uint8Array(contenido);
  if (b[0] === 0xff && b[1] === 0xd8) return limpiarJpeg(b);
  if (PNG.every((n, i) => b[i] === n)) return limpiarPng(b);
  return contenido;
};
