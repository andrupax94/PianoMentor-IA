// description: Estado de la franja de partitura (B-037.2): desplegada o colapsada.
// context: Módulo puro, mismo patrón que wait-mode-store (useSyncExternalStore en ScoreStrip, PlaybackArea y el modo inmersivo del layout). Vive en memoria: al recargar vuelve colapsada (decisión de B-037).

const listeners = new Set<() => void>();

/** Snapshot inmutable para useSyncExternalStore (referencia estable). */
let state: ScoreStripState = { expanded: false };

export interface ScoreStripState {
  /** Con true la franja está desplegada y activa el modo inmersivo (footer oculto, header burbuja). */
  expanded: boolean;
}

/** Lee el estado de la franja. */
export function getScoreStripSnapshot(): ScoreStripState {
  return state;
}

/** Se suscribe a los cambios; devuelve la baja. */
export function subscribeScoreStrip(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Despliega o colapsa la franja; avisa solo cuando cambia. */
export function setScoreStripExpanded(next: boolean): void {
  if (next === state.expanded) return;
  state = { expanded: next };
  for (const listener of listeners) listener();
}

/** Cambia al estado opuesto. */
export function toggleScoreStrip(): void {
  setScoreStripExpanded(!state.expanded);
}

/** Vuelve al estado inicial (solo tests: el estado es de módulo). */
export function resetScoreStrip(): void {
  state = { expanded: false };
  listeners.clear();
}
