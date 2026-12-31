Kinetic 🏋️‍♂️

Kinetic es una aplicación móvil moderna desarrollada con React Native y Expo, diseñada específicamente para optimizar la gestión de entrenamientos y el seguimiento de progreso en el gimnasio.

Este proyecto utiliza EAS (Expo Application Services) para un flujo de trabajo de integración y despliegue continuo (CI/CD), permitiendo generar compilaciones nativas de alta eficiencia.

🚀 Características Principales 

-Gestión de Rutinas: Creación y seguimiento de entrenamientos personalizados.

Interfaz Intuitiva: Diseño enfocado en la experiencia del usuario (UX) durante el ejercicio intenso.
-Compilación Multiplataforma: Optimizada para Android e iOS mediante el ecosistema Expo.

-Seguimiento de Progreso: Visualización de métricas de rendimiento físico.

🛠️ Tecnologías Utilizadas

-Framework: React Native

-Entorno: Expo (SDK 50+)

-Lenguaje: JavaScript / TypeScript

-Servicios de Build: EAS (Expo Application Services)

-Gestión de Estado: (Opcional: Redux / Context API)

📦 Publicar cambios

**Cambios normales** (pantallas, textos, arreglos, imágenes): se envían sin reinstalar, con EAS Update. La app los descarga al abrirse y los aplica la siguiente vez que arranca.

1. `npm run actualizar:pruebas -- --message "qué cambia"` y comprobarlo en el emulador (perfil `emulador`).
2. `npm run actualizar:publico -- --message "qué cambia"` lo envía a los usuarios.

**Cambios nativos** (versión de Expo, librerías con código nativo, permisos, icono): necesitan un APK nuevo.

1. Subir `version` en `app.json` y `package.json`. Es obligatorio: evita que una actualización llegue a un APK que no puede ejecutarla.
2. `eas build --platform android --profile preview`.
3. Crear una Release en GitHub con la etiqueta `vX.Y.Z` y el archivo `kinetic.apk`. La app avisa en Inicio a quien tenga una versión anterior.

Las variables `EXPO_PUBLIC_*` de las actualizaciones salen del entorno `preview` de EAS, no del `.env` local. Si cambian, actualizarlas en los dos sitios.

## Entrar con Google

El botón aparece solo cuando Google está activado en Supabase; no hace falta otro APK.

1. En Google Cloud, crear un cliente OAuth de tipo **Aplicación web** con esta URI de redirección: `https://vitpsypupghnknddmbjs.supabase.co/auth/v1/callback`.
2. Publicar la pantalla de consentimiento (en modo prueba solo entran los correos de la lista).
3. En Supabase, **Authentication > Providers > Google**: activarlo y pegar el ID y el secreto del cliente. El secreto no va en el repositorio.
4. En el mismo proyecto de Google Cloud, crear otro cliente de tipo **Android** con el paquete `com.kinetic` y la huella SHA-1 de la firma (`eas credentials`). Con él se elige la cuenta en el teléfono; sin él se abre el navegador. Al publicar en Google Play hay que añadir un cliente más con la huella de Play.
