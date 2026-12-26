---
name: kinetic-ui
description: Guía de UX/UI de Kinetic (app React Native con Expo). Úsala siempre antes de crear, rediseñar o retocar una pantalla, componente, texto o flujo de la app, y al revisar cómo se ve o se siente.
---

# UX/UI en Kinetic

Quien la usa está en el gimnasio: de pie, cansado, con una mano y mirando el teléfono unos segundos. Cada pantalla debe resolverse rápido y dar una razón para volver.

## Proceso

1. Leer la pantalla actual y verla funcionando antes de tocarla.
2. Pasar `design:design-critique` para detectar problemas y `frontend-design` para la dirección visual. Para textos, `design:ux-copy`; para accesibilidad, `design:accessibility-review`. Si alguna no está instalada, seguir con esta guía.
3. Escribir en pocas líneas qué cambia y por qué. Un solo elemento memorable por flujo; lo demás, sobrio.
4. Implementar, abrirla a 412×915, mirar capturas y corregir. Comprobar también en inglés y a 360 px de ancho.
5. Probar los flujos con pruebas en `tests/app/`.

Esta guía manda sobre las otras si se contradicen: Kinetic ya tiene identidad propia.

## Principios

- **Menos teclear.** Rellenar con la última vez, ofrecer lo reciente primero y usar − / + (`Contador`). Repetir algo habitual no debe pasar de dos toques.
- **No cortar el flujo.** Tras guardar, ofrecer el siguiente paso en la misma ventana. Nada de `Alert` para decir que algo salió bien; `Alert` queda para errores y para confirmar borrados.
- **Motivar con datos reales.** Récords, última vez y volumen del usuario. Sin puntos, insignias ni frases vacías.
- **El botón dice lo que hace**, con los datos: "Guardar 3 × 10 con 60 kg".
- **Un fallo no borra lo escrito.** Explicar qué pasó y cómo seguir.
- **Una pantalla vacía invita a actuar** y explica qué aparecerá ahí.
- **Una sola lista de ejercicios:** `app/utils/ejercicios.js`. Los nombres guardados se muestran con `app/utils/registros.js`.

## Identidad

| Uso | Valor |
|---|---|
| Fondo / superficie / control | `#0c0e10` / `#171a1c` / `#24282c` |
| Texto principal / secundario | `#ffffff`, `#eeeef0` / `#aaabad` |
| Acción principal | `#88adff` con texto `#0c0e10` |
| Logro | `#88ff88`, solo para récords y mejoras |
| Peligro | `#ff716c` |
| Títulos y números | Lexend 700 / 800 |
| Texto | Manrope 400–700 |

- El elemento propio es la **barra con discos** (`BarraSesion`): cada ejercicio guardado añade un disco, con color por zona y altura por volumen. No repetirlo como adorno donde no represente datos.
- Solo se cargan Lexend 700/800 y Manrope 400/500/600/700; otro peso no se verá.

## Mínimos

- Texto de 13 px o más, y 15–16 en lo que se lee entrenando. Excepciones: 12 px en ejes de gráficas e insignias, 11 px en la barra de pestañas.
- Contraste de 4,5 o más sobre `#24282c`, también en textos de ejemplo e iconos. Grises como `#747578`, `#46484a` o `#555` solo valen para bordes y fondos. Lo vigila `tests/app/legibilidad.test.js`.
- Zona de toque de 44 px o más; 52 en los controles que se usan entrenando.
- Todo pulsable con `accessibilityRole` y nombre; todo campo con `accessibilityLabel`. El color nunca es la única señal.
- Animar solo en respuesta a una acción y respetar "reducir movimiento".
- Listas largas con `FlatList`, nunca dentro de un `ScrollView` vertical. En listas, GIF quietos (`autoplay={false}`).
- Textos en `app/i18n.js`, en español e inglés. Frases normales, sin mayúsculas sostenidas en pantallas nuevas.
- Mantener visible `CreditoEjercicios` donde salgan los GIF.
- Al probar con una cuenta real, no guardar datos: simular las escrituras.
