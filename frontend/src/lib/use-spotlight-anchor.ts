// description: Hook de anclaje vivo: mide el elemento señalado con el scroll capturado y rAF, reacciona con ResizeObserver y visualViewport y marca lost si el target desaparece o sale de vista.
// context: Sin estado global: el hook solo devuelve la medición; el store conserva el mensaje. Cierra el bocadillo si el elemento deja de existir en la ruta.

"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import {
  placeSpotlight,
  type SpotlightPlacement,
  type SpotlightRect,
} from "./spotlight-placement";
import { resolveSpotlightTarget } from "./spotlight-targets";

export interface SpotlightAnchorOptions {
  /** Nombre del catálogo (data-mentor-target). */
  target: string;
  /** Cambia al abrir o reemplazar el bocadillo: fuerza una medida nueva. */
  revision: number;
  /** Caja del bocadillo, para saber cuánto mide antes de colocarlo. */
  bubbleRef: RefObject<Element | null>;
}

export interface SpotlightAnchor {
  placement: SpotlightPlacement | null;
  /** Rectángulo real del foco (para el agujero del modo enfocar). */
  targetRect: SpotlightRect | null;
  /** El foco no existe o ya no queda visible: hay que cerrar. */
  lost: boolean;
}

const INITIAL: SpotlightAnchor = { placement: null, targetRect: null, lost: false };

function sameAnchor(a: SpotlightAnchor, b: SpotlightAnchor): boolean {
  if (a.lost !== b.lost) return false;
  if (a.targetRect === null || b.targetRect === null) {
    if (a.targetRect !== b.targetRect) return false;
  } else if (
    a.targetRect.top !== b.targetRect.top ||
    a.targetRect.left !== b.targetRect.left ||
    a.targetRect.width !== b.targetRect.width ||
    a.targetRect.height !== b.targetRect.height
  ) {
    return false;
  }
  if (a.placement === null || b.placement === null) {
    return a.placement === b.placement;
  }
  return (
    a.placement.top === b.placement.top &&
    a.placement.left === b.placement.left &&
    a.placement.side === b.placement.side &&
    a.placement.arrowOffset === b.placement.arrowOffset &&
    a.placement.fits === b.placement.fits
  );
}

/** Alto/ancho del viewport útil: clientWidth excluye la barra de scroll clásica. */
function viewportSize(): { width: number; height: number } {
  const root = document.documentElement;
  return {
    width: root.clientWidth || window.innerWidth,
    height: root.clientHeight || window.innerHeight,
  };
}

export function useSpotlightAnchor({
  target,
  revision,
  bubbleRef,
}: SpotlightAnchorOptions): SpotlightAnchor {
  const [anchor, setAnchor] = useState<SpotlightAnchor>(INITIAL);
  /** Elemento observado ahora mismo, para reenganchar el observer si cambia. */
  const observedRef = useRef<Element | null>(null);

  useEffect(() => {
    // Abrir otro bocadillo arranca de cero: la primera medida no debe heredar
    // la posición del anterior (se vería un salto antes de colocarse).
    setAnchor(INITIAL);
    observedRef.current = null;

    let frame = 0;
    let timer = 0;
    let disposed = false;
    let observer: ResizeObserver | null = null;

    const apply = (next: SpotlightAnchor) => {
      setAnchor((current) => (sameAnchor(current, next) ? current : next));
    };

    const measure = () => {
      if (disposed) return;

      const element = resolveSpotlightTarget(target);
      const bubble = bubbleRef.current;

      // Reengancha el observer si el elemento señalado es otro (remontado).
      if (observer !== null && observedRef.current !== element) {
        if (observedRef.current !== null) observer.unobserve(observedRef.current);
        observedRef.current = element;
        if (element !== null) observer.observe(element);
      }

      if (element === null || bubble === null) {
        apply({ placement: null, targetRect: null, lost: element === null });
        return;
      }

      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        apply({ placement: null, targetRect: null, lost: true });
        return;
      }

      const bubbleRect = bubble.getBoundingClientRect();
      // La caja aún no tiene tamaño (primer render oculto): se medirá al
      // observarla; mientras tanto no hay colocación y no se marca perdida.
      if (bubbleRect.width <= 0 || bubbleRect.height <= 0) return;

      const placement = placeSpotlight(
        { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
        { width: bubbleRect.width, height: bubbleRect.height },
        viewportSize(),
      );

      apply(
        placement === null
          ? { placement: null, targetRect: null, lost: true }
          : {
              placement,
              targetRect: {
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              },
              lost: false,
            },
      );
    };

    const schedule = () => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => schedule()) : null;
    if (observer !== null && bubbleRef.current !== null) {
      observer.observe(bubbleRef.current);
    }

    // Primera medida en el siguiente frame (el layout del primer pintado ya está
    // asentado); el timeout recoge crecimientos tardíos (fuentes, scrollbars,
    // contenido async).
    schedule();
    timer = window.setTimeout(measure, 320);

    // Captura: también oye el scroll de contenedores internos.
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    const visual = window.visualViewport;
    visual?.addEventListener("resize", schedule);
    visual?.addEventListener("scroll", schedule);

    return () => {
      disposed = true;
      if (frame !== 0) cancelAnimationFrame(frame);
      if (timer !== 0) window.clearTimeout(timer);
      observer?.disconnect();
      observedRef.current = null;
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      visual?.removeEventListener("resize", schedule);
      visual?.removeEventListener("scroll", schedule);
    };
    // bubbleRef es un ref estable; revision fuerza la medida al abrir/reemplazar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, revision]);

  return anchor;
}
