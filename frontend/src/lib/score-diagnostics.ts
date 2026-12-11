// description: Diagnóstico de sincronía partitura↔sonido (A del plan 2026-12-11): análisis PURO sobre los datos ya cargados — deriva de reloj (timemap de Verovio en ms contra la rejilla starts_s del motor, por primera nota de cada compás) y error de x pintada (la x que la aguja interpolaría para el instante de cada nota contra su x real en el grabado).
// context: El informe cuantifica las dos hipótesis del «va disparejo»: relojes distintos (Verovio ms ≠ segundos del motor, con crecimiento = cambios de tempo; salto = anacrusa/repetición) y espaciado no lineal dentro del compás (la interpolación lineal por compás). Solo lectura, sin DOM ni React: los mapas id→x/compás los mide ScoreStrip del SVG. Los tests fijan el cero ideal, el crecimiento por tramos y el conteo desalineado.

import { scoreXAt, type MeasureBox } from "./score-scroll";

/** Entrada del timemap de Verovio: instante (ms) y xml:ids que EMPIEZAN ahí. */
export interface TimemapEntry {
  tstamp: number;
  on: readonly string[];
}

/** Datos crudos que mide ScoreStrip del SVG y del motor. */
export interface ScoreSyncInput {
  /** Inicios de compás en segundos del motor (la rejilla que usa la aguja). */
  starts_s: readonly number[];
  /** Cajas de compás pintadas (coordenadas del canvas). */
  boxes: readonly MeasureBox[];
  /** Timemap de Verovio tal como lo expone verovio-loader. */
  timemap: readonly TimemapEntry[];
  /** id de nota → x pintada de su cabeza (coordenadas del canvas). */
  noteX: ReadonlyMap<string, number>;
  /** id de nota → índice del compás pintado que la contiene. */
  noteMeasure: ReadonlyMap<string, number>;
  /** Fin de la pieza en segundos (para el último compás). */
  end_s?: number;
}

export interface ClockDriftSample {
  measure: number;
  verovio_s: number;
  grid_s: number;
  drift_ms: number;
}

export interface XErrorSample {
  id: string;
  xPainted: number;
  xExpected: number;
  errPx: number;
}

export interface ScoreSyncReport {
  gridMeasures: number;
  paintedMeasures: number;
  paintedNotes: number;
  onsets: number;
  /** Rejilla y grabado no tienen el mismo número de compases: alineación por índice rota. */
  countsMisaligned: boolean;
  /** Verovio (ms) contra rejilla (s) en la PRIMERA nota de cada compás con ancla. */
  clockDrift: {
    compared: number;
    avgMs: number;
    maxMs: number;
    samples: ClockDriftSample[];
  };
  /** La x que la aguja pintaría en el instante de cada nota contra su x real. */
  xError: {
    compared: number;
    avgPx: number;
    maxPx: number;
    worst: XErrorSample[];
  };
}

/** Índice 0-based del compás que contiene un instante (misma bisect que measures.ts/score-scroll). */
function measureIndexAt(starts_s: readonly number[], target: number): number {
  let lo = 0;
  let hi = starts_s.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (starts_s[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return Math.min(Math.max(lo - 1, 0), starts_s.length - 1);
}

/** Analiza la sincronía con los datos crudos. Puro y sin DOM. */
export function analyzeScoreSync(input: ScoreSyncInput): ScoreSyncReport {
  const { starts_s, boxes, timemap, noteX, noteMeasure, end_s } = input;
  const report: ScoreSyncReport = {
    gridMeasures: starts_s.length,
    paintedMeasures: boxes.length,
    paintedNotes: noteX.size,
    onsets: timemap.length,
    countsMisaligned: starts_s.length !== boxes.length,
    clockDrift: { compared: 0, avgMs: 0, maxMs: 0, samples: [] },
    xError: { compared: 0, avgPx: 0, maxPx: 0, worst: [] },
  };
  if (starts_s.length === 0 || boxes.length === 0) return report;

  // 1) Deriva de reloj: primera nota de cada compás pintado — Verovio dice ms,
  //    la rejilla dice segundos del motor. Con relojes iguales, ~0.
  const samples: ClockDriftSample[] = [];
  for (let i = 0; i < Math.min(starts_s.length, boxes.length); i += 1) {
    const entry = timemap.find((e) => e.on.some((id) => noteMeasure.get(id) === i));
    if (entry === undefined) continue; // compás sin onsets (p. ej. de descanso entero)
    const verovio_s = entry.tstamp / 1000;
    const drift_ms = (verovio_s - starts_s[i]) * 1000;
    samples.push({ measure: i, verovio_s, grid_s: starts_s[i], drift_ms });
  }
  if (samples.length > 0) {
    const abs = samples.map((s) => Math.abs(s.drift_ms));
    report.clockDrift = {
      compared: samples.length,
      avgMs: abs.reduce((a, b) => a + b, 0) / abs.length,
      maxMs: Math.max(...abs),
      samples,
    };
  }

  // 2) Error de x: para cada nota, el instante que Verovio le asigna llevado a
  //    la x que la aguja interpolaría (scoreXAt sobre la REJILLA) contra su x
  //    pintada. Cuantifica el error intra-compás de la interpolación lineal.
  const idToOnset = new Map<string, number>();
  for (const entry of timemap) {
    for (const id of entry.on) {
      if (!idToOnset.has(id)) idToOnset.set(id, entry.tstamp / 1000);
    }
  }
  const errors: XErrorSample[] = [];
  let sum = 0;
  let max = 0;
  for (const [id, xPainted] of noteX) {
    const onset_s = idToOnset.get(id);
    if (onset_s === undefined) continue;
    const xExpected = scoreXAt(onset_s, starts_s, boxes, end_s);
    if (xExpected === null) continue;
    const errPx = xPainted - xExpected;
    sum += Math.abs(errPx);
    max = Math.max(max, Math.abs(errPx));
    errors.push({ id, xPainted, xExpected, errPx });
  }
  if (errors.length > 0) {
    errors.sort((a, b) => Math.abs(b.errPx) - Math.abs(a.errPx));
    report.xError = {
      compared: errors.length,
      avgPx: sum / errors.length,
      maxPx: max,
      worst: errors.slice(0, 8),
    };
  }
  return report;
}

/**
 * Delta en vivo (ms) entre el reloj del motor y el de Verovio EN un instante:
 * la entrada del timemap más cercana al segundo dado contra ese segundo. Con
 * relojes iguales el delta es el ruido del muestreo; si crece con la
 * posición, los tempos divergen por tramos.
 */
export function liveClockDelta(
  timemap: readonly TimemapEntry[],
  seconds: number,
): number | null {
  if (timemap.length === 0 || !Number.isFinite(seconds)) return null;
  let lo = 0;
  let hi = timemap.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (timemap[mid].tstamp / 1000 < seconds) lo = mid + 1;
    else hi = mid;
  }
  const candidates = [timemap[lo], timemap[Math.max(lo - 1, 0)]];
  let best: number | null = null;
  for (const entry of candidates) {
    const delta = (seconds - entry.tstamp / 1000) * 1000;
    if (best === null || Math.abs(delta) < Math.abs(best)) best = delta;
  }
  return best;
}
