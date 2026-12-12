// description: Mapa onset→x desde el timemap (plan B, B-037.5): cuando el reloj de Verovio
//   (duraciones escritas del MusicXML) NO coincide con la rejilla del motor (el MIDI), la
//   interpolación lineal por compás de scoreXAt y el oro por timemap crudo se desalinean
//   (Ase's Death: deriva +4.8 s cada 4 compases hasta 52.8 s, error de x hasta 1321 px).
//   Este módulo construye un mapa de ANCLAS por compás — verovioStart(k) contra
//   gridStart(k) — renormaliza cada onset del timemap a su instante de REJILLA (el compás
//   se comprime al tramo que el motor le da, conservando el ritmo escrito intra-compás) y
//   expone: la aguja interpolando entre las x pintadas de los onsets, la ventana de ids
//   para el oro y la inversa para la interacción. Sin timemap o sin anclas devuelve null
//   y los consumidores caen al comportamiento anterior (scoreXAt/timeAtX/timemap crudo).
// context: B-037.5 (issue #150). Puro y testeable sin DOM: recibe el timemap de
//   verovio-loader y las medidas que ScoreStrip ya publica (noteX/noteMeasure/boxes).
//   La deriva que mide el diagnóstico plan A queda como métrica de calidad de corpus.

import type { TimemapEntry } from "./score-diagnostics";
import type { MeasureBox } from "./score-scroll";

/** Un onset del timemap ya llevado al reloj de la rejilla. */
export interface OnsetAnchor {
  /** Instante de REJILLA (s, el reloj del motor). */
  t_s: number;
  /** xml:ids de las notas que EMPIEZAN aquí. */
  ids: readonly string[];
  /** x pintada de la cabeza más a la izquierda del onset (null sin medida). */
  x: number | null;
}

/** Anclas con x, garantizadas no-decrecientes en x (para interpolar y su inversa). */
export interface OnsetMap {
  anchors: readonly OnsetAnchor[];
  xAnchors: readonly { t_s: number; x: number }[];
}

/** Entrada de buildOnsetMap: los datos crudos que ScoreStrip ya tiene medidos. */
export interface OnsetMapInput {
  timemap: readonly TimemapEntry[];
  /** id de nota → compás pintado que la contiene. */
  noteMeasure: ReadonlyMap<string, number>;
  /** id de nota → x pintada de su cabeza. */
  noteX: ReadonlyMap<string, number>;
  /** Inicios de compás en segundos del motor. */
  starts_s: readonly number[];
  /** Cajas de compás pintadas. */
  boxes: readonly MeasureBox[];
  /** Fin de la pieza en segundos (para el último tramo). */
  end_s?: number;
}

/** Compás de una entrada del timemap: el de su primer id con compás pintado. */
function entryMeasure(entry: TimemapEntry, noteMeasure: ReadonlyMap<string, number>): number | null {
  for (const id of entry.on) {
    const measure = noteMeasure.get(id);
    if (measure !== undefined) return measure;
  }
  return null;
}

/**
 * Construye el mapa de anclas onset→(t rejilla, x pintada), o null sin datos.
 *
 * Renormalización: los puntos de control son (verovioStart(k), gridStart(k)) para cada
 * compás pintado con onsets, más un punto final (fin de la pieza en ambos relojes).
 * Entre puntos, lineal: el ritmo escrito intra-compás sobrevive comprimido al tramo
 * que la rejilla da a ese compás.
 */
