// description: Reproductor compacto flotante para tablet/móvil (≤1200 px): portada + título + botón play/pausa, opacidad 0.5 sin foco y 1 con foco/hover.
// context: 2026-12-31; se dibuja arriba a la izquierda de la cascada sobre PianoStage; solo play/pausa (sin atrás/stop/adelante ni tempo/compás/firma, que se mueven a ScoreTools/la partitura). En escritorio (>1200 px) se oculta y manda PlayerBar.

"use client";

import { inform, pausedText, playingText } from "../../../lib/chat-feed";
import styles from "./CompactPlayer.module.css";
import type { CompactPlayerProps } from "./CompactPlayer.types";

export function CompactPlayer({ player, songTitle, songCover }: CompactPlayerProps) {
  const { status, duration_s, play, pause } = player;
  const isPlaying = status === "playing" || status === "preroll";
  const ready = duration_s > 0;

  const togglePlay = () => {
    if (isPlaying) {
      // Pausa sin tocar la posición: la cascada y el resaltado se quedan donde están.
      pause();
      inform(pausedText(), 3);
      return;
    }
    // El gesto del clic desbloquea el AudioContext; si el navegador lo rechaza,
    // no hay reproducción que avisar: la página sigue funcionando.
    void play().catch(() => undefined);
    inform(playingText(songTitle), 3);
  };

  return (
    <div className={styles.compact} role="group" aria-label="Reproductor compacto">
      <span className={styles.cover} aria-hidden="true">
        {songCover ? <img className={styles.coverImg} src={songCover} alt="" /> : "♫"}
      </span>
      <strong className={styles.title} title={songTitle}>
        {songTitle}
      </strong>
      <button
        type="button"
        className={styles.play}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        onClick={togglePlay}
        disabled={!ready}
      >
        <span aria-hidden="true">{isPlaying ? "⏸" : "▶"}</span>
      </button>
    </div>
  );
}
