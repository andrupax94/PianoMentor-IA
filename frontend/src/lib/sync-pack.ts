// description: El pack de sincronía partitura↔cascada (B-037.5): captura el instante de
//   reproducción tal como lo ven la aguja y la cascada — aguja (x, compás), oro iluminado
//   (ids con x y pentagrama), notas cayendo con su tiempo restante y notas MIDI de la
//   ventana — cruza las notas escritas (MusicXML renormalizado a rejilla) contra las del
//   MIDI compás a compás POR MANO con los desacuerdos marcados, adjunta el mapa de anclas
//   onset→x, el informe plan A, el MusicXML y la captura PNG de la partitura completa
//   (partitura.png, cuando hay render), y lo baja como .zip para depurar con agentes externos.
// context: Mismo patrón que snapshot-pack (B-033.5): la matemática del zip vive en zip.ts;
//   aquí el ensamblado y el LÉEME. Todo el contenido es PURO y testeable — usa las MISMAS
//   funciones que la UI (buildOnsetMap, onsetIdsInWindow, onsetXAt, fallingNotes,
//   analyzeScoreSync, musicalPosition) — así el pack describe lo que la pantalla pinta, no
//   una reconstrucción. La única parte con DOM es la descarga (blob + ancla). Dev-only.

import type { PieceNotesResponse } from "./api-client";
import { buildOnsetMap, onsetIdsInWindow, onsetXAt, type OnsetMap } from "./score-clock";
import { scoreXAt, type MeasureBox } from "./score-scroll";
import { musicalPosition } from "./playback-schedule";
import { fallingNotes } from "./falling-notes";
import { HORIZON_S } from "./key-states";
import { analyzeScoreSync, type TimemapEntry } from "./score-diagnostics";
import { buildStoreZip, type ZipEntry } from "./zip";

/** Materiales del instante capturado; todo lo que haya, cuando lo haya. */
export interface SyncCaptureInput {
  contexto: { pieceId: string | null; pieceTitle: string | null };
  /** El MusicXML tal cual lo sirve el backend (el mismo que renderiza Verovio). */
  scoreXml: string | null;
  /** Captura PNG de la partitura COMPLETA (SVG de Verovio rasterizado); null si no hay render. */
  partituraPng?: Uint8Array | null;
  /** La respuesta de /notes con manos; null en subidas a mano sin catálogo. */
  notas: PieceNotesResponse | null;
  /** Timemap de Verovio de la partitura renderizada. */
  timemap: readonly TimemapEntry[];
  /** Mapas medidos por ScoreStrip del SVG (score-diag-store). */
  noteX: ReadonlyMap<string, number>;
  noteMeasure: ReadonlyMap<string, number>;
  noteStaff: ReadonlyMap<string, number>;
  boxes: readonly MeasureBox[];
  /** Rejilla del motor. */
  starts_s: readonly number[];
  end_s?: number;
  /** Transporte en el instante capturado. */
  estado: string | null;
  position_s: number;
  displayPosition_s: number;
  tempoFactor: number;
  horizon_s?: number;
}

/** Una nota escrita parseada del MusicXML servido. */
export interface WrittenNote {
  /** Parte 0-based: 0 = pentagrama superior (mano derecha), 1 = inferior. */
  parte: number;
  /** Compás 0-based del escrito. */
  compas: number;
  /** Onset en negras desde el inicio del compás (los acordes comparten onset). */
  onset: number;
  /** Altura MIDI; null en silencios (que no se cuentan como notas). */
  pitch: number | null;
}

