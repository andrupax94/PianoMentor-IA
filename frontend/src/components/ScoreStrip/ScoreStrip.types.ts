// description: Props de ScoreStrip: solo el transporte (player: PlaybackHandle), la misma forma que PianoStage.types, porque la aguja y la cascada son hermanos del mismo reloj.
// context: B-037.2; el trío .tsx/.module.css/.types.ts de la casa.

import type { PlaybackHandle } from "../../lib/usePlayback";

export interface ScoreStripProps {
  /** Transporte del escenario: posición, estado y factor de tempo (reloj único, B-032.2). */
  player: PlaybackHandle;
}
