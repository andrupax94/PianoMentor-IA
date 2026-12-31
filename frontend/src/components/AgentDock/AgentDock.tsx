// description: Chat del agente flotante y colapsable: FAB circular cerrada por defecto con bot.svg y panel al pulsarla (D-002.5); se oculta en la portada (/ y /{id}) donde ya está el del mentor. shouldShowDock y shouldCollapseOnNavigate son los predicados puros.
// context: El layout no re-renderiza al navegar y no puede leer la ruta, así que la ubicación se lee aquí (useAppLocation) y no en el layout (guía de layout de Next 16). Las rutas de práctica son UUID en la raíz en la web y ?session= en la app (M-001.2); una ruta suelta que no lo sea se trata como página normal. D-002.5: el estado arranca cerrado, el panel queda montado y oculto (hidden) para no perder la conversación, se cierra con el botón de su cabecera u Escape, y shouldCollapseOnNavigate lo devuelve a cerrado en cada navegación.

// shouldShowDock y shouldCollapseOnNavigate son puros para probarse sin DOM.

"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import {
  MENTOR_BUBBLE_RESET_EVENT,
  MENTOR_BUBBLE_STORAGE_KEY,
  getAppearanceServerSnapshot,
  getAppearanceSnapshot,
  subscribeAppearance,
} from "../../lib/appearance-store";
import { isSessionLocation } from "../../lib/app-routes";
import { playUiClick } from "../../lib/ui-sounds";
import { useAppLocation } from "../../lib/use-app-routes";
import { MentorChat } from "../MentorPanel/MentorChat/MentorChat";
import styles from "./AgentDock.module.css";
import { useCornerBubbleDrag } from "../../lib/use-corner-bubble-drag";
import type { AgentDockProps } from "./AgentDock.types";

/** Ruta de la página principal, donde ya vive el chat dentro del panel del mentor. */
const HOME_PATH = "/";

/**
 * true si en esta ruta debe verse el chat flotante: en todas menos en la principal
 * y en la de práctica (UUID en la web, ?session= en la app), porque en ambas ya
 * está el del mentor y dos chats serían ruido. forceShow (vista tablet, vía
 * MentorColumn) salta ese gate: en tablet el panel del mentor no se monta y esta
 * burbuja es el único chat de la portada.
 */
export function shouldShowDock(
  pathname: string | null,
  forceShow = false,
  search = "",
): boolean {
  if (forceShow) return true;
  if (pathname === HOME_PATH) return false;
  return !isSessionLocation({ pathname: pathname ?? "", search });
}

/**
 * true si el panel debe volver a cerrado al llegar a otra ruta: siempre que la
 * ruta cambie, para que cada página empiece solo con el círculo (D-002.5).
 */
export function shouldCollapseOnNavigate(
  prevPath: string | null,
  nextPath: string | null,
): boolean {
  return prevPath !== nextPath;
}

export function AgentDock({ forceShow = false }: AgentDockProps) {
  const location = useAppLocation();
  const pathname = location.pathname;
  /** Identidad de la ubicación: el query también cuenta (?session=, ?piece=…). */
  const locationKey = pathname + location.search;
  /** Estado del panel: arranca cerrado en todas las rutas. */
  const [open, setOpen] = useState(false);
  /** Última ruta vista; si llega otra distinta, el usuario navegó de página. */
  const [lastPath, setLastPath] = useState<string | null>(null);

  const bubblePosition = useSyncExternalStore(
    subscribeAppearance,
    getAppearanceSnapshot,
    getAppearanceServerSnapshot,
  ).bubble_position;
  const drag = useCornerBubbleDrag({
    open,
    storageKey: MENTOR_BUBBLE_STORAGE_KEY,
    margin: 8,
    preferredCorner:
      bubblePosition === "bottom-left"
        ? "bl"
        : bubblePosition === "bottom-right"
          ? "br"
          : undefined,
    resetEventName: MENTOR_BUBBLE_RESET_EVENT,
  });

  // El dock vive en el layout y no se desmonta al navegar, así que el cambio de
  // ruta se detecta aquí y el panel vuelve a cerrado (queda montado y oculto).
  useEffect(() => {
    if (shouldCollapseOnNavigate(lastPath, locationKey)) {
      setOpen(false);
      setLastPath(locationKey);
    }
  }, [locationKey, lastPath]);

  /** Escape cierra el panel con el foco dentro, sin robar el atajo al resto de la página. */
  const onKeyDownPanel = useCallback((event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
    }
  }, []);

  if (bubblePosition === "hidden") return null;
  if (!shouldShowDock(pathname, forceShow, location.search)) return null;

  return (
    <div
      ref={drag.ref}
      style={drag.style}
      onPointerDown={drag.handlers.onPointerDown}
      onPointerMove={drag.handlers.onPointerMove}
      onPointerUp={drag.handlers.onPointerUp}
      onPointerCancel={drag.handlers.onPointerCancel}
    >
      <button
        className={styles.fab}
        type="button"
        aria-label="Abrir chat"
        aria-expanded={open}
        aria-controls="chat-flotante"
        onClick={() => {
          if (drag.consumeClickIfJustDragged()) return;
          playUiClick();
          setOpen(true);
        }}
        hidden={open}
      >
        <span className={styles.fabIcon} aria-hidden="true" />
      </button>
      <aside
        className={styles.dock}
        id="chat-flotante"
        aria-label="Chat del agente"
        hidden={!open}
        onKeyDown={onKeyDownPanel}
      >
        <MentorChat onClose={() => setOpen(false)} />
      </aside>
      {open && drag.dragging && <div className={styles.distort} aria-hidden="true" />}
    </div>
  );
}
