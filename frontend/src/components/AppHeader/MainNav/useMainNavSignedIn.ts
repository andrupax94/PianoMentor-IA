// description: Hook de sesión para la navegación: arranca anónimo (sin parpadeo de «Opciones»), consulta getSession (caché compartida de la visita) y se suscribe a subscribeAuthSession; expone signedIn y el usuario para la tarjeta del menú lateral.
// context: 2026-12-29; lo comparten MainNav (solo signedIn) y NavDrawer (signedIn + datos de usuario en el tope).

"use client";

import { useEffect, useState } from "react";

import type { AuthUserInfo } from "../../../lib/auth-user";
import { getSession, subscribeAuthSession } from "../../../lib/auth-session";

export interface MainNavSession {
  signedIn: boolean;
  user: AuthUserInfo | null;
}

const ANONYMOUS: MainNavSession = { signedIn: false, user: null };

export function useMainNavSession(): MainNavSession {
  const [session, setSession] = useState<MainNavSession>(ANONYMOUS);

  useEffect(() => {
    let mounted = true;
    void getSession().then(({ user }) => {
      if (mounted) setSession({ signedIn: user !== null, user });
    });
    // En Android el login/logout no recargan la página: «Opciones» y la
    // tarjeta del menú aparecen o desaparecen al cambiar la sesión (en web no
    // emite eventos: la página recarga).
    const off = subscribeAuthSession((next) =>
      setSession({ signedIn: next.user !== null, user: next.user }),
    );
    return () => {
      mounted = false;
      off();
    };
  }, []);

  return session;
}

export function useMainNavSignedIn(): boolean {
  return useMainNavSession().signedIn;
}
