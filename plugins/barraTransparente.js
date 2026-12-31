const { withAndroidStyles } = require('expo/config-plugins');

// Android pone una franja clara o gris detrás de sus tres botones según el modo del teléfono.
// Kinetic es siempre oscura: se quita, y el fondo lo dibuja MyNav.
const NOMBRE = 'android:enforceNavigationBarContrast';

module.exports = (config) => withAndroidStyles(config, (cambios) => {
  const tema = cambios.modResults.resources.style.find((estilo) => estilo.$.name === 'AppTheme');
  tema.item = [
    ...(tema.item ?? []).filter((item) => item.$.name !== NOMBRE),
    { _: 'false', $: { name: NOMBRE, 'tools:targetApi': '29' } },
  ];
  return cambios;
});
