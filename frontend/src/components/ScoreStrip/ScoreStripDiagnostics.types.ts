import type { PlaybackHandle } from "../../lib/usePlayback";
import type { ScoreSyncInput } from "../../lib/score-diagnostics";

export interface ScoreStripDiagnosticsProps {
  /** Transporte del escenario: reloj del motor para la lectura en vivo. */
  player: PlaybackHandle;
  /** Datos crudos medidos por ScoreStrip (null sin grabado). */
  input: ScoreSyncInput | null;
  onClose: () => void;
}
