// description: MIDI nativo Android (M-001.6): pide acceso al plugin Capacitor NativeMidi y devuelve el MidiAccessLike del adaptador puro.
// context: NativeMidiPlugin.java usa android.media.midi (teclados USB class-compliant; minSdk 26). El adaptador vive en native-midi-adapter.ts y se prueba con un plugin falso.

import { registerPlugin } from "@capacitor/core";

import {
  createNativeMidiAccess,
  type NativeMidiAccess,
  type NativeMidiPluginLike,
} from "./native-midi-adapter";

const NativeMidi = registerPlugin<NativeMidiPluginLike>("NativeMidi");

export type { NativeMidiAccess };

/** En Android el plugin nativo sustituye a Web MIDI (que WebView no expone). */
export function isNativeMidiSupported(): boolean {
  return true;
}

/** Abre el acceso nativo; null si el plugin no está disponible o falla. */
export async function requestNativeMidi(): Promise<NativeMidiAccess | null> {
  try {
    return await createNativeMidiAccess(NativeMidi);
  } catch {
    return null;
  }
}
