// description: Props de la rejilla de tarjetas (songs, selectedId, onSelect, preview y onPlay).
// context: B-027.3/B-027.4; el orden se elige en LibraryToolbar y la tabla ya no pinta cabeceras de columna.

import type { PreviewState, Song } from "../LibraryPage/LibraryPage.types";

export interface SongTableProps {
  songs: Song[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Estado del preview de la Library (qué suena y qué se está cargando). */
  preview: PreviewState;
  /** Reproduce o pausa la pieza de la tarjeta sin salir de la lista. */
  onPlay: (song: Song) => void;
}