/** Parseo tolerante del MusicXML generado por el grabador (music21, deterministic). */
export function parseWrittenNotes(xml: string): WrittenNote[] {
  const notes: WrittenNote[] = [];
  const parts = [...xml.matchAll(/<part [^>]*>([\s\S]*?)<\/part>/g)];
  parts.forEach((partMatch, parte) => {
    const body = partMatch[1];
    const divisions = Number(body.match(/<divisions>([\d.]+)<\/divisions>/)?.[1] ?? 0);
    if (!Number.isFinite(divisions) || divisions <= 0) return;
    const quarter = 1 / divisions; // duración (unidades) → negras: divisions por negra
    const measures = [...body.matchAll(/<measure[^>]*>([\s\S]*?)<\/measure>/g)];
    // Onset ABSOLUTO del compás (negras desde el inicio de la pieza): los
    // controles del mapa son por compás con tiempo musical absoluto, como el
    // timemap de Verovio — un onset local a 0 en cada compás colapsaría los
    // tramos. El inicio absoluto del compás = la suma de longitudes previas.
    let measureStart = 0;
    measures.forEach((measureMatch, compas) => {
      let local = 0;
      let measureLength = 0;
      for (const el of measureMatch[1].matchAll(/<(note|backup|forward)[^>]*>([\s\S]*?)<\/\1>/g)) {
        const block = el[2];
        const dur = Number(block.match(/<duration>([\d.]+)<\/duration>/)?.[1] ?? 0) * quarter;
        if (el[1] === "backup") {
          local -= dur;
          continue;
        }
        if (el[1] === "forward") {
          local += dur;
          measureLength = Math.max(measureLength, local);
          continue;
        }
        const esChord = /<chord/.test(block);
        const onset = esChord ? local - dur : local;
        local += dur;
        measureLength = Math.max(measureLength, local);
        if (/<grace/.test(block)) continue; // ornamento: no suena aparte
        const pitchBlock = block.match(/<pitch>[\s\S]*?<\/pitch>/)?.[0];
        if (pitchBlock === undefined) {
          continue; // silencio: el cruce compara notas, no aire
        }
        const step = pitchBlock.match(/<step>([A-G])<\/step>/)?.[1] ?? "C";
        const alter = Number(pitchBlock.match(/<alter>(-?\d+)<\/alter>/)?.[1] ?? 0);
        const octave = Number(pitchBlock.match(/<octave>(-?\d+)<\/octave>/)?.[1] ?? 4);
        const semis = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as Record<string, number>)[step] ?? 0;
        notes.push({ parte, compas, onset: measureStart + onset, pitch: 12 * (octave + 1) + semis });
      }
      measureStart += measureLength;
    });
  });
  return notes;
}

/**
 * Escrito → rejilla: controles (primer onset escrito del compás k, gridStart(k))
 * desde las notas escritas, y lineal por tramos — la misma renormalización por
 * compás del mapa de score-clock.
 */
export function buildWrittenControls(
  written: readonly WrittenNote[],
  starts_s: readonly number[],
): { compas: number; verovio_beats: number; grid_s: number }[] {
  const verovioStart = new Map<number, number>();
  for (const note of written) {
    const current = verovioStart.get(note.compas);
    if (current === undefined || note.onset < current) verovioStart.set(note.compas, note.onset);
  }
  const controls: { compas: number; verovio_beats: number; grid_s: number }[] = [];
  for (const [compas, verovio_beats] of [...verovioStart.entries()].sort((a, b) => a[0] - b[0])) {
    if (compas < starts_s.length) controls.push({ compas, verovio_beats, grid_s: starts_s[compas] });
  }
  return controls;
}

/** Escrito → rejilla con unos controles dados (lineal por tramos, saturado a la tabla). */
export function writtenOnsetToGrid(
  compas: number,
  onset: number,
  controls: ReturnType<typeof buildWrittenControls>,
): number | null {
  if (controls.length === 0) return null;
  let lo = 0;
  let hi = controls.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (controls[mid + 1].compas <= compas) lo = mid + 1;
    else hi = mid;
  }
  const a = controls[lo];
  if (controls.length < 2) return a.grid_s;
  const b = controls[Math.min(lo + 1, controls.length - 1)];
  if (compas < a.compas) return a.grid_s;
  if (b.compas === a.compas || b.verovio_beats <= a.verovio_beats) return a.grid_s;
  const frac = Math.min(Math.max((onset - a.verovio_beats) / (b.verovio_beats - a.verovio_beats), 0), 1);
  return a.grid_s + frac * (b.grid_s - a.grid_s);
}

