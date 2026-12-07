// description: Props del panel (song o null).
// context: B-027.3.

import type { Song } from "../LibraryPage/LibraryPage.types";

export interface SongDetailPanelProps {
  song: Song | null;
}
