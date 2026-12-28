// description: Puente cliente sin DOM que registra el shell nativo Android (botón atrás) una sola vez al montar el layout raíz.
// context: M-001.5; initNativeShell es no-op en web y en Android registra el listener backButton de @capacitor/app. Va en el layout raíz para cubrir todas las rutas (portada, Library, ajustes, docs, legales y auth).

"use client";

import { useEffect } from "react";

import { initNativeShell } from "../lib/native-shell";

export function NativeShellBridge() {
  useEffect(() => initNativeShell(), []);
  return null;
}
