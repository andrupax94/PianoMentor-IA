// description: Redirección cliente de /practice?session=<id> a la portada: /?session=<id> en la app o /{id} en la web.
// context: M-001.2; la página es estática y lee el id del query con los helpers de rutas.

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { homeRoute, sessionIdFromLocation, sessionRoute } from "../../lib/app-routes";
import { useAppLocation } from "../../lib/use-app-routes";

export default function PracticeRedirect() {
  const router = useRouter();
  const location = useAppLocation();
  const sessionId = sessionIdFromLocation(location);

  useEffect(() => {
    router.replace(sessionId ? sessionRoute(sessionId) : homeRoute());
  }, [router, sessionId]);

  return null;
}
