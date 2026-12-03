// description: Cargador de Verovio (B-037.2): módulo WASM + toolkit como singleton con carga dinámica, y render de una tirada continua.
// context: El paquete npm `verovio` 6.x separa el toolkit (`verovio/esm`) del módulo Emscripten (`verovio/wasm`, wasm embebido): ambos entran por `import()` dinámico para no pagar el bundle ni el WASM hasta que el usuario abre la franja, y nunca en SSR (el componente es client-only). El toolkit se crea una vez por visita y se reutiliza al cerrar y abrir la franja: recrear el módulo WASM es caro y el destructor solo tiene sentido al apagar la app.

// Los tipos viven en exports distintos del runtime: el módulo en el paquete
// principal y el toolkit en `verovio/esm` (los dos son solo tipos, sin runtime).
import type { VerovioModule } from "verovio";
import type { VerovioToolkit } from "verovio/esm";

import { idsStartingBetween } from "./score-highlight";

let toolkitPromise: Promise<VerovioToolkit> | null = null;

/** Escala del grabado (Verovio, %): 40 deja el pentagrama legible en una franja de ~200 px. */
export const STRIP_SCALE = 40;

/** Opciones de la tirada continua: sin saltos de sistema, sin cabecera ni pie,
 *  sin márgenes laterales (el relleno de pautas conecta con el grabado). */
export function stripOptions(scale: number) {
  return {
    breaks: "none" as const, // una sola tirada horizontal (la aguja la recorre)
    pageWidth: 2100,
    adjustPageHeight: true,
    header: "none" as const, // el título ya lo pinta la PlayerBar
    footer: "none" as const, // sin pie de atribución en la franja
    pageMarginLeft: 0, // sin margen interno: el relleno pega con la partitura
    pageMarginRight: 0,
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
  return toolkit;
}

/** Toolkit compartido de la visita; crea el WASM solo la primera vez. */
export function getStripToolkit(): Promise<VerovioToolkit> {
  toolkitPromise ??= createToolkit();
  return toolkitPromise;
}

/**
 * Renderiza el MusicXML de una pieza al SVG de la tirada continua (página única).
 * Tras cargar construye el timemap (`renderToMIDI` + `renderToTimemap`), cuya
 * lista de onsets alimenta `notesStartingBetween` para el resaltado en la
 * aguja (B-037.3). Lanza si Verovio no está disponible o no puede cargar el
 * XML: el componente traduce el fallo a estado de error.
 */
export async function renderStripSvg(musicxml: string, scale: number = STRIP_SCALE): Promise<string> {
  const toolkit = await getStripToolkit();
  toolkit.setOptions(stripOptions(scale));
  const loaded = toolkit.loadData(musicxml);
  if (!loaded) {
    throw new Error("Verovio no pudo cargar el MusicXML de la pieza");
  }
  // breaks "none" da una única página: la tirada entera en un solo SVG.
  const svg = toolkit.renderToSVG(1, false);
  toolkit.renderToMIDI();
  timemapEntries = toolkit
    .renderToTimemap({})
    .map((entry) => ({ tstamp: entry.tstamp, on: entry.on ?? [] }));
  return svg;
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
