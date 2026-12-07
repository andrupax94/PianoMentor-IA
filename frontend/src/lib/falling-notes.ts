// description: Notas de la cascada visibles en la ventana de caída y su progreso 0 a 1, derivado de la posición del transporte.
// context: B-007.3; puro y sin DOM: sin reloj propio, así que pausar congela y el factor de tempo escala la caída.

// deriva de la posición del transporte, así que pausar congela y el factor de
// tempo escala la caída igual que el sonido.

import { HORIZON_S } from "./key-states";
import { pitchToKeyId } from "./pitch";
import type { NoteHand } from "./api-client";
import type { ScheduledEvent } from "./playback-schedule";

/** Una nota cayendo hacia el teclado. */
export interface FallingNote {
  /** Clave estable para React y para el pooling del DOM (misma nota, distinto tiempo). */
  id: string;
  pitch: number;
  keyId: string;
  /** Segundos que le quedan hasta tocar el teclado. */
  remaining_s: number;
  /** Duración de la nota en segundos de partitura ya escalados. */
  duration_s: number;
  /** Progreso 0 (entra por arriba) → 1 (llega al teclado). */
  progress: number;
  velocity: number;
  /** Mano de la nota: de aquí sale el color del bloque (D-002.1). */
  hand?: NoteHand;
}

/**
 * Notas que empiezan en [position_s, position_s + horizon_s] y su progreso.
 * En position_s == time_s el progreso es 1: ese es el fotograma en que la nota
 * toca el teclado, el mismo en que la tecla se enciende (mismo horizonte).
 */
export function fallingNotes(
  events: ScheduledEvent[],
  position_s: number,
  horizon_s = HORIZON_S,
): FallingNote[] {
  if (!Number.isFinite(horizon_s) || horizon_s <= 0) return [];
  const notes: FallingNote[] = [];
  for (const event of events) {
    const remaining_s = event.time_s - position_s;
    // Fuera de la ventana: aún no aparece (más allá del horizonte), o ya ha
    // cruzado el teclado por completo (la nota entera ha pasado la línea).
    if (remaining_s > horizon_s) continue;
    if (remaining_s <= -event.duration_s) continue;
    notes.push({
      id: `${event.pitch}@${event.time_s}`,
      pitch: event.pitch,
      keyId: pitchToKeyId(event.pitch),
      remaining_s,
      duration_s: event.duration_s,
      progress: 1 - remaining_s / horizon_s,
      velocity: event.velocity,
      hand: event.hand,
    });
  }
  return notes;
}
