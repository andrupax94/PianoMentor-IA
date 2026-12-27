// description: Estado de la franja de partitura (B-037.2): expanded con setScoreStripExpanded y toggleScoreStrip, mismo patrón que wait-mode-store (useSyncExternalStore, snapshot inmutable). Vive en memoria; desde 2026-12-27 arranca DESPLEGADA (petición del usuario): la partitura es visible por defecto, con su modo inmersivo.
// context: B-037.2; lo consumen ScoreStrip (toggles y cuerpo) y el modo inmersivo, que ScoreStrip aplica escribiendo html[data-immersive].

const listeners = new Set<() => void>();

/** Snapshot inmutable para useSyncExternalStore (referencia estable). */
let state: ScoreStripState = { expanded: true };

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
  state = { expanded: true };
  listeners.clear();
}