const HAND_ES: Record<string, string> = { right: "derecha", left: "izquierda", unknown: "desconocida" };

/** El instante capturado, en objetos JSON-planos. */
export interface SyncSnapshot {
  momento: {
    pieza: { id: string | null; titulo: string | null };
    estado: string | null;
    posicion: { motor_s: number; display_s: number; factor: number; aguja_s: number; horizonte_s: number };
    aguja: { xPx: number | null; compas: number | null };
    oro: { id: string; xPx: number | null; compas: number | null; pentagrama: number | null }[];
    cascada: { pitch: number; mano: string; restante_s: number; duracion_s: number; progreso: number }[];
    midiEnVentana: { inicio_s: number; pitch: number; mano: string }[];
  };
  cruce: {
    /** Cómo se leyó el escrito: parte 0 = derecha, 1 = izquierda. */
    partes: string[];
    compases: {
      compas: number;
      inicio_s: number;
      fin_s: number;
      escritos: { mano: string; t_s: number; pitch: number }[];
      midi: { mano: string; inicio_s: number; pitch: number }[];
      acuerdoDerecha: boolean | null;
      acuerdoIzquierda: boolean | null;
    }[];
    compasesEnDesacuerdo: number[];
  };
  mapa: {
    anclas: { t_s: number; xPx: number | null; ids: number }[];
    planA: {
      compasesRejilla: number;
      compasesPintados: number;
      notasPintadas: number;
      onsets: number;
      desalineados: boolean;
      deriva: { comparados: number; mediaMs: number; maxMs: number; muestras: { compas: number; verovio_s: number; rejilla_s: number; derivaMs: number }[] };
      errorX: { comparados: number; mediaPx: number; maxPx: number; peores: { id: string; xPintada: number; xEsperada: number; errPx: number }[] };
    } | null;
  };
}

const top = <T,>(list: readonly T[], count: number, by: (item: T) => number): T[] =>
  [...list].sort((a, b) => Math.abs(by(b)) - Math.abs(by(a))).slice(0, count);

