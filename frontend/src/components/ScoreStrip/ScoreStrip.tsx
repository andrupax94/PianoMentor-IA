"use client";
// description: Franja de partitura grabada (B-037.2): pentagrama de Verovio que fluye de derecha a izquierda bajo una aguja fija al centro, sincronizado con el transporte (mismo reloj que la cascada). Sin barra de título: el toggle vive en un botón flotante (colapsada, esquina inferior derecha de la cascada) y en la esquina superior derecha de la propia franja (desplegada); al desplegarse (o en tablet) activa el modo inmersivo del layout.
// context: Vive en PlaybackArea bajo PianoStage y consume GET /pieces/{id}/score (B-037.1) con caché en memoria. La aguja es presentación pura: deriva x de la posición del transporte con la rejilla del motor (musicalPosition + scoreXAt, la misma conversión de measures.ts) y no toca el motor. El SVG de Verovio entra por innerHTML: es contenido generado por NUESTRO backend a partir de los MIDIs validados, nunca de una fuente externa. La lógica situable vive en src/lib (score-scroll, score-xml, verovio-loader); aquí solo queda el DOM y los efectos.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { ApiError } from "../../lib/api-client";
import { DEMO_PIECE_ID, getPianoPiece, subscribePianoPiece } from "../../lib/piece-store";
import type { PianoPiece } from "../../lib/piece-store";
import { musicalPosition } from "../../lib/playback-schedule";
import { diffSounding } from "../../lib/score-highlight";
import type { MeasureBox } from "../../lib/score-scroll";
import { needleXAt, scoreXAt, scrollTranslate } from "../../lib/score-scroll";
import {
  getScoreStripSnapshot,
  setScoreStripExpanded,
  subscribeScoreStrip,
} from "../../lib/score-strip-store";
import { getScoreXml, isScoreUnsupported } from "../../lib/score-xml";
import { notesStartingBetween, renderStripSvg } from "../../lib/verovio-loader";
import styles from "./ScoreStrip.module.css";
import type { ScoreStripProps } from "./ScoreStrip.types";

