// description: Bocadillo del mentor anclado a un elemento de la página (señalización): triángulo de pensamiento, modo señalizar (la página sigue usable) o señalar y enfocar (máscara SVG y aro dorado), texto congelado al abrirse, botón «Cerrar» y Escape, reglas de cierre configurables y restauración del foco.
// context: No es una segunda suscripción a la conversación: al abrirse fotografía el mensaje del store (spotlight-store) y los mensajes posteriores del chat no lo reescriben; solo otro point_at o updateSpotlightText lo cambian. El clic del modo enfocar se resuelve por coordenadas porque la máscara no bloquea el hit-testing. z-index 700 (sobre el chrome, bajo auth/Feedback) y trampa de Tab en document para que no se escape en el primer frame.

"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { shouldDismissOnPointer } from "../../lib/spotlight-dismiss";
import {
  dismissSpotlight,
  getSpotlightSnapshot,
  subscribeSpotlight,
} from "../../lib/spotlight-store";
import { useSpotlightAnchor } from "../../lib/use-spotlight-anchor";
import styles from "./ChatSpotlight.module.css";
import type { SpotlightCalloutStyle, SpotlightViewProps } from "./ChatSpotlight.types";

/** Margen del agujero alrededor del foco (el aro no toca el elemento). */
const HOLE_INFLATE = 6;

export function ChatSpotlight() {
  const state = useSyncExternalStore(subscribeSpotlight, getSpotlightSnapshot, getSpotlightSnapshot);
  if (state === null) return null;
  // Una vista por apertura: id nuevo → montaje nuevo (y animación de entrada).
  // Un update de texto conserva el id: solo cambia lo que se lee.
  return <SpotlightView key={`${state.id}-${state.mode}`} state={state} />;
}

function SpotlightView({ state }: SpotlightViewProps) {
  const focusMode = state.mode === "focus";
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const anchor = useSpotlightAnchor({ target: state.target, revision: state.id, bubbleRef });

  const maskId = `spotlight-mask-${state.id}`;
  const textId = `spotlight-text-${state.id}`;

  // El foco desapareció (otra ruta, elemento desmontado, fuera de la vista):
  // cerrar es más honesto que apuntar al vacío.
  useEffect(() => {
    if (anchor.lost) dismissSpotlight();
  }, [anchor.lost]);

  // Modo enfocar: es modal de facto, así que se guarda el foco de antes y se
  // devuelve al cerrar. En señalizar no se roba el foco: el alumno puede estar
  // escribiendo en el chat y un salto de cursor sería hostil.
  useEffect(() => {
    if (!focusMode) return;
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      returnFocusRef.current?.focus?.();
    };
  }, [focusMode]);

  // Foco inicial en «Cerrar» cuando ya hay colocación (antes la caja está
  // oculta para medirse y un elemento con visibility:hidden no recibe foco).
  useEffect(() => {
    if (!focusMode || anchor.placement === null) return;
    if (document.activeElement !== closeRef.current) closeRef.current?.focus();
  }, [focusMode, anchor.placement]);

  // Escape cierra siempre, tenga el foco donde tenga. En modo enfocar, Tab no
  // puede escaparse al fondo (oscurecido pero presente en el DOM): se resuelve
  // aquí y no con onKeyDown del bocadillo, porque en el primer frame el foco
  // todavía no está dentro y el teclado se colaría por la página de atrás.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        dismissSpotlight();
        return;
      }
      if (!focusMode || event.key !== "Tab") return;

      const box = bubbleRef.current;
      if (box === null) return;
      const nodes = Array.from(
        box.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (nodes.length === 0) return;

      const active = document.activeElement;
      if (active === null || !box.contains(active)) {
        event.preventDefault();
        nodes[0].focus();
        return;
      }
      if (event.shiftKey && active === nodes[0]) {
        event.preventDefault();
        nodes[nodes.length - 1].focus();
      } else if (!event.shiftKey && active === nodes[nodes.length - 1]) {
        event.preventDefault();
        nodes[0].focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [focusMode]);

  const targetRect = anchor.targetRect;
  const hole =
    targetRect === null
      ? null
      : {
          left: targetRect.left - HOLE_INFLATE,
          top: targetRect.top - HOLE_INFLATE,
          width: targetRect.width + HOLE_INFLATE * 2,
          height: targetRect.height + HOLE_INFLATE * 2,
        };

  /**
   * La máscara no bloquea el hit-testing: el SVG captura todos los clics y la
   * decisión se toma por coordenadas. Así «clic simple sobre el foco» se
   * distingue de «clic fuera» sin elevar el elemento señalado.
   */
  const dismissFromPointer = (event: React.MouseEvent<SVGSVGElement>, doubleClick: boolean) => {
    if (targetRect === null) return;
    const point = { x: event.clientX, y: event.clientY };
    if (shouldDismissOnPointer(state.dismiss, { point, doubleClick }, targetRect)) {
      dismissSpotlight();
    }
  };

  const placement = anchor.placement;
  const calloutStyle: SpotlightCalloutStyle =
    placement === null
      ? { visibility: "hidden" }
      : {
          top: placement.top,
          left: placement.left,
          "--arrow-offset": `${placement.arrowOffset ?? 0}px`,
        };

  return (
    <div className={styles.layer} data-mode={state.mode}>
      {focusMode && hole !== null && (
        <svg
          className={styles.scrim}
          width="100%"
          height="100%"
          aria-hidden="true"
          onClick={(event) => dismissFromPointer(event, false)}
          onDoubleClick={(event) => dismissFromPointer(event, true)}
        >
          <defs>
            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="100%"
              height="100%"
            >
              <rect x="0" y="0" width="100%" height="100%" fill="#ffffff" />
              <rect
                x={hole.left}
                y={hole.top}
                width={hole.width}
                height={hole.height}
                rx="12"
                fill="#000000"
              />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="rgba(4, 10, 20, 0.62)"
            mask={`url(#${maskId})`}
          />
          <rect
            className={styles.ring}
            x={hole.left}
            y={hole.top}
            width={hole.width}
            height={hole.height}
            rx="12"
          />
        </svg>
      )}

      <div
        ref={bubbleRef}
        className={styles.callout}
        data-side={placement?.side ?? "top"}
        data-placed={placement !== null ? "true" : "false"}
        style={calloutStyle}
        role={focusMode ? "dialog" : "note"}
        aria-modal={focusMode ? true : undefined}
        aria-labelledby={focusMode ? textId : undefined}
      >
        {/* El triángulo es un nodo y no ::before: ese hueco ya lo ocupa el borde
            degradado de la casa (igual que en la burbuja del chat). */}
        <span className={styles.arrow} aria-hidden="true" />
        <p id={textId} className={styles.text}>
          {state.text}
        </p>
        <button
          ref={closeRef}
          type="button"
          className={styles.close}
          onClick={() => dismissSpotlight()}
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}
