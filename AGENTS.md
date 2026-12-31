<!-- description: Instrucciones persistentes del entorno: terminal PowerShell 7.6, UTF-8 sin BOM y reglas del proyecto. -->
<!-- context: Leer antes de crear o sobrescribir archivos desde herramientas. -->

# Instrucciones persistentes de PianoMentor AI

## Terminal y codificación de archivos

- La terminal de las herramientas es PowerShell 7.6.6 (`pwsh.exe`, edición Core). Verificar con `$PSVersionTable.PSVersion` antes de apoyarse en un comportamiento concreto de versión.
- Requisito del proyecto: todo archivo de texto se guarda en **UTF-8 sin BOM**.
- En 7.6.6, `Set-Content -Encoding UTF8`, `Out-File -Encoding utf8` y la redirección `>` escriben UTF-8 sin BOM. Comprobado midiendo: en un fichero con `á` los primeros bytes son `195,161`; un BOM empezaría por `239,187,191`.
- Si se quiere garantía explícita, escribir UTF-8 sin BOM mediante .NET:

```powershell
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
```

- Al capturar la salida de un comando nativo (por ejemplo `gh`) para analizarla con otra herramienta, **no** usar `comando | python`: PowerShell transcodifica por la codificación de consola y destruye los caracteres no ASCII, que llegan como `?`. Capturar con redirección de `cmd`, que es passthrough de bytes puros:

```powershell
cmd /c "gh issue view 4 --json body --jq .body > %TEMP%\salida.json"
```

- Después de crear JSON, comprobar que Python puede leerlo con `encoding="utf-8"`.
- En Windows PowerShell 5.1 estas garantías no valían: `>` escribía UTF-16 con BOM y `@($json | ConvertFrom-Json)` anidaba el array. No asumir 5.1; si se detecta, tratar los ficheros con el método .NET y evitar los pipes entre comandos nativos.

## Proyecto

- Leer `README.md` antes de modificar la arquitectura o el comportamiento.
- Usar `PLAN.md` como fuente de verdad para cronograma y aceptación.
- Usar `ARCHITECTURE.md` como fuente de verdad para estructura, capas y contratos técnicos.
- Mantener el motor musical determinista separado de FastAPI, Next.js y el LLM.

## Revisión manual y visto bueno (2026-12-31)

- La lista general de revisión manual vive en `docs/REVISION.md` y aplica a **todo el proyecto**, no solo a una vertical o rama.
- Cada issue que toque UI o comportamiento visible debe añadir en su `docs/issues/<ID>/<ID>.md` una sección `## Revisión para el visto bueno` con pasos concretos (qué abrir, qué pulsar y qué se espera), y la revisión final combina esa lista específica con la general de `docs/REVISION.md`.
- No marcar una issue como Done ni integrar en `main` si quedan casillas manuales sin revisar, salvo que el usuario lo indique expresamente. Al revisar, anota fecha, commit y salvedades en la propia issue.
- Si cambian `docs/REVISION.md` o esta regla en una rama, la fusión en `main` debe llevar también esos cambios para que queden como regla general del proyecto.

## Casing de assets: el despliegue es case-sensitive (2026-12-11)

El desarrollo corre en **Windows (case-insensitive)** y el despliegue en el portátil
**Linux (case-sensitive)**: una referencia `/assets/icons/Info.svg` para el fichero
`info.svg` funciona en local y da **404 en producción** (y Googlebot puede indexar
ese 404: le pasó). Reglas:

- Las rutas a `public/assets/**` en código (ts/tsx/css) deben copiar el casing
  EXACTO del fichero real. Si dudas del casing, mira el directorio, no confíes en
  el autocompletado del editor.
- El guardián `frontend/src/lib/assets-case.test.ts` cruza cada referencia literal
  y los valores de las plantillas dinámicas (`icon: "X"` para
  `icons/${icon}.svg`) contra el listado real; lo pilla en local antes de que
  llegue al portátil. Si añades un asset nuevo, este test es el que te avisa.
- No configurar nginx case-insensitive para "arreglarlo": enmascara el desajuste,
  permite que convivan dos URLs para el mismo recurso y el SEO indexa la que no
  debe. El fix es en el código/referencia, no en el servidor.

## Varios chats en paralelo: un worktree y una rama por chat (2026-12-11)

