// description: Columna del mentor de la portada: panel lateral en escritorio y chat + burbuja independiente de estado/depuración en vista tablet (≤1200 px).
// context: En tablet no hay sitio para las dos columnas; se conserva el acceso a depuración como burbuja flotante junto al chat.

"use client";

import { AgentDock } from "../AgentDock/AgentDock";
import { MentorPanel } from "../MentorPanel/MentorPanel";
import { SessionStatusLive } from "../SessionStatusLive";
import { useIsTablet } from "../../lib/use-is-tablet";

export function MentorColumn() {
  const isTablet = useIsTablet();

  // En tablet, el chat y el estado/depuración siguen accesibles como burbujas
  // independientes. Comparten el margen horizontal; el extra vertical mantiene
  // la de depuración encima del chat, ambos anclados al lado derecho.
  if (isTablet) {
    return (
      <>
        <AgentDock forceShow />
        <SessionStatusLive bubbleMarginX={8} bubbleMarginY={72} />
      </>
    );
  }
  return <MentorPanel />;
}
