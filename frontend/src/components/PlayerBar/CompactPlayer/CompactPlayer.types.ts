// description: Props del reproductor compacto flotante de tablet/móvil (portada, título y play/pausa).
// context: 2026-12-31; sustituye al PlayerBar en ≤1200 px; comparte transporte y title/cover con la barra de escritorio.

import type { PlaybackHandle } from "../../../lib/usePlayback";

export interface CompactPlayerProps {
  /** Transporte del escenario: estado y acciones de reproducción. */
  player: PlaybackHandle;
  /** Título de la pieza que suena (misma fuente que PlayerBar). */
  songTitle: string;
  /** Portada pública de la pieza; null → glifo ♫. */
  songCover: string | null;
}
