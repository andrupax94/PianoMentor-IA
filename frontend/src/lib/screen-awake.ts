// description: Regla pura de pantalla encendida durante la práctica (M-001.5): con sesión abierta o transporte en marcha (playing/preroll/waiting).
// context: La consume TransportProvider para llamar a setKeepAwake; separada para probar los estados sin Android.

import type { PlaybackStatus } from "./playback-engine";

/** ¿Toca mantener la pantalla encendida? */
export function shouldKeepScreenAwake(inSession: boolean, status: PlaybackStatus): boolean {
  return (
    inSession ||
    status === "playing" ||
    status === "preroll" ||
    status === "waiting"
  );
}