/** Franja a partir de esta anchura de viewport: el modo inmersivo es suyo (petición del usuario, B-037). */
const TABLET_MAX_WIDTH_PX = 900;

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
  const boxesRef = useRef<MeasureBox[]>([]);
  const totalWidthRef = useRef(0);
  const startsRef = useRef<readonly number[]>([]);
  const endRef = useRef<number | undefined>(undefined);
  const highlightedRef = useRef<Set<string>>(new Set());
  const highlightBucketRef = useRef(-1);
  startsRef.current = player.measures?.starts_s ?? [];
  endRef.current = player.measures?.end_s;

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

  // 2) Medidas del dibujo + relleno del hueco. Todo relativo al CANVAS (que
  //    lleva padding a cada lado del pentagrama). El relleno clona las líneas
  //    de pauta REALES (los 5 <path> de trazo de cada staff del primer
  //    compás) en un SVG gemelo dentro del padding derecho: grosor,
  //    interlineado, color y alineación vertical exactos por construcción, y
  //    pegado al grabado (el SVG sale sin márgenes laterales). Petición del
  //    usuario: «modificar el svg directamente para rellenar el hueco».
  //    B-037.2 modelo Flowkey: SIN relleno a la izquierda — la partitura va
  //    pegada al borde y la aguja viaja sobre ella hasta el centro.
  useEffect(() => {
    if (!svg || !expanded) {
      boxesRef.current = [];
      totalWidthRef.current = 0;
      highlightedRef.current.clear();
      highlightBucketRef.current = -1;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const svgEl = canvas.querySelector("svg");
    if (!svgEl) return;
    const svgRect = svgEl.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    const padWidth = parseFloat(getComputedStyle(canvas).paddingRight) || 0;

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
    if (padWidth > 0 && lines.length >= 10) {
      const svgHeight = svgRect.height;
      const NS = "http://www.w3.org/2000/svg";
      // SOLO lado derecho: al final la partitura corre hacia la izquierda y el
      // hueco que deja la cola lo cubre este relleno (el izquierdo no existe).
      const filler = document.createElementNS(NS, "svg");
      filler.setAttribute("viewBox", `0 0 ${padWidth} ${svgHeight}`);
      filler.setAttribute("width", String(padWidth));
      filler.setAttribute("height", String(svgHeight));
      filler.dataset.scoreFiller = "right";
      filler.style.position = "absolute";
      filler.style.top = "0";
      filler.style.right = "0";
      filler.style.pointerEvents = "none";
      filler.style.overflow = "visible";
      for (const { y, width, color } of lines) {
        const line = document.createElementNS(NS, "line");
        // solapa 1px con el grabado: sin costura de subpíxel
        line.setAttribute("x1", "-1");
        line.setAttribute("x2", String(padWidth + 1));
        line.setAttribute("y1", String(y));
        line.setAttribute("y2", String(y));
        line.setAttribute("stroke", color);
        line.setAttribute("stroke-width", String(width));
        filler.appendChild(line);
      }
      canvas.appendChild(filler);
    }

    const boxes: MeasureBox[] = [];
    canvas.querySelectorAll("g.measure").forEach((element) => {
      const rect = element.getBoundingClientRect();
      boxes.push({ left: rect.left - canvasRect.left, width: rect.width });
    });
    boxesRef.current = boxes;
    totalWidthRef.current = canvasRect.width;
  }, [svg, expanded]);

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
    const step = () => {
      const boxes = boxesRef.current;
      const starts = startsRef.current;
      const scoreSeconds = musicalPosition(player.getDisplayPosition(), player.tempoFactor);
      const x = scoreXAt(scoreSeconds, starts, boxes, endRef.current);
      if (x !== null) {
        // Modelo Flowkey (B-037.2): la aguja viaja hasta el ancla y desde ahí
        // se planta mientras corre la partitura.
        const viewportWidth = canvas.parentElement?.clientWidth ?? 0;
        canvas.style.transform = `translateX(${scrollTranslate(x, viewportWidth)}px)`;
        const needle = needleRef.current;
        if (needle) needle.style.left = `${needleXAt(x, viewportWidth)}px`;
      }
      // B-037.3: notas en oro, EN LA AGUJA. Onsets del timemap con ventana
      // corta (350 ms por detrás para que el golpe quede encendido un
      // instante, 80 ms de anticipación): las notas sostenidas ya no quedan
      // encendidas lejos de la aguja. Throttled por cubo de 120 ms: el DOM
      // solo se toca cuando cambia el conjunto.
      const ms = scoreSeconds * 1000;
      const bucket = Math.floor(ms / 120);
      if (bucket !== highlightBucketRef.current) {
        highlightBucketRef.current = bucket;
        const nextIds = ms > 0 ? notesStartingBetween(ms - 350, ms + 80) : [];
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
    return () => window.cancelAnimationFrame(frame);
  }, [expanded, svg, player]);

  // 4) Botón flotante (franja colapsada): se ancla a la esquina inferior
  //    derecha de la cascada, justo sobre el teclado. El teclado es el último
  //    hijo de la sección «Piano» (PianoStage), así que el ancla se mide del
  //    DOM y se recalcula con ResizeObserver (la altura cambia con la pieza
  //    y el rango visible). Sin medir nada, un `bottom` fijo se descuadraría.
  useEffect(() => {
    if (expanded) return;
    const button = floatRef.current;
    if (!button) return;
    const apply = () => {
      const piano = document.querySelector('section[aria-label="Piano"]');
      const keyboard = piano?.lastElementChild;
      if (!keyboard) return;
      const keyboardTop = keyboard.getBoundingClientRect().top;
      button.style.bottom = `${Math.max(window.innerHeight - keyboardTop + 10, 10)}px`;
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

  return (
    <section className={styles.strip} aria-label="Partitura grabada">
      {!expanded && (
        <button
          ref={floatRef}
          type="button"
          className={styles.floatToggle}
          aria-label="Mostrar partitura"
          aria-expanded={false}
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
        <div className={styles.viewport} id="score-strip-body">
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
              // SVG generado por Verovio a partir del MusicXML de NUESTRO
              // backend (B-037.1): contenido validado, nunca una fuente externa.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <p className={`${styles.placeholder} ${error !== null ? styles.error : ""}`}>
              {busy && error === null ? "Cargando partitura…" : placeholder ?? ""}
            </p>
          )}
          <div ref={needleRef} className={styles.needle} aria-hidden="true" />
        </div>
      )}
    </section>
  );
}
