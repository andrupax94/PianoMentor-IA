// description: Vista previa de posicion durante el scrub de la partitura (2026-12-27): ScoreStrip publica mientras arrastra la x bajo la aguja convertida a segundos de posicion (escala del schedule) y NoteFallGrid la lee por frame para adelantar/retroceder la cascada con suavizado, sin tocar el motor hasta soltar. Incluye scrubEasePosition (easing exponencial puro) y un store de modulo que solo avisa al cambiar activo/inactivo (no re-renderiza por frame).
// context: Dev-only no: es UI de estudio. La matematica pura vive aqui y se testea en node; los listeners solo reaccionan al cambio null <-> numero.

/** Constante de tiempo (s) con la que la cascada alcanza la posicion del scrub. */
export const SCRUB_EASE_TAU_S = 0.08;

/** Umbral (s) para dar por terminado el suavizado al volver a la posicion del motor. */
export const SCRUB_EASE_EPS_S = 0.005;

/** Easing exponencial de `from` hacia `to` en `dt_s` segundos. */
export function scrubEasePosition(
  from: number,
  to: number,
  dt_s: number,
  tau_s: number = SCRUB_EASE_TAU_S,
): number {
  if (!(dt_s > 0) || !(tau_s > 0)) return from;
  const alpha = 1 - Math.exp(-dt_s / tau_s);
  return from + (to - from) * alpha;
}

let previewPosition_s: number | null = null;
const listeners = new Set<() => void>();

/** Publica la posicion (segundos de schedule) que la cascada debe previsualizar; null la suelta. */
export function setScoreScrubPreview(position_s: number | null): void {
  const next = position_s !== null && Number.isFinite(position_s) ? position_s : null;
  const wasActive = previewPosition_s !== null;
  previewPosition_s = next;
  const active = next !== null;
  // Solo avisa al cambiar activo/inactivo: el valor se lee por frame en el rAF.
  if (active !== wasActive) {
    for (const listener of listeners) listener();
  }
}

/** Posicion de vista previa activa (null si no se esta arrastrando). */
export function getScoreScrubPreview(): number | null {
  return previewPosition_s;
}

/** ¿Hay scrub activo? Snapshot booleano estable para useSyncExternalStore. */
export function isScoreScrubPreviewActive(): boolean {
  return previewPosition_s !== null;
}

export function subscribeScoreScrubPreview(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Estado inicial (tests). */
export function resetScoreScrubPreview(): void {
  previewPosition_s = null;
  listeners.clear();
}
