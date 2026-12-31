// description: Cuadrícula con las notas cayendo: una columna por tecla blanca visible y bloques movidos por un rAF local, sin re-render por frame; la mano que toca la IA se pinta con su color (B-012.7). B-037.4: con countdown_s (preroll de un arranque seekado) monta el 3-2-1 centrado — tres números que aparecen pequeños, crecen y se desvanecen, uno por tercio del aire (ciclo capturado al entrar en preroll, animación CSS pura); se desmonta solo al arrancar la música. 2026-12-27: durante el arrastre de la partitura (score-scrub-preview) la cascada sigue la vista previa con easing exponencial (adelante y atrás, incluso en pausa/parada) y al soltar vuelve suavemente a la posición del motor. Con restPreview (escucha libre, sin sesión) en stopped no se vacía: muestra las notas del horizonte en reposo para que no aparezcan de golpe al dar play ni se borren al soltar el scrub en el inicio.
// context: B-007.3/B-012.7/B-037.4; alinea líneas y bloques con key-geometry (desfase residual 0.15 px), se congela en pausa salvo durante el scrub de la partitura (vista previa suavizada con scrubEasePosition, 2026-12-27) y se limpia en stop si no hay scrub. agentHand se lee por ref en cada frame para no reiniciar el bucle.

"use client";
// notas las mueve un bucle rAF local escribiendo transform directamente en el DOM,
// así no se re-renderiza el árbol por frame. La velocidad deriva de la posición del
// transporte: pausar congela la cascada y el factor de tempo la escala que el sonido.

import { useEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from "react";

import {
  getAppearanceServerSnapshot,
  getAppearanceSnapshot,
  subscribeAppearance,
  type AppearanceCascadeDensity,
} from "../../../lib/appearance-store";
import { fallingNotes, type FallingNote } from "../../../lib/falling-notes";
import { handColor, handOpacity, type AgentHand } from "../../../lib/hand-color";
import { createKeyGeometry, type KeyGeometry } from "../../../lib/key-geometry";
import { HORIZON_S } from "../../../lib/key-states";
import { countWhiteKeys } from "../../../lib/pitch";
import {
  SCRUB_EASE_EPS_S,
  getScoreScrubPreview,
  isScoreScrubPreviewActive,
  scrubEasePosition,
  subscribeScoreScrubPreview,
} from "../../../lib/score-scrub-preview";
import { useVisibleRange } from "../../../lib/useVisibleRange";
import styles from "./NoteFallGrid.module.css";
import type { NoteFallGridProps } from "./NoteFallGrid.types";

/** Suelo de columnas para no renderizar un grid vacío con un rango inválido. */
const MIN_COLUMNS = 1;

/** Altura mínima del bloque, para que una nota muy corta siga viéndose. */
const MIN_BLOCK_PX = 2;

/** Ancho relativo del bloque respecto a su tecla según la densidad (U-009.6). */
export function cascadeNoteWidthScale(density: AppearanceCascadeDensity): number {
  return density === "compact" ? 0.74 : 1;
}

/** Opacidad del bloque según velocity: más fuerte, más marcada la nota. */
function noteOpacity(velocity: number): number {
  const clamped = Math.min(Math.max(velocity, 0), 127);
  return 0.35 + (0.5 * clamped) / 127;
}

/**
 * Coloca un bloque: x de la geometría (centro y ancho de la tecla real) e y del
 * progreso. Al llegar a 1 su borde inferior toca el teclado.
 */
function placeNote(
  block: HTMLDivElement,
  note: FallingNote,
  geometry: KeyGeometry,
  horizon_s: number,
  layerHeight: number,
  agentHand: AgentHand | null,
  dimmedHand: "left" | "right" | null,
  density: AppearanceCascadeDensity,
): void {
  const center = geometry.centerFraction(note.pitch);
  const width = geometry.widthFraction(note.pitch) * cascadeNoteWidthScale(density);
  const blockHeight = Math.max(MIN_BLOCK_PX, (note.duration_s / horizon_s) * layerHeight);
  block.style.left = `${(center - width / 2) * 100}%`;
  block.style.width = `${width * 100}%`;
  block.style.height = `${blockHeight}px`;
  block.style.transform = `translateY(${note.progress * layerHeight - blockHeight}px)`;
  // El pool reutiliza bloques entre notas distintas: el color solo se reescribe
  // si cambia la mano o si empieza/termina el acompañamiento (D-002.1/B-012.7).
  const hand = note.hand ?? "unknown";
  const agent = agentHand !== null && (agentHand === "both" || hand === agentHand);
  const key = `${hand}|${agent ? "agent" : "score"}`;
  if (block.dataset.hand !== key) {
    block.dataset.hand = key;
    // Gradiente vertical: la parte superior se oscurece y la inferior conserva
    // el color de la mano (azul izq. / ámbar dcha. / violeta IA), de modo que
    // dos notas consecutivas del mismo pitch dejan de leerse como una sola barra
    // continua (D-002 estético). Lo más claro queda abajo y lo oscuro arriba.
    const base = handColor(hand, agent ? agentHand : null);
    block.style.background = `linear-gradient(180deg, color-mix(in srgb, ${base} 40%, #000000), ${base})`;
    // Línea de separación superior sutil: refuerza el límite entre notas pegadas.
    block.style.boxShadow = "inset 0 1px 0 rgba(255, 255, 255, 0.18)";
  }
  // B-032.4: la mano que no se practica se atenúa (no se borra). La opacidad
  // depende de la mano, así que se escribe aparte del color.
  const opacity = noteOpacity(note.velocity) * handOpacity(hand, agent ? agentHand : null, dimmedHand);
  block.style.opacity = String(opacity);
}

export function NoteFallGrid({
  octaves = ["C1", "C2", "C3"],
  schedule = [],
  status = "stopped",
  horizon_s,
  getPosition = () => 0,
  agentHand = null,
  dimmedHand = null,
  countdown_s = null,
  restPreview = false,
}: NoteFallGridProps) {
  const { fromKey, toKey } = useVisibleRange();
  const density = useSyncExternalStore(
    subscribeAppearance,
    getAppearanceSnapshot,
    getAppearanceServerSnapshot,
  ).cascade_density;
  const columns = Math.max(MIN_COLUMNS, countWhiteKeys(fromKey, toKey));
  const geometry = useMemo(() => createKeyGeometry(fromKey, toKey), [fromKey, toKey]);
  const lines = useMemo(() => Array.from({ length: columns }, (_, index) => index), [columns]);
  const horizon = horizon_s && horizon_s > 0 ? horizon_s : HORIZON_S;

  const layerRef = useRef<HTMLDivElement | null>(null);
  const poolRef = useRef(new Map<string, HTMLDivElement>());
  const heightRef = useRef(0);
  // Refs estables: el bucle rAF lee la última sin reiniciarse en cada render.
  const scheduleRef = useRef(schedule);
  scheduleRef.current = schedule;
  const geometryRef = useRef(geometry);
  geometryRef.current = geometry;
  const getPositionRef = useRef(getPosition);
  getPositionRef.current = getPosition;
  const horizonRef = useRef(horizon);
  horizonRef.current = horizon;
  // La mano de la IA se lee en cada frame: cambiar de acompañamiento no reinicia el bucle.
  const agentHandRef = useRef<AgentHand | null>(agentHand);
  agentHandRef.current = agentHand;
  // La mano atenuada del modo de práctica (B-032.4) también se lee por frame.
  const dimmedHandRef = useRef<"left" | "right" | null>(dimmedHand);
  dimmedHandRef.current = dimmedHand;

  // Cuenta atrás 3-2-1 del arranque seekado (B-037.4): el ciclo de cada número
  // se captura al ENTRAR en preroll (el primer valor no nulo de countdown_s),
  // de modo que los tres números cubran el aire entero aunque el tick lo
  // recorte por detrás. Se reinicia al salir de la cuenta.
  const cycleRef = useRef(0);
  if (countdown_s !== null && cycleRef.current <= 0) cycleRef.current = countdown_s / 3;
  if (countdown_s === null) cycleRef.current = 0;
  const cycleMs = Math.round(cycleRef.current * 1000);

  // Altura del lienzo: los bloques se desplazan en píxeles (transform va por GPU).
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const apply = () => {
      heightRef.current = layer.clientHeight;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(layer);
    return () => observer.disconnect();
  }, []);

  // ¿Hay scrub activo en la partitura? Solo el booleano entra en React; la
  // posición se lee por frame en el rAF (sin re-render por frame).
  const scrubbing = useSyncExternalStore(
    subscribeScoreScrubPreview,
    isScoreScrubPreviewActive,
    () => false,
  );
  const smoothedRef = useRef<number | null>(null);

  // Cascada: mientras suena, un rAF local mueve los bloques sin re-render de React.
  // 2026-12-27: durante el scrub de la partitura la posición se suaviza hacia
  // la vista previa (adelante y atrás) sin tocar el motor; al soltar vuelve al
  // motor con el mismo easing. En pausa el bucle sigue vivo para el scrub.
  useEffect(() => {
    const pool = poolRef.current;

    // En stop no se pinta nada (la posición vuelve a 0), salvo que se esté
    // arrastrando la partitura o que estemos en escucha libre (restPreview:
    // 2026-12-27 — las notas del horizonte se ven ya en reposo, así al dar
    // play no aparecen de golpe y el scrub que acaba en el inicio no las borra).
    if (status === "stopped" && !scrubbing && !restPreview) {
      for (const block of pool.values()) block.remove();
      pool.clear();
      smoothedRef.current = null;
      return;
    }

    const layer = layerRef.current;
    if (!layer) return;
    let frame = 0;
    let lastTs = 0;

    const step = (ts: number) => {
      const preview = getScoreScrubPreview();
      const base = getPositionRef.current();
      const dt = lastTs === 0 ? 0 : Math.min(Math.max(ts - lastTs, 0), 100) / 1000;
      lastTs = ts;
      let position = base;
      const previous = smoothedRef.current;
      if (preview !== null) {
        const from = previous ?? base;
        const next = scrubEasePosition(from, preview, dt);
        smoothedRef.current = next;
        position = next;
      } else if (previous !== null) {
        const next = scrubEasePosition(previous, base, dt);
        if (Math.abs(next - base) < SCRUB_EASE_EPS_S) {
          smoothedRef.current = null;
          position = base;
        } else {
          smoothedRef.current = next;
          position = next;
        }
      }
      // En pausa sin scrub ni suavizado pendiente no hay nada que mover.
      if (status === "paused" && preview === null && smoothedRef.current === null) {
        frame = window.requestAnimationFrame(step);
        return;
      }
      const notes = fallingNotes(scheduleRef.current, position, horizonRef.current);
      const seen = new Set<string>();
      for (const note of notes) {
        const center = geometryRef.current.centerFraction(note.pitch);
        // Nota cuya tecla no está en la ventana visible: no se pinta (el overflow
        // la recortaría igual) y si ya tenía bloque, el filtro de abajo lo retira.
        if (center < 0 || center > 1) continue;
        seen.add(note.id);
        let block = pool.get(note.id);
        if (!block) {
          block = document.createElement("div");
          block.className = styles.note;
          block.dataset.keyId = note.keyId;
          layer.appendChild(block);
          pool.set(note.id, block);
        }
        placeNote(
          block,
          note,
          geometryRef.current,
          horizonRef.current,
          heightRef.current,
          agentHandRef.current,
          dimmedHandRef.current,
          density,
        );
      }
      // Fuera de la ventana: se recicla el bloque.
      for (const [id, block] of pool) {
        if (!seen.has(id)) {
          block.remove();
          pool.delete(id);
        }
      }
      frame = window.requestAnimationFrame(step);
    };

    frame = window.requestAnimationFrame(step);
    // Solo se cancela el bucle; al desmontar los bloques se van con su contenedor.
    return () => window.cancelAnimationFrame(frame);
  }, [status, scrubbing, restPreview, density]);

  return (
    <div className={styles.grid} data-density={density} aria-label="Notas cayendo">
      {/* El inset iguala las líneas al área de teclas: SvgKeyboard deja 8 u de margen. */}
      <div
        className={styles.lines}
        aria-hidden="true"
        style={{ paddingInline: `${geometry.insetFraction * 100}%` }}
      >
        {lines.map((index) => (
          <span key={index} className={styles.line} />
        ))}
      </div>
      <div ref={layerRef} className={styles.notes} aria-hidden="true" />
      {/* Cuenta atrás 3-2-1 (B-037.4): número pequeño que crece desvaneciéndose,
          uno tras otro, mientras la pantalla espera quieta el aire del arranque. */}
      {countdown_s !== null && cycleMs > 0 && (
        <div className={styles.countdown} aria-hidden="true" style={{ "--countdown-cycle": `${cycleMs}ms` } as CSSProperties}>
          {["3", "2", "1"].map((label, index) => (
            <span key={label} style={{ animationDelay: `${index * cycleMs}ms` }}>
              {label}
            </span>
          ))}
        </div>
      )}
      <div className={styles.side}>
        {octaves.map((octave) => (
          <span key={`left-${octave}`}>{octave}</span>
        ))}
      </div>
      {/* Solo en reposo: mientras hay notas cayendo (o se previsualiza un
          arrastre de la partitura), el aviso estorbaría. */}
      {status === "stopped" && !scrubbing && !restPreview && (
        <p className={styles.hint}>Aquí caerán las notas.</p>
      )}
      <div className={styles.side}>
        {octaves.map((octave) => (
          <span key={`right-${octave}`}>{octave}</span>
        ))}
      </div>
      <span className={styles.final__line}></span>
    </div>

  );
}
