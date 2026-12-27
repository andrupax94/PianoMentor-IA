// description: Franja de partitura grabada (B-037.2): pentagrama de Verovio que fluye bajo una aguja, colapsable tipo Flowkey, montada en PlaybackArea bajo PianoStage. B-037.4: la partitura es INTERACTIVA — doble clic situa el motor en el punto pulsado (el dibujo viaja con easing exponencial de constante FOLLOW_TAU_MS y el motor hace seek via player.seek(t/factor)), un clic sobre una nota (o sobre un ACORDE entero: las g.note de su g.chord) la dispara por el puerto note-input (emitNoteOn/off source screen: TransportProvider la suena y Keyboard hunde la tecla, como el teclado del PC) y el arrastre hace scrub visual (scrubX = x inicial − dx, saturada a la partitura) cuyo cambio del motor se aplica SOLO al soltar; todo gesto se ignora mientras el dibujo no haya asentido en la posicion del motor (lockedRef, liberado al converger el easing) y en estados preroll/waiting (seekAllowed exportado y testeado: en preroll el seek se perderia, en waiting hay un gate). El oro de las notas sigue a la x PINTADA durante la interaccion (timeAtX). El papel de carga (2026-12-09): mientras Verovio renderiza, la franja muestra papel blanco con las 10 lineas de pauta vacias a todo el ancho (geometria real medida a escala 40, cacheada del ultimo render) y el Spinner compartido centrado; error y subida a mano conservan el texto de placeholder oscuro. Aguja SIEMPRE en el centro (2026-12-11, peticion del usuario): relleno izquierdo clonado de pauta igual al ancla (50% del viewport) que coloca la primera medida bajo la aguja sin desplazar el canvas; re-medida con ResizeObserver del viewport porque el padding izquierdo depende de su ancho. El preroll conserva el viaje de la cuenta (needleXAt). 2026-12-27 (peticion del usuario): la aguja es una BANDA translucida del ancho de una cabeza de nota +25% — mediana pintada de los g.notehead dejada en --needle-w del elemento — con gradiente de oro (bordes algo mas fuertes, centro translucido para leer la nota bajo ella), apoyada por su borde izquierdo en el ancla: cubre la cabeza desde su onset y sobresale por la derecha de la caja. El oro de las notas que suenan se recorta (SOUNDING_TAIL_MS 180, antes 150/350) y se ADELANTA 110 ms (SOUNDING_LEAD_MS 110, bucket 30 ms; antes 60: la nota necesita tiempo para encenderse antes de que la aguja la alcance) con fades de fill asimetricos en el CSS (entrada 90 ms, salida 160 ms; hover 60 ms): la nota se enciende justo antes de llegar la banda y se despinta al salir de ella. Durante el arrastre se publica la vista previa (setScoreScrubPreview, en segundos de schedule) para que NoteFallGrid adelante/retroceda suavemente la cascada sin tocar el motor hasta el drop (2026-12-27). El boton flotante de apertura (franja plegada) se ancla tambien en horizontal al borde derecho de la seccion Piano (antes: right fijo del viewport, caia sobre el panel del mentor). La ventana muerta del bloqueo tras un seek desaparece (2026-12-11, peticion del usuario): el easing gana un tope temporal (700 ms — el residual invisible se asienta, la cola del exponencial bajaba de 0.5 px medio segundo despues de verse quieto) y un pointerdown durante el easing deja empezar el gesto — el arrastre retira el easing al cruzar el umbral y el drop aplica el seek; los doble clics siguen bloqueados durante el asentado. Panel DEV-ONLY de diagnostico (plan A 2026-12-11): el toggle D mide conteos, deriva de reloj Verovio<->rejilla y error de x pintada (en Minuet in G: relojes en 0.2 ms, error de x hasta 66.7 px — el intra-compas es el culpable del «disparejo»). Publica las medidas del diagnóstico en score-diag-store (el panel las consume desde la franja o desde Depurar) y atiende las peticiones de re-medida del panel. B-037.5 (plan B): con timemap disponible, la aguja y el oro siguen el mapa onset→x renormalizado por compás (score-clock) — el reloj de Verovio se lleva al de la rejilla; fallback al lineal por compás. Menú «Símbolos» (2026-12-27, petición del usuario): oculta/muestra por CSS visibility:hidden los grupos del SVG (silencios g.rest, alteraciones g.accid, ligaduras g.tie, puntillos g.dots, claves g.clef, compás g.meterSig, armadura g.keySig) sin tocar XML, layout, timemap ni aguja; solo visual. Al cambiar de pieza se ejecuta sola la acción de «Limpiar y volver a medir» (clearScoreDiag + requestScoreDiagRemeasure) y el efecto de medida depende también de `player.measures` para reconstruir el mapa onset→x con la rejilla nueva aunque el SVG llegue antes (2026-12-27: la aguja se desincronizaba al cambiar de canción). La simbología oculta por defecto de cada pieza llega de la BD (hidden_symbols del score, migración 0019) y los toggles de «Símbolos» son solo de la sesión.
// context: Vista de estudio del mismo reloj (B-032.2). La interaccion usa Pointer Events con captura (try/catch para eventos sinteticos) y touch-action pan-y en CSS; las notas bajo el puntero se leen en el POINTERDOWN (con captura activa el pointerup apunta al viewport, no a la nota) y los extremos los satura timeAtX (ni antes del inicio ni despues del fin). Las notas pulsadas nunca quedan colgadas (pluckRef apaga el pluck anterior antes de re-disparar). Sin barra de titulo: toggle flotante anclado con ResizeObserver y toggle en la esquina de la franja; html[data-immersive] al desplegarse o en tablet. Exporta stripTarget, stripErrorMessage y seekAllowed. La animacion de carga de la pagina (loading-service + LoadingOverlay) perdio sus keyframes con la migracion a Tailwind y vive ahora en el componente Spinner compartido.

"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";

