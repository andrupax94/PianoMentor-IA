// description: Botones de transporte: reenvían callbacks sin lógica propia; el play alterna entre ▶ y ⏸ según isPlaying.
// context: B-006.4; cableados desde PlayerBar al transporte con B-007.3.

// B-007.3, así que icono y etiqueta salen de isPlaying y no de estado propio.

import styles from "./PlaybackControls.module.css";
import type { PlaybackControlsProps } from "./PlaybackControls.types";

export function PlaybackControls({
  onRewind,
  onTogglePlay,
  onStop,
  onForward,
  isPlaying = false,
  ready = true,
}: PlaybackControlsProps) {
  return (
    <div className={styles.controls} role="group" aria-label="Controles de reproducción">
      <button type="button" aria-label="Atrás" onClick={onRewind}>
        <span>⏮</span>
      </button>
      {/* El mismo botón pausa mientras suena; la etiqueta dice lo que va a pasar. */}
      <button
        type="button"
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        onClick={onTogglePlay}
        disabled={!ready}
      >
        <span> {isPlaying ? "⏸" : "▶"}</span>
      </button>
      <button type="button" aria-label="Detener" onClick={onStop}>
        <span> ⏹</span>
      </button>
      <button type="button" aria-label="Adelante" onClick={onForward}>
        <span> ⏭</span>
      </button>
    </div>
  );
}
