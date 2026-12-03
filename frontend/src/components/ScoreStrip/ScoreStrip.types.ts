// description: Props de la franja de partitura (B-037.2).
// context: Misma forma que PianoStage.types: el transporte viaja por props desde PlaybackArea, porque la aguja y la cascada son hermanos del mismo reloj.

import type { PlaybackHandle } from "../../lib/usePlayback";

export interface ScoreStripProps {
  /** Transporte del escenario: posición, estado y factor de tempo (reloj único, B-032.2). */
  player: PlaybackHandle;
}