export function buildOnsetMap(input: OnsetMapInput): OnsetMap | null {
  const { timemap, noteMeasure, noteX, starts_s, boxes, end_s } = input;
  if (timemap.length === 0 || starts_s.length === 0 || boxes.length === 0) return null;

  // verovioStart(k): primer instante del timemap con onsets en el compás k pintado.
  const measureCount = Math.min(starts_s.length, boxes.length);
  const verovioStartByMeasure = new Map<number, number>();
  const entriesByMeasure = new Map<number, TimemapEntry[]>();
  for (const entry of timemap) {
    const measure = entryMeasure(entry, noteMeasure);
    if (measure === null || measure >= measureCount) continue; // sin ancla: no renormalizable
    const current = verovioStartByMeasure.get(measure);
    if (current === undefined || entry.tstamp < current) {
      verovioStartByMeasure.set(measure, entry.tstamp);
    }
    const list = entriesByMeasure.get(measure);
    if (list === undefined) entriesByMeasure.set(measure, [entry]);
    else list.push(entry);
  }
  if (verovioStartByMeasure.size === 0) return null;

  // Puntos de control del mapa Verovio-ms → segundos-rejilla, ordenados por Verovio.
  const controls: { verovio_ms: number; grid_s: number }[] = [];
  for (const [measure, verovioMs] of [...verovioStartByMeasure.entries()].sort((a, b) => a[0] - b[0])) {
    controls.push({ verovio_ms: verovioMs, grid_s: starts_s[measure] });
  }
  // Punto final: fin de la pieza en ambos relojes. Verovio: último onset + el hueco
  // medio entre entradas (no sabemos cuánto suena la última nota; el hueco medio es
  // la mejor estimación barata). Rejilla: end_s o el fallback de scoreXAt (el último
  // compás dura lo que el anterior).
  const lastEntry = timemap[timemap.length - 1];
  const gaps: number[] = [];
  for (let i = 1; i < timemap.length; i += 1) {
    gaps.push(timemap[i].tstamp - timemap[i - 1].tstamp);
  }
  const avgGap = gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
  const verovioEnd = lastEntry.tstamp + Math.max(avgGap, 1);
  const lastMeasure = Math.min(measureCount, starts_s.length) - 1;
  const lastGridStart = starts_s[lastMeasure];
  const previousGridStart = starts_s[lastMeasure - 1];
  const lastFallbackSpan =
    previousGridStart !== undefined && previousGridStart < lastGridStart
      ? lastGridStart - previousGridStart
      : 0;
  const gridEnd = end_s !== undefined && end_s > lastGridStart ? end_s : lastGridStart + lastFallbackSpan;
  if (verovioEnd > controls[controls.length - 1].verovio_ms && gridEnd > controls[controls.length - 1].grid_s) {
    controls.push({ verovio_ms: verovioEnd, grid_s: gridEnd });
  }

  /** Verovio-ms → segundos-rejilla (lineal entre puntos de control; fuera de rango, saturado). */
  const gridSecondsFor = (verovioMs: number): number | null => {
    if (verovioMs <= controls[0].verovio_ms) {
      // Extrapolación hacia atrás con la pendiente del primer tramo (preroll).
      if (controls.length < 2) return controls[0].grid_s;
      const [a, b] = controls;
      const slope = (b.grid_s - a.grid_s) / (b.verovio_ms - a.verovio_ms);
      return a.grid_s + (verovioMs - a.verovio_ms) * slope;
    }
    let lo = 0;
    let hi = controls.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (controls[mid + 1].verovio_ms <= verovioMs) lo = mid + 1;
      else hi = mid;
    }
    if (lo >= controls.length - 1) {
      const last = controls[controls.length - 1];
      const prev = controls[controls.length - 2] ?? last;
      const slope = last.verovio_ms > prev.verovio_ms ? (last.grid_s - prev.grid_s) / (last.verovio_ms - prev.verovio_ms) : 0;
      return last.grid_s + (verovioMs - last.verovio_ms) * slope;
    }
    const a = controls[lo];
    const b = controls[lo + 1];
    const fraction = (verovioMs - a.verovio_ms) / (b.verovio_ms - a.verovio_ms);
    return a.grid_s + fraction * (b.grid_s - a.grid_s);
  };

  // Anclas: cada entrada del timemap llevada a su instante de rejilla.
  const anchors: OnsetAnchor[] = [];
  for (const entry of timemap) {
    const measure = entryMeasure(entry, noteMeasure);
    if (measure === null || measure >= measureCount) continue;
    const gridT = gridSecondsFor(entry.tstamp);
    if (gridT === null || !Number.isFinite(gridT)) continue;
    let x: number | null = null;
    for (const id of entry.on) {
      const painted = noteX.get(id);
      if (painted !== undefined && (x === null || painted < x)) x = painted;
    }
    anchors.push({ t_s: gridT, ids: entry.on, x });
  }
  if (anchors.length === 0) return null;

  // Subset para la aguja y su inversa: con x y no-decreciente en x (la tirada es
  // horizontal; un onset pintado más a la izquierda que el anterior no puede
  // participar sin romper la bisect de la inversa).
  const xAnchors: { t_s: number; x: number }[] = [];
  for (const anchor of anchors) {
    if (anchor.x === null) continue;
    const previous = xAnchors[xAnchors.length - 1];
    if (previous !== undefined && anchor.x < previous.x) continue;
    xAnchors.push({ t_s: anchor.t_s, x: anchor.x });
  }
  return { anchors, xAnchors };
}

