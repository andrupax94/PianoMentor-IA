"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Corner = "tl" | "tr" | "bl" | "br";

export interface CornerBubbleDragOptions {
  /** Estado abierto/maximizado de la burbuja (cambia el umbral de long-press). */
  open: boolean;
  /** Clave base de localStorage; se sufija con el userId cuando exista. */
  storageKey: string;
  /** Identificador del usuario para persistir por usuario (opcional). */
  userId?: string | null;
  /** Margen uniforme desde los bordes de la ventana (px). */
  margin?: number;
  /** Margen horizontal; si se omite usa `margin`. */
  marginX?: number;
  /** Margen vertical; si se omite usa `margin`. */
  marginY?: number;
  /** Umbral de long-press cerrada (ms). @default 100 */
  closedThresholdMs?: number;
  /** Umbral de long-press abierta (ms). @default 500 */
  openThresholdMs?: number;
  /** Esquina que impone la preferencia de apariencia cuando cambia (U-009.6). */
  preferredCorner?: Corner;
  /** Evento de ventana que devuelve la burbuja a su esquina inicial (U-009.6). */
  resetEventName?: string;
}

export interface CornerBubbleDragResult {
  corner: Corner;
  dragging: boolean;
  /** true solo si el click llega justo tras soltar un drag (hay que ignorarlo). */
  consumeClickIfJustDragged: () => boolean;
  style: React.CSSProperties;
  ref: (el: HTMLDivElement | null) => void;
  handlers: {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  };
}

const INTERACTIVE_SELECTOR =
  "input, textarea, select, a, [data-no-drag]";

export function snapCorner(x: number, y: number, vw: number, vh: number): Corner {
  const left = x < vw / 2;
  const top = y < vh / 2;
  if (top && left) return "tl";
  if (top && !left) return "tr";
  if (!top && left) return "bl";
  return "br";
}

export function cornerPosition(
  corner: Corner,
  width: number,
  height: number,
  vw: number,
  vh: number,
  marginX: number,
  marginY = marginX,
): { x: number; y: number } {
  switch (corner) {
    case "tl":
      return { x: marginX, y: marginY };
    case "tr":
      return { x: vw - width - marginX, y: marginY };
    case "bl":
      return { x: marginX, y: vh - height - marginY };
    case "br":
    default:
      return { x: vw - width - marginX, y: vh - height - marginY };
  }
}

