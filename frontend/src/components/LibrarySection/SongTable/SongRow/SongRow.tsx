// description: Tarjeta en cristal de la pieza: portada compacta con índice y play/pausa superpuesto abajo a la derecha, título (que selecciona, con máximo 2 líneas, elipsis y title nativo), subtítulo y compositor, badges de dificultad, duración y tempo con iconos; sin «Mejor puntaje» ni estado «Nueva» por ahora.
// context: B-027.3; el botón alterna play/pausa (aria-pressed), avisa por aria-label del título y se deshabilita mientras se pide esa partitura. El puntaje queda oculto a la espera de B-012/B-014; los estados «En progreso» y «Dominada» se muestran en la portada.

import { DIFFICULTY_LABEL, STATUS_LABEL, type SongRowProps } from "./SongRow.types";
import styles from "./SongRow.module.css";

const STATUS_CLASS = {
  "in-progress": styles.stProgress,
  mastered: styles.stDone,
} as const;

const DIFFICULTY_CLASS = {
  beginner: styles.beginner,
  intermediate: styles.intermediate,
  advanced: styles.advanced,
} as const;

export function SongRow({ song, index, selected, preview, onSelect, onPlay }: SongRowProps) {
  const playing = preview.id === song.id && preview.playing;
  const loading = preview.loadingId === song.id;

  return (
    <article className={`${styles.card} cristal ${selected ? styles.selected : ""}`}>
      <div className={styles.media}>
        <button
          type="button"
          className={styles.cover}
          aria-pressed={selected}
          aria-label={`Seleccionar ${song.title}`}
          onClick={() => onSelect(song.id)}
        >
          {song.cover ? (
            <img className={styles.coverImg} src={song.cover} alt="" loading="lazy" />
          ) : (
            song.initials
          )}
          <span className={styles.idx} aria-hidden="true">
            {String(index).padStart(2, "0")}
          </span>
          {song.status !== "new" && (
            <span className={`${styles.status} ${STATUS_CLASS[song.status]}`}>
              {STATUS_LABEL[song.status]}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`${styles.play} ${playing ? styles.playing : ""} ${loading ? styles.loading : ""}`}
          aria-label={loading ? `Cargando ${song.title}` : playing ? `Pausar ${song.title}` : `Reproducir ${song.title}`}
          aria-pressed={playing}
          disabled={loading}
          onClick={() => onPlay(song)}
        >
          {loading ? (
            <img
              src="/assets/icons/loading.svg"
              alt=""
              aria-hidden="true"
              className={styles.loadingIcon}
            />
          ) : playing ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 5l12 7-12 7z" />
            </svg>
          )}
        </button>
      </div>

      <button
        type="button"
        className={styles.song}
        aria-pressed={selected}
        onClick={() => onSelect(song.id)}
      >
        <span className={styles.name} title={song.title}>
          {song.title}
        </span>
        <span className={styles.sub}>
          {song.subtitle ? `${song.subtitle} · ` : ""}
          {song.composer}
        </span>
      </button>

      <div className={styles.meta}>
        {song.difficulty ? (
          <span className={`${styles.chip} ${DIFFICULTY_CLASS[song.difficulty]}`}>
            {DIFFICULTY_LABEL[song.difficulty]}
          </span>
        ) : (
          <span className={styles.chip}>--</span>
        )}
        <span className={`${styles.chip} ${styles.infoChip}`}>
          <span className={`${styles.chipIcon} ${styles.iconDuration}`} aria-hidden="true" />
          {song.duration}
        </span>
        <span className={`${styles.chip} ${styles.infoChip}`}>
          <span className={`${styles.chipIcon} ${styles.iconTempo}`} aria-hidden="true" />
          {song.bpm === null ? "--" : `${song.bpm} BPM`}
        </span>
      </div>
    </article>
  );
}
