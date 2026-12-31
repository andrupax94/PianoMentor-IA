// description: Puente cliente sin DOM que hidrata el store de apariencia desde localStorage al montar el layout raíz y escucha cambios de otras pestañas.
// context: U-009.6; el script beforeInteractive ya pinta los data-* de <html> antes de la primera pintura; este componente alinea el store en memoria que consumen NoteFallGrid, AgentDock, los sonidos y la sección de ajustes.

"use client";

import { useEffect } from "react";

import { APPEARANCE_STORAGE_KEY, hydrateAppearance } from "../lib/appearance-store";

export function AppearanceSync() {
  useEffect(() => {
    hydrateAppearance();
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== APPEARANCE_STORAGE_KEY) return;
      hydrateAppearance();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}
