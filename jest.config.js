// Zona horaria fija: detecta errores de fecha al pasar de local a UTC
process.env.TZ = 'America/Mexico_City';

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/app/**/*.test.js'],
  // La primera prueba de cada pantalla compila React Native si no hay caché
  testTimeout: 30000,
  setupFiles: ['<rootDir>/tests/app/setup.js'],
};
