// description: Props del panel de diagnostico: el transporte (para el reloj en vivo), los datos crudos y el cierre.
// context: null en input = sin grabado: el panel no se monta.

import type { ScoreSyncInput } from "../../lib/score-diagnostics";

export interface ScoreStripDiagnosticsProps {
  /**
   * Dónde vive el panel: «floating» es el overlay fijo de la franja (con
   * botón de cierre) y «inline» se incrusta en la pestaña Depurar del menú
   * de depuración (sin cierre: el strip de pestañas lo saca).
   */
  variant?: "floating" | "inline";
  onClose?: () => void;
}

/** Datos crudos ya convertidos a entrada del análisis (los prepara el panel). */
export type { ScoreSyncInput };