Hay varios chats de agente trabajando el MISMO repositorio a la vez. Editar directamente
el árbol principal (`E:\Proyectos\PianoMentor IA`) está RETIRADO: ese árbol es solo el
**área de integración** (fusionar ramas + regenerar arquitectura), no de edición — con tres
chats editando a la vez, el `--write` global del generador de arquitectura contamina
cabeceras ajenas y genera cambios fantasma que nadie reconoce.

Cada chat edita en **su worktree y su rama** (creados el 2026-12-11 y persistentes):

| Chat (vertical) | Rama | Directorio |
|---|---|---|
| Partitura / cascada / teclado | `work/partitura` | `E:\Proyectos\PianoMentor-worktrees\partitura` |
| Chatbot / mentor | `work/chatbot` | `E:\Proyectos\PianoMentor-worktrees\chatbot` |
| Catálogo / portadas | `work/catalogo` | `E:\Proyectos\PianoMentor-worktrees\catalogo` |
| Settings / ajustes | `work/settings` | `E:\Proyectos\PianoMentor-worktrees\settings` |
| Móvil / Android | `work/movil` | `E:\Proyectos\PianoMentor-worktrees\movil` |

Los worktrees viven **junto al árbol principal, en el disco E**, no en el perfil de OpenCode en `C:` (2026-12-28): la raíz es `E:\Proyectos\PianoMentor-worktrees\<vertical>`, hermana de `E:\Proyectos\PianoMentor IA`. El plugin `.opencode/plugins/piano-mentor-worktrees/` crea las verticales nuevas ahí aunque OpenCode proponga una ruta bajo `C:`. La carpeta está fuera del repo, así que `.gitignore` no necesita cambios.

**Identifica tu worktree por el final del directorio (`…\<tu-vertical>`), nunca por un hash.**

Protocolo al empezar una sesión de TRABAJO (editar ficheros):

1. `tools.opencode.worktree_list` y busca el directorio que acabe en tu vertical
   (`…\partitura`, `…\chatbot`, `…\catalogo`). Si existe, NO lo recrees: es tuyo y sus
   commits persisten ahí. Si no existe todavía (vertical nueva), créalo con
   `worktree_create({ name: "<tu-vertical>" })`. El creador de ramas (plugin
   `.opencode/plugins/piano-mentor-worktrees/`) lo crea en
   `E:\Proyectos\PianoMentor-worktrees\<tu-vertical>`, deja la rama `work/<tu-vertical>`,
   copia `.env` y `frontend/.env.local` adaptados al par de puertos libre más bajo y
   genera un `.vscode/launch.json` mínimo con su combinación de depuración apuntando a
   esos puertos (y actualiza el `launch.json` agregado del árbol principal). Aun así,
   **siembra la cuenta admin en su BD** (ver «Cuenta admin en la BD de un worktree
   nuevo»), o `AUTOLOGIN` devolverá 401 con la BD vacía.
2. Entra en él y ponte en tu rama:
   `git -C "<tu worktree>" switch work/<tu-vertical>` (si la rama no existiera aún:
   `git switch -c work/<tu-vertical>`).
3. Muévete a él: `tools.opencode.session.move({ directory: "<tu worktree>" })` — desde
   ese momento TODAS las herramientas (leer, escribir, tests, commits) operan allí.
4. Antes de editar: `git fetch origin && git rebase origin/main` (o merge) para partir
   de lo último.
5. Commitea en TU rama y publica: `git push -u origin work/<tu-vertical>`.
6. Para integrar en `main`: rebase/merge de `origin/main` sobre tu rama y
   `git push origin work/<tu-vertical>:main` (si el push lo rechaza, no está al día:
   repite el paso 4). Tras fusionar, regenera la arquitectura UNA vez en el árbol
   principal (`python docs/architecture/generate_architecture.py`) y commitea si cambió.
7. Las sesiones que solo LEEN, preguntan o revisan no necesitan worktree.

Reglas del reparto:

- `docs/architecture/files.csv`: cada chat edita SOLO las filas de SUS ficheros.
- `generate_architecture.py --write`: solo con `--dry-run` previo, revisando el diff, y
  idealmente sobre ficheros propios; NUNCA global con ficheros ajenos sin commitear en el
  árbol (incidente del 2026-12-07: 34 ficheros truncados, y el churn de cabeceras de
  2026-12-11 que motivó este worktree).

## Puertos de desarrollo: un par fijo por vertical ACTIVA (2026-12-12)

Cada worktree tiene su `.env` de raíz y su `frontend/.env.local` (git-ignorados, con
secretos reales copiados del árbol principal) apuntando a SU par de puertos. Así dos
chats pueden tener la app levantada a la vez sin pisarse.

