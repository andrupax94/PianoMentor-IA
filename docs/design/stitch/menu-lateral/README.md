# Menú lateral (hamburguesa responsive) — exploración con Stitch

Proyecto Stitch: `projects/13602807418125952953` — *PianoMentor AI — Menú lateral*
(proyecto `PROJECT_DESIGN`, creado el 2026-12-29).

Sistema de diseño generado por Stitch para este proyecto: `assets/80fd5d6c192a4115bdacdd46b92ff0f4`
(*PianoMentor AI*, oscuro, navy `#070e1c` / `#0a1220`, oro `#f2ca50` / `#f5a623`, azul acero
`#83a9d2`, Manrope + JetBrains Mono). Es una aproximación fiel a la identidad real; la fuente
definitiva sigue siendo `globals.css` y `tailwind.config.js`.

## Variantes generadas (390×844, móvil)

| Variante | Pantalla Stitch | Captura | HTML |
|---|---|---|---|
| A — Editorial sidebar refinado | `projects/13602807418125952953/screens/be9a8d81cb8840efbff6c5d60f1b2cc6` | `variantA-editorial.png` | `variantA-editorial.html` |
| B — Panel flotante cristal | `projects/13602807418125952953/screens/75e652d9342b48e3827cf98b5980c520` | `variantB-cristal.png` | `variantB-cristal.html` |
| C — Teclado editorial | `projects/13602807418125952953/screens/dd4e13e6f93047a8838a4655d2f5da67` | `variantC-teclado.png` | `variantC-teclado.html` |

Galería para compararlas: abrir `index.html` en el navegador.

## Notas

- Los tres ejemplos muestran el mismo contenido: cabecera con hamburguesa/X, logo y estado MIDI;
  panel abierto desde la izquierda bajo el header con el fondo oscurecido; grupos EXPLORAR (Aprender,
  Biblioteca, Docs), TU CUENTA (Progreso con «Pronto», Opciones) y AYUDA (Contacto); pie con estado
  MIDI y versión.
- Son **referencia exploratoria** para elegir dirección de diseño. No se copia su HTML ni se
  adoptan fuentes ajenas: la adaptación final se hará con los componentes y tokens del proyecto
  (Manrope y JetBrains Mono ya son locales en el APK).
- Stitch añade detalles inventados para la demo (nombre de teclado «Yamaha P-45», tarjeta de
  «Invitado», portada en «Ahora suena»); no implican datos ni funcionalidad reales.

## Dirección elegida (2026-12-29)

Se adaptó al `NavDrawer` real una mezcla: **diseño general de B** (tarjeta de usuario en el tope,
filas en píldora con icono circular, activo en degradado dorado y estado MIDI como badge) pero con
el **panel rectangular pegado a la izquierda** (sin margen ni esquinas redondeadas, como el drawer
actual), más el **mini reproductor «Ahora suena» de C** con carátula, título y botón play/pausa
conectado al mismo motor del transporte (en la portada; en docs/ajustes/library no hay motor y solo
queda el badge MIDI). Todo con tokens de `globals.css` y la utilidad Tailwind
`bg-surface-container-lowest` de las sidebars de docs/ajustes; el estado MIDI es real
(`describeMidiState` sobre `midi-store`), no el «Yamaha P-45» de la demo.