export function useCornerBubbleDrag(
  options: CornerBubbleDragOptions,
): CornerBubbleDragResult {
  const {
    open,
    storageKey,
    userId,
    margin = 16,
    marginX: marginXOption,
    marginY: marginYOption,
    closedThresholdMs = 100,
    openThresholdMs = 500,
    preferredCorner,
    resetEventName,
  } = options;
  const marginX = marginXOption ?? margin;
  const marginY = marginYOption ?? margin;

  const scopedKey = userId ? `${storageKey}:${userId}` : storageKey;

  const [corner, setCorner] = useState<Corner>(() => {
    if (typeof window === "undefined") return preferredCorner ?? "br";
    try {
      const stored = window.localStorage.getItem(scopedKey);
      if (stored === "tl" || stored === "tr" || stored === "bl" || stored === "br") {
        return stored;
      }
    } catch {
      // Almacenamiento bloqueado: se usa la esquina por defecto.
    }
    return preferredCorner ?? "br";
  });

  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastDragEndRef = useRef(0);

  /**
   * El click que el navegador emite al soltar un drag no debe abrir la burbuja:
   * se ignora solo si llega justo después del drop (ventana de 300 ms).
   */
  const consumeClickIfJustDragged = useCallback(() => {
    const justDragged = performance.now() - lastDragEndRef.current < 300;
    if (justDragged) lastDragEndRef.current = 0;
    return justDragged;
  }, []);
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setNode(el);
  }, []);
  const startRef = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  // Persistir la esquina por usuario.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(scopedKey, corner);
    } catch {
      // Sin almacenamiento: la esquina dura lo que la sesión.
    }
  }, [corner, scopedKey]);

  // U-009.6: la preferencia de apariencia manda cuando cambia (no al montar),
  // para que arrastrar la burbuja siga funcionando entre cargas.
  const lastPreferredRef = useRef<Corner | undefined>(preferredCorner);
  useEffect(() => {
    if (lastPreferredRef.current === preferredCorner) return;
    lastPreferredRef.current = preferredCorner;
    if (preferredCorner) setCorner(preferredCorner);
  }, [preferredCorner]);

  // U-009.6: restablecer la posición devuelve la burbuja a la esquina inicial.
  useEffect(() => {
    if (!resetEventName || typeof window === "undefined") return;
    const onReset = () => setCorner("br");
    window.addEventListener(resetEventName, onReset);
    return () => window.removeEventListener(resetEventName, onReset);
  }, [resetEventName]);

  // Posición: inicial, al cambiar esquina/estado, al redimensionar la ventana
  // y al crecer/encoger el propio panel (ResizeObserver), p. ej. al abrir la
  // pestaña de depuración o el menú «LLM»: se reancla a la esquina sin drag.
  useEffect(() => {
    if (!node) return;
    const timers: number[] = [];
    const rafs: number[] = [];
    const measure = () => {
      if (dragging) return;
      const rect = node.getBoundingClientRect();
      const next = cornerPosition(
        corner,
        rect.width,
        rect.height,
        window.innerWidth,
        window.innerHeight,
        marginX,
        marginY,
      );
      setPos(next);
    };
    /** Doble rAF: mide cuando el layout del cambio ya se ha asentado. */
    const reposition = () => {
      rafs.forEach((id) => cancelAnimationFrame(id));
      rafs.length = 0;
      rafs.push(
        requestAnimationFrame(() => {
          rafs.push(requestAnimationFrame(measure));
        }),
      );
      // Corrige crecimientos tardíos del panel (scrollbars, contenido async).
      timers.push(window.setTimeout(measure, 320));
    };
    reposition();
    const observer = new ResizeObserver(reposition);
    observer.observe(node);
    window.addEventListener("resize", reposition);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      rafs.forEach((id) => cancelAnimationFrame(id));
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [node, corner, dragging, marginX, marginY, open]);

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const target = event.target as Element | null;
      if (target && target.closest(INTERACTIVE_SELECTOR)) return;
      if (event.button !== 0 && event.pointerType === "mouse") return;

      const el = node;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      startRef.current = {
        x: event.clientX,
        y: event.clientY,
        left: rect.left,
        top: rect.top,
        moved: false,
      };
      pointerIdRef.current = event.pointerId;

      const threshold = open ? openThresholdMs : closedThresholdMs;
      timerRef.current = window.setTimeout(() => {
        const s = startRef.current;
        if (!s) return;
        setDragging(true);
        try {
          el.setPointerCapture(pointerIdRef.current as number);
        } catch {
          /* noop */
        }
      }, threshold);
    },
    [node, open, openThresholdMs, closedThresholdMs],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const s = startRef.current;
      if (!s) return;
      const dx = event.clientX - s.x;
      const dy = event.clientY - s.y;

      if (!dragging) {
        if (Math.hypot(dx, dy) > 8) {
          s.moved = true;
          cancelTimer();
          startRef.current = null;
        }
        return;
      }

      setPos({ x: s.left + dx, y: s.top + dy });
    },
    [dragging, cancelTimer],
  );

  const finishDrag = useCallback(() => {
    if (!dragging) {
      cancelTimer();
      startRef.current = null;
      return;
    }
    const el = node;
    if (el && pos) {
      const rect = el.getBoundingClientRect();
      const cx = pos.x + rect.width / 2;
      const cy = pos.y + rect.height / 2;
      const next = snapCorner(cx, cy, window.innerWidth, window.innerHeight);
      setCorner(next);
    }
    lastDragEndRef.current = performance.now();
    setDragging(false);
    startRef.current = null;
  }, [dragging, pos, node, cancelTimer]);

  const onPointerUp = useCallback(
    (_event: React.PointerEvent<HTMLDivElement>) => {
      finishDrag();
    },
    [finishDrag],
  );

  const onPointerCancel = useCallback(
    (_event: React.PointerEvent<HTMLDivElement>) => {
      finishDrag();
    },
    [finishDrag],
  );

  const style: React.CSSProperties = {
    position: "fixed",
    left: pos ? `${pos.x}px` : undefined,
    top: pos ? `${pos.y}px` : undefined,
    right: "auto",
    bottom: "auto",
    touchAction: dragging ? "none" : "manipulation",
    userSelect: dragging ? "none" : undefined,
    transform: dragging ? "scale(1.2)" : "none",
    // En drag el left/top es instantáneo (sigue al puntero) pero el scale entra suave;
    // fuera del drag la transición anima el snap a esquina y la vuelta de escala.
    transition: dragging
      ? "transform 200ms ease"
      : "left 260ms ease, top 260ms ease, transform 260ms ease",
    zIndex: 40,
    willChange: dragging ? "transform, left, top" : undefined,
  };

  return {
    corner,
    dragging,
    consumeClickIfJustDragged,
    style,
    ref,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  };
}