/** Construye el snapshot del instante: aguja, oro, cascada, cruce por compás y mapa. */
export function buildSyncSnapshot(input: SyncCaptureInput): SyncSnapshot {
  const horizon = input.horizon_s && input.horizon_s > 0 ? input.horizon_s : HORIZON_S;
  const needleSeconds = musicalPosition(input.displayPosition_s, input.tempoFactor);
  const map = buildOnsetMap({
    timemap: input.timemap,
    noteMeasure: input.noteMeasure,
    noteX: input.noteX,
    starts_s: input.starts_s,
    boxes: input.boxes,
    end_s: input.end_s,
  });

  // Aguja y oro: mismas fórmulas que el rAF de ScoreStrip (ventana −350/+80 ms).
  const needleX =
    map !== null && map.xAnchors.length > 0
      ? onsetXAt(needleSeconds, map)
      : scoreXAt(needleSeconds, input.starts_s, input.boxes, input.end_s);
  const needleCompas = input.boxes.findIndex(
    (box) => needleX !== null && needleX >= box.left && needleX < box.left + box.width,
  );
  const goldIds = map !== null ? onsetIdsInWindow(map, needleSeconds * 1000 - 350, needleSeconds * 1000 + 80) : [];
  const oro = goldIds.map((id) => ({
    id,
    xPx: input.noteX.get(id) ?? null,
    compas: input.noteMeasure.get(id) ?? null,
    pentagrama: input.noteStaff.get(id) ?? null,
  }));

  // Cascada: los mismos eventos escalados que buildSchedule (time_s = inicio/factor)
  // y la misma posición que pasa PianoStage al grid.
  const factor = input.tempoFactor || 1;
  const events = (input.notas?.notes ?? []).map((note) => ({
    time_s: note.start_seconds / factor,
    duration_s: note.duration_seconds / factor,
    pitch: note.pitch,
    velocity: note.velocity,
    hand: note.hand,
  }));
  const cascada = fallingNotes(events, input.displayPosition_s, horizon).map((note) => ({
    pitch: note.pitch,
    mano: note.hand ?? "desconocida",
    restante_s: Math.round(note.remaining_s * 1000) / 1000,
    duracion_s: Math.round(note.duration_s * 1000) / 1000,
    progreso: Math.round(note.progress * 1000) / 1000,
  }));

  const midiEnVentana = (input.notas?.notes ?? [])
    .filter((note) => note.start_seconds >= needleSeconds - 0.05 && note.start_seconds <= needleSeconds + horizon)
    .map((note) => ({ inicio_s: note.start_seconds, pitch: note.pitch, mano: HAND_ES[note.hand ?? "unknown"] }))
    .sort((a, b) => a.inicio_s - b.inicio_s);

  // Cruce escrito contra MIDI, compás a compás y por mano.
  const written = input.scoreXml !== null ? parseWrittenNotes(input.scoreXml) : [];
  const controls = buildWrittenControls(written, input.starts_s);
  const cruceCompases: SyncSnapshot["cruce"]["compases"] = [];
  const desacuerdos: number[] = [];
  const measureCount = input.starts_s.length;
  for (let k = 0; k < measureCount; k += 1) {
    const fin = k + 1 < measureCount ? input.starts_s[k + 1] : input.end_s ?? input.starts_s[k] + 4.8;
    const escritos = written
      .filter((note) => note.compas === k && note.pitch !== null)
      .map((note) => {
        const t = writtenOnsetToGrid(note.compas, note.onset, controls);
        return {
          mano: note.parte === 0 ? "derecha" : note.parte === 1 ? "izquierda" : "desconocida",
          t_s: t === null ? -1 : Math.round(t * 1000) / 1000,
          pitch: note.pitch as number,
        };
      })
      .sort((a, b) => a.t_s - b.t_s || a.pitch - b.pitch);
    const midi = (input.notas?.notes ?? [])
      .filter((note) => note.start_seconds >= input.starts_s[k] - 0.001 && note.start_seconds < fin)
      .map((note) => ({ mano: HAND_ES[note.hand ?? "unknown"], inicio_s: note.start_seconds, pitch: note.pitch }))
      .sort((a, b) => a.inicio_s - b.inicio_s || a.pitch - b.pitch);
    const pitchesDe = (list: { mano: string; pitch: number }[], mano: string) =>
      list.filter((item) => item.mano === mano).map((item) => item.pitch).sort((a, b) => a - b);
    const mismos = (a: number[], b: number[]): boolean =>
      a.length === b.length && a.every((p, i) => p === b[i]);
    const acuerdoDerecha = escritos.some((n) => n.mano === "derecha") || midi.some((n) => n.mano === "derecha")
      ? mismos(pitchesDe(escritos, "derecha"), pitchesDe(midi, "derecha"))
      : null;
    const acuerdoIzquierda = escritos.some((n) => n.mano === "izquierda") || midi.some((n) => n.mano === "izquierda")
      ? mismos(pitchesDe(escritos, "izquierda"), pitchesDe(midi, "izquierda"))
      : null;
    if (acuerdoDerecha === false || acuerdoIzquierda === false) desacuerdos.push(k + 1);
    cruceCompases.push({
      compas: k + 1,
      inicio_s: Math.round(input.starts_s[k] * 1000) / 1000,
      fin_s: Math.round(fin * 1000) / 1000,
      escritos,
      midi,
      acuerdoDerecha,
      acuerdoIzquierda,
    });
  }

  const report = input.timemap.length > 0
    ? analyzeScoreSync({
        starts_s: input.starts_s,
        boxes: input.boxes,
        timemap: input.timemap,
        noteX: input.noteX,
        noteMeasure: input.noteMeasure,
        end_s: input.end_s,
      })
    : null;

  return {
    momento: {
      pieza: { id: input.contexto.pieceId, titulo: input.contexto.pieceTitle },
      estado: input.estado,
      posicion: {
        motor_s: Math.round(input.position_s * 1000) / 1000,
        display_s: Math.round(input.displayPosition_s * 1000) / 1000,
        factor: input.tempoFactor,
        aguja_s: Math.round(needleSeconds * 1000) / 1000,
        horizonte_s: horizon,
      },
      aguja: { xPx: needleX === null ? null : Math.round(needleX * 10) / 10, compas: needleCompas >= 0 ? needleCompas + 1 : null },
      oro,
      cascada,
      midiEnVentana,
    },
    cruce: {
      partes: ["derecha", "izquierda"],
      compases: cruceCompases,
      compasesEnDesacuerdo: desacuerdos,
    },
    mapa: {
      anclas:
        map === null
          ? []
          : map.anchors.map((anchor) => ({
              t_s: Math.round(anchor.t_s * 1000) / 1000,
              xPx: anchor.x === null ? null : Math.round(anchor.x * 10) / 10,
              ids: anchor.ids.length,
            })),
      planA:
        report === null
          ? null
          : {
              compasesRejilla: report.gridMeasures,
              compasesPintados: report.paintedMeasures,
              notasPintadas: report.paintedNotes,
              onsets: report.onsets,
              desalineados: report.countsMisaligned,
              deriva: {
                comparados: report.clockDrift.compared,
                mediaMs: Math.round(report.clockDrift.avgMs),
                maxMs: Math.round(report.clockDrift.maxMs),
                muestras: report.clockDrift.samples.map((s) => ({
                  compas: s.measure + 1,
                  verovio_s: Math.round(s.verovio_s * 1000) / 1000,
                  rejilla_s: Math.round(s.grid_s * 1000) / 1000,
                  derivaMs: Math.round(s.drift_ms),
                })),
              },
              errorX: {
                comparados: report.xError.compared,
                mediaPx: Math.round(report.xError.avgPx * 10) / 10,
                maxPx: Math.round(report.xError.maxPx * 10) / 10,
                peores: top(report.xError.worst, 10, (s) => s.errPx).map((s) => ({
                  id: s.id,
                  xPintada: Math.round(s.xPainted * 10) / 10,
                  xEsperada: Math.round(s.xExpected * 10) / 10,
                  errPx: Math.round(s.errPx * 10) / 10,
                })),
              },
            },
    },
  };
}

