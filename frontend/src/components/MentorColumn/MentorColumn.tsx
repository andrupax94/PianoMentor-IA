// description: Columna del mentor de la portada: panel lateral en escritorio y chat en burbuja (AgentDock) en vista tablet (≤1200 px).
// context: Petición del usuario: en tablet no hay sitio para las dos columnas

"use client";

import { AgentDock } from "../AgentDock/AgentDock";
import { MentorPanel } from "../MentorPanel/MentorPanel";
import { useIsTablet } from "../../lib/use-is-tablet";

export function MentorColumn() {
  const isTablet = useIsTablet();

  // En tablet la columna se convierte en la burbuja flotante del mismo chat.
  if (isTablet) return <AgentDock forceShow />;
  return <MentorPanel />;
}