**Ciclo de vida: los puertos se reciclan.** Un par pertenece a la vertical mientras
está ACTIVA; cuando la vertical se da por finalizada (su rama fusionada en `main` y
sin trabajo pendiente), su par vuelve al pool y la SIGUIENTE vertical nueva toma el
par libre más bajo. Así el número de puertos usados nunca crece con el histórico:
con 99 verticales ya hechas, si solo hay 4 activas se siguen usando 4 pares.

Reglas:

1. Una vertical nueva NO estrena el siguiente par sin más: coge **el par libre más
   bajo** (recicla el de una vertical terminada si lo hay).
2. Antes de asignar un par reciclado, comprobar que los puertos están libres
   (`Get-NetTCPConnection -LocalPort N -State Listen`) — un servidor huérfano de la
   vertical anterior puede seguir vivo.
3. Al dar por finalizada una vertical: quitar SU fila de la tabla de abajo (queda
   el par como libre) y borrar su worktree (sus `.env` se van con él).
4. El par 3000/8000 NO se recicla: es fijo del árbol principal.
5. Los `.env` se reescriben con el par asignado. Al crear el worktree con
   `worktree_create`, el plugin de worktrees (`.opencode/plugins/piano-mentor-worktrees/`)
   elige el par libre más bajo (tabla de abajo + worktrees existentes + puertos
   escuchando), copia `.env` y `frontend/.env.local` adaptados y genera los
   `launch.json` descritos abajo. Nunca reutilizar los `.env` de la vertical anterior
   tal cual sin revisar.

### VS Code: `launch.json` por worktree y agregado en `main` (2026-12-28)

- **En cada worktree** su `.vscode/launch.json` solo tiene las configuraciones
  «Backend: uvicorn (depurar)» y «Frontend: next dev» (ocultas con
  `"presentation": { "hidden": true }`) y la combinación visible **«>>> Todo: back +
  front»**, con SUS puertos. En la lista de Run and Debug solo se ve esa combinación.
- **En el árbol principal** `.vscode/launch.json` agrega todas las verticales con
  worktree activo y `launch.json` propio: una combinación visible por árbol,
  `>>> Todo: <árbol> (<frontend>/<backend>)` (p. ej. `main (3000/8000)`,
  `catalogo (3003/8103)`), con las parejas backend/frontend ocultas debajo. Desde
  `main` se puede lanzar así cualquier rama con sus puertos; desde cada worktree solo
  la suya.
- El plugin regenera ambos al crear o borrar un worktree (`syncMainLaunchConfig`); si
  se cambia un `launch.json` de un worktree a mano, hay que volver a ejecutar
  `syncMainLaunchConfig` (o recrearlo) para refrescar el agregado de `main`.

Asignación ACTIVA (mantener al día; quitar la fila cuando la vertical termine):

| Vertical | Frontend (`next dev -p`) | Backend (`uvicorn --port`) |
|---|---|---|
| Árbol principal (integración) | 3000 | 8000 |
| partitura | 3001 | 8101 |
| chatbot | 3002 | 8102 |
| catalogo | 3003 | 8103 |

Arranque en un worktree (mismo patrón que `docs/DEMO_AGENT.md`, desde la raíz del
worktree):

```powershell
# backend (lee el .env de la RAIZ DEL WORKTREE: CORS apunta al 300X de arriba)
$env:PYTHONPATH = "$PWD\backend\src"
E:\Python312\python.exe -m uvicorn piano_mentor.main:app --port 810X

# frontend (lee frontend/.env.local: API/WS apuntan al 81XX de arriba)
Set-Location frontend; npm run dev -- -p 300X
```

Notas:

- Cada worktree tiene SU propia copia de los datos (`data/*.db` local y la BD del
  backend): las sesiones y piezas que crees en el 810X solo existen ahí. Es
  aislamiento a propósito — el servidor "bueno" para probar integrado es el árbol
  principal (3000/8000) o producción.
- `node_modules` y los caches (`.next`) son por worktree: la primera vez toca
  `npm ci` en `frontend/` del worktree.
- Los tests (vitest/pytest) NO necesitan servidores: es la verificación por
  defecto de los chats; los puertos son solo para verificación visual/navegador.

### Cuenta admin en la BD de un worktree nuevo (2026-12-12)