import { ApiError } from "../../lib/api-client";
import { emitNoteOff, emitNoteOn } from "../../lib/note-input";
import { DEMO_PIECE_ID, getPianoPiece, subscribePianoPiece } from "../../lib/piece-store";
import type { PianoPiece } from "../../lib/piece-store";
import { musicalPosition } from "../../lib/playback-schedule";
import { AUDITION_VELOCITY } from "../../lib/pc-keyboard";
import {
  buildOnsetMap,
  onsetIdsInWindow,
  onsetTimeAt,
  onsetXAt,
  type OnsetMap,
} from "../../lib/score-clock";
import { diffSounding } from "../../lib/score-highlight";
import { setScoreScrubPreview } from "../../lib/score-scrub-preview";
import type { MeasureBox } from "../../lib/score-scroll";
import { needleXAt, scoreXAt, scrollTranslate, timeAtX } from "../../lib/score-scroll";
import {
  getScoreStripSnapshot,
  setScoreStripExpanded,
  subscribeScoreStrip,
} from "../../lib/score-strip-store";
import { getScoreXml, isScoreUnsupported } from "../../lib/score-xml";
import {
  clearScoreDiag,
  publishScoreDiag,
  requestScoreDiagRemeasure,
  subscribeScoreDiagRemeasure,
} from "../../lib/score-diag-store";
// El umbral de tablet es único (lib/use-is-tablet): el modo inmersivo y el
// swap panel → burbuja de MentorColumn tienen que entrar a la vez a 1200 px.
import { TABLET_MAX_WIDTH_PX } from "../../lib/use-is-tablet";
import { notePitchFor, notesStartingBetween, renderStripSvg, getTimemap } from "../../lib/verovio-loader";
import { Spinner } from "../Spinner/Spinner";
import { ScoreStripDiagnostics } from "./ScoreStripDiagnostics";
import styles from "./ScoreStrip.module.css";
import type { ScoreStripProps } from "./ScoreStrip.types";

/** Umbral (px) que separa un clic de un arrastre (B-037.4). */
const DRAG_THRESHOLD_PX = 6;

/** Constante temporal (ms) del easing con que el dibujo alcanza la posición del motor tras un clic/drop. */
const FOLLOW_TAU_MS = 110;

/** Convergencia del easing (px): por debajo, el motor manda directo y se desbloquea (B-037.4). */
const FOLLOW_EPS_PX = 0.5;

/**
 * Tope temporal del easing (ms): la cola del exponencial es tan lenta que el
 * dibujo SE VE asentado mucho antes de bajar del umbral de 0.5 px — un salto
 * largo seguía bloqueado medio segundo tras quedar visualmente quieto
 * (petición del usuario, 2026-12-11: «tras un doble clic el primer arrastre
 * se bloquea»). Pasado el tope se asienta el residual invisible y se libera
 * el bloqueo. */
const FOLLOW_MAX_MS = 700;

/** Delta mínimo (s) para que un clic/drop cuente como cambio de posición (anti-no-op). */
const SEEK_MIN_DELTA_S = 0.05;

/** Cuánto suena una nota pulsada en la partitura (audición, ms). */
const NOTE_PLUCK_MS = 350;

/**
 * Cola del oro (ms) tras el onset (2026-12-27, petición del usuario): antes
 * 350 — la nota seguía dorada medio segundo después de que la banda de la
 * aguja la había dejado atrás. Con 150 la nota se despinta nada más salir
 * de la banda (el CSS completa con un fade de fill ~160 ms, sensación de
 * «despintarse», no de apagón). */
const SOUNDING_TAIL_MS = 180;

/**
 * Anticipación del oro (ms) antes del onset (2026-12-27): unos 110 ms para
 * que la nota tenga tiempo de encenderse del todo con el fade de entrada de
 * 90 ms antes de que la aguja la alcance, sin adelantarse demasiado. El bucket
 * del rAF de 30 ms evita que el encendido llegue tarde por el redondeo.
 */
const SOUNDING_LEAD_MS = 110;

/** Cubo del rAF (ms) para recalcular el oro: 30 ms ≈ dos fotogramas. */
const SOUNDING_BUCKET_MS = 30;

/**
 * Geometría de la pauta vacía del papel de carga: posiciones REALES de las 10
 * líneas (dos pentagramas de piano) medidas en vivo sobre el SVG de Verovio a
 * STRIP_SCALE 40 con el viewport de 210 px y el grabado centrado (negras de
 * 0.52 px, interlineado 7.2 px). Deterministas: Verovio reparte igual para
 * cualquier pieza a dos pentagramas, así que el papel de la primera carga casa
 * con el grabado que llega.
 */
const PAUTA_PLACEHOLDER = {
  viewportH: 210,
  stroke: 0.52,
  ys: [56.28, 63.48, 70.68, 77.88, 85.08, 128.28, 135.48, 142.68, 149.88, 157.08],
};

/**
 * Última geometría medida de un render real (y relativos al viewport): el
 * papel de la siguiente carga usa las posiciones exactas de la pieza
 * anterior, por si el ajuste de página de Verovio cambió la altura.
 */
let pautaCache: number[] | null = null;

/**
 * Estados del motor que admiten situar la partitura (B-037.4). En `preroll`
 * un seek se perdería (el anclaje del final de la cuenta restaura la posición
 * de partida) y en `waiting` el alumno está clavado en un gate: bloqueado.
 */
export function seekAllowed(status: string): boolean {
  return status === "stopped" || status === "paused" || status === "playing";
}

/** La subida a mano es efímera: sin fila en el backend, no hay MusicXML que pedir. */
const UPLOAD_MESSAGE = "La partitura grabada solo está disponible para las piezas del catálogo.";

/** Qué pieza quiere mostrar la franja: la del catálogo (o demo), una subida sin partitura, o nada. */
export type StripTarget =
  | { kind: "catalog"; pieceId: string }
  | { kind: "catalog-unavailable" }
  | { kind: "upload" };

/**
 * El pentagrama solo existe en el backend para piezas con id (catálogo y
 * demo). Las subidas a mano son efímeras (POST /pieces/preview no persiste),
 * así que la franja las declara no disponibles en vez de fingir que puede.
 */
export function stripTarget(piece: PianoPiece | null, demoPieceId: string): StripTarget {
  if (piece === null) return { kind: "catalog", pieceId: demoPieceId };
  if (piece.kind === "catalog") return { kind: "catalog", pieceId: piece.id };
  return { kind: "upload" };
}

