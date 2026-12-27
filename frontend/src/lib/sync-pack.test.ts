// description: Tests del pack de sincronía: parseo del MusicXML, renormalización escrito→rejilla
//   por compás, oro por ventana de rejilla, cascada congelada y el cruce por mano que marca
//   desacuerdos (con empates esperables).
// context: Puro sin DOM (la descarga no se testea aquí). Datos sintéticos espejo del caso real:
//   dos partes (derecha/izquierda), rejilla uniforme, un compás con desacuerdo de pitch.

import { describe, expect, it } from "vitest";

import {
  buildSyncPack,
  buildSyncSnapshot,
  buildWrittenControls,
  parseWrittenNotes,
  syncPackName,
  syncLeemeText,
  writtenOnsetToGrid,
  type SyncCaptureInput,
} from "./sync-pack";
import { readStoreZip, readStoreZipText } from "./zip";
import type { TimemapEntry } from "./score-diagnostics";

// MusicXML mínimo con dos partes y un compás de 4 negras por voz.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0"><part-list>
<score-part id="P1"><part-name /></score-part><score-part id="P2"><part-name /></score-part>
</part-list>
<part id="P1"><measure number="1"><attributes><divisions>2</divisions></attributes>
<note><pitch><step>C</step><alter>0</alter><octave>5</octave></pitch><duration>2</duration><type>quarter</type></note>
<note><pitch><step>E</step><alter>0</alter><octave>5</octave></pitch><duration>2</duration><type>quarter</type></note>
<note><pitch><step>G</step><alter>0</alter><octave>5</octave></pitch><duration>4</duration><type>half</type></note>
</measure>
<measure number="2">
<note><pitch><step>A</step><alter>0</alter><octave>4</octave></pitch><duration>8</duration><type>whole</type></note>
</measure></part>
<part id="P2"><measure number="1"><attributes><divisions>2</divisions></attributes>
<note><pitch><step>C</step><alter>0</alter><octave>3</octave></pitch><duration>8</duration><type>whole</type></note>
</measure>
<measure number="2">
<note><pitch><step>F</step><alter>0</alter><octave>4</octave></pitch><duration>8</duration><type>whole</type></note>
</measure></part>
</score-partwise>`;

// Timemap del render: dos onsets (uno por compás) con 3 y 2 ids.
const timemap: TimemapEntry[] = [
  { tstamp: 0, on: ["n-rh1", "n-rh2", "n-lh1"] },
  { tstamp: 2400, on: ["n-rh3", "n-lh2"] },
];

const notas = {
  piece_id: "px",
  tempo: 100,
  duration_seconds: 9.6,
  notes_total: 6,
  from_s: null,
  to_s: null,
  measures: { count: 2, starts_s: [0, 4.8], signatures: [[4, 4], [4, 4]] as [number, number][], end_s: 9.6 },
  notes: [
    { pitch: 72, start_seconds: 0, duration_seconds: 1.2, velocity: 90, channel: 0, track: 1, hand: "right" as const },
    { pitch: 76, start_seconds: 1.2, duration_seconds: 1.2, velocity: 90, channel: 0, track: 1, hand: "right" as const },
    { pitch: 79, start_seconds: 2.4, duration_seconds: 2.4, velocity: 90, channel: 0, track: 1, hand: "right" as const },
    { pitch: 48, start_seconds: 0, duration_seconds: 4.8, velocity: 80, channel: 0, track: 2, hand: "left" as const },
    { pitch: 65, start_seconds: 4.8, duration_seconds: 4.8, velocity: 80, channel: 0, track: 2, hand: "left" as const },
    { pitch: 70, start_seconds: 4.8, duration_seconds: 4.8, velocity: 80, channel: 0, track: 1, hand: "right" as const },
  ],
};

const input: SyncCaptureInput = {
  contexto: { pieceId: "px", pieceTitle: "Pieza de Prueba" },
  scoreXml: XML,
  notas,
  timemap,
  noteX: new Map([["n-rh1", 100], ["n-rh2", 100], ["n-lh1", 100], ["n-rh3", 180], ["n-lh2", 180]]),
  noteMeasure: new Map([["n-rh1", 0], ["n-rh2", 0], ["n-lh1", 0], ["n-rh3", 1], ["n-lh2", 1]]),
  noteStaff: new Map([["n-rh1", 0], ["n-rh2", 0], ["n-lh1", 1], ["n-rh3", 0], ["n-lh2", 1]]),
  boxes: [
    { left: 0, width: 200 },
    { left: 200, width: 200 },
  ],
  starts_s: [0, 4.8],
  end_s: 9.6,
  estado: "paused",
  position_s: 1.44,
  displayPosition_s: 1.44,
  tempoFactor: 1,
};

describe("parseWrittenNotes", () => {
  it("parsea por parte con onset en negras y pitch MIDI", () => {
    const written = parseWrittenNotes(XML);
    expect(written).toHaveLength(6);
    const parte0 = written.filter((n) => n.parte === 0);
    // Onsets ABSOLUTOS en negras: el compás 2 empieza en la negra 4.
    expect(parte0.map((n) => [n.onset, n.pitch])).toEqual([
      [0, 72], [1, 76], [2, 79], [4, 69],
    ]);
    const parte1 = written.filter((n) => n.parte === 1);
    expect(parte1.map((n) => n.pitch)).toEqual([48, 65]);
  });

  it("los acordes comparten onset y los silencios no cuentan", () => {
    const xml = `<part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>
    <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>
    <note><chord /><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration></note>
    <note><rest /><duration>4</duration></note></measure></part>`;
    const written = parseWrittenNotes(xml);
    expect(written).toEqual([
      { parte: 0, compas: 0, onset: 0, pitch: 60 },
      { parte: 0, compas: 0, onset: 0, pitch: 64 },
    ]);
  });
});

describe("writtenOnsetToGrid", () => {
  it("los controles anclan el primer onset de cada compás al gridStart", () => {
    const written = parseWrittenNotes(XML);
    const controls = buildWrittenControls(written, [0, 4.8]);
    // El primer onset del compás 1 está en la negra 4 ABSOLUTA (los compases
    // van seguidos): ese es el ancla, como el tstamp del timemap de Verovio.
    expect(controls).toEqual([
      { compas: 0, verovio_beats: 0, grid_s: 0 },
      { compas: 1, verovio_beats: 4, grid_s: 4.8 },
    ]);
    // negra 2 del compás 0 (onset 1) → la mitad del tramo del compás: 1.2 s
    expect(writtenOnsetToGrid(0, 1, controls)).toBeCloseTo(1.2, 6);
    expect(writtenOnsetToGrid(0, 3, controls)).toBeCloseTo(3.6, 6);
  });
});

describe("buildSyncSnapshot", () => {
  it("el oro solo ilumina las ids de la ventana de rejilla (−350/+80 ms)", () => {
    // aguja a 0.05 s: ventana [−0.30, 0.13] — pilla SOLO la ancla del compás 1
    // (t=0) con sus 3 ids; la del compás 2 (t=4.8) queda fuera.
    const snapshot = buildSyncSnapshot({ ...input, displayPosition_s: 0.05 });
    expect(snapshot.momento.posicion.aguja_s).toBeCloseTo(0.05, 6);
    const ids = snapshot.momento.oro.map((o) => o.id).sort();
    expect(ids).toEqual(["n-lh1", "n-rh1", "n-rh2"]);
    expect(snapshot.momento.oro.every((o) => o.compas === 0)).toBe(true);
  });

  it("la cascada congelada usa el mismo horizonte y deja fuera lo lejano", () => {
    const snapshot = buildSyncSnapshot({ ...input, displayPosition_s: 0.05, horizon_s: 2 });
    expect(snapshot.momento.cascada.length).toBeGreaterThan(0);
    expect(snapshot.momento.cascada.every((n) => n.restante_s <= 2)).toBe(true);
    // a 0.05 s solo la nota de 1.2 s está en el aire; la de 0 ya pasó y las
    // de 2.4/4.8 están fuera del horizonte.
    const pitches = snapshot.momento.cascada.map((n) => n.pitch);
    expect(pitches).toContain(76);
    expect(pitches).not.toContain(65);
    expect(pitches).not.toContain(70);
    expect(pitches).not.toContain(79);
  });

  it("el cruce marca los compases donde una mano no coincide", () => {
    const snapshot = buildSyncSnapshot(input);
    // compás 1: derecha escrita 72/76/79 = midi right 72/76/79 ✓; izquierda
    // escrita 48 = midi left 48 ✓.
    expect(snapshot.cruce.compases[0].acuerdoDerecha).toBe(true);
    expect(snapshot.cruce.compases[0].acuerdoIzquierda).toBe(true);
    // compás 2: derecha escrita 69 contra midi right 70 → desacuerdo.
    expect(snapshot.cruce.compases[1].acuerdoDerecha).toBe(false);
    expect(snapshot.cruce.compases[1].acuerdoIzquierda).toBe(true);
    expect(snapshot.cruce.compasesEnDesacuerdo).toEqual([2]);
  });

  it("el planA adjunta deriva y error de x con los datos medidos", () => {
    const snapshot = buildSyncSnapshot(input);
    expect(snapshot.mapa.planA).not.toBeNull();
    expect(snapshot.mapa.planA?.deriva.comparados).toBeGreaterThan(0);
    expect(snapshot.mapa.planA?.errorX.comparados).toBeGreaterThan(0);
  });
});

describe("syncPackName", () => {
  it("limpia el título y fecha hoy", () => {
    const hoy = new Date();
    const fecha = `${hoy.getFullYear()}${String(hoy.getMonth() + 1).padStart(2, "0")}${String(hoy.getDate()).padStart(2, "0")}`;
    expect(syncPackName("Ase's Death (Peer Gynt)")).toBe(`sincronia-ase-s-death-peer-gynt-${fecha}.zip`);
    expect(syncPackName(null)).toBe(`sincronia-pieza-${fecha}.zip`);
  });
});

describe("buildSyncPack con captura de la partitura", () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  it("incluye partitura.png cuando hay captura y lo explica en el LÉEME", async () => {
    const zip = await buildSyncPack({ ...input, partituraPng: PNG }, 0);
    const entries = readStoreZip(zip);
    const png = entries.find((entry) => entry.name === "partitura.png");
    expect(png).toBeDefined();
    expect(Array.from(png!.data)).toEqual(Array.from(PNG));
    expect(readStoreZipText(zip).find((entry) => entry.name === "README.md")?.text).toContain("partitura.png");
    expect(syncLeemeText(input)).toContain("partitura.png");
  });

  it("omite partitura.png si no hay captura", async () => {
    const zip = await buildSyncPack({ ...input, partituraPng: null }, 0);
    const names = readStoreZip(zip).map((entry) => entry.name);
    expect(names).not.toContain("partitura.png");
  });
});
