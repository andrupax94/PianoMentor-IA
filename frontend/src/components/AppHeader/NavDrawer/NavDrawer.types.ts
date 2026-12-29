// description: Props del menú lateral (NavDrawer): abierto/cerrado, cierre y sección activa.
// context: 2026-12-29; lo controla AppHeader con el botón hamburguesa y el clic en el fondo oscurecido.

import type { NavSection } from "../MainNav/MainNav.types";

export interface NavDrawerProps {
  /** true muestra el panel deslizante y el fondo oscurecido. */
  open: boolean;
  /** Cierra el menú (hamburguesa, fondo, Escape o al navegar). */
  onClose: () => void;
  /** Sección activa para marcar el item actual. */
  active?: NavSection;
}
