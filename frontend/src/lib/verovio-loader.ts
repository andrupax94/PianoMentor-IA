// description: Cargador de Verovio (B-037.2/B-037.3): singleton de la visita que importa dinamicamente verovio/wasm y verovio/esm, crea el toolkit una vez y renderiza el MusicXML a un SVG de tirada continua con stripOptions (breaks none, header/footer none, adjustPageHeight, STRIP_SCALE 40 SIN zoom — el 1.2x se probo y se retiro el mismo dia porque cortaba notas en la franja de 210 px, B-037.4 — y margenes de pagina a 0 para que el grabado llene sin blanco sobrante). DOS PASADAS (2026-12-27): el timemap exacto (renderToMIDI + renderToTimemap) sale del XML completo (con sus marcas de tempo: en rubato son imprescindibles) y el SVG de stripTempoMarks(xml) sin los <direction> con <metronome> — Verovio no ofrece ocultarlos y con tempo variable se apilan sobre el pentagrama y agrandan el SVG; los ids de nota explicitos (score_xml) hacen casar el timemap con el SVG. Expone notesStartingBetween(ms): los xml:id de las notas que EMPIEZAN en la ventana, para el resaltado en oro de B-037.3; y notePitchFor(xmlId) de B-037.4: el pitch MIDI de una nota pulsada en la partitura (getMIDIValuesForElement, exige el renderToMIDI previo) para dispararla en el teclado. Expone getTimemap(): el timemap completo (sin marcas de tempo) para el diagnostico de sincronia (plan A), y getRenderedSvg(): el ultimo SVG completo para la captura PNG del pack de depuracion.
// context: B-037.2/B-037.3/B-037.4; los dos import() son dinamicos para no pagar bundle ni WASM hasta abrir la franja y nunca en SSR. El toolkit no se destruye al cerrar la franja: recrear el modulo WASM es caro y se reutiliza al reabrir. El timemap comparte reloj con el motor porque score_xml exporta los cambios de tempo (B-037.3). Dependencia verovio@6.x (LGPL-3.0, avisada en THIRD_PARTY_NOTICES).

// Los tipos viven en exports distintos del runtime: el módulo en el paquete
// principal y el toolkit en `verovio/esm` (los dos son solo tipos, sin runtime).
import type { VerovioModule } from "verovio";
import type { VerovioToolkit } from "verovio/esm";

import { idsStartingBetween } from "./score-highlight";

let toolkitPromise: Promise<VerovioToolkit> | null = null;

/** Escala del grabado (Verovio, %): el 40 original. Se probó el zoom 1.2× (48,
 *  B-037.4) y se retiró el mismo día: cortaba notas por arriba/abajo en la
 *  franja de 210 px. El espacio extra se gana del teclado, no del zoom. */
export const STRIP_SCALE = 40;

/** Opciones de la tirada continua: sin saltos de sistema, sin cabecera ni pie,
 *  sin márgenes laterales (el relleno de pautas conecta con el grabado) y sin
 *  márgenes verticales: el blanco que sobraba arriba y abajo era la página de
 *  Verovio; con adjustPageHeight el SVG abraza al grabado (B-037.4). */
export function stripOptions(scale: number) {
  return {
    breaks: "none" as const, // una sola tirada horizontal (la aguja la recorre)
    pageWidth: 2100,
    adjustPageHeight: true,
    header: "none" as const, // el título ya lo pinta la PlayerBar
    footer: "none" as const, // sin pie de atribución en la franja
    pageMarginLeft: 0, // sin margen interno: el relleno pega con la partitura
    pageMarginRight: 0,
    pageMarginTop: 0,
    pageMarginBottom: 0,
    scale,
  };
}

async function createToolkit(): Promise<VerovioToolkit> {
  // Los dos import van juntos: el toolkit (`verovio/esm`) es la clase proxy y
  // el módulo (`verovio/wasm`) es la fábrica Emscripten con el wasm embebido.
  const [{ default: createVerovioModule }, { VerovioToolkit }] = await Promise.all([
    import("verovio/wasm"),
    import("verovio/esm"),
  ]);
  const verovioModule: VerovioModule = await createVerovioModule();
  const toolkit = new VerovioToolkit(verovioModule);
  toolkit.setOptions(stripOptions(STRIP_SCALE));
  toolkitInstance = toolkit;
  return toolkit;
}

/** El toolkit vivo de la visita (null hasta el primer render). */
let toolkitInstance: VerovioToolkit | null = null;

/** Toolkit compartido de la visita; crea el WASM solo la primera vez. */
export function getStripToolkit(): Promise<VerovioToolkit> {
  toolkitPromise ??= createToolkit();
  return toolkitPromise;
}

