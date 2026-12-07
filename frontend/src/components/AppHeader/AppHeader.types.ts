// description: Props del encabezado (userInitial, active).
// context: B-006.4; active (NavSection) permite resaltar Learn o Library según la ruta (B-027.3). B-035: cae midiConnected (el indicador se alimenta solo).

import type { NavSection } from "./MainNav/MainNav.types";

export interface AppHeaderProps {
  /** Inicial del avatar de usuario. */
  userInitial?: string;
  /** Sección activa del nav; Learn por defecto. */
  active?: NavSection;
}
