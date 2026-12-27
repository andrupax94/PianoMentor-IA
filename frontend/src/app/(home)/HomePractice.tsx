// description: Puente cliente de la portada: lee el id de sesión de la ubicación (?session= en la app, /{uuid} en la web) y monta PracticeBridge.
// context: M-001.2; la práctica sigue compartiendo layout con la portada, así el piano y el chat no se remontan al abrir una sesión.

"use client";

import { PracticeBridge } from "../../components/PracticeBridge";
import { sessionIdFromLocation } from "../../lib/app-routes";
import { useAppLocation } from "../../lib/use-app-routes";

export function HomePractice() {
  const location = useAppLocation();
  const sessionId = sessionIdFromLocation(location);
  // key: si cambia el id en la ruta, el puente remonta y con él el reloj y el estado.
  return sessionId ? <PracticeBridge key={sessionId} sessionId={sessionId} /> : null;
}
