// description: Tipos de la Library reexportados de src/lib/library.ts (Song, Difficulty, SongStatus, SongFilter, LibraryFilters, SortField, SortDirection, SortState, DifficultyFilter, DurationFilter, TempoFilter) y PreviewState (id cargado, si suena y qué se está cargando).
// context: B-027.3/B-027.4; los componentes de la sección importan de aquí, no de src/lib.

export type {
  Difficulty,
  DifficultyFilter,
  DurationFilter,
  LibraryFilters,
  Song,
  SongFilter,
  SongStatus,
  SortDirection,
  SortField,
  SortState,
  TempoFilter,
} from "../../../lib/library";

/** Estado del preview propio de la Library, que reutiliza el motor del piano. */
export interface PreviewState {
  /** Pieza cargada en el transporte; null si ninguna. */
  id: string | null;
  /** true mientras suena la pieza cargada. */
  playing: boolean;
  /** Pieza cuya partitura se está pidiendo; null si ninguna. */
  loadingId: string | null;
}
