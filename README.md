# Kinetic 🏋️‍♂️

App de Android para registrar entrenamientos en el gimnasio y ver cómo progresas. Hecha con React Native y Expo, en español e inglés.

## Qué hace

- **Registro rápido:** guarda peso, repeticiones y series, con los datos de la última vez a mano.
- **Rutinas:** crea las tuyas o repite el último entrenamiento.
- **Progreso:** historial, gráficas por ejercicio, récords y meta de días por semana.
- **Biblioteca:** más de 1300 ejercicios con instrucciones.
- **Calculadora** de repetición máxima (1RM).
- **Gimnasios cercanos** según tu ubicación.
- **Notificaciones:** recordatorio diario y resumen semanal. Se apagan desde el perfil.
- **Cuenta opcional al empezar:** se pide al guardar un entrenamiento o buscar gimnasios. Se entra con correo o con Google.
- **Panel de administración** para gestionar cuentas.

## Tecnologías

| Parte | Herramienta |
|---|---|
| App | React Native 0.88 y Expo SDK 58 (JavaScript) |
| Cuentas, base de datos y fotos | Supabase |
| Código de servidor | Supabase Edge Functions (TypeScript) |
| Búsqueda de gimnasios | TomTom |
| Compilaciones y actualizaciones | EAS Build y EAS Update |
| Pruebas | Jest y PGlite, en GitHub Actions |

## Empezar

Hace falta Node.js 22.

1. `npm install`
2. Copiar `.env.example` como `.env` y rellenar los valores.
3. Pedir `google-services.json` al equipo y ponerlo en la raíz. Solo hace falta para compilar la app de Android.
4. `npm start`

`.env` y `google-services.json` no se suben al repositorio. Las variables `EXPO_PUBLIC_*` van dentro de la app y cualquiera puede leerlas: ahí nunca debe ir una clave secreta.

## Comprobar los cambios

| Comando | Qué revisa |
|---|---|
| `npm test` | Pantallas y lógica de la app |
| `npm run test:db` | Permisos y reglas de la base, en un Postgres en memoria |
| `npm run lint` | Estilo y errores comunes |
| `npm run typecheck` | Tipos |

GitHub Actions ejecuta lo mismo en cada subida a `dev` y en cada pull request.

## Carpetas

| Carpeta | Contenido |
|---|---|
| `app/` | Pantallas, componentes y textos (`i18n.js`) |
| `assets/` | Iconos y catálogo de ejercicios |
| `supabase/migrations/` | Cambios de la base de datos, en orden |
| `supabase/functions/` | Panel de administración y notificaciones |
| `tests/` | Pruebas de la app y de la base |
| `database/` | Scripts SQL antiguos, solo como referencia: no ejecutarlos |
| `documentacion/` | Documentos del proyecto |

## Publicar cambios

### Cambios normales

Pantallas, textos, arreglos e imágenes llegan sin reinstalar, con EAS Update. La app los descarga al abrirse y los aplica la siguiente vez que arranca, o antes con el botón del aviso.

1. `npm run actualizar:pruebas -- --message "qué cambia"` y comprobarlo en el emulador (perfil `emulador`).
2. `npm run actualizar:publico -- --message "qué cambia"` lo envía a los usuarios.

### Cambios nativos

La versión de Expo, las librerías con código nativo, los permisos y el icono necesitan un APK nuevo.

1. Subir `version` en `app.json` y `package.json`. Es obligatorio: evita que una actualización llegue a un APK que no puede ejecutarla.
2. `eas build --platform android --profile preview`.
3. Crear una Release en GitHub con la etiqueta `vX.Y.Z` y el archivo `kinetic.apk`. La app avisa en Inicio a quien tenga una versión anterior.

Las variables `EXPO_PUBLIC_*` de las actualizaciones salen del entorno `preview` de EAS, no del `.env` local. Si cambian, actualizarlas en los dos sitios.

### Base de datos y funciones

1. Crear la migración en `supabase/migrations/` y pasar `npm run test:db`.
2. `npx supabase db push --linked` la aplica en producción.
3. `npx supabase functions deploy <nombre>` publica una función. Si usa algo nuevo de la base, la migración va antes.

Las claves del servidor se guardan en los secretos de las funciones o en Vault, nunca en el repositorio ni en las tareas programadas.

## Entrar con Google

El botón aparece solo cuando Google está activado en el servidor; no hace falta otro APK.

1. En Google Cloud, crear un cliente OAuth de tipo **Aplicación web**. Su URI de redirección es la *Callback URL* que muestra Supabase en **Authentication > Providers > Google**.
2. Publicar la pantalla de consentimiento (en modo prueba solo entran los correos de la lista).
3. En esa misma página de Supabase, activar Google y pegar el ID y el secreto del cliente. El secreto no va en el repositorio.
4. En el mismo proyecto de Google Cloud, crear otro cliente de tipo **Android** con el paquete `com.kinetic` y la huella SHA-1 de la firma (`eas credentials`). Con él se elige la cuenta en el teléfono; sin él se abre el navegador. Al publicar en Google Play hay que añadir un cliente más con la huella de Play.

## Créditos

Los datos de los ejercicios derivan de [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (licencia MIT, en `assets/data/ejercicios-LICENCIA.txt`). Las animaciones tienen su propio crédito dentro de la app, que no se debe quitar.
