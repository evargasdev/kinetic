/* eslint-env jest */
import { limpiarFoto } from '../../app/utils/limpiarFoto';

const bytes = (...partes) => new Uint8Array(partes.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p))).buffer;
const texto = (buffer) => String.fromCharCode(...new Uint8Array(buffer));
const segmento = (marca, datos) => [0xff, marca, 0, datos.length + 2, ...[...datos].map((c) => c.charCodeAt(0))];
const bloque = (tipo, datos) => [0, 0, 0, datos.length, ...[...(tipo + datos)].map((c) => c.charCodeAt(0)), 1, 2, 3, 4];

test('JPEG: fuera la ubicación y los comentarios, la imagen queda igual', () => {
  const inicio = [0xff, 0xd8];
  const imagen = [0xff, 0xda, 0, 2, 9, 0xff, 0xe1, 7, 0xff, 0xd9];
  const foto = bytes(inicio, segmento(0xe0, 'JFIF'), segmento(0xe1, 'Exif GPS'), segmento(0xfe, 'nota'), segmento(0xdb, 'tabla'), imagen);
  expect(limpiarFoto(foto)).toEqual(bytes(inicio, segmento(0xe0, 'JFIF'), segmento(0xdb, 'tabla'), imagen));
});

test('PNG: fuera los textos y el EXIF', () => {
  const firma = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const foto = bytes(firma, bloque('IHDR', 'x'), bloque('eXIf', 'GPS'), bloque('tEXt', 'nota'), bloque('IDAT', 'img'), bloque('IEND', ''));
  expect(limpiarFoto(foto)).toEqual(bytes(firma, bloque('IHDR', 'x'), bloque('IDAT', 'img'), bloque('IEND', '')));
});

test('un archivo cortado o de otro tipo no falla', () => {
  expect(texto(limpiarFoto(bytes('RIFFwebp')))).toBe('RIFFwebp');
  expect(() => limpiarFoto(bytes([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 1]))).not.toThrow();
  expect(() => limpiarFoto(bytes([]))).not.toThrow();
});
