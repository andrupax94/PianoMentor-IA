<!-- description: Regla general de revisión manual y visto bueno del proyecto: checklist transversal aplicable a cualquier vertical y plantilla de checklist específica por issue. -->
<!-- context: Fuente única de los checks manuales antes de dar por cerrada una issue; se complementa con la sección «Revisión para el visto bueno» de cada docs/issues/<ID>/<ID>.md. -->

# Revisión manual y visto bueno

Esta guía es la **regla general del proyecto** para revisar cualquier cambio, no solo los de una vertical o rama concreta. Los tests automáticos demuestran que el código hace lo que dice; esta lista cubre lo que solo se ve usando la app: que el flujo se entiende, que no se rompe en móvil, que los estados raros son honestos y que la documentación y el Project quedan al día.

## Cómo se usa

1. **Cada issue añade su propia lista específica.** En `docs/issues/<ID>/<ID>.md` (subissue incluida) debe existir una sección `## Revisión para el visto bueno` con pasos concretos: qué ruta abrir, qué control pulsar y qué resultado se espera. Si la issue toca UI o comportamiento visible, los pasos deben poder seguirlos alguien que no escribió el código.
2. **La lista general de abajo se pasa siempre**, marcando como «No aplica» lo que no toque (por ejemplo, backend en un cambio solo de estilos) y explicando brevemente por qué.
3. **El visto bueno se da cuando ambas listas están revisadas.** Mientras quede una casilla manual sin revisar, la issue puede estar en Review o en implementación, pero no se marca Done ni se integra en `main` salvo que el usuario lo pida expresamente.
4. **Se deja constancia.** Al cerrar la revisión, anota en la issue la fecha, el commit revisado y cualquier salvedad o seguimiento pendiente. Si un fallo encontrado no se arregla en la misma issue, se registra como issue o nota de seguimiento en vez de darla por buena.
5. **Los cambios de reglas generales van a `main`.** Si esta guía o `AGENTS.md` cambian en una vertical, la fusión en `main` debe llevar también esos cambios para que apliquen a todas las ramas.

## Checklist general

### 1. Alcance y criterios de aceptación

Comprueba que lo implementado coincide con lo pedido en la issue y en sus subissues, sin colar trabajo de otras issues ni dejar fuera un criterio de aceptación sin justificar. Lee primero «Alcance» y «Fuera de alcance»: si algo se pospuso, debe quedar escrito como pendiente honesto en la propia issue, no disimulado. Si el comportamiento cambió respecto a lo planificado, actualiza `PLAN.md` o la issue correspondiente antes de pedir el visto bueno.

### 2. Funcionamiento en escritorio y móvil

Prueba el flujo completo en un navegador real en escritorio y en un ancho de móvil (alrededor de 375 px), no solo con tests. En escritorio mira que nada se solape con el header, el footer, la burbuja del chat o la barra de aplicar; en móvil comprueba que no aparece scroll horizontal, que los controles siguen siendo pulsables y que el contenido principal se desplaza entre header y footer sin ocultarlos. Si la issue añade algo táctil, verifica que no dependa de hover ni de un ratón.

### 3. Persistencia y recarga

Si el cambio guarda algo (backend, `localStorage`, cookie o URL), aplica los cambios, recarga la página y comprueba que se conserva y se aplica antes de la primera pintura cuando corresponda, sin parpadeos ni volver a valores por defecto. Prueba también con un valor corrupto o ausente en `localStorage` y con almacenamiento bloqueado o modo privado si aplica: la app debe caer a valores por defecto sin romperse. Si hay datos de más de un usuario o de más de un worktree, confirma que no se mezclan entre sesiones.

### 4. Estados de carga, vacío y error

Recorre los estados que no son el camino feliz: mientras carga, cuando no hay datos y cuando la petición falla. Los mensajes deben ser comprensibles y honestos, sin jerga interna ni promesas que no se cumplen, y el layout no debe saltar ni quedarse bloqueado. Comprueba que un error se puede cerrar o reintentar, que un vacío explica qué hacer a continuación y que los avisos temporales desaparecen cuando toca.

### 5. Accesibilidad y teclado

Navega el flujo solo con teclado (Tab, Shift+Tab, Enter, Escape) y comprueba que el foco es visible en todo momento, que el orden de tabulación tiene sentido y que los diálogos atrapan y devuelven el foco correctamente. Verifica que los controles tienen nombre accesible, rol y estado (`aria-checked`, `aria-expanded`, `aria-pressed`), que los mensajes de estado o error se anuncian si hace falta y que el contraste de textos, bordes y foco es legible. Si activas «Alto contraste» o «Reducir animaciones», confirma que siguen funcionando sin romper el layout.

