// description: Props de la cuadrícula (octaves, schedule, status, horizon_s, getPosition, agentHand, dimmedHand, countdown_s de B-037.4: segundos restantes de la cuenta atrás del arranque seekado, null = sin ella, y restPreview de 2026-12-27: escucha libre, la cascada muestra las notas del horizonte también en stopped).
// context: B-007.3/B-012.7/B-037.4; el rango no llega por props sino del almacén compartido (useVisibleRange).

// líneas se derivan del rango compartido (useVisibleRange), no de props; `agentHand`
// marca la mano que toca la IA en el acompañamiento y `dimmedHand` la que se atenúa
// porque el alumno está practicando la otra (B-032.4).

import type { AgentHand } from "../../../lib/hand-color";
import type { PlaybackStatus } from "../../../lib/playback-engine";
import type { ScheduledEvent } from "../../../lib/playback-schedule";

export interface NoteFallGridProps {
  /** Etiquetas de octava en los laterales (marcador visual de B-006.4). */
  octaves?: string[];
  /** Notas reproducibles ya escaladas por el factor de tempo. */
  schedule?: ScheduledEvent[];
  /** Estado del transporte: la cascada solo se anima mientras suena. */
  status?: PlaybackStatus;
  /** Horizonte de caída en segundos; por defecto el mismo que el resaltado. */
  horizon_s?: number;
  /** Posición viva del transporte; se lee en cada frame, no es un valor de React. */
  getPosition?: () => number;
  /** Mano que toca la IA en el acompañamiento (B-012.7); se pinta con otro color. */
  agentHand?: AgentHand | null;
  /**
   * Mano que se atenúa en la cascada (B-032.4): la que no se practica en el modo
   * «una mano». Se atenúa, no se borra: la pieza entera sigue viéndose.
   */
  dimmedHand?: "left" | "right" | null;
  /**
   * Segundos restantes de la cuenta atrás de un arranque seekado (B-037.4);
   * null = sin cuenta atrás. Es la que pinta el 3-2-1 centrado: la pantalla
   * espera quieta esos dos segundos y la música arranca en el punto seekado.
   */
  countdown_s?: number | null;
  /**
   * Escucha libre (sin sesión de práctica): en `stopped` no se vacía la
   * cascada; se muestran las notas del horizonte en la posición actual (0 al
   * empezar) para que al dar play no aparezcan de golpe y el scrub que termina
   * en el inicio no las borre (2026-12-27). En sesión (aprendizaje) se
   * mantiene el vacío con el 3-2-1 del preroll.
   */
  restPreview?: boolean;
}