/**
 * X del canvas donde debe vivir la aguja en el instante t_s de REJILLA: interpolando
 * entre las x pintadas de los onsets que la rodean — pasa por la cabeza de cada nota
 * justo cuando suena. t_s negativo (preroll) extrapola con la pendiente del primer
 * tramo; pasado el fin, se planta en la última ancla. Sin anclas con x, null.
 */
export function onsetXAt(t_s: number, map: OnsetMap): number | null {
  const { xAnchors } = map;
  if (xAnchors.length === 0 || !Number.isFinite(t_s)) return null;
  const first = xAnchors[0];
  const last = xAnchors[xAnchors.length - 1];
  if (t_s <= first.t_s) {
    if (xAnchors.length < 2) return first.x;
    const second = xAnchors[1];
    const slope = (second.x - first.x) / (second.t_s - first.t_s);
    return first.x + (t_s - first.t_s) * slope;
  }
  if (t_s >= last.t_s) return last.x;
  let lo = 0;
  let hi = xAnchors.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xAnchors[mid + 1].t_s <= t_s) lo = mid + 1;
    else hi = mid;
  }
  const a = xAnchors[lo];
  const b = xAnchors[lo + 1];
  const fraction = (t_s - a.t_s) / (b.t_s - a.t_s);
  return a.x + fraction * (b.x - a.x);
}

/**
 * Ids de las notas que EMPIEZAN en la ventana [fromMs, toMs] de REJILLA (el oro de
 * B-037.3 bajo el reloj del motor, no el del timemap crudo).
 */
export function onsetIdsInWindow(map: OnsetMap, fromMs: number, toMs: number): string[] {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return [];
  const ids: string[] = [];
  let lo = 0;
  let hi = map.anchors.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (map.anchors[mid].t_s * 1000 < fromMs) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < map.anchors.length; i += 1) {
    const anchor = map.anchors[i];
    if (anchor.t_s * 1000 >= toMs) break;
    ids.push(...anchor.ids);
  }
  return ids;
}

/**
 * Inversa para la interacción: de la x del canvas al instante de REJILLA, interpolando
 * entre las mismas anclas que la aguja. La x se satura al tramo de anclas (ni antes
 * del primer onset pintado ni después del último).
 */
export function onsetTimeAt(x: number, map: OnsetMap): number | null {
  const { xAnchors } = map;
  if (xAnchors.length === 0 || !Number.isFinite(x)) return null;
  const first = xAnchors[0];
  const last = xAnchors[xAnchors.length - 1];
  const clamped = Math.min(Math.max(x, first.x), last.x);
  if (clamped <= first.x) return first.t_s;
  if (clamped >= last.x) return last.t_s;
  // bisect por x: primera ancla cuyo x supera la posición
  let lo = 0;
  let hi = xAnchors.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xAnchors[mid + 1].x <= clamped) lo = mid + 1;
    else hi = mid;
  }
  const a = xAnchors[lo];
  const b = xAnchors[lo + 1];
  const fraction = (clamped - a.x) / (b.x - a.x);
  return a.t_s + fraction * (b.t_s - a.t_s);
}