/** El LÉEME del pack: qué es cada fichero y cómo leer el desfase. */
export function syncLeemeText(input: SyncCaptureInput): string {
  const needleSeconds = musicalPosition(input.displayPosition_s, input.tempoFactor);
  const compas = input.starts_s.length > 0
    ? input.starts_s.filter((s) => s <= needleSeconds + 1e-9).length
    : 0;
  return `# Paquete de sincronía partitura ↔ cascada (PianoMentor AI)

Paquete generado desde el panel de diagnóstico de la franja (dev-only), con la
pieza en el compás ${compas || "?"} (aguja a ${needleSeconds.toFixed(2)} s de rejilla).
Pensado para revisar el desfase entre lo que pinta la partitura bajo la aguja
y lo que deja caer la cascada con un agente externo (ChatGPT u otro).

## Qué contiene

- **momento.json** — el instante capturado: posición del motor (tres relojes:
  motor escalado, display con preroll y aguja en segundos de rejilla), la x de
  la aguja y su compás, el ORO iluminado bajo la aguja (ids con x pintada,
  compás y pentagrama: 0 = derecha/arriba, 1 = izquierda/abajo), las notas
  CAYENDO en la cascada con su tiempo restante y las notas MIDI de la ventana
  del horizonte. Con este fichero un agente puede responder «¿lo que suena
  AHORA es lo que está bajo la aguja?» sin ver la pantalla.
- **cruce.json** — la alineación compás a compás: las notas ESCRITAS del
  MusicXML (parseadas por parte: 0 = derecha, 1 = izquierda; renormalizadas a
  la rejilla del motor con el mismo mapa por compás que usa la aguja) contra
  las notas del MIDI que suenan, con \`acuerdoDerecha\`/\`acuerdoIzquierda\` por
  compás y la lista \`compasesEnDesacuerdo\`. OJO: los empates (ties) troceados
  por el grabador hacen que el escrito tenga MÁS cabezas que onsets del MIDI
  (una ligadura de dos cabezas = un onset): ese desacuerdo es esperable y no
  es un bug.
- **mapa.json** — el mapa onset→x renormalizado por compás (plan B): anclas
  (t_s de rejilla, x pintada, número de ids) y el informe plan A (deriva de
  reloj Verovio↔rejilla por compás y peores notas por error de x).
- **timemap.json** — el timemap crudo de Verovio de la partitura renderizada.
- **notas.json** — la respuesta de /notes?with_hands del backend (la fuente de
  la cascada y del sonido) con la rejilla de compases.
- **partitura.musicxml** — el MusicXML tal cual lo sirve el backend (el mismo
  que renderiza Verovio; generado por el grabador determinista desde el MIDI).
- **partitura.png** — captura de la partitura COMPLETA tal como la pinta la
  franja (el SVG de Verovio en una sola tirada horizontal rasterizado con
  fondo blanco), para ver el grabado sin abrir la aplicación.

## Avisos

- Todo es local y temporal: nada de este paquete viaja a ningún servidor, se
  baja directo al equipo. Dev-only, diagnóstico.
- El pack congela UN instante: si la desincronía aparece en otro compás,
  pausa ahí y vuelve a descargar.
`;
}

