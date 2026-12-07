// description: Portada y título de la pieza en reproducción.
// context: B-006.4; el título es obligatorio porque debe nombrar la pieza que suena (la demo o la elegida), nunca un texto fijo. La portada llega por prop y, si no la hay, se reserva el glifo ♫.

// así que la portada siempre nombra la pieza que está sonando.

import styles from "./SongInfo.module.css";
import type { SongInfoProps } from "./SongInfo.types";

export function SongInfo({
  title,
  cover = null,
  subtitle = null,
}: SongInfoProps) {
  return (
    <div className={styles.info}>
      <span className={styles.cover} aria-hidden="true">
        {cover ? <img className={styles.coverImg} src={cover} alt="" /> : "♫"}
      </span>
      <div>
        <strong>{title}</strong>
        {/* El subtítulo es el autor de la pieza (PlaybackArea lo resuelve);
            sin autor la línea no se pinta, en vez de mostrar un marcador. */}
        {subtitle !== null && <p>{subtitle}</p>}
      </div>
    </div>
  );
}
