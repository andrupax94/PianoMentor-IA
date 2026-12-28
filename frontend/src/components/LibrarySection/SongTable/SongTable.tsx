// description: Rejilla de tarjetas de piezas (columnas compactas auto-ajustadas al ancho de la portada) con una tarjeta en cristal por canción y aviso en cristal cuando no hay coincidencias.
// context: B-027.3/B-027.4; recibe el estado del preview y lo reparte a cada tarjeta; el orden se elige en la barra (LibraryToolbar).

import { SongRow } from "./SongRow/SongRow";
import type { SongTableProps } from "./SongTable.types";
import styles from "./SongTable.module.css";

export function SongTable({ songs, selectedId, onSelect, preview, onPlay }: SongTableProps) {
  return (
    <div className={styles.wrapper}>
      <div className={styles.grid}>
        {songs.map((song, i) => (
          <SongRow
            key={song.id}
            index={i + 1}
            song={song}
            selected={song.id === selectedId}
            onSelect={onSelect}
            preview={preview}
            onPlay={onPlay}
          />
        ))}
      </div>
      {songs.length === 0 && <p className={`${styles.empty} cristal`}>No hay canciones que coincidan.</p>}
    </div>
  );
}
