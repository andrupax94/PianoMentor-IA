// description: Props del armazón de /ajustes: el contenido de la sección activa.
// context: U-009.2.

import type { ReactNode } from "react";

export interface SettingsShellProps {
  /** Sección activa (la pinta la página catch-all). */
  children: ReactNode;
}
