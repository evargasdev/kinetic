// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Reglas pensadas para React Compiler, que la app no usa. Marcan patrones
    // válidos, como guardar un Animated.Value en un ref o cargar datos en un efecto
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
    },
  },
  {
    // Las Edge Functions corren en Deno (imports por URL) y usan `deno lint`
    ignores: ['dist/*', 'supabase/functions/**'],
  },
]);
