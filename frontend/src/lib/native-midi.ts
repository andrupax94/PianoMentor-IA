// description: Fachada web (no-op) del MIDI nativo Android (M-001.6): en navegador no existe el plugin NativeMidi y se sigue usando Web MIDI sin cambios.
// context: En el build Android next.config.ts resuelve native-midi.android.ts por el orden de extensiones; la web nunca pide el plugin.

import type { NativeMidiAccess } from "./native-midi-adapter";

export type { NativeMidiAccess };

/** En navegador el MIDI nativo no aplica: manda Web MIDI. */
export function isNativeMidiSupported(): boolean {
  return false;
}

/** En navegador no hay acceso nativo. */
export async function requestNativeMidi(): Promise<NativeMidiAccess | null> {
  return null;
}