/**
 * Quita del MusicXML las marcas de tempo visibles (`<direction>` que contenga
 * `<metronome>`) para la pasada del DIBUJO: Verovio no tiene opción para no
 * pintarlas y, con tempo variable (rubato), se apilan sobre el pentagrama y
 * agrandan el SVG (Träumerei: 38 marcas → 258 px de alto en vez de 174).
 * El TIMEMAP se sigue sacando del XML completo (con sus marcas) y los ids de
 * nota son explícitos y deterministas (score_xml), así que casan entre las dos
 * cargas (2026-12-27).
 */
export function stripTempoMarks(musicxml: string): string {
  return musicxml.replace(
    /<direction[^>]*>(?:(?!<\/direction>)[\s\S])*?<metronome[\s\S]*?<\/direction>\s*/g,
    "",
  );
}

/**
 * Renderiza el MusicXML de una pieza al SVG de la tirada continua (página única).
 * Dos pasadas del mismo XML (2026-12-27):
 *   A) XML completo → `renderToMIDI` + `renderToTimemap`: el timemap respeta
 *      los cambios de tempo (rubato) y alimenta `notesStartingBetween`.
 *   B) XML sin las marcas de tempo visibles (`stripTempoMarks`) → `renderToSVG`:
 *      grabado limpio, sin el racimo de metrónomos. Los ids del timemap de A y
 *      los elementos del SVG de B coinciden (ids explícitos en las notas).
 *      `renderToMIDI` final sobre B solo para que `notePitchFor` (audición al
 *      pulsar una nota) tenga su mapa de pitches.
 * Lanza si Verovio no está disponible o no puede cargar el XML: el componente
 * traduce el fallo a estado de error.
 */
export async function renderStripSvg(musicxml: string, scale: number = STRIP_SCALE): Promise<string> {
  const toolkit = await getStripToolkit();
  toolkit.setOptions(stripOptions(scale));
  // Pasada A — timemap exacto, con las marcas de tempo del XML.
  if (!toolkit.loadData(musicxml)) {
    throw new Error("Verovio no pudo cargar el MusicXML de la pieza");
  }
  toolkit.renderToMIDI();
  timemapEntries = toolkit
    .renderToTimemap({})
    .map((entry) => ({ tstamp: entry.tstamp, on: entry.on ?? [] }));
  // Pasada B — dibujo limpio, sin las marcas de tempo visibles.
  if (!toolkit.loadData(stripTempoMarks(musicxml))) {
    throw new Error("Verovio no pudo cargar el MusicXML de la pieza");
  }
  // breaks "none" da una única página: la tirada entera en un solo SVG.
  const svg = toolkit.renderToSVG(1, false);
  toolkit.renderToMIDI();
  renderedSvg = svg;
  return svg;
}

/** Último SVG completo renderizado (para la captura PNG del pack de depuración). */
let renderedSvg: string | null = null;

/** El SVG de la tirada continua tal como se pintó; null antes del primer render. */
export function getRenderedSvg(): string | null {
  return renderedSvg;
}

/** Entradas del timemap de la pieza cargada: instantes (ms) e ids que EMPIEZAN ahí. */
let timemapEntries: { tstamp: number; on: string[] }[] | null = null;

/**
 * Ids de las notas que EMPIEZAN en la ventana [fromMs, toMs] del timemap.
 *
 * Onsets, no notas sostenidas: una blanca punteada suena desde su posición
 * dibujada y quedaría lejos de la aguja si ilumináramos todo lo que suena
 * (decisión del usuario: los puntos van con la aguja). Sin timemap, vacío.
 */
export function notesStartingBetween(fromMs: number, toMs: number): string[] {
  const entries = timemapEntries;
  if (entries === null || !Number.isFinite(fromMs) || !Number.isFinite(toMs)) return [];
  return idsStartingBetween(entries, fromMs, toMs);
}

/** El timemap completo (instantes en ms e ids que EMPIEZAN ahí), para el
 *  diagnóstico de sincronía; vacío sin render previo. */
export function getTimemap(): { tstamp: number; on: string[] }[] {
  return timemapEntries ?? [];
}

/**
 * Pitch MIDI de la nota con ese xml:id, para la audición al PULSAR una nota
 * de la partitura (B-037.4: un clic en una nota la dispara en el teclado).
 * Requiere un render previo (`renderToMIDI`, que `renderStripSvg` ya hace);
 * sin toolkit o sin valores devuelve null.
 */
export function notePitchFor(xmlId: string): number | null {
  const toolkit = toolkitInstance;
  if (toolkit === null || xmlId === "") return null;
  try {
    const values = toolkit.getMIDIValuesForElement(xmlId);
    return Number.isFinite(values?.pitch) ? values.pitch : null;
  } catch {
    return null;
  }
}
