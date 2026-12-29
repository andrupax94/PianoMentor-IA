// description: Hook de sesión para la navegación: arranca en false (sin parpadeo de «Opciones» para anónimos), consulta fetchSignedIn y escucha los cambios de sesión (Android sin recarga; web no emite).
// context: 2026-12-29; lo comparten MainNav y NavDrawer para que la barra y el menú lateral muestren los mismos items.

"use client";

import { useEffect, useState } from "react";

import { fetchSignedIn, subscribeAuthSession } from "../../../lib/auth-session";

export function useMainNavSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let mounted = true;
    void fetchSignedIn().then((value) => {
      if (mounted) setSignedIn(value);
    });
    // En Android el login/logout no recargan la página: «Opciones» aparece o
    // desaparece al cambiar la sesión (en web no emite eventos).
    const off = subscribeAuthSession((session) => setSignedIn(session.user !== null));
    return () => {
      mounted = false;
      off();
    };
  }, []);

  return signedIn;
}
