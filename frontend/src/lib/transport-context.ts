// description: Contexto del transporte único de la portada (B-032.2): TransportProvider crea el reproductor en el layout y PlaybackArea, PracticeBridge y el mini reproductor del menú lateral lo consumen con useTransport/useOptionalTransport.
// context: Un solo `usePlayback` por página; el provider no se remonta al navegar entre / y /{id}, así que la posición sobrevive y la sesión y el piano leen el mismo reloj. Fuera del provider useTransport es un error de composición; useOptionalTransport (2026-12-29) devuelve null para componentes que también viven en páginas sin práctica (NavDrawer en docs/ajustes/library).

import { createContext, useContext } from "react";

import type { PlaybackHandle } from "./usePlayback";

export const TransportContext = createContext<PlaybackHandle | null>(null);

/** Transporte vigente; lanza si se usa fuera de `<TransportProvider>`. */
export function useTransport(): PlaybackHandle {
  const transport = useContext(TransportContext);
  if (transport === null) {
    throw new Error("useTransport debe usarse dentro de <TransportProvider>");
  }
  return transport;
}

/**
 * Transporte vigente o null fuera de `<TransportProvider>`. Para componentes
 * reutilizados en páginas con y sin práctica (el menú lateral del header).
 */
export function useOptionalTransport(): PlaybackHandle | null {
  return useContext(TransportContext);
}
