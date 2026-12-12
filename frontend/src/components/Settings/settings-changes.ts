// description: Cambios pendientes de una sección de ajustes: mapa de valores tocados y comparación contra lo guardado, sin DOM ni red.
// context: U-009.4; base reutilizable del botón «Aplicar cambios». Cada sección guarda en `pending` solo lo que ha tocado y compara con su estado guardado; si nada difiere, la barra no se muestra.

/** Valores editables de una sección (nombre, color, etc.), indexados por campo. */
export type SettingsChangeMap = Record<string, string>;

/**
 * true si algún campo pendiente difiere del valor guardado. Una sección sin
 * cambios (o con el mismo valor reeleccionado) devuelve false y oculta el botón.
 */
export function hasSettingsChanges(
  pending: SettingsChangeMap,
  saved: SettingsChangeMap,
): boolean {
  return Object.entries(pending).some(([field, value]) => saved[field] !== value);
}
