// description: Callbacks de transporte (onRewind/onTogglePlay/onStop/onForward) e isPlaying.
// context: B-006.4; ya enchufados al usePlayback de B-006.2.

export interface PlaybackControlsProps {
  onRewind?: () => void;
  /** Reproducir/pausar: un solo botón que alterna. */
  onTogglePlay?: () => void;
  onStop?: () => void;
  onForward?: () => void;
  /** true mientras suena: cambia el icono (▶/⏸) y su etiqueta accesible. */
  isPlaying?: boolean;
  /** true cuando la partitura/tempo están listos; evita disparar play antes de cargar. */
  ready?: boolean;
}
