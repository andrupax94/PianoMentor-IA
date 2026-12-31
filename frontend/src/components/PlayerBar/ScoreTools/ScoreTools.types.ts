// description: Props de los controles de partitura de tablet/móvil (tempo editable y botón de modo espera).
// context: 2026-12-31; se dibujan arriba a la derecha de la franja de partitura junto a «Símbolos»; en escritorio se ocultan y estas funciones viven en PlayerBar.

import type { PlaybackHandle } from "../../../lib/usePlayback";

export interface ScoreToolsProps {
  /** Transporte del escenario: tempo real y factor de tempo. */
  player: PlaybackHandle;
}
