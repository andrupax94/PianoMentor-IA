---
name: piano-mentor-architecture
description: Mantenimiento de la arquitectura de PianoMentor AI. Usar al documentar archivos nuevos, mover módulos, registrar o sustituir una decisión (ADR), o actualizar ARCHITECTURE.md, architecture_base.md o docs/architecture/files.csv. Regenera ARCHITECTURE.md desde la base + filetree real + CSV.
---
<!-- description: Skill de arquitectura: regenerar ARCHITECTURE.md desde base + CSV + filetree. -->
<!-- context: Cargar al documentar archivos o estructura; ejecuta el script. -->

```powershell
python docs/architecture/generate_architecture.py --write --dry-run  # previsualizar
python docs/architecture/generate_architecture.py --write            # aplicar + regenerar
```

Omitidos automáticamente: `*.json` (rompería contratos), `.gitkeep`, `LICENSE`, `files.csv`, `ARCHITECTURE.md` (generado) y rutas inexistentes. Tras aplicar, ejecutar los tests del área tocada y revisar el diff (debe ser +2 líneas de cabecera por archivo).

> **Deriva conocida (2026-10-23):** `--write --dry-run` marca ~184 ficheros porque las descripciones del CSV evolucionaron sin re-propagarse. No lanzar `--write` global dentro de un cambio funcional: hacerlo en un commit propio, con el árbol limpio, y comprobar que el diff solo toca cabeceras.

> **Lección dura (2026-12-07, cabeceras multilínea):** `--write` sustituye SOLO las líneas que matchean `description:`/`context:`; si la cabecera original era multilínea (comentario `/* … */` de CSS que continúa en las líneas siguientes), las líneas de continuación quedaban **sueltas fuera del comentario nuevo** y el build moría con `Parsing CSS source code failed` (ocurrió en `PlaybackArea.module.css`, `NoteFallGrid.module.css`, `ChatSpotlight.module.css` — este último sin git de donde recuperar). El script HOY traga la continuación hasta el `*/` (fix en `apply_header`), pero queda la disciplina:
>
> 1. Antes de `--write` global: `--write --dry-run` y mirar SIEMPRE el diff de los ficheros con `git diff` antes de aceptarlo; cualquier línea colgada que empiece por texto suelto = cabecera multilínea mal tragada.
> 2. Nunca lanzar `--write` global con ficheros SIN TRACKER en el árbol (p. ej. la vertical de otro chat): si rompe su cabecera no hay `git checkout` que los recupere. Excluirlos a mano o esperar al commit del otro chat.
> 3. Tras `--write`: `npm run build` (o `python -m compileall`) SIEMPRE, porque la rotura solo se detecta al compilar.
> 4. En CSS Modules: las clases del selector de cabecera no aplican (es comentario), pero el resto del selector de REGLAS con `:global()` debe llevar DENTRO de `:global()` todo lo que nombra clases del DOM ajeno (Verovio), o CSS Modules las renombra y la regla nunca matchea (ocurrió con `g.chord:has(g.note:hover) g.note`).

## Reglas del script

- Nunca modifica `architecture_base.md` ni `files.csv`; solo escribe `ARCHITECTURE.md`.
- Es reejecutable: siempre reconstruye los anexos desde la base, sin duplicarlos.
- Omite ruido del filetree: `.git`, `__pycache__`, `node_modules`, `.next`, `venv`, `*.pyc`, `*.skill`, contenido volátil de `data/` (conserva `.gitkeep`).
- Avisa en consola si una ruta del CSV ya no existe en disco, salvo las de `docs/issues/`: una Issue sin documento local es un caso válido, no un error.

## Checklist antes de entregar

- [ ] La base sigue siendo la fuente manual y el final solo añade anexos.
- [ ] Cada archivo nuevo o movido tiene su fila en `files.csv`.
- [ ] Si la decisión es arquitectónica, existe su ADR (o el que la sustituye) en `docs/decisions/`.
- [ ] Se ejecutó el script y `ARCHITECTURE.md` contiene el filetree actualizado.
- [ ] No se editó `ARCHITECTURE.md` directamente.


## Lecciones de sincronizacion (B-032)

- El dry-run reporta `[escribiria]` si la cabecera del fichero (colapsada a una linea por `one_line`) no coincide con el CSV. Para que una fila reporte `[igual]`, el fichero debe tener la cabecera en una sola linea (sin saltos extra).
- Filas basura `f,"r","o"` pueden aparecer en `files.csv`; filtrarlas antes de sincronizar. Restaurar desde HEAD y reescribir limpio si aparecen.
- Los ficheros nuevos de una vertical deben insertarse en `files.csv` (no solo modificarse). Verificar con el dry-run que todas las filas tocadas reporten `[igual]`.