### 6. Apariencia, tokens y assets

Respeta la identidad visual del proyecto (tema oscuro navy y oro, tipografías y tokens de `globals.css`, Tailwind v4 y CSS Modules), sin introducir frameworks CSS nuevos ni estilos inline nuevos donde ya hay tokens. Revisa que los colores, radios y espaciados salen de tokens o clases existentes y que el cambio se ve bien tanto en escritorio como en móvil. Comprueba que cualquier ruta a `public/assets/**` copia el casing exacto del fichero real porque producción es case-sensitive, y que no se han añadido fuentes o imágenes externas sin justificarlo.

### 7. Sesión, permisos y datos sensibles

Si la ruta o acción requiere sesión, entra sin sesión y comprueba que redirige o bloquea como debe; entra con una cuenta normal y con una admin para verificar que cada una ve solo lo que le corresponde. No deben aparecer datos personales, correos, tokens, claves ni rutas privadas en pantalla, consola, logs, capturas ni documentación. Si el cambio toca privacidad, consentimiento o tratamiento de datos, revisa que se mantiene lo que dicen los documentos legales y las reglas RGPD del proyecto.

### 8. Rendimiento, consola e hidratación

Abre la página con la consola de desarrollo visible y recorre el flujo: no deben salir errores rojos, warnings de hidratación de React/Next ni peticiones fallidas repetidas. Si hay animaciones, bucles `requestAnimationFrame`, intervalos o listeners, comprueba que se limpian al desmontar y que no re-renderizan el árbol en cada frame. Observa que la interacción se siente fluida, que no hay saltos de layout ni parpadeos al navegar entre rutas y que la app sigue respondiendo en una pestaña en segundo plano.

### 9. Backend y datos (si aplica)

Si el cambio toca API o base de datos, verifica que las migraciones son ordenadas e idempotentes y que una base existente sigue funcionando tras aplicarlas, sin perder datos. Los contratos deben mantener compatibilidad con el frontend (o actualizar ambos lados a la vez), los errores deben devolver códigos estables y los endpoints protegidos deben comprobar identidad y permisos. Prueba el flujo real contra el backend local del worktree y confirma que el frontend muestra los errores del backend sin romperse.

### 10. Tests automatizados y tipado

Antes de pedir revisión, ejecuta la suite que afecte al cambio (pytest para backend, Vitest para frontend) y comprueba que no has roto tests de otras verticales. Añade o actualiza tests para el comportamiento nuevo, incluyendo los casos límite que hayas tocado, y pasa `npx tsc --noEmit` en el frontend anotando solo los errores preexistentes ajenos al cambio. Si un test falla por un problema previo del entorno, déjalo escrito con evidencia en la issue en vez de ocultarlo.

### 11. Documentación y arquitectura

Actualiza `docs/issues/<ID>/<ID>.md` con el estado real, lo hecho y lo que queda pendiente, sin marcar como terminado lo que aún no lo está. Si añades, mueves o cambias el propósito de un fichero, actualiza `docs/architecture/files.csv` y regenera `ARCHITECTURE.md` con `python docs/architecture/generate_architecture.py`; si cambia una decisión de arquitectura, añade o actualiza su ADR. Revisa el diff generado para que solo contenga cambios de tus ficheros y no cabeceras o entradas ajenas.

### 12. Git, rama y cierre

Trabaja en tu worktree y tu rama `work/<vertical>`, con commits claros y sin mezclar cambios de otras verticales; no integres en `main` sin permiso explícito del usuario. Antes de terminar, comprueba `git status` limpio, sube la rama a `origin` y verifica que el estado de la issue y del GitHub Project refleja la realidad (Review mientras falte la revisión manual, Done solo cuando esté revisada y aceptada). Deja en la respuesta final un resumen breve de lo hecho, la verificación automática y los pendientes.

## Plantilla para la lista específica de una issue

Copia este bloque en `docs/issues/<ID>/<ID>.md` y sustituye los ejemplos por pasos reales de esa issue:

```markdown
## Revisión para el visto bueno

> Aplicar también la checklist general de `docs/REVISION.md`.

- [ ] Abrir <ruta> y comprobar que <resultado esperado>.
- [ ] Pulsar <control> y verificar que <efecto>; recargar y comprobar que se conserva.
- [ ] Repetir en móvil (~375 px): sin scroll horizontal y controles pulsables.
- [ ] <Caso de error o vacío concreto>.
```