`AUTOLOGIN` no crea cuentas: inicia sesión con la fila que ya exista para
`ADMIN_EMAIL`. Un worktree recién creado tiene su `data/piano_mentor.db` vacía,
así que el autologin falla con 401 (`CredentialsSignin`) hasta sembrarla. Hazlo
una vez por worktree, desde su raíz y con sus `.env` ya copiados (el `connect()`
aplica las migraciones y deja el esquema al día):

```powershell
# Crea ADMIN_EMAIL como cuenta verificada (idempotente; no fija contraseña).
$env:PYTHONPATH = "$PWD\backend\src"
E:\Python312\python.exe -c "from piano_mentor.config import settings; from piano_mentor.database import connect, find_user_by_email, new_user_google; c=connect(); e=settings.admin_email.strip().lower(); r=find_user_by_email(c,e) or new_user_google(c, f'manual:{e}', e, 'Administrador (dev)', None); print('admin listo:', r['email'], 'verificado=', r['email_verified'])"
```

- Para probar con usuario: `AUTOLOGIN=true` en `.env` y
  `NEXT_PUBLIC_AUTOLOGIN=true` en `frontend/.env.local`.
- No copies `data/piano_mentor.db` del árbol principal en caliente: el backend
  trabaja en WAL y un `.db` copiado a mano puede quedar inconsistente. Si
  necesitas sus datos, para el backend de origen o usa la API de backup de
  SQLite; para verificar la UI basta la cuenta admin (el catálogo se siembra
  solo en el primer `GET /pieces`).
- La cuenta vive solo en la BD del worktree y desaparece al borrarlo.
- Para volver al modo anónimo: `AUTOLOGIN=false` y `NEXT_PUBLIC_AUTOLOGIN=false`
  en los `.env` del worktree, y reiniciar los servidores.

## Herramientas de diseño UI disponibles

- **Stitch MCP** (`tools.stitch.*`): genera pantallas y diseños UI a partir de texto/imagen y exporta HTML. Usarlo para crear nuevas pantallas o rediseñar flujos visuales; siempre dentro de un proyecto Stitch existente (o crear uno). El HTML generado es **referencia**: adaptarlo a los componentes React, tokens y reglas del proyecto, nunca copiarlo tal cual.
  - **Aviso de identidad:** el proyecto Stitch existente (`projects/91769299213639956`) usa un sistema de diseño auto-generado ("Acoustic Intelligence": tema claro, violeta, Epilogue/Plus Jakarta Sans/JetBrains Mono) que **NO coincide** con la identidad real (oscuro, navy+oro, Gabriola+Manrope). Sus pantallas son referencia **exploratoria**, no fiel. Ver `docs/design/stitch/README.md`. No adoptar ese tema ni esas fuentes en el frontend.
- **Browse (extensión del navegador real)**: disponible vía `tools.browse.*` tras ejecutar `irm https://opencode.ai/browse/install.ps1 | iex` y conectar la extensión. Permite controlar el Chrome del usuario con sus sesiones/cookies/extensiones: abrir URLs, leer snapshots, hacer clic, rellenar formularios, capturar pantallas, etc. Usarlo para verificar cambios de UI en el navegador real, leer páginas externas o probar flujos end-to-end. Requiere que el usuario tenga la extensión conectada; si no lo está, pedirle que la abra.
- **Skill `impeccable`**: revisión, auditoría, pulido y mejora de interfaces (UX, accesibilidad, responsive, tipografía, color, motion). Usarla antes de entregar cambios de frontend y para cualquier tarea de diseño/rediseño.
- **Skills legales (`rgpd`, `terms-of-service`)**: disponibles en `.agents/skills/`. Usarlas para cualquier tarea legal/compliance del proyecto (RGPD/LOPDGDD, privacidad, cookies/CMP, términos, aviso legal, derechos del interesado, transferencias). No sustituyen asesoría jurídica; marcar los textos como borrador para revisión legal.
- **Regla de layout (diseño):** en la mayoría de componentes de navegación/vistas (p. ej. documentación, legales), el **header y el footer deben estar siempre visibles**; el contenido principal se desplaza entre ellos. No ocultarlos ni sustituirlos por layouts mínimos.
- Ambas herramientas deben respetar las reglas del proyecto: **Tailwind v4** (tema de Stitch conectado) y tokens de `globals.css`, CSS Modules, trío `.tsx/.module.css/.types.ts` y la arquitectura. **Bootstrap está retirado del frontend** (2026-11-12): el layout nuevo va con Tailwind (grid/flex/gap) o CSS Modules. Impeccable no debe introducir frameworks CSS nuevos.
