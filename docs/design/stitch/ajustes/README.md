<!-- description: Carátula de referencia de /ajustes (U-009.1): pantallas de Stitch, medidas verificadas, tokens reales y diferencias a corregir al implementar. -->
<!-- context: Referencia visual para U-009.2 en adelante. No es una maqueta fiel ni se copia tal cual. -->

# Ajustes (`/ajustes`) — carátula de referencia

Pantallas de Stitch para la issue **U-009.1**. Sirven para discutir composición y
jerarquía; la implementación se hace con los componentes, tokens y CSS Modules
del proyecto.

## Proyecto y pantallas

- **Proyecto Stitch:** `projects/14083377722476727818` — *PianoMentor AI — Ajustes*
  (privado, creado por MCP para esta issue; no reutiliza el proyecto
  `91769299213639956` ni el tema "Acoustic Intelligence").
- **Escritorio:** `projects/14083377722476727818/screens/97a4bd7e8b30484e9b32b24a4e93c5c7`
  — *PianoMentor AI - Ajustes*, 2560×2908 (2× de 1280×1454).
- **Móvil:** `projects/14083377722476727818/screens/314ca94112264f21aa702077b3457bf1`
  — *PianoMentor AI - Ajustes (Móvil)*, 780×3916 (2× de 390×1958).

Archivos locales:

| Archivo | Contenido |
|---|---|
| `desktop.png` | Captura de escritorio |
| `desktop.html` | Export HTML limpio de Stitch (Tailwind CDN) |
| `mobile.png` | Captura móvil |
| `mobile.html` | Export HTML limpio de Stitch |

El HTML que devuelve la API llega envuelto en `{ "dataString": ... }`; los
`.html` de esta carpeta ya están desenvueltos y se abren directamente en el
navegador.

## Qué cubre la carátula

- Escritorio: header fijo (72 px) con "Opciones" activo, sidebar fijo de 260 px
  con el grupo **TU CUENTA** y el grupo **ADMINISTRACIÓN** (con candado), y
  footer fijo (56 px).
- Móvil: header compacto (56 px) con hamburguesa, selector de sección en lugar
  del sidebar, y footer fijo (48 px).
- Contenido: tarjeta **Cuenta** completa (avatar, correo bloqueado, nombre,
  color de avatar, contraseña, cerrar sesión y zona peligrosa) y tarjeta
  **Práctica** (modo espera, modo al abrir, velocidad inicial, reducir
  animaciones, colores por mano). En móvil, además, el bloque de administración
  bloqueado.
- Las demás secciones solo aparecen como entradas de navegación: su contenido se
  diseña al implementarlas.

## Medidas verificadas

Comprobadas en Chromium sobre el HTML exportado, no estimadas:

| Medida | Escritorio | Móvil |
|---|---|---|
| Header | 72 px, `fixed` | 56 px, `fixed` |
| Footer | 56 px, `fixed` | 48 px, `fixed` |
| Sidebar | 260 px, `sticky top-72` | — (selector de 54 px) |
| Contenido | máx. 980 px, padding 40/32 px | 390 px, padding 56/16/64 px |
| Tarjeta | radio 12 px, padding 24 px, borde 1 px | radio 14 px, padding 16 px |
| Ítem de sidebar | 40 px de alto, 10×12 px | — |
| Ítem admin | 36 px de alto | 36 px |

- Sin scroll horizontal ni en 390 px ni en escritorio.
- El contenido no queda tapado por header ni footer: `main` reserva 56 px
  arriba y 64 px abajo en móvil, y 40 px abajo en escritorio.
- Jerarquía de encabezados: `h1` Ajustes, `h2` Cuenta / Práctica / Administración.

## Color y tipografía

La paleta se acerca a la identidad real, pero el export usa nombres de Tailwind.
Al implementar, sustituir por los tokens de `globals.css`:

| Uso | Stitch | Token real |
|---|---|---|
| Fondo | `#071424` | `--bg` `#0c1829` |
| Panel / tarjeta | `#101c2d` | `--panel` `#0f1a2e` |
| Borde | `--outline-variant/40` | `--line` `#1a2a47` |
| Texto | `#d7e3fb` | `--text` `#e8eefb` |
| Texto secundario | `#aeb9d0` | `--text-soft` `#aeb9d0` |
| Acento | `#f5a623` | `--gold` `#f5a623` |
| Título | EB Garamond 40/30 px | `--font1` (Gabriola) |
| Cuerpo | Manrope | `--font2` |

- EB Garamond es **sustituto** de Gabriola: el catálogo de Stitch no incluye la
  fuente de sistema de Windows. En la app el título va con `--font1`.
- Los iconos son Material Symbols; en la app se usan mascarillas SVG de
  `/assets/icons/*.svg` (o se añaden los que falten con el mismo patrón).

## Componentes que se reutilizan

- `AppHeader` + `MainNav` (con "Opciones" convertido en `Link`) y `AppFooter`.
- `UserAvatar` para la fila de perfil y el color de burbuja.
- Patrón de `AuthSignInModal` para foco, `Esc` y confirmaciones.
- Botones, campos y `switch` existentes; nada de estilos inline nuevos: los
  ajustes visuales van por `data-*` en `<html>` y tokens (U-009.6).

## Diferencias y límites a corregir

- El ítem activo del sidebar se distingue solo por color y barra dorada; en la app
  debe llevar además `aria-current="page"` (el export no lo trae).
- El pie del export dice **2025**; la app debe usar el año real.
- Falta el enlace **Feedback** en el pie (la app lo tiene).
- Objetivos táctiles por debajo de 44 px en el móvil: botones de icono (28 px),
  enlaces del pie (16 px) y filas admin (36 px). En implementación, subir los
  clicables a 44 px; las filas admin bloqueadas pueden quedarse si no son
  interactivas.
- La carátula no resuelve el estado "sin sesión" ni el error de guardado; son
  requisitos de U-009.2/U-009.4, no del diseño.
- No se diseña el resto de secciones ni el CRUD de pistas (fuera de alcance).
