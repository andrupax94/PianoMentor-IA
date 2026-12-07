// description: Props de información (title, cover, subtitle).
// context: B-006.4.

export interface SongInfoProps {
  /** Título de la pieza que suena. */
  title: string;
  /** Portada pública de esa pieza; null u omitida → glifo de reserva. */
  cover?: string | null;
  /** Subtítulo: el AUTOR de la pieza; null u omitido → no se pinta la línea. */
  subtitle?: string | null;
}