/** Nombre del fichero: sincronia-<pieza-limpia>-<fecha>.zip */
export function syncPackName(pieceTitle: string | null): string {
  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}${String(hoy.getMonth() + 1).padStart(2, "0")}${String(hoy.getDate()).padStart(2, "0")}`;
  const pieza =
    (pieceTitle ?? "pieza")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "pieza";
  return `sincronia-${pieza}-${fecha}.zip`;
}

/** Ensamblo el zip: el README y el momento SIEMPRE; el resto si hay datos. */
export async function buildSyncPack(input: SyncCaptureInput, dateMs = Date.now()): Promise<Uint8Array> {
  const snapshot = buildSyncSnapshot(input);
  const entries: ZipEntry[] = [
    { name: "README.md", data: syncLeemeText(input) },
    { name: "momento.json", data: JSON.stringify(snapshot.momento, null, 2) },
    { name: "cruce.json", data: JSON.stringify(snapshot.cruce, null, 2) },
    { name: "mapa.json", data: JSON.stringify(snapshot.mapa, null, 2) },
  ];
  if (input.timemap.length > 0) {
    entries.push({ name: "timemap.json", data: JSON.stringify({ onsets: input.timemap.length, entradas: input.timemap }, null, 2) });
  }
  if (input.notas !== null) {
    entries.push({ name: "notas.json", data: JSON.stringify(input.notas, null, 2) });
  }
  if (input.scoreXml !== null) {
    entries.push({ name: "partitura.musicxml", data: input.scoreXml });
  }
  if (input.partituraPng !== undefined && input.partituraPng !== null) {
    entries.push({ name: "partitura.png", data: input.partituraPng });
  }
  return buildStoreZip(entries, dateMs);
}

/** Descarga el pack (DOM-única del módulo): mismo blob + ancla que snapshot-pack. */
export async function downloadSyncPack(input: SyncCaptureInput): Promise<void> {
  const bytes = await buildSyncPack(input);
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = syncPackName(input.contexto.pieceTitle);
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
