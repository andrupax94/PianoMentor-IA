// description: Almacen del snapshot medido por el diagnostico de sincronia (plan A): ScoreStrip publica los mapas id->x/id->compas y las cajas tras cada medicion; el panel los consume donde este montado (franja o Depurar), y el boton «Limpiar y volver a medir» limpia el snapshot y pide re-medir via requestScoreDiagRemeasure.
// context: Mismo patron que score-strip-store (useSyncExternalStore, snapshot inmutable); vive en memoria y es DEV-ONLY. Publicar deduplica (medicion identica = sin aviso); dos juegos de listeners: datos (React) y re-medicion (ScoreStrip).

import type { MeasureBox } from "./score-scroll";

export interface ScoreDiagSnapshot {
  /** Incrementa en cada medición: identifica la tanda de datos. */
  stamp: number;
  /** id de nota → x pintada de su cabeza (coordenadas del canvas). */
  noteX: ReadonlyMap<string, number>;
  /** id de nota → índice del compás pintado que la contiene. */
  noteMeasure: ReadonlyMap<string, number>;
  /**
   * id de nota → índice de pentagrama DENTRO de su compás (0 = superior, la
   * mano derecha; 1 = inferior, la izquierda). Lo consume el pack de
   * sincronía para cruzar escritos contra el MIDI por mano (B-037.5).
   */
  noteStaff: ReadonlyMap<string, number>;
  /** Cajas de compás pintadas (coordenadas del canvas). */
  boxes: readonly MeasureBox[];
}

type Listener = () => void;

const dataListeners = new Set<Listener>();
/** Piden una nueva medición (el panel la solicita; ScoreStrip la atiende). */
const remeasureListeners = new Set<Listener>();

/** Snapshot inmutable para useSyncExternalStore (referencia estable). */
let snapshot: ScoreDiagSnapshot | null = null;

export function getScoreDiagSnapshot(): ScoreDiagSnapshot | null {
  return snapshot;
}

export function subscribeScoreDiag(listener: Listener): () => void {
  dataListeners.add(listener);
  return () => {
    dataListeners.delete(listener);
  };
}

/** ScoreStrip publica una tanda nueva de medidas; avisa solo si cambia algo. */
export function publishScoreDiag(
  noteX: ReadonlyMap<string, number>,
  noteMeasure: ReadonlyMap<string, number>,
  noteStaff: ReadonlyMap<string, number>,
  boxes: readonly MeasureBox[],
): void {
  const stamp = (snapshot?.stamp ?? 0) + 1;
  const next: ScoreDiagSnapshot = { stamp, noteX, noteMeasure, noteStaff, boxes };
  if (
    snapshot !== null &&
    snapshot.stamp === stamp - 1 &&
    sameKeys(snapshot.noteX, noteX) &&
    sameKeys(snapshot.noteMeasure, noteMeasure) &&
    sameKeys(snapshot.noteStaff, noteStaff) &&
    snapshot.boxes.length === boxes.length &&
    snapshot.boxes.every((box, i) => box.left === boxes[i].left && box.width === boxes[i].width)
  ) {
    return; // medición idéntica: sin ruido de re-render
  }
  snapshot = next;
  for (const listener of dataListeners) listener();
}

function sameKeys(a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>): boolean {
  if (a.size !== b.size) return false;
  for (const key of a.keys()) {
    if (!b.has(key)) return false;
  }
  return true;
}

/** Limpia el snapshot (el panel pasa a «sin datos» hasta la próxima medición). */
export function clearScoreDiag(): void {
  if (snapshot === null) return;
  snapshot = null;
  for (const listener of dataListeners) listener();
}

/** El panel pide volver a medir; ScoreStrip re-ejecuta su medición del SVG. */
export function requestScoreDiagRemeasure(): void {
  for (const listener of remeasureListeners) listener();
}

/** ScoreStrip se suscribe a las peticiones de re-medida; devuelve la baja. */
export function subscribeScoreDiagRemeasure(listener: Listener): () => void {
  remeasureListeners.add(listener);
  return () => {
    remeasureListeners.delete(listener);
  };
}

/** Vuelve al estado inicial (solo tests: el estado es de módulo). */
export function resetScoreDiag(): void {
  snapshot = null;
  dataListeners.clear();
  remeasureListeners.clear();
}