/** Mensaje de la franja para un fallo del endpoint de partitura. */
export function stripErrorMessage(code: string | null | undefined): string {
  if (code === "score_unsupported") {
    return "Esta pieza no tiene partitura doble disponible (una sola mano identificada).";
  }
  if (code === "score_conversion_failed") {
    return "No se pudo grabar la partitura de esta pieza.";
  }
  return "No se pudo cargar la partitura.";
}

function codeOf(exc: unknown): string | null {
  if (exc instanceof ApiError) return exc.code;
  return null;
}

/** Símbolos que el botón «Símbolos» puede ocultar/mostrar (solo visual). */
type SymbolKey = "rests" | "accid" | "tie" | "dots" | "clef" | "meter" | "key";

const SYMBOL_TOGGLES: readonly { key: SymbolKey; label: string; title: string }[] = [
  { key: "rests", label: "Silencios", title: "Oculta las figuras de silencio (los huecos se conservan)" },
  {
    key: "accid",
    label: "Alteraciones",
    title: "Oculta sostenidos, bemoles y becuadros (solo visual: la altura no cambia)",
  },
  { key: "tie", label: "Ligaduras", title: "Oculta los arcos de ligadura (solo visual)" },
  { key: "dots", label: "Puntillos", title: "Oculta los puntos de duración (solo visual)" },
  { key: "clef", label: "Claves", title: "Oculta las claves de sol y fa" },
  { key: "meter", label: "Compás", title: "Oculta la cifra de compás" },
  { key: "key", label: "Armadura", title: "Oculta la armadura (solo visual: la altura no cambia)" },
];

