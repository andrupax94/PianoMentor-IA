<!-- description: Referencia visual de la Library (`/library`): exploración de Stitch en cuatro variantes y la adaptación elegida (Variante C) a los componentes y tokens reales. -->
<!-- context: Referencia de diseño; las capturas no son código de producción ni una maqueta fiel. -->

# Biblioteca (`/library`) — referencia de Variante C

Exploración de Stitch para la pantalla de biblioteca. La **Variante C (Vinyl
Showcase)** es la elegida por el usuario y se implementó adaptando los
componentes reales de `LibrarySection`, sin copiar el HTML de Stitch ni su tema.

## Proyecto y archivos

- **Proyecto Stitch:** `10263484280285190608` — *PianoMentor AI — Biblioteca musical*.
- **Galería local:** `index.html` (abre las cuatro capturas en el navegador).

| Archivo | Contenido |
|---|---|
| `base.png` | Base: lista con portadas medianas y panel de detalle a la derecha. |
| `variantA.png` | Variante A: estantería de tarjetas 5×2 con cabecera destacada. |
| `variantB.png` | Variante B: lista editorial con panel lateral fijo. |
| `variantC.png` | Variante C: hero de pieza seleccionada, barra, rejilla de portadas y paginación numerada. |

## Qué se adaptó de la Variante C

- Sin header, footer ni título visible «Library» de Stitch: solo el contenido
  central dentro del layout real.
- **Hero de detalle compacto** (`SongDetailPanel`): portada un 25 % más grande
  con un vinilo detrás que asoma un 30 % por la derecha, rótulo «Pieza
  seleccionada», título con `--font1` (Gabriola), compositor · subtítulo, cuatro
  estadísticas (tempo, duración, timing, notas), acciones «Reproducir en Piano»
  (botón dorado con icono inline en `currentColor`) y «Comenzar sesión de
  práctica», y la carga de MIDI detrás de su flag. Toda la caja usa la clase
  global `.cristal` con una sombra interior intensa en los bordes.
- **Barra en panel colapsable** (`LibraryToolbar`): oculta por defecto; se
  despliega con el botón de filtros situado en la esquina inferior derecha del
  hero. Contiene búsqueda + píldoras de estado en la primera fila y
  dificultad, duración, tempo y orden en la segunda, con clases `.cristal`.
- **Rejilla de tarjetas** (`SongTable` / `SongRow`): columnas compactas
  auto-ajustadas (la tarjeta queda un poco más ancha que la portada, como en
  Stitch), portada cuadrada de 170 px (+25 %) centrada con índice y botón
  circular de play/pausa superpuesto en la esquina inferior derecha, tarjeta
  en `.cristal` con padding reducido, título limitado a dos líneas con elipsis
  cuando es muy largo (sin altura reservada) y `title` nativo con el texto
  completo, subtítulo · compositor, badge de dificultad y badges de duración
  y tempo con iconos a la izquierda. «Mejor puntaje» queda oculto por ahora (a
  la espera de
  B-012/B-014) y el estado «Nueva» no se pinta; «En progreso» y «Dominada» sí
  aparecen superpuestos en la portada. La tarjeta seleccionada se marca en oro.
- **Paginación** (`TablePagination`): recuento a la izquierda y botones
  numerados con la página activa en oro.

## Límites y decisiones

- El orden por columnas de la tabla antigua se conserva completo en el
  desplegable «Ordenar por» de la barra (los diez órdenes y el orden del
  catálogo); la rejilla de tarjetas no pinta cabeceras de columna.
- Los datos reales mandan: mientras no haya evaluación se muestran `--`,
  `Nueva` y la barra de puntaje vacía, nunca cifras de ejemplo de Stitch.
- Se usan los tokens de `globals.css` (navy + oro, `--bg3` con el mosaico,
  `--font1`/`--font2`, CSS Modules) y las clases globales `.cristal` para las
  cajas, no las fuentes ni el tema claro/violeta de Stitch.
- El `h1` «Library» queda solo para lectores de pantalla (`sr-only`); el
  resumen de recuentos sigue visible encima del hero.
