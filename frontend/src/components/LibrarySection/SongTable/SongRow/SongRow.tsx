// description: Tarjeta en cristal de la pieza: portada compacta con índice, título (que selecciona, con máximo 2 líneas, elipsis y title nativo), subtítulo y compositor, dificultad, duración, tempo, mejor puntaje, estado y el botón de play/pausa que hace sonar la pieza en la lista.
// context: B-027.3; el botón alterna play/pausa (aria-pressed), avisa por aria-label del título y se deshabilita mientras se pide esa partitura. Las métricas de rendimiento siguen vacías hasta B-012/B-014.

// resto de métricas siguen pendientes de B-012/B-014.

import { DIFFICULTY_LABEL, STATUS_LABEL, type SongRowProps } from "./SongRow.types";
import styles from "./SongRow.module.css";

const STATUS_CLASS = {
  new: styles.stNew,
  "in-progress": styles.stProgress,
  mastered: styles.stDone,
} as const;

const DIFFICULTY_CLASS = {
  beginner: styles.beginner,
  intermediate: styles.intermediate,
  advanced: styles.advanced,
} as const;

export function SongRow({ song, index, selected, preview, onSelect, onPlay }: SongRowProps) {
  const score = song.bestScore ?? 0;
  const playing = preview.id === song.id && preview.playing;
  const loading = preview.loadingId === song.id;

  return (
    <article className={`${styles.card} cristal ${selected ? styles.selected : ""}`}>
      <button
        type="button"
        className={styles.song}
        aria-pressed={selected}
        onClick={() => onSelect(song.id)}
      >
        <span className={styles.cover}>
          {song.cover ? (
            <img className={styles.coverImg} src={song.cover} alt="" loading="lazy" />
          ) : (
            song.initials
          )}
          <span className={styles.idx} aria-hidden="true">
            {String(index).padStart(2, "0")}
          </span>
        </span>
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
        <span className={styles.nums}>
          <span>{song.duration}</span>
          <span aria-hidden="true">·</span>
          <span>{song.bpm === null ? "--" : `${song.bpm} BPM`}</span>
        </span>
      </div>

      <div className={styles.score}>
        <div className={styles.scoreHead}>
          <span className={styles.scoreLabel}>Mejor puntaje</span>
          <span className={styles.scoreValue}>
            {song.bestScore === null ? "--" : `${song.bestScore}%`}
          </span>
        </div>
        <div className={styles.bar}>
          <div className={styles.fill} style={{ width: `${score}%` }} />
        </div>
      </div>

      <div className={styles.foot}>
        <span className={`${styles.status} ${STATUS_CLASS[song.status]}`}>
          {STATUS_LABEL[song.status]}
        </span>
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
    </article>
  );
}
