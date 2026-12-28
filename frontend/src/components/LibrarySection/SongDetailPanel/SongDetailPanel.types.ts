// description: Props del hero de detalle (song o null, estado del panel de filtros y su callback para mostrar/ocultar).
// context: B-027.3; el botón de filtros vive en la esquina inferior derecha del hero y controla el panel con id filtersPanelId.

import type { Song } from "../LibraryPage/LibraryPage.types";

export interface SongDetailPanelProps {
  song: Song | null;
  /** Si el panel de filtros está desplegado. */
  filtersOpen: boolean;
  /** Muestra u oculta el panel de filtros. */
  onToggleFilters: () => void;
  /** Id del panel que controla el botón (aria-controls). */
  filtersPanelId: string;
}