export function ScoreStrip({ player }: ScoreStripProps) {
  const { expanded } = useSyncExternalStore(
    subscribeScoreStrip,
    getScoreStripSnapshot,
    getScoreStripSnapshot,
  );
  const piece = useSyncExternalStore(subscribePianoPiece, getPianoPiece, getPianoPiece);
  const target = stripTarget(piece, DEMO_PIECE_ID);
  const pieceId = target.kind === "catalog" ? target.pieceId : null;

  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const needleRef = useRef<HTMLDivElement | null>(null);
  const floatRef = useRef<HTMLButtonElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const boxesRef = useRef<MeasureBox[]>([]);
  const totalWidthRef = useRef(0);
  const startsRef = useRef<readonly number[]>([]);
  const endRef = useRef<number | undefined>(undefined);
  // B-037.5 (plan B): mapa onset→(instante de rejilla, x pintada) desde el timemap.
  // Se reconstruye en cada medida del canvas; null (o sin anclas con x) = fallback
  // al lineal por compás de score-scroll, que es el comportamiento de siempre.
  const onsetMapRef = useRef<OnsetMap | null>(null);
  const highlightedRef = useRef<Set<string>>(new Set());
  const highlightBucketRef = useRef(-1);
  startsRef.current = player.measures?.starts_s ?? [];
  endRef.current = player.measures?.end_s;

  // Interacción con la partitura (B-037.4). El rAF guarda la última x pintada
  // (lastXRef); el arrastre vive en dragRef (scrubX = x bajo la aguja); el
  // easing hacia el motor en followRef; y lockedRef cierra la puerta a nuevos
  // gestos hasta que el dibujo asienta en la posición del motor.
  const lastXRef = useRef<number | null>(null);
  const followRef = useRef<{ x: number; at: number; startedAt: number } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startScoreX: number;
    moved: boolean;
    scrubX: number;
    /** Notas bajo el puntero AL BAJAR (el acorde entero si es un conjunto):
     * la captura del puntero hace que el `pointerup` apunte al viewport. */
    downNotes: string[];
  } | null>(null);
  const lockedRef = useRef(false);
  const [grabbing, setGrabbing] = useState(false);
  // Diagnóstico de sincronía (dev, plan A 2026-12-11): los datos crudos se
  // PUBLICAN en score-diag-store tras cada medición (el panel los consume
  // desde la franja o desde la pestaña «Partitura» del menú Depurar); el
  // toggle D solo existe en development.
  const [diagOpen, setDiagOpen] = useState(false);
  // Petición del usuario (2026-12-27): menos tinta para leer. Oculta símbolos
  // del SVG con visibility:hidden (el hueco y las medidas no cambian: solo se
  // despinta la tinta; el XML, el timemap y la sincronía quedan igual). Las
  // marcas de tempo no están en el SVG (stripTempoMarks las quita en el dibujo).
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const [hiddenSymbols, setHiddenSymbols] = useState<readonly SymbolKey[]>([]);
  const toggleSymbol = (key: SymbolKey) =>
    setHiddenSymbols((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));
  const applyScoreSymbols = (keys: readonly string[]) => {
    const valid = new Set<string>(SYMBOL_TOGGLES.map((item) => item.key));
    setHiddenSymbols(keys.filter((key): key is SymbolKey => valid.has(key)));
  };
  // Audición de notas pulsadas (B-037.4): qué teclas están pujadas ahora
  // mismo y su timeout de apagado, para que un clic rápido nunca deje nota
  // colgada. Va por el puerto note-input (no directo al sampler): así el
  // golpe SONA y además HUNDE la tecla en el teclado del escenario.
  const pluckRef = useRef<{ pitches: number[]; timeout: number } | null>(null);

  // 1) MusicXML + render de Verovio: solo con la franja abierta (lazy en dos
  //    niveles) y con cancelación si la pieza o el estado cambian mientras.
  useEffect(() => {
    if (!expanded || pieceId === null) {
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setError(null);
    (async () => {
      try {
        const score = await getScoreXml(pieceId);
        if (cancelled) return;
        // Simbología por pieza (BD, migración 0019): cada canción arranca con
        // su propio default guardado en el backend; los toggles del menú son
        // solo de esta sesión (el menú de administración aún no existe).
        applyScoreSymbols(score.hidden_symbols);
        const rendered = await renderStripSvg(score.musicxml);
        if (cancelled) return;
        setSvg(rendered);
      } catch (exc) {
        if (cancelled) return;
        setSvg(null);
        setError(stripErrorMessage(codeOf(exc)));
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [expanded, pieceId]);

  // 1-bis) Al cambiar de canción se ejecuta sola la acción del botón «Limpiar y
  // volver a medir» del diagnóstico (2026-12-27, petición del usuario: al
  // cambiar de pieza la aguja quedaba desincronizada hasta pulsarlo a mano):
  // se descarta el snapshot de la pieza anterior y se pide una medición fresca.
  // La medida también se re-ejecuta cuando cambia `player.measures` (abajo),
  // porque el SVG nuevo puede llegar antes que la rejilla del motor nuevo.
  useEffect(() => {
    setHiddenSymbols([]);
    clearScoreDiag();
    requestScoreDiagRemeasure();
  }, [pieceId]);

  // 2) Medidas del dibujo + rellenos del hueco. Todo relativo al CANVAS (que
  //    lleva padding a CADA lado del pentagrama). Los rellenos clonan las
  //    líneas de pauta REALES (los 5 <path> de trazo de cada staff del primer
  //    compás) en SVG gemelos dentro de los padding: grosor, interlineado,
  //    color y alineación vertical exactos por construcción, y pegados al
  //    grabado (el SVG sale sin márgenes laterales). Petición del usuario:
  //    «modificar el svg directamente para rellenar el hueco».
  //    B-037.2 modelo Flowkey, evolucionado (2026-12-11, petición del
  //    usuario): el padding izquierdo = 50 % del viewport coloca la primera
  //    medida bajo la aguja del centro SIN desplazar el canvas — la aguja
  //    vive en el centro desde el primer instante y el arrastre tiene
  //    recorrido por el relleno antes del inicio.
  useEffect(() => {
    // dibujo nuevo (o franja cerrada): todo gesto en curso queda sin sentido
    dragRef.current = null;
    followRef.current = null;
    lockedRef.current = false;
    stopPluck();
    setGrabbing(false);
    if (!svg || !expanded) {
      boxesRef.current = [];
      totalWidthRef.current = 0;
      highlightedRef.current.clear();
      highlightBucketRef.current = -1;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const viewport = canvas.parentElement;

    const measure = () => {
      const svgEl = canvas.querySelector("svg");
      if (!svgEl) return;
      const svgRect = svgEl.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const padWidth = parseFloat(getComputedStyle(canvas).paddingRight) || 0;
      const padLeft = parseFloat(getComputedStyle(canvas).paddingLeft) || 0;

      // líneas de pauta reales: los <path> hijos directos de los dos primeros
      // g.staff (sol y fa del primer compás; el bbox del staff incluye la clave
      // y las notas, así que la pauta se toma de sus propias líneas)
      const lines: { y: number; width: number; color: string }[] = [];
      const staves = Array.from(canvas.querySelectorAll("g.staff")).slice(0, 2);
      for (const staff of staves) {
        for (const child of Array.from(staff.children)) {
          if (child.tagName.toLowerCase() !== "path") continue;
          const rect = child.getBoundingClientRect();
          const style = getComputedStyle(child);
          // El grosor del trazo viaja en unidades internas de Verovio (el SVG se
          // escala ~13:1 al CSS): el valor de getComputedStyle es el del
          // atributo SIN escalar, así que se multiplica por el factor de la
          // matriz de pantalla del propio path (getScreenCTM().a).
          const attrWidth = parseFloat(child.getAttribute("stroke-width") ?? "") || 0;
          const screen = (child as SVGGraphicsElement).getScreenCTM?.();
          const scale = screen && Math.abs(screen.a) > 1e-6 ? Math.abs(screen.a) : 1;
          const strokeWidth = attrWidth > 0 ? attrWidth * scale : parseFloat(style.strokeWidth) || 1;
          lines.push({
            y: rect.top - svgRect.top,
            width: strokeWidth,
            color: style.stroke,
          });
        }
      }

      // rellenos de renders previos fuera (React solo reescribe su innerHTML)
      canvas.querySelectorAll("svg[data-score-filler]").forEach((el) => el.remove());
      const NS = "http://www.w3.org/2000/svg";
      // Cache del papel de carga: posiciones de las 10 líneas RELATIVAS AL
      // VIEWPORT (el canvas es inset 0, así que su top coincide). La siguiente
      // carga sin SVG pinta el papel donde estuvo el grabado real.
      if (lines.length >= 10) {
        pautaCache = lines.map((l) => l.y + (svgRect.top - canvasRect.top));
      }
      // Rellenos clonados de pauta (los mismos <path> medidos, gemelos del
      // grabado): el DERECHO cubre el hueco que deja la cola al final, y el
      // IZQUIERDO (2026-12-11, petición del usuario) coloca la primera medida
      // bajo la aguja del centro: el canvas nace con la partitura en el medio
      // y el gesto de arrastre tiene recorrido desde el primer instante.
      const svgHeight = svgRect.height;
      const buildFiller = (side: "left" | "right") => {
        const width = side === "left" ? padLeft : padWidth;
        if (width <= 0 || lines.length < 10) return;
        const filler = document.createElementNS(NS, "svg");
        filler.setAttribute("viewBox", `0 0 ${width} ${svgHeight}`);
        filler.setAttribute("width", String(width));
        filler.setAttribute("height", String(svgHeight));
        filler.dataset.scoreFiller = side;
        filler.style.position = "absolute";
        // el SVG queda centrado en vertical dentro del canvas (zoom, B-037.4):
        // el relleno sigue su top real, no el del canvas
        filler.style.top = `${svgRect.top - canvasRect.top}px`;
        if (side === "left") filler.style.left = "0";
        else filler.style.right = "0";
        filler.style.pointerEvents = "none";
        filler.style.overflow = "visible";
        for (const { y, width: strokeWidth, color } of lines) {
          const line = document.createElementNS(NS, "line");
          // solapa 1px con el grabado: sin costura de subpíxel
          line.setAttribute("x1", "-1");
          line.setAttribute("x2", String(width + 1));
          line.setAttribute("y1", String(y));
          line.setAttribute("y2", String(y));
          line.setAttribute("stroke", color);
          line.setAttribute("stroke-width", String(strokeWidth));
          filler.appendChild(line);
        }
        canvas.appendChild(filler);
      };
      buildFiller("left");
      buildFiller("right");

      // Ancho de la aguja (2026-12-27, petición del usuario): banda del tamaño
      // de «un circulito de nota» y un poco más. Se mide la MEDIANA del ancho
      // pintado de los g.notehead del grabado (negras y blancas comparten
      // ancho; las redondas, más anchas, sobran de la mediana) y se deja en
      // --needle-w del propio elemento con un 25% extra, que el CSS consume
      // para width. El re-measure del ResizeObserver la re-fija,
      // inofensivamente.
      const headWidths: number[] = [];
      canvas.querySelectorAll("g.notehead").forEach((head) => {
        const rect = head.getBoundingClientRect();
        if (rect.width > 0) headWidths.push(rect.width);
      });
      if (headWidths.length > 0) {
        headWidths.sort((a, b) => a - b);
        const median = headWidths[Math.floor(headWidths.length / 2)];
        needleRef.current?.style.setProperty("--needle-w", `${Math.round(median * 1.25)}px`);
      }

      // Áreas de golpe (B-037.4): las cabezas huecas (blancas, punteadas…) son
      // anillos — el agujero no pinta y con `visiblePainted` el puntero lo
      // atraviesa: ni hover dorado ni clic. Un rect invisible por nota, cubriendo
      // su caja entera (bbox local del grupo), lo captura: hueco incluido.
      // `fill="none"` (atributo) + el :not(.note-hit) de las reglas de oro lo
      // mantiene siempre invisible; `pointer-events: all` lo hace pulsable.
      for (const note of Array.from(canvas.querySelectorAll("g.note"))) {
        if (note.querySelector(".note-hit")) continue;
        const bbox = (note as SVGGraphicsElement).getBBox();
        if (bbox.width <= 0 || bbox.height <= 0) continue;
        const hit = document.createElementNS(NS, "rect");
        hit.setAttribute("class", "note-hit");
        hit.setAttribute("x", String(bbox.x));
        hit.setAttribute("y", String(bbox.y));
        hit.setAttribute("width", String(bbox.width));
        hit.setAttribute("height", String(bbox.height));
        hit.setAttribute("fill", "none");
        hit.setAttribute("stroke", "none");
        hit.setAttribute("pointer-events", "all");
        note.appendChild(hit);
      }

      const boxes: MeasureBox[] = [];
      const measuresList = Array.from(canvas.querySelectorAll("g.measure"));
      const measureIndexByElement = new Map<Element, number>(
        measuresList.map((element, index) => [element, index]),
      );
      canvas.querySelectorAll("g.measure").forEach((element) => {
        const rect = element.getBoundingClientRect();
        boxes.push({ left: rect.left - canvasRect.left, width: rect.width });
      });
      boxesRef.current = boxes;
      totalWidthRef.current = canvasRect.width;
      // Datos crudos del diagnóstico: x pintada (borde izquierdo de la nota,
      // donde debe estar la aguja en su onset), compás y pentagrama pintados
      // por id (el pentagrama distingue las manos para el pack de sincronía).
      const noteX = new Map<string, number>();
      const noteMeasure = new Map<string, number>();
      const noteStaff = new Map<string, number>();
      const staffIndexByElement = new Map<Element, number>();
      for (const element of measuresList) {
        Array.from(element.querySelectorAll(":scope > g.staff")).forEach((staff, index) => {
          staffIndexByElement.set(staff, index);
        });
      }
      for (const note of Array.from(canvas.querySelectorAll("g.note[id]"))) {
        const rect = note.getBoundingClientRect();
        if (rect.width <= 0 && rect.height <= 0) continue;
        noteX.set(note.id, rect.left - canvasRect.left);
        const measureElement = note.closest("g.measure");
        const index = measureElement === null ? undefined : measureIndexByElement.get(measureElement);
        if (index !== undefined) noteMeasure.set(note.id, index);
        const staffElement = note.closest("g.staff");
        const staffIndex = staffElement === null ? undefined : staffIndexByElement.get(staffElement);
        if (staffIndex !== undefined) noteStaff.set(note.id, staffIndex);
      }
      publishScoreDiag(noteX, noteMeasure, noteStaff, boxes);
      // B-037.5: el mapa onset→x se reconstruye con cada medida (noteX/noteMeasure/
      // boxes cambian con el viewport; el timemap es estable por pieza renderizada).
      onsetMapRef.current = buildOnsetMap({
        timemap: getTimemap(),
        noteMeasure,
        noteX,
        starts_s: startsRef.current,
        boxes,
        end_s: endRef.current,
      });
    };

    measure();
    // El relleno izquierdo mide 50 % del viewport: al redimensionar cambia el
    // padding del canvas y con él las coordenadas de las cajas — re-medir. El
    // canvas es absolute (no afecta al tamaño del viewport): sin bucles.
    // El panel de diagnóstico también puede pedirlo («Limpiar y volver a
    // medir», que limpia el snapshot y nos notifica la petición).
    const stopRemeasure = subscribeScoreDiagRemeasure(() => measure());
    if (viewport && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => measure());
      observer.observe(viewport);
      return () => {
        stopRemeasure();
        observer.disconnect();
      };
    }
    return () => stopRemeasure();
  }, [svg, expanded, player.measures]);

  // 3) La aguja: un rAF local traslada la tirada sin re-render de React, con
  //    la MISMA conversión de tiempo que la cascada y el compás de la barra
  //    (position_s escalado por el factor contra los inicios de partitura).
  //    `svg` entra en las deps: el canvas solo existe cuando ya se renderizó,
  //    y sin esta dependencia el rAF de la primera renderización se quedaba
  //    fuera (el canvas aún no estaba y el efecto moría en su guarda).
  useEffect(() => {
    if (!expanded || svg === null) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    const step = (ts: number) => {
      const boxes = boxesRef.current;
      const starts = startsRef.current;
      const scoreSeconds = musicalPosition(player.getDisplayPosition(), player.tempoFactor);
      // B-037.5: con mapa onset→x, la aguja pasa por la cabeza pintada de cada nota
      // cuando SUENA (anclas del timemap renormalizadas al reloj de la rejilla);
      // sin mapa (o sin anclas con x), el lineal por compás de siempre.
      const map = onsetMapRef.current;
      let x =
        map !== null && map.xAnchors.length > 0
          ? onsetXAt(scoreSeconds, map)
          : scoreXAt(scoreSeconds, starts, boxes, endRef.current);
      if (x !== null) {
        // B-037.4: durante el arrastre manda el scrub (el motor no se toca
        // hasta el drop); tras un clic/drop, el dibujo alcanza con easing la
        // posición del motor — objetivo en movimiento si está sonando — y al
        // converger se desbloquea la interacción.
        const drag = dragRef.current;
        const follow = followRef.current;
        if (drag !== null && drag.moved) {
          x = drag.scrubX;
        } else if (follow !== null) {
          const rate = 1 - Math.exp(-(ts - follow.at) / FOLLOW_TAU_MS);
          const next = follow.x + (x - follow.x) * rate;
          if (
            Math.abs(next - x) < FOLLOW_EPS_PX ||
            ts - follow.startedAt >= FOLLOW_MAX_MS
          ) {
            followRef.current = null;
            lockedRef.current = false; // el motor está en posición
          } else {
            followRef.current = { x: next, at: ts, startedAt: follow.startedAt };
            x = next;
          }
        }
        lastXRef.current = x;
        // Modelo Flowkey (B-037.2): con el relleno izquierdo (2026-12-11), la
        // aguja nace plantada en el ancla — el primer compás ya está en el
        // centro (translate 0) y solo corre la partitura al sonar. El
        // preroll negativo mantiene el viaje de la cuenta (needleXAt).
        const viewportWidth = canvas.parentElement?.clientWidth ?? 0;
        canvas.style.transform = `translateX(${scrollTranslate(x, viewportWidth)}px)`;
        const needle = needleRef.current;
        if (needle) needle.style.left = `${needleXAt(x, viewportWidth)}px`;
      } else {
        lastXRef.current = null;
      }
      // B-037.3: notas en oro, EN LA AGUJA. Onsets del timemap con ventana
      // corta (SOUNDING_TAIL_MS por detrás y SOUNDING_LEAD_MS de anticipación:
      // la nota se enciende apenas unos ms antes de que la banda la alcance y
      // se despinta al salir de ella). Throttled por cubo de 30 ms: el DOM
      // solo se toca cuando cambia el conjunto. Con interacción en curso el oro
      // sigue a la x PINTADA (timeAtX la devuelve a tiempo), no al motor.
      const scrubbing = dragRef.current !== null && dragRef.current.moved;
      const interacting = scrubbing || followRef.current !== null;
      const needleSeconds =
        x !== null && interacting
          ? (map !== null && map.xAnchors.length > 0
              ? (onsetTimeAt(x, map) ?? scoreSeconds)
              : (timeAtX(x, starts, boxes, endRef.current) ?? scoreSeconds))
          : scoreSeconds;
      // Vista previa de la cascada mientras se arrastra la partitura: se
      // publica en segundos de SCHEDULE (el motor y la cascada trabajan
      // escalados por tempoFactor; seekFromScoreX hace target/factor).
      if (scrubbing) {
        setScoreScrubPreview(needleSeconds / (player.tempoFactor || 1));
      } else {
        setScoreScrubPreview(null);
      }
      const ms = needleSeconds * 1000;
      const bucket = Math.floor(ms / SOUNDING_BUCKET_MS);
      if (bucket !== highlightBucketRef.current) {
        highlightBucketRef.current = bucket;
        // B-037.5: ventana de ids bajo el RELOJ DE LA REJILLA (anclas mapeadas);
        // sin mapa, la ventana del timemap crudo de B-037.3 (relojes iguales).
        const goldMap = onsetMapRef.current;
        const nextIds =
          ms > 0
            ? goldMap !== null && goldMap.anchors.length > 0
              ? onsetIdsInWindow(goldMap, ms - SOUNDING_TAIL_MS, ms + SOUNDING_LEAD_MS)
              : notesStartingBetween(ms - SOUNDING_TAIL_MS, ms + SOUNDING_LEAD_MS)
            : [];
        const { add, remove } = diffSounding(highlightedRef.current, nextIds);
        for (const id of remove) {
          const el = canvas.querySelector(`[id="${id}"]`);
          if (el) {
            el.classList.remove("sounding");
            highlightedRef.current.delete(id);
          }
        }
        for (const id of add) {
          const el = canvas.querySelector(`[id="${id}"]`);
          if (el) {
            el.classList.add("sounding");
            highlightedRef.current.add(id);
          }
        }
      }
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(frame);
      setScoreScrubPreview(null);
    };
  }, [expanded, svg, player]);

  // 4) Botón flotante (franja colapsada): se ancla a la esquina inferior
  //    derecha de la cascada, justo sobre el teclado. El teclado es el último
  //    hijo de la sección «Piano» (PianoStage), así que el ancla se mide del
  //    DOM y se recalcula con ResizeObserver (la altura cambia con la pieza
  //    y el rango visible). Sin medir nada, un `bottom` fijo se descuadraría.
  //    2026-12-27 (petición del usuario): el `right` también se mide — era 14px
  //    del VIEWPORT y en escritorio la columna derecha es el panel del mentor
  //    (el botón caía encima del chat); ahora es el borde derecho de la
  //    sección Piano, que es el borde derecho real de la cascada.
  useEffect(() => {
    if (expanded) return;
    const button = floatRef.current;
    if (!button) return;
    const apply = () => {
      const piano = document.querySelector('section[aria-label="Piano"]');
      const keyboard = piano?.lastElementChild;
      if (!piano || !keyboard) return;
      const keyboardTop = keyboard.getBoundingClientRect().top;
      const pianoRect = piano.getBoundingClientRect();
      button.style.bottom = `${Math.max(window.innerHeight - keyboardTop + 10, 10)}px`;
      button.style.right = `${Math.max(window.innerWidth - pianoRect.right + 14, 14)}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    const piano = document.querySelector('section[aria-label="Piano"]');
    if (piano) observer.observe(piano);
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [expanded, piece]);

  // 5) Modo inmersivo (petición del usuario, B-037): con la franja desplegada
  //    o en tablet, el layout oculta el footer y el header pasa a burbuja
  //    vertical. La decisión vive en `html[data-immersive]`; el CSS de layout
  //    y del header reacciona a ese atributo. Al desmontar, se limpia.
  useEffect(() => {
    const media = window.matchMedia(`(max-width: ${TABLET_MAX_WIDTH_PX}px)`);
    const apply = () => {
      if (expanded || media.matches) document.documentElement.dataset.immersive = "1";
      else delete document.documentElement.dataset.immersive;
    };
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      delete document.documentElement.dataset.immersive;
    };
  }, [expanded]);

  const placeholder = target.kind === "upload" ? UPLOAD_MESSAGE : error;

  // --- Interacción con la partitura (B-037.4) ---

  /** Sitúa el motor en el instante de la x dada (ya saturada a la partitura pintada). */
  const seekFromScoreX = (scoreX: number) => {
    // B-037.5: la inversa del mapa onset (las mismas anclas que la aguja) cuando
    // existe; timeAtX por compás en el fallback. Misma saturación de rango.
    const goldMap = onsetMapRef.current;
    const target =
      goldMap !== null && goldMap.xAnchors.length > 0
        ? onsetTimeAt(scoreX, goldMap)
        : timeAtX(scoreX, startsRef.current, boxesRef.current, endRef.current);
    if (target === null) return;
    const factor = player.tempoFactor || 1;
    const current = musicalPosition(player.getDisplayPosition(), player.tempoFactor);
    if (Math.abs(target - current) < SEEK_MIN_DELTA_S) return; // ya está el motor ahí
    // el motor se ubica (clamp a duración y preroll del siguiente play, dentro del engine)
    player.seek(target / factor);
    // bloqueado hasta que el dibujo asiente en la posición nueva (clics repetidos)
    lockedRef.current = true;
    if (lastXRef.current !== null) {
      const now = performance.now();
      followRef.current = { x: lastXRef.current, at: now, startedAt: now };
    }
  };

  /** Apaga las notas pujadas, si las hay (nunca una tecla colgada). */
  const stopPluck = () => {
    const pluck = pluckRef.current;
    if (pluck !== null) {
      window.clearTimeout(pluck.timeout);
      for (const pitch of pluck.pitches) {
        emitNoteOff({ pitch, velocity: 0, source: "screen" });
      }
      pluckRef.current = null;
    }
  };

  /**
   * PULSAR notas (B-037.4): suenan y se hunden, no trasladan. Un acorde
   * entero si la nota cae dentro de un `g.chord` (todas sus `g.note` a la
   * vez). Por el puerto note-input: TransportProvider la suena y Keyboard
   * hunde la tecla — el mismo camino que el teclado del PC o el piano
   * en pantalla.
   */
  const auditionNotes = (noteIds: string[]) => {
    const pitches = noteIds
      .map((id) => notePitchFor(id))
      .filter((pitch): pitch is number => pitch !== null);
    if (pitches.length === 0) return;
    stopPluck();
    pluckRef.current = {
      pitches,
      timeout: window.setTimeout(() => {
        pluckRef.current = null;
        for (const pitch of pitches) {
          emitNoteOff({ pitch, velocity: 0, source: "screen" });
        }
      }, NOTE_PLUCK_MS),
    };
    for (const pitch of pitches) {
      emitNoteOn({ pitch, velocity: AUDITION_VELOCITY, source: "screen" });
    }
  };

  /** Notas bajo un target: la nota pulsada, o TODAS las del acorde si cuelga
   *  de un `g.chord` (Verovio agrupa así los conjuntos). */
  const notesAt = (target: EventTarget | null): string[] => {
    if (!(target instanceof Element)) return [];
    const note = target.closest("g.note");
    if (note === null || note.id === "") return [];
    const chord = note.closest("g.chord");
    if (chord !== null) {
      return Array.from(chord.querySelectorAll("g.note"))
        .map((element) => element.id)
        .filter((id) => id !== "");
    }
    return [note.id];
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // un gesto cada vez: nada de tormentas de clics. CON el easing de un seek
    // aún en curso SÍ se puede empezar a arrastrar: el gesto manda y retira el
    // easing al moverse (petición del usuario, 2026-12-11 — el bloqueo que
    // sobrevivía al asentado visual mataba el primer arrastre tras un doble
    // clic). Sin easing en curso, el bloqueo sigue cerrando la puerta.
    if (lockedRef.current && followRef.current === null) return;
    if (!seekAllowed(player.status)) return; // preroll/espera: el motor no está en posición
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (!expanded || svg === null || boxesRef.current.length === 0 || startsRef.current.length === 0) {
      return;
    }
    const startScoreX = lastXRef.current;
    if (startScoreX === null) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScoreX,
      moved: false,
      scrubX: startScoreX,
      // las notas se leen AQUÍ: con captura activa, el pointerup ya no las ve
      downNotes: notesAt(event.target),
    };
    // punteros reales siempre capturan; un evento sintético (tests, devtools)
    // no tiene pointerId activo y lanzaría NotFoundError
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* sin captura: el gesto sigue funcionando en la misma pestaña */
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setGrabbing(true);
      // el gesto manda: el easing del seek anterior se retira y el bloqueo se
      // libera — el scrub parte del dibujo tal como está pintado (sin salto)
      followRef.current = null;
      lockedRef.current = false;
    }
    if (drag.moved) {
      // arrastrar = scrub: la x bajo la aguja sigue al gesto, saturada a la
      // partitura grabada (ni antes del inicio ni después del final)
      const boxes = boxesRef.current;
      const lastIndex = Math.min(startsRef.current.length, boxes.length) - 1;
      const minX = boxes[0]?.left ?? 0;
      const maxX = (boxes[lastIndex]?.left ?? 0) + (boxes[lastIndex]?.width ?? 0);
      drag.scrubX = Math.min(Math.max(drag.startScoreX - dx, minX), maxX);
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    setScoreScrubPreview(null);
    setGrabbing(false);
    if (drag.moved) {
      // drop: AHORA se aplica el cambio al motor (petición del usuario)
      seekFromScoreX(drag.scrubX);
    } else if (drag.downNotes.length > 0) {
      // clic sencillo sobre nota(s): suenan y se hunden; NO trasladan
      auditionNotes(drag.downNotes);
    }
  };

  /** DOBLE clic: el punto pulsado viaja suavemente hasta la aguja y el motor
   *  se sitúa en ese instante (el easing lo hace el rAF). */
  const onDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (lockedRef.current) return; // un gesto cada vez
    if (!seekAllowed(player.status)) return; // preroll/espera: el motor no está en posición
    if (event.target instanceof Element && event.target.closest("button")) return;
    if (!expanded || svg === null || boxesRef.current.length === 0 || startsRef.current.length === 0) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    seekFromScoreX(event.clientX - canvas.getBoundingClientRect().left);
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    setScoreScrubPreview(null);
    setGrabbing(false);
    if (drag.moved) {
      // cancelado: sin seek — el dibujo vuelve suavemente a la posición del motor
      const now = performance.now();
      followRef.current = { x: drag.scrubX, at: now, startedAt: now };
    }
  };

  return (
    <section className={styles.strip} aria-label="Partitura grabada">
      {!expanded && (
        <button
          ref={floatRef}
          type="button"
          className={styles.floatToggle}
          aria-label="Mostrar partitura"
          aria-expanded={false}
          /* Señalizable: plegada, lo que representa la partitura es el
             icono que la abre (el bocadillo del mentor lo apunta). */
          data-mentor-target="partitura"
          onClick={() => setScoreStripExpanded(true)}
        >
          <span
            className={styles.icon}
            aria-hidden="true"
            style={{
              maskImage: "url(/assets/icons/partitura.svg)",
              WebkitMaskImage: "url(/assets/icons/partitura.svg)",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
              maskPosition: "center",
              WebkitMaskPosition: "center",
              maskSize: "contain",
              WebkitMaskSize: "contain",
            }}
          />
        </button>
      )}
      {expanded && (
        <div
          ref={viewportRef}
          id="score-strip-body"
          className={`${styles.viewport} ${grabbing ? styles.grabbing : ""}`}
          /* Señalizable: desplegada, el bocadillo del mentor apunta aquí. */
          data-mentor-target="partitura"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onDoubleClick={onDoubleClick}
        >
          {process.env.NODE_ENV === "development" && (
            <button
              type="button"
              className={styles.diagToggle}
              onClick={() => setDiagOpen((open) => !open)}
              aria-label="Diagnóstico de sincronía (dev)"
              title="Diagnóstico de sincronía (dev)"
            >
              D
            </button>
          )}
          <button
            type="button"
            className={symbolsOpen ? `${styles.symbolsToggle} ${styles.symbolsToggleOpen}` : styles.symbolsToggle}
            aria-expanded={symbolsOpen}
            aria-controls="score-symbols-menu"
            title="Mostrar u ocultar símbolos de la partitura (solo visual)"
            onClick={() => setSymbolsOpen((open) => !open)}
          >
            Símbolos
          </button>
          {symbolsOpen && (
            <div
              id="score-symbols-menu"
              className={styles.symbolsMenu}
              role="group"
              aria-label="Mostrar u ocultar símbolos de la partitura"
            >
              {SYMBOL_TOGGLES.map(({ key, label, title }) => {
                const visible = !hiddenSymbols.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={styles.symbolItem}
                    aria-pressed={visible}
                    title={title}
                    onClick={() => toggleSymbol(key)}
                  >
                    <span className={styles.symbolCheck} aria-hidden="true">
                      {visible ? "✓" : "○"}
                    </span>
                    {label}
                  </button>
                );
              })}
              <p className={styles.symbolsNote}>
                Solo visual: el audio, las notas y la aguja no cambian. Las indicaciones de tempo ya
                no se dibujan (se apilan en rubato).
              </p>
            </div>
          )}
          <button
            type="button"
            className={styles.hideToggle}
            aria-label="Ocultar partitura"
            aria-expanded={true}
            onClick={() => setScoreStripExpanded(false)}
          >
            <span
              className={styles.icon}
              aria-hidden="true"
              style={{
                maskImage: "url(/assets/icons/partitura-ocultar.svg)",
                WebkitMaskImage: "url(/assets/icons/partitura-ocultar.svg)",
                maskRepeat: "no-repeat",
                WebkitMaskRepeat: "no-repeat",
                maskPosition: "center",
                WebkitMaskPosition: "center",
                maskSize: "contain",
                WebkitMaskSize: "contain",
              }}
            />
          </button>
          {svg !== null ? (
            <div
              ref={canvasRef}
              className={styles.canvas}
              data-hidden-symbols={hiddenSymbols.length > 0 ? hiddenSymbols.join(" ") : undefined}
              // SVG generado por Verovio a partir del MusicXML de NUESTRO
              // backend (B-037.1): contenido validado, nunca una fuente externa.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : busy && error === null ? (
            <div className={styles.paper} aria-hidden="true">
              <svg
                className={styles.paperStaff}
                viewBox={`0 0 1000 ${PAUTA_PLACEHOLDER.viewportH}`}
                preserveAspectRatio="none"
              >
                {(pautaCache ?? PAUTA_PLACEHOLDER.ys).map((y) => (
                  <line key={y} x1="0" x2="1000" y1={y} y2={y} strokeWidth={PAUTA_PLACEHOLDER.stroke} />
                ))}
              </svg>
              <div className={styles.paperCenter}>
                <Spinner size={44} />
                <p className={styles.paperText}>Cargando partitura…</p>
              </div>
            </div>
          ) : (
            <p className={`${styles.placeholder} ${error !== null ? styles.error : ""}`}>
              {placeholder ?? ""}
            </p>
          )}
          <div ref={needleRef} className={styles.needle} aria-hidden="true" />
        </div>
      )}
      {process.env.NODE_ENV === "development" && diagOpen && (
        <ScoreStripDiagnostics onClose={() => setDiagOpen(false)} />
      )}
    </section>
  );
}
